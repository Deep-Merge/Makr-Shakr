/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#050608",
          900: "#0a0c11",
          850: "#0e1117",
          800: "#12151d",
          750: "#171b24",
          700: "#1d222d",
          600: "#2a303d",
          500: "#3c4352",
          400: "#5d6575",
          300: "#8c93a3",
          200: "#bcc1cc",
          100: "#e8e6e1",
        },
        // Champagne gold — warm, desaturated, reads as luxury rather than "warning yellow"
        gold: {
          50: "#fbf6ec",
          200: "#f1e1bd",
          300: "#e6c88e",
          400: "#d8b26a",
          500: "#b98f48",
          600: "#8f6b31",
        },
        ok: "#5fd3a5",
        warn: "#e8b65a",
        bad: "#ef7f7f",
        info: "#7fb2f0",
        violet: "#b3a1f2",
      },
      fontFamily: {
        sans: ["'Inter Variable'", "Inter", "ui-sans-serif", "system-ui", "Segoe UI", "sans-serif"],
        display: ["'Manrope Variable'", "Manrope", "Inter", "ui-sans-serif", "sans-serif"],
        serif: ["'Cormorant Garamond'", "Georgia", "serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "Consolas", "monospace"],
      },
      transitionTimingFunction: {
        lux: "cubic-bezier(0.22, 1, 0.36, 1)",
        spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
      },
      transitionDuration: { 400: "400ms", 600: "600ms", 900: "900ms" },
      boxShadow: {
        card: "0 1px 0 0 rgba(255,255,255,0.035) inset, 0 24px 48px -24px rgba(0,0,0,0.75)",
        lift: "0 1px 0 0 rgba(255,255,255,0.05) inset, 0 30px 60px -28px rgba(0,0,0,0.85), 0 0 0 1px rgba(216,178,106,0.10)",
        glow: "0 0 0 1px rgba(216,178,106,0.30), 0 10px 32px -10px rgba(216,178,106,0.45)",
      },
      keyframes: {
        shimmer: { "0%": { backgroundPosition: "-500px 0" }, "100%": { backgroundPosition: "500px 0" } },
        breathe: { "0%,100%": { opacity: "1", transform: "scale(1)" }, "50%": { opacity: ".35", transform: "scale(2.2)" } },
      },
      animation: {
        shimmer: "shimmer 1.8s cubic-bezier(0.4,0,0.2,1) infinite",
        // keyframes live in index.css; the delay var lets the shell stagger cards
        rise: "rise .28s cubic-bezier(0.22,1,0.36,1) var(--stagger, 0ms) backwards",
        breathe: "breathe 2.6s cubic-bezier(0.4,0,0.6,1) infinite",
      },
    },
  },
  plugins: [],
};
