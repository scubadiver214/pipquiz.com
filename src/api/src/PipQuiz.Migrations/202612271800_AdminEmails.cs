using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612271800, "Admin emails for hint review and the support queue")]
public sealed class AdminEmails : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE admin_emails (
            email text PRIMARY KEY,
            created_at timestamptz NOT NULL DEFAULT now()
        );
        INSERT INTO admin_emails(email) VALUES
            ('mattmozer@gmail.com'),
            ('jesfdavis@gmail.com')
        ON CONFLICT (email) DO NOTHING;
        """);
    public override void Down() => Execute.Sql("DROP TABLE admin_emails");
}
