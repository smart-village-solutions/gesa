/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        "hvl_dark_blue": "#0465a3",
        "hvl_light_blue": "#00a1d0",
        "hvl_green": "#bacc13",
      }
    },
  },
  plugins: [],
}