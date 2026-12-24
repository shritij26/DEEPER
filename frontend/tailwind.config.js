/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,jsx}',
    './src/components/**/*.{js,jsx}',
    './src/app/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        skyTop: '#6aa4db',
        skyMid: '#98c7ef',
        skyHorizon: '#cfe6f7',
        oceanLight: '#283649',
        oceanMid: '#181f2c',
        oceanDeep: '#0d111a',
        abyss: '#07090f',
        panelNavy: '#111622',
        panelEdge: '#f7c948',
        coral: '#f59e0b',
        seaCyan: '#4be1f2',
        kelp: '#4ade80',
        sunGold: '#f7c948',
        warmWhite: '#f4f7fb',
        starlight: '#c8d6e5',
        dusk: '#8ea3b8',
        mutedSpace: '#5c6f84',
        electric: '#d97706',
        violetGlow: '#4be1f2',
        pulsar: '#f7c948',
        void: '#0d111a',
        cosmos: '#161d2b',
      },
      fontFamily: {
        pixel: ['var(--font-pixel)', 'monospace'],
        silk: ['var(--font-silk)', 'monospace'],
        display: ['var(--font-silk)', 'var(--font-jetbrains-mono)', 'monospace'],
        mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'monospace'],
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
