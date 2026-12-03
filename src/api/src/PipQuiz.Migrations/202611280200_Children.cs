using FluentMigrator;

namespace PipQuiz.Migrations;

// Slice 04: child profiles.
//   - children.household_id: NOT NULL, FK to households(id) ON DELETE CASCADE, so deleting
//     a parent account removes every child row in the same transaction.
//   - age_band: check constraint accepting only 'sprout' and 'scout'. A bad write is
//     rejected by the database, not just by the endpoint; a logic slip stays caught.
//   - calm_mode, sound_on: default false. Sound is off until the parent turns it on.
//   - clear_streak: default 0. Slice 16's reward granter is the only writer in later
//     slices; this slice reads it (indirectly, through list responses that omit it) but
//     the column exists from day one so that writer does not run a migration of its own.
//   - avatar: nullable jsonb. Slice 16 fills it; slice 04 never returns it.
//   - created_at: used to order the children list in the API (creation order, then id as
//     a tiebreaker). No clock skew worry: created_at is set from TimeProvider.
//   - Index on household_id so the list, count-for-max-six, and the ownership checks
//     stay a bounded fast path.
[Migration(202611280200, "Children: profiles owned by a household.")]
public sealed class Children : Migration
{
    public override void Up()
    {
        Create.Table("children")
            .WithColumn("id").AsGuid().NotNullable().PrimaryKey()
            .WithColumn("household_id").AsGuid().NotNullable()
            .WithColumn("display_name").AsCustom("text").NotNullable()
            .WithColumn("age_band").AsCustom("text").NotNullable()
            .WithColumn("calm_mode").AsBoolean().NotNullable().WithDefaultValue(false)
            .WithColumn("sound_on").AsBoolean().NotNullable().WithDefaultValue(false)
            .WithColumn("clear_streak").AsInt32().NotNullable().WithDefaultValue(0)
            .WithColumn("avatar").AsCustom("jsonb").Nullable()
            .WithColumn("created_at").AsCustom("timestamptz").NotNullable();

        Execute.Sql(
            "ALTER TABLE children ADD CONSTRAINT children_age_band_check "
            + "CHECK (age_band IN ('sprout', 'scout'))");

        Create.ForeignKey("fk_children_household")
            .FromTable("children").ForeignColumn("household_id")
            .ToTable("households").PrimaryColumn("id")
            .OnDelete(System.Data.Rule.Cascade);

        Create.Index("ix_children_household_id")
            .OnTable("children").OnColumn("household_id");
    }

    public override void Down()
    {
        Delete.Table("children");
    }
}
