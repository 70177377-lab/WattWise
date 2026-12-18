/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        kpi: ['"Space Grotesk"', '"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        spruce: {
          DEFAULT: '#355E58',
          deep: '#132622',
          dark: '#0C1917',
          soft: '#4B7D75',
        },
        sage: {
          DEFAULT: '#CFB97E',
          light: '#EFE6CC',
          cream: '#F5F0E3',
        },
        pistachio: {
          DEFAULT: '#B89D47',
          dark: '#967F34',
        },
        // Remap structural dark surfaces to Deep Spruce (#355E58 family)
        navy: {
          950: '#0C1917',
          900: '#132622',
          850: '#19312C',
          800: '#213E38',
          700: '#355E58',
        },
        // Remap primary accent scale to Sage (#CFB97E) & Pistachio (#B89D47)
        emerald: {
          50: '#FBF8EF',
          100: '#F4ECD6',
          200: '#E8D9B0',
          300: '#DBC78E',
          400: '#CFB97E',
          500: '#B89D47',
          600: '#9A8135',
          700: '#7B6528',
          800: '#5E4D1F',
          900: '#423615',
          950: '#261F0B',
        },
        // Remap secondary accent scale to Spruce (#355E58)
        teal: {
          400: '#5D948B',
          500: '#355E58',
          600: '#294B46',
        },
        cyan: {
          200: '#C3DDD8',
          300: '#8ABBB2',
          400: '#6EA89E',
          500: '#355E58',
          800: '#1E3A36',
        },
        electric: {
          400: '#CFB97E',
          500: '#B89D47',
          600: '#355E58',
          glow: '#CFB97E',
        },
      },
      boxShadow: {
        glow: '0 0 26px -6px rgba(207, 185, 126, 0.35)',
        card: '0 12px 32px -12px rgba(10, 24, 21, 0.55)',
      },
    },
  },
  plugins: [],
};
