using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612130000, "Pattern Lab checkpoints and distinct puzzle finishes")]
public sealed class PatternLab : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE pattern_lab (
            child_id uuid PRIMARY KEY REFERENCES children ON DELETE CASCADE,
            revision integer NOT NULL,
            checkpoint jsonb NOT NULL
        );
        CREATE TABLE pattern_finishes (
            child_id uuid NOT NULL REFERENCES children ON DELETE CASCADE,
            tier integer NOT NULL CHECK(tier BETWEEN 0 AND 3),
            seed integer NOT NULL CHECK(seed > 0),
            result jsonb NOT NULL,
            finished_at timestamptz NOT NULL,
            PRIMARY KEY (child_id, tier, seed)
        );
        """);

    public override void Down()
    {
        Execute.Sql("DELETE FROM unlocks WHERE kind='badge' AND code IN ('lab-first','lab-turn','lab-explorer','lab-builder','lab-master')");
        Delete.Table("pattern_finishes");
        Delete.Table("pattern_lab");
    }
}
