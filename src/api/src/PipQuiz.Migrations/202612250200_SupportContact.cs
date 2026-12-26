using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612250200, "Support conversations from public contact")]
public sealed class SupportContact : Migration
{
    public override void Up() => Execute.Sql("""
        ALTER TABLE support_threads ALTER COLUMN owner DROP NOT NULL;
        ALTER TABLE support_threads ADD COLUMN contact_email text;
        ALTER TABLE support_threads ADD COLUMN contact_name text;
        ALTER TABLE support_mail ADD COLUMN copy_original boolean NOT NULL DEFAULT false;
        ALTER TABLE support_mail ADD COLUMN message_seq bigint;
        ALTER TABLE support_mail_routes ADD COLUMN staff_sender boolean NOT NULL DEFAULT true;
        ALTER TABLE support_review ADD COLUMN staff_sender boolean NOT NULL DEFAULT true;
        CREATE TABLE support_contact_requests (
            key uuid PRIMARY KEY, payload text NOT NULL,
            thread uuid NOT NULL REFERENCES support_threads ON DELETE CASCADE
        );
        """);
    public override void Down() => Execute.Sql("""
        DROP TABLE support_contact_requests;
        DELETE FROM support_threads WHERE owner IS NULL;
        ALTER TABLE support_threads ALTER COLUMN owner SET NOT NULL;
        ALTER TABLE support_threads DROP COLUMN contact_email, DROP COLUMN contact_name;
        ALTER TABLE support_mail DROP COLUMN copy_original, DROP COLUMN message_seq;
        ALTER TABLE support_mail_routes DROP COLUMN staff_sender;
        ALTER TABLE support_review DROP COLUMN staff_sender;
        """);
}
