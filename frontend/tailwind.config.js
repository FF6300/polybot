/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#07111f",
        panel: "rgba(11, 22, 39, 0.78)",
        line: "rgba(148, 163, 184, 0.16)",
        violet: "#8b5cf6",
        cyan: "#22d3ee",
        success: "#22c55e",
        danger: "#ef4444"
      },
      boxShadow: {
        glow: "0 0 34px rgba(34, 211, 238, 0.12)"
      }
    }
  },
  plugins: []
};
