export interface Accent {
  id: string;
  labelKey: string;
  value: string;
  soft: string;
}

/**
 * اللون الأحمر هو الافتراضي (خطوط حمراء)، والباقي متاح من الإعدادات.
 * `soft` يُستخدم للخلفيات الاستنارة والتوهج الخفيف.
 */
export const ACCENTS: Accent[] = [
  { id: 'crimson', labelKey: 'accent.crimson', value: '#D1495B', soft: '#FBEDEF' },
  { id: 'rose', labelKey: 'accent.rose', value: '#E07A5F', soft: '#FDF0EB' },
  { id: 'ruby', labelKey: 'accent.ruby', value: '#B23A48', soft: '#F8E9EB' },
  { id: 'indigo', labelKey: 'accent.indigo', value: '#5B6C9B', soft: '#EDF0F8' },
  { id: 'teal', labelKey: 'accent.teal', value: '#2A9D8F', soft: '#E7F5F2' },
  { id: 'violet', labelKey: 'accent.violet', value: '#7B5EA7', soft: '#F2EDF8' },
  { id: 'amber', labelKey: 'accent.amber', value: '#B8860B', soft: '#FAF3DF' },
  { id: 'slate', labelKey: 'accent.slate', value: '#475569', soft: '#EEF1F5' },
];

export const DEFAULT_ACCENT = ACCENTS[0].value;

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function mixWithWhite(hex: string, ratio: number): string {
  const { r, g, b } = hexToRgb(hex);
  const mix = (c: number) => Math.round(c + (255 - c) * ratio);
  return `#${[mix(r), mix(g), mix(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

export function readableTextOn(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#1F2429' : '#FFFFFF';
}

/** متغيرات CSS تُحقن في جذر التطبيق عند تغيير اللون من الإعدادات. */
export function accentCssVariables(accent: string): Record<string, string> {
  return {
    '--accent': accent,
    '--accent-soft': mixWithWhite(accent, 0.9),
    '--accent-softer': mixWithWhite(accent, 0.96),
    '--accent-strong': mixWithWhite(accent, -0.12),
    '--on-accent': readableTextOn(accent),
  };
}
