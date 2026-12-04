/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#7041A6",
          lavender: "#E9DDF8",
          cream: "#FAF8F5",
          gold: "#E7BD72",
          ink: "#24212A",
          emerald: "#36A77A",
          amber: "#E9A23B",
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 12px 40px -16px rgba(112, 65, 166, 0.28)",
      },
    },
  },
  plugins: [],
};
