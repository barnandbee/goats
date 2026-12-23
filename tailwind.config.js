/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ground: '#141614', panel: '#1f221f', line: '#343934', ink: '#f2f3ed', mute: '#abb1a6', deep: '#101210',
        kit: 'rgb(var(--kit) / <alpha-value>)', // the club's kit colour, set in App.jsx
      },
      fontFamily: { sans: ['Archivo', 'Helvetica Neue', 'Arial', 'sans-serif'] },
    },
  },
  plugins: [],
}
