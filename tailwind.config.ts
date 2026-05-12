import type { Config } from "tailwindcss";
import forms from "@tailwindcss/forms";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17202a",
        muted: "#667085",
        line: "#d6dce5",
        panel: "#f7f9fc",
        brand: "#2f6f73",
        warn: "#a96012",
        danger: "#b42318",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(23, 32, 42, 0.08)",
      },
    },
  },
  plugins: [forms],
};

export default config;
