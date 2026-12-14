using System.Security.Cryptography.X509Certificates;
using System.Xml.Linq;
using Dapper;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.DataProtection.KeyManagement;
using Microsoft.AspNetCore.DataProtection.Repositories;
using Npgsql;

namespace PipQuiz.Api.Auth;

// Data Protection reads the ring at startup and when it rotates, not on each request.
// Store every element, including revocations. The API owns the ring, shared by its replicas.
internal sealed class KeyRepository(NpgsqlDataSource source) : IXmlRepository
{
    public IReadOnlyCollection<XElement> GetAllElements()
    {
        using var db = source.OpenConnection();
        return db.Query<string>("SELECT element FROM data_protection_keys ORDER BY id")
            .Select(XElement.Parse).ToArray();
    }

    public void StoreElement(XElement element, string friendlyName)
    {
        using var db = source.OpenConnection();
        db.Execute("INSERT INTO data_protection_keys (element) VALUES (@xml)",
            new { xml = element.ToString(SaveOptions.DisableFormatting) });
    }

    public static void Configure(IHostApplicationBuilder builder)
    {
        var protection = builder.Services.AddDataProtection().SetApplicationName("PipQuiz.Api");
        builder.Services.AddOptions<KeyManagementOptions>().Configure<NpgsqlDataSource>(
            (options, source) => options.XmlRepository = new KeyRepository(source));
        var pem = builder.Configuration["DataProtection:CertificatePem"];
        if (string.IsNullOrWhiteSpace(pem) || !pem.Contains("PRIVATE KEY", StringComparison.Ordinal))
        {
            throw new InvalidOperationException(
                "DataProtection:CertificatePem must be a PEM certificate and its private key in Production.");
        }
        protection.ProtectKeysWithCertificate(X509Certificate2.CreateFromPem(pem, pem));
    }
}
