using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612230000, "Enable sound and Pip narration for new player profiles")]
public sealed class PipTeachingDefaults : Migration
{
    public override void Up() => Execute.Sql("""
        ALTER TABLE children ALTER COLUMN sound_on SET DEFAULT true;
        ALTER TABLE pip_preferences
            ALTER COLUMN sound SET DEFAULT true,
            ALTER COLUMN narration SET DEFAULT true;
        """);

    public override void Down() => Execute.Sql("""
        ALTER TABLE children ALTER COLUMN sound_on SET DEFAULT false;
        ALTER TABLE pip_preferences
            ALTER COLUMN sound SET DEFAULT false,
            ALTER COLUMN narration SET DEFAULT false;
        """);
}
