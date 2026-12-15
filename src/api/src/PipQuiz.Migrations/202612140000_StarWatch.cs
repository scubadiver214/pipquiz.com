using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612140000, "Per-child Star Watch permissions and independent check-ins")]
public sealed class StarWatch : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE watch_settings (
            child_id uuid PRIMARY KEY REFERENCES children ON DELETE CASCADE,
            authorized_at timestamptz,
            band text NOT NULL,
            zone text NOT NULL,
            device text NOT NULL
        );
        CREATE TABLE watch_runs (
            child_id uuid NOT NULL REFERENCES watch_settings ON DELETE CASCADE,
            id uuid NOT NULL,
            day date NOT NULL,
            issued_at timestamptz NOT NULL,
            form text NOT NULL CHECK (form IN ('A','B')),
            protocol text NOT NULL,
            scoring text NOT NULL,
            device text NOT NULL,
            input text NOT NULL,
            band text NOT NULL,
            reason text,
            counts int[],
            practice_hash bytea NOT NULL,
            receipt bytea,
            PRIMARY KEY (child_id, id),
            UNIQUE (child_id, day),
            CHECK (counts IS NULL OR (reason IS NULL AND cardinality(counts)=4
                   AND 0 <= ALL(counts) AND 10 >= ALL(counts)))
        );
        """);

    public override void Down()
    {
        Delete.Table("watch_runs");
        Delete.Table("watch_settings");
    }
}
