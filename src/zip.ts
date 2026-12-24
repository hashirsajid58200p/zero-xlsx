export interface ZipEntry {
  name: string;
  data: string | Uint8Array;
}

const textEncoder = new TextEncoder();

// Standard IEEE 802.3 CRC-32 lookup table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function getDosDateTime(now: Date): { time: number; date: number } {
  const year = Math.max(1980, Math.min(2107, now.getFullYear()));
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);
  return { time: dosTime, date: dosDate };
}

async function deflateRaw(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined' || input.byteLength < 64) {
    return null;
  }
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    // Copy into an ArrayBuffer-backed Uint8Array for strict DOM BufferSource compatibility
    const payload = new Uint8Array(input.byteLength);
    payload.set(input);
    const writePromise = writer.write(payload).then(() => writer.close());

    const reader = cs.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.byteLength;
      }
    }
    await writePromise;

    if (total >= input.byteLength) return null;

    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return out;
  } catch {
    return null;
  }
}

interface PreparedEntry {
  nameBytes: Uint8Array;
  rawSize: number;
  body: Uint8Array;
  method: number;
  crc: number;
  localOffset: number;
}

/**
 * Zero-dependency ZIP archive writer compatible with Node 18+, Browsers,
 * Cloudflare Workers, Bun, and Deno. Uses native Web `CompressionStream('deflate-raw')`
 * with automatic STORE fallback.
 */
export async function createZip(
  entries: readonly ZipEntry[],
  compress = true
): Promise<Uint8Array> {
  const { time: dosTime, date: dosDate } = getDosDateTime(new Date());
  const prepared: PreparedEntry[] = [];

  for (const entry of entries) {
    const nameBytes = textEncoder.encode(entry.name);
    const rawBytes =
      typeof entry.data === 'string'
        ? textEncoder.encode(entry.data)
        : entry.data;
    const crc = crc32(rawBytes);

    let body = rawBytes;
    let method = 0; // STORE
    if (compress) {
      const compressed = await deflateRaw(rawBytes);
      if (compressed) {
        body = compressed;
        method = 8; // DEFLATE
      }
    }

    prepared.push({
      nameBytes,
      rawSize: rawBytes.byteLength,
      body,
      method,
      crc,
      localOffset: 0,
    });
  }

  // Calculate exact output buffer size
  let localSectionSize = 0;
  let centralDirSize = 0;
  for (const item of prepared) {
    item.localOffset = localSectionSize;
    localSectionSize += 30 + item.nameBytes.byteLength + item.body.byteLength;
    centralDirSize += 46 + item.nameBytes.byteLength;
  }

  const totalSize = localSectionSize + centralDirSize + 22;
  const output = new Uint8Array(totalSize);
  const view = new DataView(output.buffer);

  // 1. Local file headers + file payloads
  let pos = 0;
  for (const item of prepared) {
    view.setUint32(pos, 0x04034b50, true); // Local file header signature
    view.setUint16(pos + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(pos + 6, 0x0800, true); // General purpose flag: UTF-8 filenames
    view.setUint16(pos + 8, item.method, true); // Compression method
    view.setUint16(pos + 10, dosTime, true);
    view.setUint16(pos + 12, dosDate, true);
    view.setUint32(pos + 14, item.crc, true);
    view.setUint32(pos + 18, item.body.byteLength, true);
    view.setUint32(pos + 22, item.rawSize, true);
    view.setUint16(pos + 26, item.nameBytes.byteLength, true);
    view.setUint16(pos + 28, 0, true); // Extra field length
    pos += 30;

    output.set(item.nameBytes, pos);
    pos += item.nameBytes.byteLength;

    output.set(item.body, pos);
    pos += item.body.byteLength;
  }

  // 2. Central directory headers
  const centralDirOffset = pos;
  for (const item of prepared) {
    view.setUint32(pos, 0x02014b50, true); // Central file header signature
    view.setUint16(pos + 4, 20, true); // Version made by
    view.setUint16(pos + 6, 20, true); // Version needed
    view.setUint16(pos + 8, 0x0800, true); // UTF-8 flag
    view.setUint16(pos + 10, item.method, true);
    view.setUint16(pos + 12, dosTime, true);
    view.setUint16(pos + 14, dosDate, true);
    view.setUint32(pos + 16, item.crc, true);
    view.setUint32(pos + 20, item.body.byteLength, true);
    view.setUint32(pos + 24, item.rawSize, true);
    view.setUint16(pos + 28, item.nameBytes.byteLength, true);
    view.setUint16(pos + 30, 0, true); // Extra field length
    view.setUint16(pos + 32, 0, true); // File comment length
    view.setUint16(pos + 34, 0, true); // Disk number start
    view.setUint16(pos + 36, 0, true); // Internal file attributes
    view.setUint32(pos + 38, 0, true); // External file attributes
    view.setUint32(pos + 42, item.localOffset, true);
    pos += 46;

    output.set(item.nameBytes, pos);
    pos += item.nameBytes.byteLength;
  }

  // 3. End of central directory record (EOCD)
  view.setUint32(pos, 0x06054b50, true);
  view.setUint16(pos + 4, 0, true); // Disk number
  view.setUint16(pos + 6, 0, true); // Start disk
  view.setUint16(pos + 8, prepared.length, true);
  view.setUint16(pos + 10, prepared.length, true);
  view.setUint32(pos + 12, centralDirSize, true);
  view.setUint32(pos + 16, centralDirOffset, true);
  view.setUint16(pos + 20, 0, true); // Comment length

  return output;
}
