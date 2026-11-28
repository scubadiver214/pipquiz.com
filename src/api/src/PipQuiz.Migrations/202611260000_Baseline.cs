using FluentMigrator;

namespace PipQuiz.Migrations;

// FluentMigrator throws "No migrations found" for an assembly with none.
// This one creates nothing, so the runner works before the first table
// arrives and an empty scan stays an error.
[Migration(202611260000, "Baseline. No tables.")]
public sealed class Baseline : Migration
{
    public override void Up()
    {
    }

    public override void Down()
    {
    }
}
