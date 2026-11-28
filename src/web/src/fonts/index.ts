import { Quicksand } from "next/font/google";
import localFont from "next/font/local";

// Live theme headings are Quicksand 700. The variable file covers that axis.
export const quicksand = Quicksand({
  weight: "variable",
  subsets: ["latin"],
  variable: "--font-quicksand",
  display: "swap",
});

export const walsheim = localFont({
  src: [
    { path: "./walsheim/GTWalsheimPro-Regular.woff2", weight: "400", style: "normal" },
    { path: "./walsheim/GTWalsheimPro-Medium.woff2", weight: "500", style: "normal" },
    { path: "./walsheim/GTWalsheimPro-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-walsheim",
  display: "swap",
  fallback: ["system-ui", "Helvetica", "Arial", "sans-serif"],
});

// Icon fonts map glyphs to private-use code points, so a fallback face would draw boxes.
export const flaticon = localFont({
  src: "../../public/brand/theme/icons/flaticon.woff2",
  variable: "--font-flaticon",
  display: "block",
  adjustFontFallback: false,
  fallback: [],
});

export const caseicon = localFont({
  src: "../../public/brand/theme/icons/caseicon.woff2",
  variable: "--font-caseicon",
  display: "block",
  adjustFontFallback: false,
  fallback: [],
});

export const fontVariables = [quicksand, walsheim, flaticon, caseicon]
  .map((font) => font.variable)
  .join(" ");
