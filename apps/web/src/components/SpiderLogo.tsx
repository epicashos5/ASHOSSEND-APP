import { SPIDER_WEB_PATHS, SPIDER_WEB_RINGS } from '@ashossend/shared';

const LEGS: [number, number][][] = [
  [
    [43, 46],
    [31, 38],
    [18, 27],
  ],
  [
    [42, 51],
    [27, 49],
    [13, 44],
  ],
  [
    [42, 56],
    [29, 62],
    [16, 71],
  ],
  [
    [45, 61],
    [36, 72],
    [29, 83],
  ],
];

interface Props {
  size?: number;
  web?: boolean;
  className?: string;
}

/** شعار عنكبوت أصلي بخطوط هادئة — لا ينسخ أي علامة تجارية. */
export function SpiderLogo({ size = 64, web = true, className = '' }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      {web && (
        <g stroke="currentColor" strokeWidth="1.1" opacity="0.3" strokeLinecap="round">
          {SPIDER_WEB_PATHS.map((d) => (
            <path key={d} d={d} />
          ))}
          {SPIDER_WEB_RINGS.map((r) => (
            <circle key={r} cx="50" cy="50" r={r} />
          ))}
        </g>
      )}
      <g fill="currentColor">
        {LEGS.map((leg, index) => {
          const left = leg.map(([x, y]) => `${x},${y}`).join(' ');
          const right = leg.map(([x, y]) => `${100 - x},${y}`).join(' ');
          return (
            <g key={index}>
              <polyline points={left} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              <polyline points={right} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          );
        })}
        <ellipse cx="50" cy="54" rx="8" ry="11" />
        <circle cx="50" cy="40" r="5" />
      </g>
      <g fill="var(--accent-soft)">
        <circle cx="48.1" cy="40.2" r="0.85" />
        <circle cx="51.9" cy="40.2" r="0.85" />
      </g>
    </svg>
  );
}
