using FluentMigrator;

namespace PipQuiz.Migrations;

// Password recovery.
//   - password_resets: one live token per household. token_hash is SHA-256 hex. The
//     token itself is never stored. A new request deletes the previous token.
//   - recovery_submissions: the addresses one caller tried in the last minute. The
//     fourth different address pauses that caller.
//   - recovery_pauses: paused_until is when that caller may try again. The row is
//     locked with FOR UPDATE so two requests cannot both see "three" and both send.
[Migration(202612060000, "Password recovery: reset tokens and a per-caller pause.")]
public sealed class PasswordRecovery : Migration
{
    public override void Up()
    {
        Create.Table("password_resets")
            .WithColumn("id").AsGuid().NotNullable().PrimaryKey()
            .WithColumn("household_id").AsGuid().NotNullable()
            .WithColumn("token_hash").AsCustom("text").NotNullable().Unique()
            .WithColumn("created_at").AsCustom("timestamptz").NotNullable()
            .WithColumn("expires_at").AsCustom("timestamptz").NotNullable();

        Create.ForeignKey("fk_password_resets_household")
            .FromTable("password_resets").ForeignColumn("household_id")
            .ToTable("households").PrimaryColumn("id")
            .OnDelete(System.Data.Rule.Cascade);

        Create.Index("ix_password_resets_household_id")
            .OnTable("password_resets").OnColumn("household_id");

        Create.Table("recovery_submissions")
            .WithColumn("id").AsGuid().NotNullable().PrimaryKey()
            .WithColumn("caller_ip").AsCustom("text").NotNullable()
            .WithColumn("email").AsCustom("text").NotNullable()
            .WithColumn("created_at").AsCustom("timestamptz").NotNullable();

        Create.Index("ix_recovery_submissions_caller")
            .OnTable("recovery_submissions").OnColumn("caller_ip");

        Create.Table("recovery_pauses")
            .WithColumn("caller_ip").AsCustom("text").NotNullable().PrimaryKey()
            .WithColumn("paused_until").AsCustom("timestamptz").NotNullable();
    }

    public override void Down()
    {
        Delete.Table("recovery_pauses");
        Delete.Table("recovery_submissions");
        Delete.Table("password_resets");
    }
}
