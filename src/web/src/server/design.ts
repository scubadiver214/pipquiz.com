import { cookies } from "next/headers";

export async function isNori() {
  return (await cookies()).get("pq_design")?.value === "nori";
}
