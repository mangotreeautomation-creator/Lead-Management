import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: 'class',
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        theme: {
          bg: "#f3f4f9",
          card: "#ffffff",
          border: "#eef0f6",
          sidebar: "#ffffff",
          text: {
            primary: "#1e1e2d",
            secondary: "#64748b",
            muted: "#94a3b8",
          },
          purple: {
            50: "#f5f3ff",
            100: "#ede9fe",
            200: "#ddd6fe",
            300: "#c4b5fd",
            400: "#a78bfa",
            500: "#8b5cf6",
            600: "#7c3aed",
            700: "#6d28d9",
          },
        },
      },
      boxShadow: {
        "theme-card": "0 2px 12px 0 rgba(100, 116, 139, 0.06), 0 1px 3px 0 rgba(100, 116, 139, 0.04)",
        "theme-hover": "0 8px 24px -2px rgba(100, 116, 139, 0.12), 0 2px 6px -1px rgba(100, 116, 139, 0.05)",
        "theme-pill": "0 2px 8px 0 rgba(108, 92, 231, 0.25)",
      },
      borderRadius: {
        "2xl": "16px",
        "3xl": "20px",
        "4xl": "24px",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
