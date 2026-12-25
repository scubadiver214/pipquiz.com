using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612250100, "Parent support threads, ordered history and delivery queue")]
public sealed class Support : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE support_threads (
            id uuid PRIMARY KEY, reference bigint GENERATED ALWAYS AS IDENTITY (START WITH 10000) UNIQUE,
            owner uuid NOT NULL REFERENCES households ON DELETE CASCADE,
            subject text NOT NULL, type text NOT NULL, topic text NOT NULL,
            status text NOT NULL CHECK(status IN ('awaiting_support','in_progress','awaiting_parent','resolved')),
            activity timestamptz NOT NULL DEFAULT now(), resolved timestamptz,
            assignee uuid REFERENCES households ON DELETE SET NULL, version bigint NOT NULL DEFAULT 1,
            CHECK ((status='resolved')=(resolved IS NOT NULL))
        );
        CREATE INDEX support_active ON support_threads(owner,activity DESC,id) WHERE resolved IS NULL;
        CREATE INDEX support_archive ON support_threads(owner,resolved DESC,id) WHERE resolved IS NOT NULL;
        CREATE TABLE support_history (
            thread uuid REFERENCES support_threads ON DELETE CASCADE, seq bigint NOT NULL,
            actor uuid REFERENCES households ON DELETE SET NULL, staff boolean NOT NULL,
            kind text NOT NULL, body text NOT NULL, at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY(thread,seq)
        );
        CREATE TABLE support_reads (
            thread uuid REFERENCES support_threads ON DELETE CASCADE, reader uuid REFERENCES households ON DELETE CASCADE,
            seq bigint NOT NULL, staff_view boolean NOT NULL, PRIMARY KEY(thread,reader,staff_view)
        );
        CREATE TABLE support_commands (
            actor uuid REFERENCES households ON DELETE CASCADE, key uuid NOT NULL, payload text NOT NULL,
            thread uuid NOT NULL REFERENCES support_threads ON DELETE CASCADE, version bigint NOT NULL,
            PRIMARY KEY(actor,key)
        );
        CREATE TABLE support_notes (
            id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, thread uuid NOT NULL REFERENCES support_threads ON DELETE CASCADE,
            author uuid REFERENCES households ON DELETE SET NULL, body text NOT NULL, at timestamptz NOT NULL DEFAULT now()
        );
        CREATE TABLE support_mail (
            id uuid PRIMARY KEY, thread uuid NOT NULL REFERENCES support_threads ON DELETE CASCADE,
            staff_recipient boolean NOT NULL, state text NOT NULL DEFAULT 'pending', attempts int NOT NULL DEFAULT 0,
            due timestamptz NOT NULL DEFAULT now(), route_hash text UNIQUE
        );
        CREATE INDEX support_due ON support_mail(due) WHERE state='pending';
        CREATE TABLE support_mail_routes (
            route_hash text PRIMARY KEY, thread uuid NOT NULL REFERENCES support_threads ON DELETE CASCADE
        );
        CREATE TABLE support_review (
            id uuid PRIMARY KEY, thread uuid NOT NULL REFERENCES support_threads ON DELETE CASCADE,
            message_id text NOT NULL, sender text NOT NULL, body text NOT NULL, reviewed boolean NOT NULL DEFAULT false,
            UNIQUE(thread,message_id)
        );
        """);
    public override void Down() => Execute.Sql("DROP TABLE support_review,support_mail_routes,support_mail,support_notes,support_commands,support_reads,support_history,support_threads");
}
