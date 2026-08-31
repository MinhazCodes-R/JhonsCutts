import type { Config } from "tailwindcss";

/**
 * Replace your existing tailwind.config.ts with this.
 * It maps every CSS variable from globals.css to a Tailwind utility,
 * so you can write `bg-card`, `text-fg-muted`, `border-border`,
 * `bg-accent`, etc. — and they auto-switch with the [data-theme] attribute.
 */
export default {
  content: [
    "./src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg:             "var(--bg)",
        card:           "var(--card)",
        "secondary-bg": "var(--secondary-bg)",
        muted:          "var(--muted)",
        "input-bg":     "var(--input-bg)",

        fg: {
          DEFAULT:        "var(--fg)",
          muted:          "var(--fg-muted)",
          "on-primary":   "var(--fg-on-primary)",
        },

        border: "var(--border)",
        ring:   "var(--ring)",

        accent: {
          DEFAULT: "var(--accent)",
          2:       "var(--accent-2)",
          on:      "var(--accent-on)",
        },

        destructive: "var(--destructive)",
        success:     "var(--success)",
      },
      fontFamily: {
        sans: "var(--font-sans)",
        mono: "var(--font-mono)",
      },
      borderRadius: {
        DEFAULT: "12px",
        lg:      "14px",
        xl:      "16px",
        "2xl":   "20px",
      },
    },
  },
  plugins: [],
} satisfies Config;
