using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612120200, "Earned badges and avatar parts per child.")]
public sealed class Unlocks : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE unlocks (
            child_id uuid NOT NULL REFERENCES children ON DELETE CASCADE,
            kind text NOT NULL CHECK (kind IN ('badge','cosmetic')),
            code text NOT NULL,
            granted_at timestamptz NOT NULL,
            PRIMARY KEY(child_id, kind, code)
        );
        -- Existing Focus players can equip the parts they have already earned.
        INSERT INTO unlocks
        SELECT child_id, 'cosmetic', code, max(last_cleared_at) FROM progress
        CROSS JOIN (VALUES ('hat-captain',3), ('cape-blue',9), ('sticker-star',15), ('glasses-star',21)) AS parts(code,cost)
        GROUP BY child_id, code, cost HAVING sum(best_stars) >= cost;
        INSERT INTO unlocks
        SELECT child_id, 'badge','practice-10',max(last_cleared_at) FROM progress
        GROUP BY child_id HAVING sum(clears) >= 10;
        """);

    public override void Down() => Delete.Table("unlocks");
}
