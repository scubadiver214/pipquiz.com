using FluentMigrator;

namespace PipQuiz.Migrations;

// Slice 03b: parent email verification.
//   - households.email_verified_at: nullable. Null = never confirmed. Set once by the
//     verify route; later verifications update it only when it is already null, so a
//     re-verify does not overwrite the original moment.
//   - email_verifications: one row per issued token. token_hash is the SHA-256 of the
//     token as hex (lowercase), the token itself is never stored. Unique on token_hash
//     so two tokens cannot collide (astronomically unlikely, but it is a correctness
//     check, not a probabilistic one). Expires 24h after creation.
//   - ON DELETE CASCADE from households so deleting an account removes its tokens with
//     the household row.
//   - Index on household_id so the resend check ("youngest token age, count of live
//     tokens for this household") and the delete-on-verify stay a bounded fast path.
[Migration(202611280100, "Email verification: households.email_verified_at + email_verifications table.")]
public sealed class EmailVerification : Migration
{
    public override void Up()
    {
        Alter.Table("households")
            .AddColumn("email_verified_at").AsCustom("timestamptz").Nullable();

        Create.Table("email_verifications")
            .WithColumn("id").AsGuid().NotNullable().PrimaryKey()
            .WithColumn("household_id").AsGuid().NotNullable()
            .WithColumn("token_hash").AsCustom("text").NotNullable().Unique()
            .WithColumn("created_at").AsCustom("timestamptz").NotNullable()
            .WithColumn("expires_at").AsCustom("timestamptz").NotNullable();

        // Cascade from households so a deleted account wipes every live and expired token
        // in the same transaction. FluentMigrator's fluent API builds this with less noise
        // than raw SQL and still emits the standard constraint name shape.
        Create.ForeignKey("fk_email_verifications_household")
            .FromTable("email_verifications").ForeignColumn("household_id")
            .ToTable("households").PrimaryColumn("id")
            .OnDelete(System.Data.Rule.Cascade);

        // The hot queries all scope by household (resend throttle, delete-on-verify).
        Create.Index("ix_email_verifications_household_id")
            .OnTable("email_verifications").OnColumn("household_id");
    }

    public override void Down()
    {
        Delete.Table("email_verifications");
        Delete.Column("email_verified_at").FromTable("households");
    }
}
