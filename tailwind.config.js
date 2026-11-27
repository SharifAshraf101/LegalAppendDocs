/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/components/**/*.{js,ts,jsx,tsx}', './src/app/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        // גופן העמודים המופקים; משמש גם בתצוגות שמדמות את התוצר
        david: ['David', 'David Libre', 'Frank Ruhl Libre', 'serif'],
        ui: ['Segoe UI', 'Assistant', 'Arial', 'sans-serif'],
      },
      colors: {
        // הערכים עצמם מוגדרים כמשתני CSS ב-globals.css, כדי שערכת צבעים
        // (למשל זו של מערכת ניהול המשרד) תוכל להחליף אותם בלי לגעת ברכיבים
        brand: {
          DEFAULT: 'rgb(var(--c-brand) / <alpha-value>)',
          hover: 'rgb(var(--c-brand-hover) / <alpha-value>)',
          soft: 'rgb(var(--c-brand-soft) / <alpha-value>)',
        },
        canvas: 'rgb(var(--c-canvas) / <alpha-value>)',
        line: 'rgb(var(--c-line) / <alpha-value>)',
        ink: {
          DEFAULT: 'rgb(var(--c-ink) / <alpha-value>)',
          muted: 'rgb(var(--c-ink-muted) / <alpha-value>)',
          faint: 'rgb(var(--c-ink-faint) / <alpha-value>)',
        },
      },
      boxShadow: {
        panel: '0 1px 2px rgba(16, 24, 40, 0.04)',
        pop: '0 12px 40px rgba(16, 24, 40, 0.18)',
      },
    },
  },
  plugins: [],
};
