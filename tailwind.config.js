/**
 * A semantic token colour (src/styles/tokens.css), from its `-rgb` channels so Tailwind's opacity
 * modifier (`ring-orange/40`) works: Tailwind v3 substitutes `<alpha-value>`.
 */
const token = (name) => `rgb(var(--${name}-rgb) / <alpha-value>)`;

/** A tone with a glyph/bar colour (`bg-green`) and a text colour (`text-green-text`). */
const tone = (name) => ({ DEFAULT: token(name), text: token(`${name}-text`) });

const tintNames = ["green", "orange", "red", "indigo", "gray", "waiting", "accent"];

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Report design system (VRI Determination Report reference PDF) — a deep navy + gold
        // pairing distinct from the app chrome's own `brand` blue below. Named `report-*` so the
        // two palettes can't be confused/interchanged by accident.
        report: {
          navy: {
            50: "#eef1f7",
            100: "#dce2ee",
            300: "#8b9ab8",
            600: "#2c3c5e",
            700: "#22314e",
            800: "#1a2744",
            900: "#0f1a30",
          },
          gold: {
            50: "#faf5ec",
            100: "#f3e6cc",
            300: "#dcb87e",
            500: "#c9a06a",
            600: "#b3894f",
            700: "#8f6c3d",
          },
          burgundy: {
            600: "#7a2e3a",
          },
        },
        // App chrome palette, adopted 2026-10-30 from the reference project
        // (cc-poc-frontend/packages/ui/src/tokens/tokens.css): "Clear Blue" accent (600 = the
        // reference's --accent-fill) running into its navy hero colour at 900. Same scale names as
        // before, so every existing `brand-*` class restyles without being touched.
        brand: {
          50: "#eef5ff",
          100: "#dbe9fd",
          200: "#b9d4fb",
          300: "#86b5f6",
          400: "#4b90ee",
          500: "#0b66e4",
          600: "#0a5ccf",
          700: "#084aa8",
          800: "#0b3d84",
          900: "#0b1b33",
        },
        // Reference "hero" band — the navy app header.
        navy: {
          DEFAULT: "#0b1b33",
          elevated: "#24395c",
          label: "#c3cee0",
          accent: "#9cc3ff",
        },
        // Hairline card edge (reference --card-edge).
        "card-edge": "#e6ebf2",

        // Readable greys (2026-11-23, enterprise review). Most screens use Tailwind's slate for
        // secondary text, and its 400 (#94a3b8) is only 2.6:1 on white, below WCAG AA. Each text
        // step moves darker so the lightest caption grey still reads at 4.5:1 or better on white
        // and on the #F8FAFC canvas: 400 4.8:1, 500 6.3:1, 600 8.6:1. 50–300 (fills and borders)
        // and 700–900 are Tailwind's own.
        slate: {
          400: "#64748b",
          500: "#536175",
          600: "#3e4b5e",
        },

        // Semantic tokens, ported 2026-11-02 from the reference project's Tailwind v4 theme
        // (cc-poc-frontend/packages/config/tailwind/theme.css). New UI uses these; the `brand`/
        // `navy`/`report` scales above stay for existing screens and the report documents.
        // red/green/orange/gray/indigo are objects, so Tailwind's own `red-50` etc. still exist
        // alongside `bg-red`/`text-red-text`.
        bg: {
          DEFAULT: token("bg"),
          grouped: token("bg-grouped"),
          elevated: token("bg-elevated"),
          "elevated-2": token("bg-elevated-2"),
        },
        fill: token("fill"),
        label: {
          DEFAULT: token("label"),
          secondary: token("label-secondary"),
          tertiary: token("label-tertiary"),
        },
        separator: token("separator"),
        "control-border": token("control-border"),
        accent: {
          DEFAULT: token("accent"),
          text: token("accent-text"),
          fill: token("accent-fill"),
          "fill-hover": token("accent-fill-hover"),
        },
        "on-accent": token("on-accent"),
        logo: { DEFAULT: token("logo"), deep: token("logo-deep") },
        green: tone("green"),
        orange: tone("orange"),
        red: tone("red"),
        indigo: tone("indigo"),
        gray: tone("gray"),
        waiting: tone("waiting"),
        spot: {
          coral: tone("spot-coral"),
          teal: tone("spot-teal"),
          plum: tone("spot-plum"),
        },
        tint: {
          ...Object.fromEntries(tintNames.map((n) => [n, token(`tint-${n}`)])),
          "spot-coral": token("tint-spot-coral"),
          "spot-teal": token("tint-spot-teal"),
          "spot-plum": token("tint-spot-plum"),
        },
        callout: Object.fromEntries(tintNames.map((n) => [n, token(`callout-${n}`)])),
        hero: {
          DEFAULT: token("hero"),
          elevated: token("hero-elevated"),
          label: token("hero-label"),
          "label-secondary": token("hero-label-secondary"),
          "accent-text": token("hero-accent-text"),
        },
      },
      // Reference type scale (desktop density). `text-body` is 14px.
      fontSize: {
        "large-title": [
          "1.875rem",
          { lineHeight: "2.25rem", fontWeight: "700", letterSpacing: "-0.02em" },
        ],
        "title-1": ["1.5rem", { lineHeight: "1.875rem", fontWeight: "700", letterSpacing: "-0.02em" }],
        "title-2": ["1.25rem", { lineHeight: "1.625rem", fontWeight: "600", letterSpacing: "-0.01em" }],
        "title-3": ["1.0625rem", { lineHeight: "1.375rem", fontWeight: "600" }],
        headline: ["0.875rem", { lineHeight: "1.25rem", fontWeight: "600" }],
        body: ["0.875rem", { lineHeight: "1.25rem" }],
        callout: ["0.8125rem", { lineHeight: "1.125rem" }],
        subheadline: ["0.8125rem", { lineHeight: "1.125rem" }],
        footnote: ["0.75rem", { lineHeight: "1rem" }],
        caption: ["0.6875rem", { lineHeight: "0.875rem", fontWeight: "500" }],
      },
      borderRadius: {
        control: "var(--r-control)",
        card: "var(--r-card)",
        sheet: "var(--r-sheet)",
      },
      minHeight: {
        target: "var(--target-min)",
      },
      minWidth: {
        target: "var(--target-min)",
      },
      transitionTimingFunction: {
        spring: "var(--motion-ease)",
      },
      keyframes: {
        "fade-in": { from: { opacity: "0" } },
        "pop-in": { from: { opacity: "0", transform: "scale(0.96)" } },
        "sheet-up": { from: { transform: "translateY(100%)" } },
        "slide-in-right": { from: { transform: "translateX(100%)" } },
        "slide-in-left": { from: { transform: "translateX(-100%)" } },
        "rise-in": { from: { opacity: "0", transform: "translateY(8px)" } },
      },
      animation: {
        "fade-in": "fade-in 200ms var(--motion-ease)",
        "pop-in": "pop-in 200ms var(--motion-ease)",
        "sheet-up": "sheet-up 300ms var(--motion-ease)",
        "slide-in-right": "slide-in-right 300ms var(--motion-ease)",
        "slide-in-left": "slide-in-left 300ms var(--motion-ease)",
        "rise-in": "rise-in 300ms var(--motion-ease) var(--stagger, 0ms) both",
      },
      boxShadow: {
        // Reference --elev-card / --elev-card-lift: a soft navy shadow instead of a grey one.
        card: "0 1px 3px rgba(11, 27, 51, 0.05), 0 8px 24px rgba(11, 27, 51, 0.07)",
        "card-lift": "0 2px 4px rgba(11, 27, 51, 0.06), 0 18px 40px rgba(11, 27, 51, 0.14)",
        float: "var(--elev-float)",
        raised: "var(--elev-raised)",
        focus: "var(--focus-ring)",
        // The 3px edge on a "Your turn" cell (inset, so the layout never moves).
        turn: "inset 3px 0 0 var(--accent)",
        "turn-other": "inset 3px 0 0 var(--waiting)",
        "turn-done": "inset 3px 0 0 var(--green)",
      },
      fontFamily: {
        // Cover Compass Go (2026-11-10, DESIGN.md): Hanken Grotesk for the interface, JetBrains Mono
        // for figures and references, both from Google Fonts (index.html). Inter stays as fallback.
        sans: [
          '"Hanken Grotesk"',
          "-apple-system",
          "BlinkMacSystemFont",
          "SF Pro Text",
          "Inter Variable",
          "Inter",
          "system-ui",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        // Serif used only for report "hero figures" (headline premium, prospective-insured name)
        // to match the reference PDF's mixed-typography cover — never used for body copy/UI chrome.
        display: [
          '"Hanken Grotesk"',
          "-apple-system",
          "BlinkMacSystemFont",
          "SF Pro Display",
          "Inter Variable",
          "Inter",
          "system-ui",
          "sans-serif",
        ],
        mono: ['"JetBrains Mono"', "ui-monospace", "SF Mono", "Menlo", "monospace"],
        serif: ["Georgia", "Cambria", "Times New Roman", "Times", "serif"],
      },
    },
  },
  plugins: [],
};
