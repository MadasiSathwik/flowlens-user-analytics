/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['Instrument Serif', 'Georgia', 'serif'],
      },
      colors: {
        flow: {
          accent: '#4F46E5',
          bg: '#F8F9FC',
          card: '#FFFFFF',
          text: '#111827',
          muted: '#6B7280',
          border: '#E5E7EB',
          success: '#059669',
          error: '#DC2626',
        },
        store: {
          bg: '#FAF7F2',
          surface: '#FFFFFF',
          ink: '#1C1917',
          muted: '#78716C',
          accent: '#9A3412',
          border: '#E7E5E4',
          sand: '#F3EFE6',
        },
      },
      boxShadow: {
        subtle: '0 1px 2px 0 rgba(17, 24, 39, 0.04)',
        card: '0 1px 3px 0 rgba(17, 24, 39, 0.05), 0 1px 2px -1px rgba(17, 24, 39, 0.03)',
      },
    },
  },
  plugins: [],
};

