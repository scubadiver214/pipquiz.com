using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612160000, "Anonymous helpfulness ratings for Pip's game hints")]
public sealed class HintFeedback : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE hint_feedback (
            id uuid PRIMARY KEY,
            activity text NOT NULL,
            surface text NOT NULL,
            clue text NOT NULL,
            helpful boolean NOT NULL,
            created_at timestamptz NOT NULL DEFAULT now()
        );
        CREATE INDEX hint_feedback_created ON hint_feedback(created_at);
        """);

    public override void Down() => Delete.Table("hint_feedback");
}
