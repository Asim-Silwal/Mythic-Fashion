import { defineTheme } from "@astryxdesign/core/theme";

/** Astryx in the shop's own colours. Every value points at a token in globals.css, so there is one palette to change. */
export const shopTheme = defineTheme({
  name: "mythic",
  tokens: {
    "--color-accent": "var(--brand)", "--color-on-accent": "var(--on-brand)", "--color-text-accent": "var(--brand-ink)",
    "--color-text-primary": "var(--ink)", "--color-text-secondary": "var(--soft)",
    "--color-background-body": "var(--paper)", "--color-background-surface": "var(--card)", "--color-background-card": "var(--card)", "--color-background-muted": "var(--sunken)",
    "--color-border": "var(--line)", "--color-border-emphasized": "var(--soft)",
    "--color-success": "var(--viz-profit)", "--color-warning": "var(--viz-ads)",
    "--color-background-popover": "var(--card)", "--color-overlay-hover": "var(--sunken)", "--color-overlay-pressed": "var(--line)",
    "--color-neutral": "var(--sunken)", "--color-track": "var(--sunken)",
    "--font-family-body": "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    "--radius-element": "0.75rem", "--radius-container": "1rem",
    "--size-element-lg": "2.75rem",
  },
});
