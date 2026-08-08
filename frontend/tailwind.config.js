/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy:  { DEFAULT: '#0B1F33', mid: '#0C3B52', dark: '#081624', light: '#1A4A7A' },
        teal:  { DEFAULT: '#0E7490', light: '#14B8A6', lighter: '#2DD4BF', dark: '#0A5A73' },
        brand: { DEFAULT: '#0E7490', 50: '#F0FDFA', 100: '#CCFBF1', 500: '#14B8A6', 600: '#0E7490', 700: '#0A5A73', 900: '#0B1F33' },
      },
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"DM Mono"', '"Cascadia Code"', 'monospace'],
      },
      boxShadow: {
        card:       '0 0 0 1px rgb(15 41 66 / 0.05), 0 2px 8px rgb(15 41 66 / 0.06)',
        'card-hover': '0 0 0 1px rgb(14 116 144 / 0.15), 0 8px 24px rgb(14 116 144 / 0.12)',
        'modal':    '0 20px 60px rgb(0 0 0 / 0.15)',
      },
      borderRadius: {
        'xl':  '14px',
        '2xl': '18px',
        '3xl': '24px',
      },
      animation: {
        'fade-in':    'fadeIn 0.2s ease-in',
        'slide-up':   'slideUp 0.3s cubic-bezier(0.34,1.56,0.64,1)',
        'slide-down': 'slideDown 0.25s ease-out',
        'skeleton':   'skeleton 1.5s ease-in-out infinite',
        'spin-slow':  'spin 3s linear infinite',
      },
      keyframes: {
        fadeIn:   { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp:  { from: { transform: 'translateY(12px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        slideDown:{ from: { transform: 'translateY(-8px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        skeleton: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.5' } },
      },
      spacing: { 'safe-bottom': 'env(safe-area-inset-bottom, 0px)', 'safe-top': 'env(safe-area-inset-top, 0px)' },
      screens: { 'xs': '390px' },
    },
  },
  plugins: [],
};
