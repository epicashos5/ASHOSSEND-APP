/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        accent: 'var(--accent)',
        'accent-strong': 'var(--accent-strong)',
        'accent-soft': 'var(--accent-soft)',
        'accent-softer': 'var(--accent-softer)',
        'on-accent': 'var(--on-accent)',
        surface: 'var(--surface)',
        'surface-2': 'var(--surface-2)',
        'surface-3': 'var(--surface-3)',
        line: 'var(--line)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
      },
      fontFamily: {
        sans: ['Tajawal', 'Inter', 'system-ui', 'sans-serif'],
        latin: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        calm: '0 10px 30px -18px rgba(20, 24, 30, 0.35)',
        soft: '0 2px 12px -6px rgba(20, 24, 30, 0.25)',
      },
      borderRadius: {
        xl: '1rem',
        '2xl': '1.35rem',
      },
    },
  },
  plugins: [],
};
