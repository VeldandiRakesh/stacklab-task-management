/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        navy: {
          50: '#f0f4fa',
          100: '#dce5f2',
          600: '#1e3a8a',
          700: '#172554',
          800: '#0f172a',
          900: '#0a0f1e',
        },
      },
    },
  },
  plugins: [],
};
