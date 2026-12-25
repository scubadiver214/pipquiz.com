import Link from "next/link";
import type { ReactNode } from "react";
import GameArt from "../catalog/GameArt";
import Icon from "../../components/Icon";
import PencilKid, { starter } from "../avatar/PencilKid";
import { Badges, StudioProgress } from "../progress/Rewards";
import type { getHub } from "./server";
import styles from "./today.module.css";

type Hub = NonNullable<Awaited<ReturnType<typeof getHub>>>;

export default function Today({ hub, offer, pathSetup, pathAction, children }: {
  hub: Hub;
  offer?: ReactNode;
  pathSetup?: ReactNode;
  pathAction?: ReactNode;
  children: ReactNode;
}) {
  const next = hub.plan.find((activity) => !activity.done);
  const complete = hub.plan.length > 0 && !next;
  return (
    <div className={styles.today}>
      <div className={styles.heading}>
        <h1 className="n-title">Today for {hub.child.displayName}</h1>
        <div className={styles.headingActions}>
          {pathAction}
          <Link href="/hub?choose=1" className="n-action" data-variant="secondary">
          <Icon name="doubleUser" /> Switch player
          </Link>
        </div>
      </div>
      {children}
      {pathSetup}
      {offer}
      <div className={styles.panels}>
        <section className={styles.games} aria-label="Today’s activities">
          {hub.plan.length === 0 ? (
            <p>There aren’t any activities for this age band yet.</p>
          ) : (
            <>
              <p>{complete
                ? "Today is done. You can play again or pick a favorite below."
                : "Pick a game to start. You can stop after any level."}</p>
              <ul className={styles.plan}>
                {hub.plan.map((activity) => (
                  <li key={activity.activityId}>
                    <Link
                      className={styles.launch}
                      href={activity.href}
                      prefetch={false}
                      data-pip-point={activity.done ? undefined : "activity"}
                      data-next={activity === next}
                    >
                      <span className={styles.symbol}>
                        {activity.done ? <Icon name="checkCircle" size={28} /> : (
                          <GameArt id={activity.activityId} />
                        )}
                      </span>
                      <span>
                        <strong>{activity.title}</strong>
                        {activity.done ? "Done today · Play again" : "Play activity"}
                      </span>
                      <Icon name="arrowRight" />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        <section className={styles.progress} aria-label="Your progress">
          <div className={styles.studio}>
            <PencilKid look={hub.avatar ?? starter} size={96} />
            <h2>Avatar Studio</h2>
          </div>
          <StudioProgress
            stars={hub.totalStars}
            threshold={hub.studioStars}
            tracks={hub.activities.filter(a => a.levelsCleared).map(a => a.activityId)}
          />
          <Badges badges={hub.badges} />
          <div className={styles.shortcuts}>
            <Link href="/avatar" prefetch={false}>Dress your avatar</Link>
            <Link href="/scoreboard" prefetch={false}><Icon name="star" /> Family stars</Link>
          </div>
        </section>
      </div>
    </div>
  );
}
