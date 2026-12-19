import type { Config } from 'tailwindcss';

/**
 * Thème Tailwind de MY GESTION.
 * Toutes les couleurs pointent vers des variables CSS définies dans src/styles/theme.css :
 * changer la charte = modifier ce seul fichier CSS.
 */
const v = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: v('primary'),
          hover: v('primary-hover'),
          light: v('primary-light'),
          soft: v('primary-soft'),
        },
        brand: { navy: v('brand-navy'), teal: v('brand-teal'), orange: v('brand-orange') },
        app: v('bg'),
        surface: { DEFAULT: v('surface'), muted: v('surface-muted') },
        ink: { DEFAULT: v('text'), soft: v('text-soft'), faint: v('text-faint') },
        line: v('border'),
        success: v('success'),
        warning: v('warning'),
        danger: v('danger'),
        info: v('info'),
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        card: 'var(--radius-card)',
        ctl: 'var(--radius-control)',
      },
      boxShadow: {
        soft: 'var(--shadow-soft)',
        card: 'var(--shadow-card)',
        lift: 'var(--shadow-lift)',
        btn: 'var(--shadow-btn)',
        icon: 'var(--shadow-icon)',
        header: 'var(--shadow-header)',
      },
    },
  },
  plugins: [],
} satisfies Config;
