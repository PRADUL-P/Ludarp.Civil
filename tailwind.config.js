/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    "./index.html",
    "./hub-app.js",
    "./app.js"
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          cyan: '#38bdf8',
          blue: '#3b82f6',
          orange: '#f97316',
          dark: '#141417',
          surface: '#1c1c21',
          surfaceLight: '#24242b',
          border: '#30303a',
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      }
    }
  },
  plugins: [],
};
