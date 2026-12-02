/** Tailwind nur für die React-App-Hülle. Präfix «tw-» und ohne Preflight,
 *  damit das bestehende Spiel-CSS unverändert bleibt. */
export default {
  prefix: 'tw-',
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        sky: { DEFAULT: '#2f8fe6' },
        ink: { DEFAULT: 'var(--ink)', 2: 'var(--ink-2)' },
        brand: { red: '#d8302c', blue: '#1f4fa3', green: '#3fa34d', yellow: '#ffc400' },
      },
      fontFamily: { round: ['var(--font)'] },
    },
  },
};
