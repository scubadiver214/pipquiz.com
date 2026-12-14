using FluentMigrator;

namespace PipQuiz.Migrations;

[Migration(202612130300, "Keep the API cookie key ring across deployments")]
public sealed class DataProtectionKeys : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE data_protection_keys (
            id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            element text NOT NULL
        );
        """);

    public override void Down() => Delete.Table("data_protection_keys");
}
