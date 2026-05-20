import type { Config } from "tailwindcss";

const config: Config = {
  // Restrict to TS/TSX so we never crawl viral_shorts/ python files.
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          50:  "#f5f5f7",
          100: "#e6e6ec",
          400: "#8b8b9a",
          700: "#2a2a32",
          800: "#1a1a20",
          900: "#0e0e12",
          950: "#07070a",
        },
        accent: {
          DEFAULT: "#facc15", // warm yellow that matches the kinetic captions
          dark:    "#eab308",
        },
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
