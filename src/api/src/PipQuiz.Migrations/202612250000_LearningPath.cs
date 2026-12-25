using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612250000, "Versioned learning path enrollments and acknowledged practice actions")]
public sealed class LearningPath : Migration
{
    public override void Up() => Execute.Sql("""
        ALTER TABLE children DROP CONSTRAINT children_age_band_check;
        ALTER TABLE children ADD CONSTRAINT children_age_band_check CHECK (age_band IN ('seedling','sprout','scout'));
        CREATE TABLE path_enrollments (
            id uuid PRIMARY KEY,
            active boolean NOT NULL DEFAULT true,
            child_id uuid NOT NULL REFERENCES children ON DELETE CASCADE,
            goal text NOT NULL,
            version integer NOT NULL,
            lessons text[] NOT NULL,
            seed integer NOT NULL,
            enrolled_at timestamptz NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX path_active_child ON path_enrollments(child_id) WHERE active;
        CREATE TABLE path_visits (
            id uuid PRIMARY KEY,
            run uuid NOT NULL REFERENCES path_enrollments ON DELETE CASCADE,
            kind text NOT NULL,
            turn integer NOT NULL,
            at timestamptz NOT NULL DEFAULT now()
        );
        CREATE TABLE path_actions (
            run uuid NOT NULL REFERENCES path_enrollments ON DELETE CASCADE,
            revision integer NOT NULL,
            action_id uuid NOT NULL,
            kind text NOT NULL,
            choice integer,
            target integer NOT NULL,
            turn integer NOT NULL,
            resolved boolean NOT NULL,
            at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY(run, revision),
            UNIQUE(run, action_id)
        );
        """);

    public override void Down()
    {
        Execute.Sql("ALTER TABLE children DROP CONSTRAINT children_age_band_check; ALTER TABLE children ADD CONSTRAINT children_age_band_check CHECK (age_band IN ('sprout','scout'))");
        Delete.Table("path_visits");
        Delete.Table("path_actions");
        Delete.Table("path_enrollments");
    }
}
