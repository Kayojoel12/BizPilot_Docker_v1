/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      boxShadow: { xs: "0 1px 2px 0 rgb(0 0 0 / 0.05)", "2xs": "0 1px rgb(0 0 0 / 0.05)" },
    },
  },
  plugins: [],
};