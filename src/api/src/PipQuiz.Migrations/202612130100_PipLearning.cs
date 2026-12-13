using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612130100, "Per-child Pip permissions and bounded learning history.")]
public sealed class PipLearning : Migration
{
    public override void Up() => Execute.Sql("""
        ALTER TABLE pip_preferences
            ADD COLUMN preset text NOT NULL DEFAULT 'custom' CHECK (preset IN ('quiet','coach','friendly','custom')),
            ADD COLUMN educational_hints boolean NOT NULL DEFAULT true,
            ADD COLUMN instructional_animations boolean NOT NULL DEFAULT true,
            ADD COLUMN friendly_check_ins boolean NOT NULL DEFAULT false,
            ADD COLUMN break_reminders boolean NOT NULL DEFAULT true,
            ADD COLUMN sound boolean NOT NULL DEFAULT false,
            ADD COLUMN narration boolean NOT NULL DEFAULT false,
            ADD COLUMN microphone boolean NOT NULL DEFAULT false,
            ADD COLUMN free_text boolean NOT NULL DEFAULT false,
            ADD COLUMN ai_conversations boolean NOT NULL DEFAULT false,
            ADD COLUMN retention_days int NOT NULL DEFAULT 30 CHECK (retention_days IN (7,30,90)),
            ADD CONSTRAINT pip_text_permissions CHECK (free_text OR (NOT microphone AND NOT ai_conversations));
        -- Preserve existing households' frequency and opt-outs.
        ALTER TABLE pip_preferences ALTER COLUMN preset SET DEFAULT 'coach',
            ALTER COLUMN frequency SET DEFAULT 'low';

        CREATE TABLE pip_assistance (
            session_id uuid NOT NULL REFERENCES sessions ON DELETE CASCADE,
            item_id text NOT NULL,
            kind text NOT NULL CHECK (kind IN ('clue','visual')),
            created_at timestamptz NOT NULL,
            offered_at timestamptz,
            accepted_at timestamptz,
            declined_at timestamptz,
            solved_at timestamptz,
            PRIMARY KEY (session_id, item_id, kind),
            CHECK (solved_at IS NULL OR accepted_at IS NOT NULL)
        );
        CREATE INDEX ix_pip_assistance_created ON pip_assistance(created_at);
        """);

    public override void Down() => Execute.Sql("""
        DROP TABLE pip_assistance;
        ALTER TABLE pip_preferences ALTER COLUMN frequency SET DEFAULT 'normal',
            DROP CONSTRAINT pip_text_permissions,
            DROP COLUMN preset, DROP COLUMN educational_hints, DROP COLUMN instructional_animations,
            DROP COLUMN friendly_check_ins, DROP COLUMN break_reminders, DROP COLUMN sound,
            DROP COLUMN narration, DROP COLUMN microphone, DROP COLUMN free_text,
            DROP COLUMN ai_conversations, DROP COLUMN retention_days;
        """);
}
