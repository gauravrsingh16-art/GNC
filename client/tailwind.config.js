/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0b0d12',
        panel: '#12151d',
        line: '#262c3a',
        wall: '#2b3a55',
        amber: { DEFAULT: '#fbbf24', dim: '#b98a17' },
        coral: '#ff6154',
        troll: '#b6f82f',
        mute: '#98a2b5',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', '"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
