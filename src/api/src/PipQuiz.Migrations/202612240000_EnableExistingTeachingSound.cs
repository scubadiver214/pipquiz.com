using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612240000, "Turn on sound and Pip narration for existing player profiles")]
public sealed class EnableExistingTeachingSound : Migration
{
    public override void Up() => Execute.Sql("""
        ALTER TABLE children ALTER COLUMN sound_on SET DEFAULT true;
        ALTER TABLE pip_preferences
            ALTER COLUMN sound SET DEFAULT true,
            ALTER COLUMN narration SET DEFAULT true;
        UPDATE children SET sound_on = true WHERE sound_on = false;
        UPDATE pip_preferences SET sound = true WHERE sound = false;
        UPDATE pip_preferences SET narration = true WHERE narration = false;
        """);

    public override void Down() => Execute.Sql("""
        ALTER TABLE children ALTER COLUMN sound_on SET DEFAULT false;
        ALTER TABLE pip_preferences
            ALTER COLUMN sound SET DEFAULT false,
            ALTER COLUMN narration SET DEFAULT false;
        """);
}
