import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        newsprint: {
          bg: "#F9F9F7",
          fg: "#111111",
          muted: "#E5E5E0",
          accent: "#CC0000",
        },
      },
      fontFamily: {
        serif: [
          "var(--font-serif)",
          "var(--font-serif-sc)",
          "'Songti SC'",
          "'Noto Serif CJK SC'",
          "'Source Han Serif SC'",
          "'Times New Roman'",
          "serif",
        ],
        body: [
          "var(--font-body)",
          "var(--font-sans-sc)",
          "'PingFang SC'",
          "'Noto Sans CJK SC'",
          "'Microsoft YaHei'",
          "Georgia",
          "sans-serif",
        ],
        sans: [
          "var(--font-sans)",
          "var(--font-sans-sc)",
          "'PingFang SC'",
          "'Noto Sans CJK SC'",
          "'Microsoft YaHei'",
          "'Helvetica Neue'",
          "sans-serif",
        ],
        mono: ["var(--font-mono)", "var(--font-sans-sc)", "'Courier New'", "monospace"],
      },
      animation: {
        "pulse-soft": "pulse-soft 2s ease-in-out infinite",
        "slide-down": "slide-down 0.3s ease-out",
        "slide-up": "slide-up 0.4s ease-out",
        "ticker-scroll": "ticker-scroll 45s linear infinite",
      },
      keyframes: {
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.4" },
        },
        "slide-down": {
          "0%": { transform: "translateY(-100%)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        "slide-up": {
          "0%": { transform: "translateY(100%)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        "ticker-scroll": {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
