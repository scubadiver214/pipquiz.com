"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import PencilKid, { starter, type Appearance } from "./PencilKid";
import { StudioProgress } from "../progress/Rewards";
import styles from "../progress/progress.module.css";
type Studio = {
  current: Appearance | null;
  partsCatalog: {
    parts: Record<keyof Appearance, string[]>;
    costs: Record<string, number>;
    studioOnly: string[];
  };
  stars: number;
  tracks: string[];
  studioUnlocked: boolean;
  studioStars: number;
  cosmetics: string[];
};
const colors: Record<string, string> = {
  "#FFD23F": "Yellow",
  "#3DB7FF": "Sky",
  "#F15F25": "Orange",
  "#6754E9": "Purple",
};
const partNames: Record<string, string> = {
  smile: "Smile", wink: "Wink", freckles: "Freckles", surprised: "Surprised",
  tiger: "Tiger stripes", blush: "Rosy cheeks",
};
function StudioForm({ studio, childId }: { studio: Studio; childId: string }) {
  const { parts, costs, studioOnly: exclusive } = studio.partsCatalog;
  const [look, setLook] = useState({ ...starter, ...studio.current });
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/avatar", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...look, childId }),
      });
      setMessage(res.ok ? "Your avatar is saved." : ((await res.json()).title ?? "Please try again."));
    } catch {
      setMessage("Could not save. Try again.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className={styles.card}>
      <div className={styles.preview}>
        <PencilKid look={look} size={160} />
      </div>
      <div className={styles.avatarControls}>
        <StudioProgress stars={studio.stars} tracks={studio.tracks} threshold={studio.studioStars} />
        {(Object.keys(parts) as (keyof Appearance)[]).map((key) => (
          <fieldset key={key} disabled={saving}>
            <legend>{key === "paint" ? "Face paint" : key[0].toUpperCase() + key.slice(1)}</legend>
            <div className={styles.parts}>
              {parts[key].map((code) => {
                const studioOnly = exclusive.includes(code);
                const locked = studioOnly && !studio.studioUnlocked;
                const cost = costs[code];
                const earned = studio.cosmetics.includes(code) || studio.stars >= cost;
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={look[key] === code}
                    disabled={locked || Boolean(cost && !earned)}
                    style={
                      colors[code]
                        ? { background: code, color: code === "#6754E9" ? "white" : "#16161F" }
                        : undefined
                    }
                    onClick={() => {
                      setLook({ ...look, [key]: code });
                      setMessage("");
                    }}
                  >
                    {partNames[code] ?? colors[code] ?? code.split("-").reverse().join(" ")}
                    {locked && <small>Studio</small>}
                    {cost && !earned && <small>{cost} stars</small>}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
        <div className={styles.row} data-pip-avoid>
          <button className={styles.primary} disabled={saving} onClick={() => void save()}>
            Save avatar
          </button>
          <Link href="/hub" prefetch={false}>
            Back to hub
          </Link>
        </div>
        <p role="status">{message}</p>
      </div>
    </section>
  );
}
export default function Editor({ childId }: { childId: string }) {
  const { data, error } = useQuery({
    queryKey: ["avatar", childId],
    staleTime: 0,
    gcTime: 0,
    queryFn: async (): Promise<Studio> => {
      const res = await fetch("/api/avatar?childId=" + childId, { cache: "no-store" });
      if (!res.ok) throw new Error();
      return res.json();
    },
  });
  return data ? (
    <StudioForm key={childId} studio={data} childId={childId} />
  ) : (
    <p>{error ? "Could not open your avatar." : "Opening your avatar…"}</p>
  );
}
