/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Outfit"', '"Inter"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        kpi: ['"Space Grotesk"', '"Inter"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        // Pure neutral matte obsidian / charcoal surfaces (zero blue-green tint)
        navy: {
          950: '#09090B',
          900: '#131316',
          850: '#1A1A1E',
          800: '#222228',
          700: '#2E2E36',
        },
        // Remap primary accent scale to NestIQ Glowing Warm Amber / Gold
        emerald: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          200: '#FDE68A',
          300: '#FCD34D',
          400: '#FBBF24',
          500: '#F59E0B',
          600: '#D97706',
          700: '#B45309',
          800: '#92400E',
          900: '#78350F',
          950: '#451A03',
        },
        teal: {
          400: '#FBBF24',
          500: '#F59E0B',
          600: '#D97706',
        },
        // Secondary neutral silver/warm-zinc scale (zero cyan/blue)
        cyan: {
          200: '#E4E4E7',
          300: '#D4D4D8',
          400: '#A1A1AA',
          500: '#71717A',
          800: '#27272A',
        },
        electric: {
          400: '#FBBF24',
          500: '#F59E0B',
          600: '#D97706',
          glow: '#FFA726',
        },
      },
      boxShadow: {
        glow: '0 0 26px -4px rgba(245, 158, 11, 0.42)',
        card: '0 14px 36px -14px rgba(0, 0, 0, 0.75)',
      },
    },
  },
  plugins: [],
};
