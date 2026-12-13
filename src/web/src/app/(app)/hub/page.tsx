import BonusSection from "@/features/bonus/BonusSection";
import PencilKid,{starter} from "@/features/avatar/PencilKid";
import {StudioProgress,Badges} from "@/features/progress/Rewards";
import progress from "@/features/progress/progress.module.css";
import Link from "next/link";
import Icon from "@/components/Icon";
import { getHub } from "@/features/hub/server";
import styles from "@/features/hub/hub.module.css";

export default async function HubPage() {
  const hub = await getHub();
  if (!hub) {
    return (
      <section className={styles.hub}>
        <h1>Who’s playing today?</h1>
        <p className={styles.intro}>
          Add a child in Account and choose Play as to save stars. You can also try a bonus game below.
        </p>
        <Link className={styles.switch} href="/account">Choose a player</Link>
        <BonusSection />
      </section>
    );
  }

  const complete = hub.plan.length > 0 && hub.plan.every(activity => activity.done);
  return (
    <div className={styles.hub}>
      <div className={styles.heading}>
        <h1>Today for {hub.child.displayName}{complete && <span>Today is done.</span>}</h1>
        <Link className={styles.switch} href="/account"><Icon name="doubleUser" /> Switch player</Link>
      </div>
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
