/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        navy: {
          950: '#050914',
          900: '#0A1122',
          850: '#0E172E',
          800: '#131F3C',
          700: '#1C2C52',
        },
        electric: {
          400: '#34D399',
          500: '#10B981',
          600: '#059669',
          glow: '#00E599',
        },
      },
      boxShadow: {
        glow: '0 0 28px -6px rgba(16, 185, 129, 0.35)',
        card: '0 10px 30px -12px rgba(2, 6, 23, 0.45)',
      },
    },
  },
  plugins: [],
};
