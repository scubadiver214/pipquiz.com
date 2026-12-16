import { cookies } from "next/headers";
import { siteDesign } from "./siteDesign";

export async function isNori() {
  // Resolve at request time so one standalone build can serve either site.
  const jar = await cookies();
  const mode = siteDesign();
  return mode === "compare" ? jar.get("pq_design")?.value !== "classic" : mode === "nori";
}
