using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612130200, "Parent reports, activity samples and durable weekly mail.")]
public sealed class Reports : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE report_samples (
            session_id uuid NOT NULL REFERENCES sessions ON DELETE CASCADE,
            id uuid NOT NULL,
            at timestamptz NOT NULL,
            kind text NOT NULL CHECK(kind IN ('pulse','pause','return','exit','encourage','suggest')),
            seconds int NOT NULL CHECK(seconds BETWEEN 0 AND 30),
            active int NOT NULL CHECK(active BETWEEN 0 AND seconds),
            PRIMARY KEY(session_id,id)
        );
        CREATE INDEX report_samples_time ON report_samples(at);
        CREATE INDEX report_samples_session_time ON report_samples(session_id,at);
        CREATE TABLE report_settings (
            household_id uuid PRIMARY KEY REFERENCES households ON DELETE CASCADE,
            enabled boolean NOT NULL,
            separate boolean NOT NULL,
            zone text NOT NULL,
            weekday int NOT NULL CHECK(weekday BETWEEN 0 AND 6),
            minute int NOT NULL CHECK(minute BETWEEN 0 AND 1439),
            revision uuid NOT NULL,
            unsubscribe uuid NOT NULL UNIQUE,
            next_at timestamptz
        );
        CREATE INDEX report_due ON report_settings(next_at) WHERE enabled;
        CREATE TABLE report_children (
            household_id uuid NOT NULL REFERENCES report_settings ON DELETE CASCADE,
            child_id uuid NOT NULL REFERENCES children ON DELETE CASCADE,
            PRIMARY KEY(household_id,child_id)
        );
        CREATE TABLE report_mail (
            id uuid PRIMARY KEY,
            household_id uuid NOT NULL REFERENCES report_settings ON DELETE CASCADE,
            revision uuid NOT NULL,
            child_id uuid REFERENCES children ON DELETE CASCADE,
            end_day date NOT NULL,
            test boolean NOT NULL,
            state text NOT NULL CHECK(state IN ('pending','sending','sent','canceled','failed','unknown')),
            attempts int NOT NULL DEFAULT 0,
            due timestamptz NOT NULL,
            updated timestamptz NOT NULL
        );
        CREATE UNIQUE INDEX report_once ON report_mail(household_id,child_id,end_day)
            NULLS NOT DISTINCT WHERE NOT test AND state <> 'canceled';
        CREATE INDEX report_mail_pending ON report_mail(due) WHERE state='pending';

        -- Live daily and weekly summaries prevent a deleted help record from surviving in a cached report.
        -- Week boundaries follow the requested local end date, including across daylight saving transitions.
        CREATE FUNCTION report_activity(p_household uuid, p_ids uuid[], p_zone text, p_low timestamptz,
            p_first timestamptz, p_high timestamptz, p_now timestamptz)
        RETURNS TABLE(session uuid, activity text, level int, at timestamptz, kind text, value int,
            extra int, occurrences int, local_day date, week_start date) LANGUAGE sql STABLE AS $report$
            WITH owned AS (
                SELECT c.id, p.enabled AND p.persist_history AS history,
                    p_now - p.retention_days * interval '24 hours' AS cutoff
                FROM children c LEFT JOIN pip_preferences p ON p.child_id=c.id
                WHERE c.household_id=p_household AND c.id=ANY(p_ids)
            ), plays AS (
                SELECT s.*, o.history, o.cutoff FROM sessions s JOIN owned o ON o.id=s.child_id
                WHERE s.started_at < p_high AND (s.completed_at IS NULL OR s.completed_at >= p_low)
                    AND s.activity_id <> 'sample'
            ), turns AS (
                SELECT a.session_id, a.created_at, a.kind, a.correct, a.client_seq, (a.result->>'stars')::int AS stars,
                    count(*) FILTER(WHERE a.correct) OVER(PARTITION BY a.session_id ORDER BY a.client_seq
                        ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS item
                FROM attempts a JOIN plays s ON s.id=a.session_id
            ), facts AS (
                SELECT s.id AS session, s.activity_id AS activity, s.level, s.started_at AS at,
                    CASE WHEN status='active' AND expires_at<=p_now THEN 'expired' ELSE 'start' END AS kind,
                    0 AS value, 0 AS extra FROM plays s
                UNION ALL
                SELECT s.id,s.activity_id,s.level,t.created_at,
                    CASE WHEN t.kind='hint' THEN 'hint' WHEN t.correct THEN 'correct' ELSE 'miss' END,
                    (count(*) FILTER(WHERE t.kind='attempt') OVER w)::int,
                    (count(*) FILTER(WHERE t.kind='hint') OVER w)::int
                FROM plays s JOIN turns t ON t.session_id=s.id
                WINDOW w AS (PARTITION BY s.id,t.item ORDER BY t.client_seq)
                UNION ALL
                SELECT s.id,s.activity_id,s.level,s.completed_at,'complete',coalesce(best.stars,0),0
                FROM plays s LEFT JOIN (SELECT session_id,max(stars) AS stars FROM turns GROUP BY session_id) best
                    ON best.session_id=s.id WHERE s.completed_at IS NOT NULL
                UNION ALL
                SELECT s.id,s.activity_id,s.level,r.at,r.kind,r.seconds,r.active
                FROM plays s JOIN report_samples r ON r.session_id=s.id
                WHERE r.at > p_now - interval '90 days'
                    AND (r.kind NOT IN ('suggest','encourage') OR (s.history AND r.at>s.cutoff))
                UNION ALL
                SELECT s.id,s.activity_id,s.level,a.accepted_at,a.kind,0,0
                FROM plays s JOIN pip_assistance a ON a.session_id=s.id
                WHERE s.history AND a.created_at>s.cutoff AND a.accepted_at IS NOT NULL
                UNION ALL
                SELECT s.id,s.activity_id,s.level,min(a.solved_at),'assisted',0,0
                FROM plays s JOIN pip_assistance a ON a.session_id=s.id
                WHERE s.history AND a.created_at>s.cutoff AND a.solved_at IS NOT NULL
                GROUP BY s.id,s.activity_id,s.level,a.item_id
                UNION ALL
                SELECT '00000000-0000-0000-0000-000000000000'::uuid,'pattern-lab',tier+1,finished_at,'pattern',0,0
                FROM pattern_finishes f JOIN owned o ON f.child_id=o.id
            ), dated AS (
                SELECT f.*, (f.at AT TIME ZONE p_zone)::date AS local_day,
                    date_bin('7 days', f.at AT TIME ZONE p_zone, p_high AT TIME ZONE p_zone)::date AS week_start
                FROM facts f WHERE f.at>=p_low AND f.at<p_high
            )
            SELECT d.session,d.activity,d.level,max(d.at),d.kind,sum(d.value)::int,
                CASE WHEN d.kind='correct' THEN count(*) FILTER(WHERE d.extra=0)::int ELSE sum(d.extra)::int END,
                count(*)::int,d.local_day,d.week_start
            FROM dated d
            GROUP BY d.session,d.activity,d.level,d.kind,d.local_day,d.week_start
            UNION ALL
            SELECT NULL::uuid,'',0,max(d.at),'week',
                count(*) FILTER(WHERE d.kind IN ('correct','pattern'))::int,
                count(*) FILTER(WHERE d.kind='hint')::int,count(DISTINCT d.local_day)::int,
                NULL::date,d.week_start
            FROM dated d WHERE d.at>=p_first GROUP BY d.week_start
        $report$;
        """);

    public override void Down() => Execute.Sql("""
        DROP FUNCTION report_activity(uuid,uuid[],text,timestamptz,timestamptz,timestamptz,timestamptz);
        DROP TABLE report_mail, report_children, report_settings, report_samples;
        """);
}
