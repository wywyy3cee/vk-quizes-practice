import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#0077FF',
        'primary-hover': '#006AE5',
        success: '#10B981',
        error: '#EF4444',
        warning: '#F59E0B',
        bg: '#F9FAFB',
        text: '#111827',
        'text-secondary': '#6B7280',
        'border-c': '#E5E7EB',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
