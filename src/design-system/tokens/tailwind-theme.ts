/**
 * Tailwind CSS v3/v4 theme configuration for Al-Amin System.
 * Maps design tokens (CSS variables) into Tailwind utility classes.
 *
 * Usage: import in tailwind.config.ts → extend.colors / extend.spacing / etc.
 *
 * HOW IT WORKS:
 *   Tailwind reads these values at build time, but the generated classes
 *   contain CSS variable references so runtime theme-switching still works.
 *
 * Example:
 *   bg-primary       → background-color: var(--color-primary)
 *   text-secondary   → color: var(--text-secondary)
 *   rounded-card     → border-radius: var(--radius-card)
 */

function cssVar(name: string): string {
  return `var(--${name})`;
}

export const alAminTheme = {
  colors: {
    /* ── Primitive palettes (use sparingly, prefer semantic) ── */
    emerald: {
      50:  cssVar('color-emerald-50'),
      100: cssVar('color-emerald-100'),
      200: cssVar('color-emerald-200'),
      300: cssVar('color-emerald-300'),
      400: cssVar('color-emerald-400'),
      500: cssVar('color-emerald-500'),
      600: cssVar('color-emerald-600'),
      700: cssVar('color-emerald-700'),
      800: cssVar('color-emerald-800'),
      900: cssVar('color-emerald-900'),
      950: cssVar('color-emerald-950'),
    },
    gold: {
      50:  cssVar('color-gold-50'),
      100: cssVar('color-gold-100'),
      200: cssVar('color-gold-200'),
      300: cssVar('color-gold-300'),
      400: cssVar('color-gold-400'),
      500: cssVar('color-gold-500'),
      600: cssVar('color-gold-600'),
      700: cssVar('color-gold-700'),
    },
    /* ── Semantic surface colors ────────────────────────── */
    surface: {
      page:        cssVar('surface-page'),
      raised:      cssVar('surface-raised'),
      overlay:     cssVar('surface-overlay'),
      sunken:      cssVar('surface-sunken'),
      dark:        cssVar('surface-dark'),
      'dark-raised': cssVar('surface-dark-raised'),
    },
    /* ── Semantic brand colors ──────────────────────────── */
    primary: {
      DEFAULT: cssVar('color-primary'),
      hover:   cssVar('color-primary-hover'),
      active:  cssVar('color-primary-active'),
      subtle:  cssVar('color-primary-subtle'),
      muted:   cssVar('color-primary-muted'),
    },
    accent: {
      DEFAULT: cssVar('color-accent'),
      hover:   cssVar('color-accent-hover'),
      subtle:  cssVar('color-accent-subtle'),
      muted:   cssVar('color-accent-muted'),
    },
    /* ── Text ───────────────────────────────────────────── */
    'text-primary':   cssVar('text-primary'),
    'text-secondary': cssVar('text-secondary'),
    'text-tertiary':  cssVar('text-tertiary'),
    'text-disabled':  cssVar('text-disabled'),
    'text-inverse':   cssVar('text-inverse'),
    'text-brand':     cssVar('text-brand'),
    'text-accent':    cssVar('text-accent'),
    /* ── Status ─────────────────────────────────────────── */
    success: {
      DEFAULT: cssVar('status-success'),
      bg:      cssVar('status-success-bg'),
      border:  cssVar('status-success-border'),
    },
    warning: {
      DEFAULT: cssVar('status-warning'),
      bg:      cssVar('status-warning-bg'),
      border:  cssVar('status-warning-border'),
    },
    danger: {
      DEFAULT: cssVar('status-error'),
      bg:      cssVar('status-error-bg'),
      border:  cssVar('status-error-border'),
    },
    info: {
      DEFAULT: cssVar('status-info'),
      bg:      cssVar('status-info-bg'),
      border:  cssVar('status-info-border'),
    },
    /* ── Role ───────────────────────────────────────────── */
    'role-super-admin': cssVar('role-super-admin'),
    'role-admin':       cssVar('role-admin'),
    'role-supervisor':  cssVar('role-supervisor'),
    'role-teacher':     cssVar('role-teacher'),
    'role-student':     cssVar('role-student'),
    /* ── Attendance ─────────────────────────────────────── */
    'attend-present': cssVar('attendance-present'),
    'attend-absent':  cssVar('attendance-absent'),
    'attend-late':    cssVar('attendance-late'),
    'attend-excused': cssVar('attendance-excused'),
    /* ── Border ─────────────────────────────────────────── */
    border: {
      DEFAULT: cssVar('border-default'),
      subtle:  cssVar('border-subtle'),
      strong:  cssVar('border-strong'),
      brand:   cssVar('border-brand'),
      focus:   cssVar('border-focus'),
    },
  },

  borderRadius: {
    none:   cssVar('radius-none'),
    xs:     cssVar('radius-xs'),
    sm:     cssVar('radius-sm'),
    DEFAULT: cssVar('radius-md'),
    md:     cssVar('radius-md'),
    lg:     cssVar('radius-lg'),
    xl:     cssVar('radius-xl'),
    '2xl':  cssVar('radius-2xl'),
    '3xl':  cssVar('radius-3xl'),
    full:   cssVar('radius-full'),
    /* Semantic */
    card:   cssVar('radius-card'),
    button: cssVar('radius-button'),
    input:  cssVar('radius-input'),
    badge:  cssVar('radius-badge'),
    dialog: cssVar('radius-dialog'),
  },

  boxShadow: {
    xs:      cssVar('shadow-xs'),
    sm:      cssVar('shadow-sm'),
    DEFAULT: cssVar('shadow-md'),
    md:      cssVar('shadow-md'),
    lg:      cssVar('shadow-lg'),
    xl:      cssVar('shadow-xl'),
    '2xl':   cssVar('shadow-2xl'),
    none:    cssVar('shadow-none'),
    /* Semantic */
    card:    cssVar('shadow-card'),
    popover: cssVar('shadow-popover'),
    dialog:  cssVar('shadow-dialog'),
  },

  fontFamily: {
    display: [cssVar('font-display')],
    body:    [cssVar('font-body')],
    mono:    [cssVar('font-mono')],
    heading: [cssVar('font-heading')],
  },

  fontSize: {
    xs:   [cssVar('text-xs'),   { lineHeight: cssVar('leading-normal') }],
    sm:   [cssVar('text-sm'),   { lineHeight: cssVar('leading-normal') }],
    base: [cssVar('text-base'), { lineHeight: cssVar('leading-relaxed') }],
    lg:   [cssVar('text-lg'),   { lineHeight: cssVar('leading-relaxed') }],
    xl:   [cssVar('text-xl'),   { lineHeight: cssVar('leading-snug') }],
    '2xl':[cssVar('text-2xl'),  { lineHeight: cssVar('leading-snug') }],
    '3xl':[cssVar('text-3xl'),  { lineHeight: cssVar('leading-tight') }],
    '4xl':[cssVar('text-4xl'),  { lineHeight: cssVar('leading-tight') }],
    '5xl':[cssVar('text-5xl'),  { lineHeight: '1' }],
  },

  transitionDuration: {
    fast:   cssVar('duration-fast'),
    DEFAULT:cssVar('duration-normal'),
    slow:   cssVar('duration-slow'),
    slower: cssVar('duration-slower'),
  },

  transitionTimingFunction: {
    DEFAULT: cssVar('ease-default'),
    'in':    cssVar('ease-in'),
    'out':   cssVar('ease-out'),
    spring:  cssVar('ease-spring'),
  },

  spacing: {
    '0':    cssVar('space-0'),
    '0.5':  cssVar('space-0_5'),
    '1':    cssVar('space-1'),
    '1.5':  cssVar('space-1_5'),
    '2':    cssVar('space-2'),
    '2.5':  cssVar('space-2_5'),
    '3':    cssVar('space-3'),
    '4':    cssVar('space-4'),
    '5':    cssVar('space-5'),
    '6':    cssVar('space-6'),
    '7':    cssVar('space-7'),
    '8':    cssVar('space-8'),
    '10':   cssVar('space-10'),
    '12':   cssVar('space-12'),
    '14':   cssVar('space-14'),
    '16':   cssVar('space-16'),
    '20':   cssVar('space-20'),
    '24':   cssVar('space-24'),
    '32':   cssVar('space-32'),
    /* Semantic */
    'section-y': cssVar('spacing-section-y'),
    'card-x':    cssVar('spacing-card-x'),
    'card-y':    cssVar('spacing-card-y'),
    'input-x':   cssVar('spacing-input-x'),
    'input-y':   cssVar('spacing-input-y'),
  },
} as const;
