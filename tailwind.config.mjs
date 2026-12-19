export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#101B2D",
        ocean: "#19283E",
        lime: "#BCEB52",
        "soft-lime": "#EAF7CD",
        ice: "#F6F8FC",
        "slate-aa": "#475569",
        "emerald-aa": "#15803D",
        "amber-aa": "#B45309",
        crimson: "#DC2626",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "system-ui", "sans-serif"],
      },
    },
  },
};
