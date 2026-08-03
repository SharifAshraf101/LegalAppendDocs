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
        brand: {
          DEFAULT: '#2B5CE6',
          hover: '#2450CC',
          soft: '#EAF0FE',
        },
        canvas: '#EFF2F7',
        line: '#E2E7EF',
        ink: {
          DEFAULT: '#1B1F27',
          muted: '#8A94A6',
          faint: '#B4BCC9',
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
