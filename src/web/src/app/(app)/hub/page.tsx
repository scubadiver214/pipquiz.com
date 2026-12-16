import { Suspense } from "react";
import Catalog from "@/features/catalog/Catalog";
import { isNori } from "@/server/design";
import Today from "@/features/hub/Today";
import { getPlayer } from "@/features/star-watch/server";
import VisitOffer from "@/features/star-watch/VisitOffer";
import BonusSection from "@/features/bonus/BonusSection";
import PencilKid,{starter} from "@/features/avatar/PencilKid";
import {StudioProgress,Badges} from "@/features/progress/Rewards";
import progress from "@/features/progress/progress.module.css";
import Link from "next/link";
import Icon from "@/components/Icon";
import { getChildren } from "@/features/children/server";
import PlayAs from "@/features/children/PlayAs";
import { getHub, HubUnavailable } from "@/features/hub/server";
import styles from "@/features/hub/hub.module.css";

type Props = { searchParams: Promise<{ choose?: string; skipWatch?: string }> };

export default async function HubPage(props: Props) {
  if (!(await isNori())) return <Hub {...props} nori={false} />;
  return (
    <Suspense fallback={<p className="n-message" role="status">Loading your games…</p>}>
      <Hub {...props} nori />
    </Suspense>
  );
}

async function Hub({ searchParams, nori }: Props & { nori: boolean }) {
  const choose = (await searchParams).choose === "1";
  let hub;
  try {
    hub = choose ? null : await getHub();
  } catch (error) {
    // Let redirects and unexpected errors reach the existing Next.js boundaries.
    if (!nori || !(error instanceof HubUnavailable)) throw error;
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
            Add a child in Account to save stars. You can also try a bonus game below.
          </p>
        )}
        <Link className={styles.switch} href="/account">Manage profiles</Link>
        <BonusSection />
      </section>
    );
  }

  const offer = (await searchParams).skipWatch ? null : await getPlayer(hub.child.id);
  if (nori) {
    return (
      <Today hub={hub} offer={offer?.available && <VisitOffer id={offer.id} first={offer.first} />}>
        <Catalog start="/hub" activities={hub.activities} />
        <BonusSection />
      </Today>
    );
  }
  const complete = hub.plan.length > 0 && hub.plan.every(activity => activity.done);
  return (
    <div className={styles.hub}>
      <div className={styles.heading}>
        <h1>Today for {hub.child.displayName}{complete && <span>Today is done.</span>}</h1>
        <Link className={styles.switch} href="/hub?choose=1"><Icon name="doubleUser" /> Switch player</Link>
      </div>
      {offer?.available && <VisitOffer id={offer.id} first={offer.first} />}
      <p className={styles.intro}>{complete
        ? "Nice work! Come back tomorrow for another pair, or pick a favorite below."
        : "Pick either game to start, or choose from All activities below. You can stop after any level."}</p>
      {hub.plan.length === 0 ? (
        <p className={styles.empty}>There aren’t any activities for this age band yet.</p>
      ) : (
        <ul className={styles.plan} aria-label="Today’s activities">
          {hub.plan.map(activity => (
            <li key={activity.activityId}>
              <Link data-pip-point={activity.done ? undefined : "activity"} className={styles.planCard} href={activity.href} prefetch={false}>
                <span className={styles.symbol}><Icon name={activity.done ? "checkCircle" : "bricks"} size={32} /></span>
                <span className={styles.planText}>
                  <strong>{activity.title}</strong>
                  <span>{activity.done ? "Done today · Play again" : "Play activity"}</span>
                </span>
                <Icon name="arrowRight" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <section className={progress.hero} aria-label="Your progress">
        <PencilKid look={hub.avatar ?? starter}/>
        <div>
          <StudioProgress stars={hub.totalStars} threshold={hub.studioStars}
            tracks={hub.activities.filter(a=>a.levelsCleared).map(a=>a.activityId)}/>
          <Badges badges={hub.badges}/>
          <div className={progress.row}>
            <Link href="/avatar" prefetch={false}>Dress your avatar</Link>
            <Link href="/scoreboard" prefetch={false}>Family stars</Link>
          </div>
        </div>
      </section>
      {hub.activities.length > 0 && (
        <section aria-labelledby="activity-grid">
          <h2 id="activity-grid">All activities</h2>
          <ul className={styles.grid}>
            {hub.activities.map(activity => (
              <li key={activity.activityId}>
                <Link href={`/play/${encodeURIComponent(activity.activityId)}`} data-pip-point="activity" className={styles.activityCard} prefetch={false}>
                  <strong>{activity.title}</strong>
                  <span><Icon name="star" /> {activity.bestStars} {activity.bestStars === 1 ? "star" : "stars"}
                    {" · "}{activity.levelsCleared} {activity.levelsCleared === 1 ? "level" : "levels"} cleared</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <BonusSection />
    </div>
  );
}
