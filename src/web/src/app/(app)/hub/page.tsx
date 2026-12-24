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

  const offer = (await searchParams).skipWatch ? null : await getPlayer(hub.child.id);
  return (
    <Today hub={hub} offer={offer?.available && <VisitOffer id={offer.id} first={offer.first} />}>
      <Catalog start="/hub" activities={hub.activities} />
      <BonusSection />
    </Today>
  );
}
