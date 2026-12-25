import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Be Vietnam Pro", "system-ui", "sans-serif"],
        display: ["Lora", "Georgia", "serif"],
        condensed: ["Oswald", "Be Vietnam Pro", "system-ui", "sans-serif"],
      },
      colors: {
        ink: {
          950: "#06080f",
          900: "#0a0e18",
          850: "#0e1320",
          800: "#131a2a",
          700: "#1b2436",
          600: "#263147",
          500: "#37445e",
        },
        lacquer: {
          300: "#fda4af",
          400: "#fb7185",
          500: "#f43f5e",
          600: "#e11d48",
          700: "#be123c",
          800: "#9f1239",
          900: "#7f1d1d",
        },
        gold: {
          100: "#fef3c7",
          200: "#fde68a",
          300: "#fcd34d",
          400: "#f5c451",
          500: "#eab308",
          600: "#ca8a04",
          700: "#a16207",
        },
        jade: {
          200: "#99f6e4",
          300: "#5eead4",
          400: "#2dd4bf",
          500: "#14b8a6",
          600: "#0d9488",
          700: "#0f766e",
        },
        rice: "#f4ecd8",
      },
      boxShadow: {
        "glow-gold": "0 0 30px rgba(245,196,81,0.25), 0 0 80px rgba(245,196,81,0.08)",
        "glow-red": "0 0 30px rgba(225,29,72,0.3), 0 0 80px rgba(225,29,72,0.1)",
        "glow-jade": "0 0 30px rgba(45,212,191,0.25)",
        panel: "0 24px 60px -20px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.05)",
      },
      backgroundImage: {
        "radial-gold": "radial-gradient(circle at center, rgba(245,196,81,0.18), transparent 65%)",
        "radial-red": "radial-gradient(circle at center, rgba(225,29,72,0.2), transparent 65%)",
        "radial-jade": "radial-gradient(circle at center, rgba(45,212,191,0.16), transparent 65%)",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        float: {
          "0%,100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
        "pulse-slow": {
          "0%,100%": { opacity: "0.55" },
          "50%": { opacity: "1" },
        },
        "rise-in": {
          "0%": { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "scan": {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(400%)" },
        },
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        "spin-slow": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        shake: {
          "0%, 100%": { transform: "translate(0, 0)" },
          "20%": { transform: "translate(-5px, 3px)" },
          "40%": { transform: "translate(6px, -2px)" },
          "60%": { transform: "translate(-4px, -3px)" },
          "80%": { transform: "translate(4px, 2px)" },
        },
      },
      animation: {
        shimmer: "shimmer 3s linear infinite",
        float: "float 6s ease-in-out infinite",
        "pulse-slow": "pulse-slow 4s ease-in-out infinite",
        "rise-in": "rise-in 0.5s ease-out both",
        scan: "scan 5s linear infinite",
        marquee: "marquee 70s linear infinite",
        "spin-slow": "spin-slow 40s linear infinite",
        shake: "shake 0.45s ease-in-out",
      },
    },
  },
  plugins: [],
} satisfies Config;
