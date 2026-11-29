import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ezo: {
          yellow: "#FFC107",
          yellowHover: "#FFB300",
          black: "#0A0A0A",
          card: "#141414",
          border: "#262626",
          muted: "#A3A3A3",
        },
      },
      borderRadius: {
        "3xl": "1.5rem",
        "4xl": "2rem",
      },
      boxShadow: {
        "ezo-card": "0 8px 30px rgba(0, 0, 0, 0.24)",
        "ezo-glow": "0 0 0 1px rgba(255, 193, 7, 0.25), 0 10px 30px rgba(255, 193, 7, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
