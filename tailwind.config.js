/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./web/index.html", "./web/app.js", "./web/casemix.js"],
  theme: {
    extend: {
      colors: {
        bg: "#eef2f5",
        surface: "#ffffff",
        "surface-2": "#f6f9fb",
        ink: "#0e1b26",
        "ink-soft": "#2c3b49",
        muted: "#61707e",
        line: "#dbe3ea",
        "line-soft": "#e8eef3",
        brand: "#0e7490",
        "brand-deep": "#0b5566",
        "brand-wash": "#e6f4f7",
        xgb: "#0e7490",
        ridge: "#b45309",
        knn: "#5b6b7b",
        low: "#0e9f6e",
        "low-wash": "#e6f8f0",
        normal: "#2563eb",
        "normal-wash": "#e8effd",
        high: "#dc2626",
        "high-wash": "#fdeaea",
      },
      boxShadow: {
        card: "0 1px 2px rgba(16, 24, 40, 0.05), 0 14px 30px -18px rgba(16, 24, 40, 0.28)",
      },
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};