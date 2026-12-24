import type { CellStyle, ThemeName } from './types';

export interface ThemePalette {
  fontName: string;
  title: CellStyle;
  subtitle: CellStyle;
  header: CellStyle;
  body: CellStyle;
  zebraFill: string | null;
  summary: CellStyle;
  hyperlinkColor: string;
  defaultBorderColor: string;
}

export const THEMES: Record<ThemeName, ThemePalette> = {
  clean: {
    fontName: 'Calibri',
    title: {
      bold: true,
      fontSize: 15,
      color: '#0F172A',
      fill: '#FFFFFF',
      verticalAlign: 'center',
    },
    subtitle: {
      italic: true,
      fontSize: 10,
      color: '#64748B',
      fill: '#FFFFFF',
      verticalAlign: 'center',
    },
    header: {
      bold: true,
      fontSize: 11,
      color: '#0F172A',
      fill: '#F1F5F9',
      border: '#CBD5E1',
      verticalAlign: 'center',
    },
    body: {
      fontSize: 11,
      color: '#1E293B',
      border: '#E2E8F0',
      verticalAlign: 'center',
    },
    zebraFill: '#F8FAFC',
    summary: {
      bold: true,
      fontSize: 11,
      color: '#0F172A',
      fill: '#EEF2FF',
      border: '#94A3B8',
      verticalAlign: 'center',
    },
    hyperlinkColor: '#0284C7',
    defaultBorderColor: '#E2E8F0',
  },
  emerald: {
    fontName: 'Calibri',
    title: {
      bold: true,
      fontSize: 15,
      color: '#052E16',
      fill: '#ECFDF5',
      verticalAlign: 'center',
    },
    subtitle: {
      fontSize: 10,
      color: '#166534',
      fill: '#ECFDF5',
      verticalAlign: 'center',
    },
    header: {
      bold: true,
      fontSize: 11,
      color: '#FFFFFF',
      fill: '#16A34A',
      border: '#15803D',
      verticalAlign: 'center',
    },
    body: {
      fontSize: 11,
      color: '#0F172A',
      border: '#D1FAE5',
      verticalAlign: 'center',
    },
    zebraFill: '#F0FDF4',
    summary: {
      bold: true,
      fontSize: 11,
      color: '#14532D',
      fill: '#DCFCE7',
      border: '#86EFAC',
      verticalAlign: 'center',
    },
    hyperlinkColor: '#15803D',
    defaultBorderColor: '#D1FAE5',
  },
  corporate: {
    fontName: 'Calibri',
    title: {
      bold: true,
      fontSize: 15,
      color: '#1E3A8A',
      fill: '#EFF6FF',
      verticalAlign: 'center',
    },
    subtitle: {
      fontSize: 10,
      color: '#475569',
      fill: '#EFF6FF',
      verticalAlign: 'center',
    },
    header: {
      bold: true,
      fontSize: 11,
      color: '#FFFFFF',
      fill: '#1E3A8A',
      border: '#1E3A8A',
      verticalAlign: 'center',
    },
    body: {
      fontSize: 11,
      color: '#111827',
      border: '#D1D5DB',
      verticalAlign: 'center',
    },
    zebraFill: '#F3F6FB',
    summary: {
      bold: true,
      fontSize: 11,
      color: '#1E3A8A',
      fill: '#DBEAFE',
      border: '#93C5FD',
      verticalAlign: 'center',
    },
    hyperlinkColor: '#1D4ED8',
    defaultBorderColor: '#D1D5DB',
  },
  minimal: {
    fontName: 'Calibri',
    title: {
      bold: true,
      fontSize: 15,
      color: '#111827',
      fill: '#FFFFFF',
      verticalAlign: 'center',
    },
    subtitle: {
      fontSize: 10,
      color: '#71717A',
      fill: '#FFFFFF',
      verticalAlign: 'center',
    },
    header: {
      bold: true,
      fontSize: 11,
      color: '#111827',
      fill: '#FFFFFF',
      border: '#D4D4D8',
      verticalAlign: 'center',
    },
    body: {
      fontSize: 11,
      color: '#27272A',
      border: false,
      verticalAlign: 'center',
    },
    zebraFill: null,
    summary: {
      bold: true,
      fontSize: 11,
      color: '#111827',
      fill: '#F4F4F5',
      border: '#A1A1AA',
      verticalAlign: 'center',
    },
    hyperlinkColor: '#2563EB',
    defaultBorderColor: '#E4E4E7',
  },
  midnight: {
    fontName: 'Calibri',
    title: {
      bold: true,
      fontSize: 15,
      color: '#F8FAFC',
      fill: '#09090B',
      verticalAlign: 'center',
    },
    subtitle: {
      fontSize: 10,
      color: '#A1A1AA',
      fill: '#09090B',
      verticalAlign: 'center',
    },
    header: {
      bold: true,
      fontSize: 11,
      color: '#F8FAFC',
      fill: '#18181B',
      border: '#27272A',
      verticalAlign: 'center',
    },
    body: {
      fontSize: 11,
      color: '#1E293B',
      border: '#E2E8F0',
      verticalAlign: 'center',
    },
    zebraFill: '#F8FAFC',
    summary: {
      bold: true,
      fontSize: 11,
      color: '#0F172A',
      fill: '#E2E8F0',
      border: '#64748B',
      verticalAlign: 'center',
    },
    hyperlinkColor: '#0369A1',
    defaultBorderColor: '#CBD5E1',
  },
};
