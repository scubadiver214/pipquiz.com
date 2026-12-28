using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612270000, "Staff can pin unresolved support threads")]
public sealed class SupportPin : Migration
{
    public override void Up() => Execute.Sql("""
        ALTER TABLE support_threads ADD COLUMN pinned boolean NOT NULL DEFAULT false;
        CREATE INDEX support_staff_pin ON support_threads(pinned DESC, activity DESC, id) WHERE resolved IS NULL;
        """);
    public override void Down() => Execute.Sql("""
        DROP INDEX support_staff_pin;
        ALTER TABLE support_threads DROP COLUMN pinned;
        """);
}
