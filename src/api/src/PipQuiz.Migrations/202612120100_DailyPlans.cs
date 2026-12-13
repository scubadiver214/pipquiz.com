using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612120100, "Daily activity plans per child and UTC date.")]
public sealed class DailyPlans : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE daily_plans (
            child_id uuid NOT NULL REFERENCES children ON DELETE CASCADE,
            plan_date date NOT NULL,
            activity_ids text[] NOT NULL CHECK (cardinality(activity_ids) BETWEEN 1 AND 2),
            completed boolean NOT NULL DEFAULT false,
            PRIMARY KEY (child_id, plan_date)
        );
        """);

    public override void Down() => Delete.Table("daily_plans");
}
