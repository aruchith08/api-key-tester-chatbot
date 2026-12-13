/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#111312",
        "dual-background": "#081210",
        surface: "#151817",
        "surface-hover": "#1d2321",
        "nav-surface": "#101413",
        "popover-surface": "#151b18",
        border: "#343c39",
        "border-subtle": "#293831",
        accent: "#58e6a9",
        "accent-border": "#45896a",
        "accent-surface": "#14352a",
        amber: "#e8bc5d",
        "muted-text": "#a2aba6",
        "primary-text": "#f2f4f1",
      },
      fontFamily: {
        editorial: ["'Bodoni Moda'", "'Instrument Serif'", "Georgia", "serif"],
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "'Segoe UI'", "Roboto", "sans-serif"],
      },
      boxShadow: {
        'soft-glow': '0 0 30px -10px rgba(255, 255, 255, 0.05)',
        'modal': '0 20px 50px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.07)',
      }
    },
  },
  plugins: [],
}
