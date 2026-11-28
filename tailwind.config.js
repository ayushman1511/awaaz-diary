/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        teal: { 50: '#F0FDFA', 100: '#CCFBF1', 200: '#99F6E4', 700: '#0F766E', 800: '#115E59', 900: '#134E4A' },
        saffron: { 50: '#FFFBEB', 500: '#F59E0B', 600: '#D97706', 700: '#B45309' },
        danger: '#DC2626',
        cream: '#FBF8F1',
      },
      boxShadow: {
        card: '0 2px 10px rgba(15, 23, 42, 0.07)',
        mic: '0 10px 30px rgba(15, 118, 110, 0.35)',
      },
      keyframes: { flash: { '0%': { backgroundColor: '#FDE68A' }, '100%': { backgroundColor: 'transparent' } } },
      animation: { flash: 'flash 2.5s ease-out' },
    },
  },
  plugins: [],
};
