/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#0F172A',
          800: '#142B5E',
          700: '#1E3A8A',
        },
        brand: {
          500: '#2563EB',
          600: '#1D4ED8',
          700: '#1E40AF',
        },
        surface: '#FFFFFF',
        canvas: '#F8FAFC',
        success: '#16A34A',
        warning: '#F59E0B',
        danger: '#DC2626',
      },
    },
  },
  plugins: [],
};
