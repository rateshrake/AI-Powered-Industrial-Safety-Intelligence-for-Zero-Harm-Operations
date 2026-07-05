/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#090d16',
        surface: '#121824',
        'surface-container': '#1a2333',
        'surface-container-high': '#243047',
        'surface-container-lowest': '#05070c',
        primary: '#00f2fe',
        secondary: '#ff9f1c',
        'on-surface': '#f3f4f6',
        'on-surface-variant': '#94a3b8',
        error: '#ff4d4d',
        warning: '#ffad26',
      },
      fontFamily: {
        display: ['Outfit', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
