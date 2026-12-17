"use client";

import Link from "next/link";
import { useState } from "react";
import Icon from "@/components/Icon";
import { catalog, filterGames, type Activity } from "./discovery";
import GameArt from "./GameArt";
import styles from "./catalog.module.css";

export default function Catalog({ start, activities }: { start: string; activities?: Activity[] }) {
  const [category, select] = useState("All");
  const [query, search] = useState("");
  const items = catalog(activities);
  const filtered = filterGames(items, category, query);
  const groups = ["All", ...new Set(items.map(item => item.category))];
  return (
    <section id="activities" aria-labelledby="activity-grid" className={styles.catalog} data-hub={!!activities}>
      <div className={activities ? undefined : "n-wrap"}>
        <div className={styles.toolbar}>
          <h2 className="n-title" id="activity-grid">{activities ? "All activities" : "Explore the games"}</h2>
          <input className="n-field" type="search" aria-label="Search games by title or skill" placeholder="Search games or skills"
            value={query} onChange={event => search(event.target.value)} />
        </div>
        <div role="group" aria-label="Filter by skill" className="n-tabs">
          {groups.map(group => (
            <button type="button" key={group} aria-pressed={category === group} onClick={() => select(group)}>{group}</button>
          ))}
        </div>
        <p role="status" className="n-message">
          {filtered.length ? `${filtered.length} ${filtered.length === 1 ? "game" : "games"}` : "No games found."}
          {!activities && !!filtered.length && " · Times are estimates for one turn."}
        </p>
        {!filtered.length && !!items.length && (
          <button type="button" className="n-action" onClick={() => { select("All"); search(""); }}>Clear filters</button>
        )}
        <ul className={styles.grid}>
          {filtered.map(({ id, title, skill, duration, ages, progress, href }) => (
            <li key={id}>
              <Link href={start === "/hub" ? href : start} data-activity={id} data-pip-point={activities ? "activity" : undefined} prefetch={false}>
                <span className={styles.art}><GameArt id={id} /></span>
                <span className={styles.copy}>
                  <strong>{title}</strong>
                  <span>{skill}</span>
                  {progress ? (
                    <span>{progress.bestStars} {progress.bestStars === 1 ? "star" : "stars"} · {progress.levelsCleared} {progress.levelsCleared === 1 ? "level" : "levels"} cleared</span>
                  ) : <span>{[ages && "Ages " + ages, duration].filter(Boolean).join(" · ")}</span>}
                  <b>{start === "/hub" ? "Choose a level" : start === "/register" ? "Get started" : start === "/account" ? "Go to account" : "Choose a player"} <Icon name="arrowRight" size={13} /></b>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
