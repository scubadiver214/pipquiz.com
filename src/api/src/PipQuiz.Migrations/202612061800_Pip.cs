using FluentMigrator;

namespace PipQuiz.Migrations;

// Slice 23: Pip preferences, transcripts, and celebration events.
//   - One preference row per child. Deleting the child removes it.
//   - At most one open conversation per child (partial unique index).
//   - Messages cascade from the conversation, and the conversation cascades from the child.
//   - Events are written only by IPipEventSink. The browser can read and consume them.
[Migration(202612061800, "Pip: preferences, conversations, messages, and events.")]
public sealed class Pip : Migration
{
    public override void Up()
    {
        Create.Table("pip_preferences")
            .WithColumn("child_id").AsGuid().NotNullable().PrimaryKey()
            .WithColumn("enabled").AsBoolean().NotNullable().WithDefaultValue(true)
            .WithColumn("random_appearances").AsBoolean().NotNullable().WithDefaultValue(true)
            .WithColumn("game_recommendations").AsBoolean().NotNullable().WithDefaultValue(true)
            .WithColumn("achievement_celebrations").AsBoolean().NotNullable().WithDefaultValue(true)
            .WithColumn("persist_history").AsBoolean().NotNullable().WithDefaultValue(true)
            .WithColumn("animations").AsCustom("text").NotNullable().WithDefaultValue("full")
            .WithColumn("frequency").AsCustom("text").NotNullable().WithDefaultValue("normal")
            .WithColumn("dismissed_until").AsCustom("timestamptz").Nullable()
            .WithColumn("recent_starter_ids").AsCustom("text[]").NotNullable()
            .WithColumn("updated_at").AsCustom("timestamptz").NotNullable();

        Execute.Sql("ALTER TABLE pip_preferences ALTER COLUMN recent_starter_ids SET DEFAULT '{}'");

        Execute.Sql(
            "ALTER TABLE pip_preferences ADD CONSTRAINT pip_preferences_animations_check "
            + "CHECK (animations IN ('full', 'reduced'))");
        Execute.Sql(
            "ALTER TABLE pip_preferences ADD CONSTRAINT pip_preferences_frequency_check "
            + "CHECK (frequency IN ('low', 'normal', 'high'))");

        Create.ForeignKey("fk_pip_preferences_child")
            .FromTable("pip_preferences").ForeignColumn("child_id")
            .ToTable("children").PrimaryColumn("id")
            .OnDelete(System.Data.Rule.Cascade);

        Create.Table("pip_conversations")
            .WithColumn("id").AsGuid().NotNullable().PrimaryKey()
            .WithColumn("child_id").AsGuid().NotNullable()
            .WithColumn("trigger").AsCustom("text").NotNullable()
            .WithColumn("status").AsCustom("text").NotNullable()
            .WithColumn("started_at").AsCustom("timestamptz").NotNullable()
            .WithColumn("ended_at").AsCustom("timestamptz").Nullable();

        Execute.Sql(
            "ALTER TABLE pip_conversations ADD CONSTRAINT pip_conversations_trigger_check "
            + "CHECK (trigger IN ('return', 'manual', 'idle', 'recommendation', 'celebrate', 'milestone'))");
        Execute.Sql(
            "ALTER TABLE pip_conversations ADD CONSTRAINT pip_conversations_status_check "
            + "CHECK (status IN ('open', 'ended', 'dismissed'))");

        Create.ForeignKey("fk_pip_conversations_child")
            .FromTable("pip_conversations").ForeignColumn("child_id")
            .ToTable("children").PrimaryColumn("id")
            .OnDelete(System.Data.Rule.Cascade);

        Execute.Sql(
            "CREATE INDEX ix_pip_conversations_child_started "
            + "ON pip_conversations (child_id, started_at DESC)");
        Execute.Sql(
            "CREATE UNIQUE INDEX ux_pip_conversations_one_open "
            + "ON pip_conversations (child_id) WHERE status = 'open'");

        Create.Table("pip_messages")
            .WithColumn("id").AsGuid().NotNullable().PrimaryKey()
            .WithColumn("conversation_id").AsGuid().NotNullable()
            .WithColumn("sender").AsCustom("text").NotNullable()
            .WithColumn("body").AsCustom("text").NotNullable()
            .WithColumn("created_at").AsCustom("timestamptz").NotNullable();

        Execute.Sql(
            "ALTER TABLE pip_messages ADD CONSTRAINT pip_messages_sender_check "
            + "CHECK (sender IN ('pip', 'child'))");

        Create.ForeignKey("fk_pip_messages_conversation")
            .FromTable("pip_messages").ForeignColumn("conversation_id")
            .ToTable("pip_conversations").PrimaryColumn("id")
            .OnDelete(System.Data.Rule.Cascade);

        Execute.Sql(
            "CREATE INDEX ix_pip_messages_conversation_created "
            + "ON pip_messages (conversation_id, created_at)");

        Create.Table("pip_events")
            .WithColumn("id").AsGuid().NotNullable().PrimaryKey()
            .WithColumn("child_id").AsGuid().NotNullable()
            .WithColumn("kind").AsCustom("text").NotNullable()
            .WithColumn("activity_id").AsCustom("text").Nullable()
            .WithColumn("created_at").AsCustom("timestamptz").NotNullable()
            .WithColumn("consumed_at").AsCustom("timestamptz").Nullable();

        Execute.Sql(
            "ALTER TABLE pip_events ADD CONSTRAINT pip_events_kind_check "
            + "CHECK (kind IN ('game_completed', 'high_score', 'achievement', 'milestone'))");

        Create.ForeignKey("fk_pip_events_child")
            .FromTable("pip_events").ForeignColumn("child_id")
            .ToTable("children").PrimaryColumn("id")
            .OnDelete(System.Data.Rule.Cascade);

        Execute.Sql(
            "CREATE INDEX ix_pip_events_child_consumed ON pip_events (child_id, consumed_at)");
    }

    public override void Down()
    {
        Delete.Table("pip_messages");
        Delete.Table("pip_conversations");
        Delete.Table("pip_events");
        Delete.Table("pip_preferences");
    }
}
