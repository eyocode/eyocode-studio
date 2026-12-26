// apps/web/tailwind.config.ts
import type { Config } from "tailwindcss";

const config: Config = {
  // Tailwind v4 typing: use "class" (not ["class"])
  darkMode: "class",

  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],

  theme: {
    extend: {},
  },

  // You’re using Tailwind v4 CSS-first plugins via @plugin in globals.css,
  // so plugins can stay empty here.
  plugins: [],
};

export default config;
