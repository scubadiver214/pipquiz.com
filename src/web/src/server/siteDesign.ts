// Set once per web service. An unset value keeps the switchable comparison site.
export function siteDesign() {
  const mode = process.env.PIPQUIZ_SITE_DESIGN;
  if (mode === "nori" || mode === "classic") return mode;
  if (!mode || mode === "compare") return "compare";
  throw new Error("PIPQUIZ_SITE_DESIGN must be classic, nori or compare.");
}
