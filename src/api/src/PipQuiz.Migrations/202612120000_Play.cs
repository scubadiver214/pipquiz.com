using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612120000, "Play sessions, idempotent attempts and best stars.")]
public sealed class Play : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE sessions (
            id uuid PRIMARY KEY, child_id uuid NOT NULL REFERENCES children ON DELETE CASCADE,
            activity_id text NOT NULL, age_band text NOT NULL, level int NOT NULL,
            item_index int NOT NULL DEFAULT 0, node_id text, item_shown_at timestamptz NOT NULL,
            status text NOT NULL CHECK (status IN ('active', 'completed')),
            misses int NOT NULL DEFAULT 0, hints int NOT NULL DEFAULT 0,
            started_at timestamptz NOT NULL, completed_at timestamptz, expires_at timestamptz NOT NULL
        );
        CREATE INDEX ix_sessions_child ON sessions(child_id);
        CREATE UNIQUE INDEX ux_sessions_active ON sessions(child_id, activity_id, level) WHERE status = 'active';

        CREATE TABLE attempts (
            id uuid PRIMARY KEY, session_id uuid NOT NULL REFERENCES sessions ON DELETE CASCADE,
            client_seq int NOT NULL, kind text NOT NULL CHECK (kind IN ('attempt','hint')),
            response jsonb NOT NULL, correct bool NOT NULL, result jsonb NOT NULL,
            created_at timestamptz NOT NULL, UNIQUE(session_id, client_seq)
        );
        CREATE TABLE progress (
            child_id uuid NOT NULL REFERENCES children ON DELETE CASCADE,
            activity_id text NOT NULL, level int NOT NULL, best_stars int NOT NULL CHECK (best_stars BETWEEN 0 AND 3),
            clears int NOT NULL, first_cleared_at timestamptz NOT NULL, last_cleared_at timestamptz NOT NULL,
            PRIMARY KEY(child_id, activity_id, level)
        );
        """);

    public override void Down() => Execute.Sql("DROP TABLE attempts, progress, sessions");
}
