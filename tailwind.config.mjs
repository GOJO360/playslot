export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#090E15",
        midnight: "#101B2D",
        graphite: "#1C2938",
        volt: "#C6F432",
        "court-blue": "#38BDF8",
        glacier: "#F4F6F8",
        titanium: "#94A3B8",
        "emerald-g": "#34D399",
        "amber-g": "#FBBF24",
        "crimson-g": "#F87171",
        // Legacy aliases kept for full backwards compatibility across existing routes
        navy: "#101B2D",
        ocean: "#19283E",
        lime: "#C6F432",
        "soft-lime": "#EAF7CD",
        ice: "#F4F6F8",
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
