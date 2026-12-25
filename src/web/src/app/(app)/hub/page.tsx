import PencilKid, { starter } from "@/features/avatar/PencilKid";
import Bookmark from "@/features/learning-path/Bookmark";
import { stops } from "@/features/learning-path/model";
import PathMap from "@/features/learning-path/Map";
import { pathEnabled, getPath } from "@/features/learning-path/server";
import { getSession } from "@/features/auth/session";
import { Suspense } from "react";
import Catalog from "@/features/catalog/Catalog";
import Today from "@/features/hub/Today";
import { getPlayer } from "@/features/star-watch/server";
import VisitOffer from "@/features/star-watch/VisitOffer";
import BonusSection from "@/features/bonus/BonusSection";
import Link from "next/link";
import { getChildren } from "@/features/children/server";
import PlayAs from "@/features/children/PlayAs";
import { getHub, HubUnavailable } from "@/features/hub/server";
import styles from "@/features/hub/hub.module.css";

type Props = { searchParams: Promise<{ choose?: string; skipWatch?: string }> };

export default async function HubPage(props: Props) {
  return (
    <Suspense fallback={<p className="n-message" role="status">Loading your games…</p>}>
      <Hub {...props} />
    </Suspense>
  );
}

async function Hub({ searchParams }: Props) {
  const choose = (await searchParams).choose === "1";
  let hub;
  try {
    hub = choose ? null : await getHub();
  } catch (error) {
    // Let redirects and unexpected errors reach the existing Next.js boundaries.
    if (!(error instanceof HubUnavailable)) throw error;
    return (
      <div className="n-card">
        <h1 className="n-title">Your games couldn’t load</h1>
        <p className="n-message" role="alert">Check your connection and try again.</p>
        <form action="/hub"><button className="n-action">Try again</button></form>
      </div>
    );
  }
  if (!hub) {
    const profiles = (await getChildren())?.children ?? [];
    return (
      <section className={styles.hub}>
        <h1>Who’s playing today?</h1>
        {profiles.length ? (
          <ul className={styles.players}>
            {profiles.map((child) => <li key={child.id}><PlayAs child={child} /></li>)}
          </ul>
        ) : (
          <p className={styles.intro}>
            Add a child in Account to start saving stars.
          </p>
        )}
        <Link className={styles.switch} href="/account#children">Manage children</Link>
        {!choose && <BonusSection />}
      </section>
    );
  }

  const session = await getSession();
  const eligible = session?.emailVerified && pathEnabled(session.id);
  const reviewUrl = "/account/learning-path?child=" + hub.child.id;
  const path = eligible ? await getPath(hub.child.id) : null;
  const offer = (await searchParams).skipWatch ? null : await getPlayer(hub.child.id);
  if (path) return <div className={styles.hub}><h1>{hub.child.displayName}’s path</h1>
    <PencilKid look={hub.avatar ?? starter} size={72}/><section className="n-card"><h2>Look twice with Pip</h2><p>{stops[path.lessons[Math.min(path.lessons.length-1,Math.floor(path.turn/5))]]} · {path.turn === path.lessons.length*5 ? 5 : path.turn%5} of 5 turns done</p>
        <PathMap lessons={path.lessons} turn={path.turn}/>{session?.childMode ? <Bookmark child={hub.child.id} path={path}/> : <Link className="n-action" href={reviewUrl}>Open {hub.child.displayName}’s saved path</Link>}</section>

    <Link href="/hub?choose=1">Switch player</Link>
    {offer?.available && <VisitOffer id={offer.id} first={offer.first}/>}
    <details><summary>All Games</summary><Catalog start="/hub" activities={hub.activities}/><BonusSection/></details></div>;
  return (
    <Today hub={hub} pathSetup={eligible && <section className="n-card">
      <h2>Start a learning path</h2>
      <p>Play five short lessons with Pip. Your place is saved after each turn, even if you come back another day.</p>
      <Link className="n-action" href={reviewUrl}>Set up with a grown-up</Link>
    </section>} offer={offer?.available && <VisitOffer id={offer.id} first={offer.first} />}>
      <Catalog start="/hub" activities={hub.activities} />
      <BonusSection />
    </Today>
  );
}
