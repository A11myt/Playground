import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

// The CSS variables in globals.css hold bare RGB channels ("46 52 64"), so
// Tailwind can add the opacity modifier: `bg-snow-50/90` → rgb(... / 0.9).
// A plain `var(--x)` with a hex value would silently drop the `/90`.
const channel = (name: string) => `rgb(var(${name}) / <alpha-value>)`;

const config: Config = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  important: true,
  darkMode: "class",
  theme: {
    extend: {

      colors: {
        primary: {
          50: channel("--primary-50"),
          100: channel("--primary-100"),
          200: channel("--primary-200"),
          300: channel("--primary-300"),
          400: channel("--primary-400"),
          500: channel("--primary-500"),
          600: channel("--primary-600"),
          700: channel("--primary-700"),
          800: channel("--primary-800"),
        },
        blue: {
          50: channel("--blue-50"),
          100: channel("--blue-100"),
          200: channel("--blue-200"),
          300: channel("--blue-300"),
          400: channel("--blue-400"),
          500: channel("--blue-500"),
          600: channel("--blue-600"),
          700: channel("--blue-700"),
          800: channel("--blue-800"),
        },
        orange: {
          50: channel("--orange-50"),
          100: channel("--orange-100"),
          200: channel("--orange-200"),
          300: channel("--orange-300"),
          400: channel("--orange-400"),
          500: channel("--orange-500"),
          600: channel("--orange-600"),
          700: channel("--orange-700"),
          800: channel("--orange-800"),
        },
        light: {
          50: channel("--light-50"),
          100: channel("--light-100"),
          200: channel("--light-200"),
          300: channel("--light-300"),
          400: channel("--light-400"),
          500: channel("--light-500"),
          600: channel("--light-600"),
          700: channel("--light-700"),
          800: channel("--light-800"),
          900: channel("--light-900"),
          950: channel("--light-950"),
        },
        night: {
          50: channel("--night-50"),
          100: channel("--night-100"),
          200: channel("--night-200"),
          300: channel("--night-300"),
        },
        snow: {
          50: channel("--snow-50"),
          100: channel("--snow-100"),
          200: channel("--snow-200"),
          300: channel("--snow-300"),
        },
        frost: {
          50: channel("--frost-50"),
          100: channel("--frost-100"),
          200: channel("--frost-200"),
          300: channel("--frost-300"),
        },
        aurora: {
          50: channel("--aurora-50"),
          100: channel("--aurora-100"),
          200: channel("--aurora-200"),
          300: channel("--aurora-300"),
          400: channel("--aurora-400"),
          500: channel("--aurora-500"),
        },
        futureGreen: {
          50: channel("--futureGreen-50"),
          100: channel("--futureGreen-100"),
        },
        futureOrange: {
          50: channel("--futureOrange-50"),
          100: channel("--futureOrange-100"),
          500: channel("--futureOrange-500"),
          600: channel("--futureOrange-600"),
          700: channel("--futureOrange-700"),
        },
      },
      fontWeight: {
        hairline: "100",
        extralight: "200",
        light: "300",
        regular: "400",
        medium: "500",
        semibold: "600",
        bold: "700",
        extrabold: "800",
        black: "900",
      },
      fontSize: {
        sm: "0.8rem",
        base: "1rem",
        xl: "1.25rem",
        "2xl": "1.563rem",
        "3xl": "1.953rem",
        "4xl": "2.441rem",
        "5xl": "3.052rem",
      },
      fontFamily: {
        PassionOne: ["PassionOne", "monospace"],
        ThedusCondensed: ["ThedusCondensed", "monospace"],
        ThedusStencil: ["ThedusStencil", "monospace"],
        ThedusWide: ["ThedusWide", "monospace"],
        Hack: ["Hack", "monospace"],
        DMMono: ["DMMono", "monospace"],
        sans: ["Inter", "Helvetica", "Arial", "sans-serif"],
        inter: ["Inter", "sans-serif"],
      },
      gridTemplateColumns: {
        mycols: "65% 35%",
      },

      animation: {
        slideOut: "slideOut 0.5s forwards",
        slideIn: "slideIn 0.5s forwards",
      },
      keyframes: {
        slideOut: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(100%)" },
        },
        slideIn: {
          "0%": { transform: "translateX(100%)" },
          "100%": { transform: "translateX(0)" },
        },
      },
    },
  },
  plugins: [
    // `touch:` = phones/tablets without a hovering pointer, e.g. to show
    // "Wischen" instead of "Scrollen". `pointer-fine:` = mouse/trackpad.
    plugin(({ addVariant }) => {
      addVariant("touch", "@media (hover: none) and (pointer: coarse)");
      addVariant("pointer-fine", "@media (hover: hover) and (pointer: fine)");
    }),
    // plugin(function ({ addComponents }) {
    //   const newComponents = {
    //     '.vertical-rl': {
    //       writingMode: 'vertical-rl'
    //     },
    //
    //   }
    //   addComponents(newComponents)
    // }),
  ],
};
export default config;
