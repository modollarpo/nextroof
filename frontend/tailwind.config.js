/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        /* ── Core brand palette ─────────────────────────────── */
        navy:  { DEFAULT: '#0B1F33', mid: '#0C3B52', dark: '#081624', light: '#1A4A7A' },
        teal:  { DEFAULT: '#0E7490', light: '#14B8A6', lighter: '#2DD4BF', dark: '#0A5A73' },
        brand: { DEFAULT: '#0E7490', 50: '#F0FDFA', 100: '#CCFBF1', 500: '#14B8A6', 600: '#0E7490', 700: '#0A5A73', 900: '#0B1F33' },

        /* ── Semantic surfaces ──────────────────────────────── */
        surface: {
          DEFAULT:  '#FFFFFF',
          raised:   '#FAFBFC',
          muted:    '#F8FAFC',
          subtle:   '#F1F5F9',
          sunken:   '#E8EDF2',
          overlay:  'rgba(15,23,42,0.45)',
        },
        /* ── Semantic borders ───────────────────────────────── */
        border: {
          DEFAULT:  '#E2E8F0',
          strong:   '#CBD5E1',
          focus:    '#0E7490',
          danger:   '#EF4444',
          muted:    '#F1F5F9',
        },
        /* ── Semantic text ──────────────────────────────────── */
        txt: {
          DEFAULT:  '#0F172A',
          secondary:'#334155',
          muted:    '#64748B',
          faint:    '#94A3B8',
          inverse:  '#FFFFFF',
          light:    '#CBD5E1',
        },
        /* ── Status / feedback ──────────────────────────────── */
        success:   { DEFAULT: '#10B981', light: '#D1FAE5', dark: '#065F46' },
        warning:   { DEFAULT: '#F59E0B', light: '#FEF3C7', dark: '#92400E' },
        danger:    { DEFAULT: '#EF4444', light: '#FEE2E2', dark: '#991B1B' },
        info:      { DEFAULT: '#3B82F6', light: '#DBEAFE', dark: '#1E40AF' },
        purple:    { DEFAULT: '#8B5CF6', light: '#EDE9FE', dark: '#5B21B6' },
        orange:    { DEFAULT: '#F97316', light: '#FFEDD5', dark: '#9A3412' },
        /* ── Chart / muted ──────────────────────────────────── */
        chart: {
          DEFAULT: '#94A3B8',
          green: '#10B981',
          blue: '#3B82F6',
          teal: '#0E7490',
          amber: '#F59E0B',
          red: '#EF4444',
        },
      },

      fontFamily: {
        sans:  ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono:  ['"DM Mono"', '"Cascadia Code"', 'monospace'],
        display: ['"DM Sans"', 'system-ui', 'sans-serif'],
      },

      boxShadow: {
        /* ── Elevation scale (subtle → dramatic) ────────────── */
        xs:     '0 1px 2px rgb(15 23 42 / 0.05)',
        sm:     '0 1px 3px rgb(15 23 42 / 0.06), 0 1px 2px rgb(15 23 42 / 0.04)',
        card:   '0 0 0 1px rgb(15 41 66 / 0.04), 0 2px 8px rgb(15 41 66 / 0.06)',
        'card-hover': '0 0 0 1px rgb(14 116 144 / 0.15), 0 8px 24px rgb(14 116 144 / 0.12)',
        md:     '0 4px 12px rgb(15 23 42 / 0.08)',
        lg:     '0 8px 28px rgb(15 23 42 / 0.10)',
        xl:     '0 14px 40px rgb(15 23 42 / 0.12)',
        '2xl':  '0 20px 60px rgb(15 23 42 / 0.15)',
        modal:  '0 20px 60px rgb(0 0 0 / 0.15)',
        'inner-glow': 'inset 0 1px 0 rgb(255 255 255 / 0.08)',
        /* ── Teal accent glow (for focused / active states) ─── */
        'teal-sm':  '0 0 0 3px rgb(14 116 144 / 0.12)',
        'teal-md':  '0 0 0 4px rgb(14 116 144 / 0.18)',
        'teal-glow':'0 0 20px rgb(14 116 144 / 0.25)',
      },

      borderRadius: {
        'xs':  '4px',
        'sm':  '6px',
        'DEFAULT': '10px',
        'md':  '10px',
        'lg':  '14px',
        'xl':  '18px',
        '2xl': '24px',
        '3xl': '32px',
        'full': '9999px',
      },

      animation: {
        'fade-in':      'fadeIn 0.2s ease-out',
        'fade-in-up':   'fadeInUp 0.3s ease-out',
        'slide-up':     'slideUp 0.3s cubic-bezier(0.34,1.56,0.64,1)',
        'slide-down':   'slideDown 0.25s ease-out',
        'scale-in':     'scaleIn 0.15s ease-out',
        'skeleton':     'skeleton 1.5s ease-in-out infinite',
        'spin-slow':    'spin 3s linear infinite',
        'pulse-soft':   'pulseSoft 2s ease-in-out infinite',
      },

      keyframes: {
        fadeIn:    { from: { opacity: '0' }, to: { opacity: '1' } },
        fadeInUp:  { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        slideUp:   { from: { transform: 'translateY(12px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        slideDown: { from: { transform: 'translateY(-8px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        scaleIn:   { from: { opacity: '0', transform: 'scale(0.95)' }, to: { opacity: '1', transform: 'scale(1)' } },
        skeleton:  { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.5' } },
        pulseSoft: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.7' } },
      },

      spacing: {
        'safe-bottom': 'env(safe-area-inset-bottom, 0px)',
        'safe-top':    'env(safe-area-inset-top, 0px)',
      },

      screens: {
        'xs': '390px',
      },

      /* ── Typography scale ─────────────────────────────────── */
      fontSize: {
        '2xs':  ['0.625rem', { lineHeight: '0.875rem', letterSpacing: '0.04em' }],
        'xs':   ['0.875rem',{ lineHeight: '1.25rem' }],
        'sm':   ['0.9375rem', { lineHeight: '1.5rem' }],
        'base': ['1rem',     { lineHeight: '1.625rem' }],
        'lg':   ['1rem',     { lineHeight: '1.5rem' }],
        'xl':   ['1.125rem', { lineHeight: '1.75rem' }],
        '2xl':  ['1.375rem', { lineHeight: '1.875rem', letterSpacing: '-0.02em' }],
        '3xl':  ['1.75rem',  { lineHeight: '2.25rem', letterSpacing: '-0.025em' }],
        '4xl':  ['2.25rem',  { lineHeight: '2.75rem', letterSpacing: '-0.03em' }],
      },

      transitionDuration: {
        '120': '120ms',
        '200': '200ms',
        '250': '250ms',
        '350': '350ms',
      },
    },
  },
  plugins: [],
};
