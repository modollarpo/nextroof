export const themeConfig = {
  colors: {
    primary: {
      navy: 'rgb(var(--nr-navy))',
      navyMid: 'rgb(var(--nr-navy-mid))',
      teal: 'rgb(var(--nr-teal))',
      tealLight: 'rgb(var(--nr-teal-light))',
      cyan: 'rgb(var(--nr-cyan))',
    },
    surface: {
      default: 'rgb(var(--surface))',
      raised: 'rgb(var(--surface-raised))',
      muted: 'rgb(var(--surface-muted))',
      subtle: 'rgb(var(--surface-subtle))',
    },
    text: {
      primary: 'rgb(var(--text-primary))',
      secondary: 'rgb(var(--text-secondary))',
      muted: 'rgb(var(--text-muted))',
      faint: 'rgb(var(--text-faint))',
    },
    status: {
      success: 'rgb(var(--success))',
      warning: 'rgb(var(--warning))',
      danger: 'rgb(var(--danger))',
    },
    border: {
      default: 'rgb(var(--border))',
      strong: 'rgb(var(--border-strong))',
    },
  },
  radii: {
    base: 'var(--radius)',
    lg: 'var(--radius-lg)',
    xl: 'var(--radius-xl)',
    '2xl': 'var(--radius-2xl)',
  },
  shadows: {
    card: 'var(--shadow-card)',
    cardHover: 'var(--shadow-card-hover)',
  },
} as const;

export type ThemeConfig = typeof themeConfig;
