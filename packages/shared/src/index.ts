export * from './types.js';
export * from './theme.js';
export * from './i18n.js';

export const SPIDER_WEB_PATHS = [
  'M50 50 L50 4',
  'M50 50 L88 12',
  'M50 50 L96 50',
  'M50 50 L88 88',
  'M50 50 L50 96',
  'M50 50 L12 88',
  'M50 50 L4 50',
  'M50 50 L12 12',
] as const;

export const SPIDER_WEB_RINGS = [16, 28, 40] as const;
