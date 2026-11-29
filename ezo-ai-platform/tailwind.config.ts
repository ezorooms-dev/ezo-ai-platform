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
          cream: "#FAF7F0",
          sand: "#F2ECE0",
          white: "#FFFFFF",
          border: "#E8E0D0",
          yellow: "#FFC107",
          yellowHover: "#F5B400",
          yellowSoft: "#FFF6D6",
          ink: "#111111",
          muted: "#5E5A52",
        },
      },
      borderRadius: {
        "3xl": "1.5rem",
        "4xl": "2rem",
      },
      boxShadow: {
        "crew-card": "0 8px 30px rgba(17, 17, 17, 0.05)",
        "crew-float": "0 16px 40px rgba(17, 17, 17, 0.09)",
        "ezo-glow": "0 8px 24px rgba(255, 193, 7, 0.28)",
      },
    },
  },
  plugins: [],
};

export default config;
