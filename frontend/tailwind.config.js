/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        navy: {
          950: '#040814',
          900: '#070D1D',
          850: '#0B1326',
          800: '#0E172B',
          750: '#131E36',
          700: '#1A2744',
        },
        brand: {
          blue: '#3B82F6',
          electric: '#2563EB',
          violet: '#7C3AED',
          iris: '#8B5CF6',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px -12px rgba(15, 23, 42, 0.08)',
        'card-dark': '0 1px 0 0 rgba(255,255,255,0.04) inset, 0 12px 32px -16px rgba(0, 0, 0, 0.65)',
        glow: '0 0 0 1px rgba(59,130,246,0.28), 0 8px 28px -8px rgba(59,130,246,0.35)',
      },
    },
  },
  plugins: [],
};
