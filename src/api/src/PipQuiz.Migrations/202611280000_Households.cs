using FluentMigrator;

namespace PipQuiz.Migrations;

// Slice 03: parent auth. The first real table.
// Column names match plan.md section 4. The `plan` check allows only `free`. Slice 15 is
// the one that lets a parent change `show_family_stars`. The unique constraint on `email`
// is the guard against a duplicate registration: the API does not look first, it inserts
// and turns the unique violation into a 409, so two requests cannot race past it.
[Migration(202611280000, "Households table for parent auth.")]
public sealed class Households : Migration
{
    public override void Up()
    {
        Create.Table("households")
            .WithColumn("id").AsGuid().NotNullable().PrimaryKey()
            .WithColumn("email").AsCustom("text").NotNullable().Unique()
            .WithColumn("password_hash").AsCustom("text").NotNullable()
            .WithColumn("display_name").AsCustom("text").NotNullable()
            .WithColumn("plan").AsCustom("text").NotNullable().WithDefaultValue("free")
            .WithColumn("show_family_stars").AsBoolean().NotNullable().WithDefaultValue(true)
            .WithColumn("consent_at").AsCustom("timestamptz").NotNullable()
            .WithColumn("created_at").AsCustom("timestamptz").NotNullable();

        Execute.Sql(
            "ALTER TABLE households ADD CONSTRAINT households_plan_check "
            + "CHECK (plan IN ('free'))");
    }

    public override void Down()
    {
        Delete.Table("households");
    }
}
