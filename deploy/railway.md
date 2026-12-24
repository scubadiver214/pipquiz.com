# Deploy PipQuiz on Railway

Aspire (`src/apphost.cs`) is local orchestration only. Do not deploy the repo root as one Railpack service. Railway needs four pieces: Postgres, migrations, API, and web.

The Railpack error `could not determine how to build the app` happens when Railway looks at this repo root (`ai/`, `assets/`, `src/`, `README.md`) and finds no language project there. Each service must use a Dockerfile and its own Root Directory.

## Services

| Service | Root Directory | Config as Code path | Image |
| --- | --- | --- | --- |
| `postgres` | Railway Postgres plugin | — | managed |
| `migrations` | `/src/api` | `/src/api/railway.migrations.toml` | `Dockerfile.migrations` |
| `api` | `/src/api` | `/src/api/railway.api.toml` | `Dockerfile` |
| `web` | `/src/web` | `/src/web/railway.toml` | `Dockerfile` |

Create an **Empty project**, then add three empty services plus Postgres. Connect the same GitHub repo to each app service. Set Root Directory and Config as Code path before the first deploy.

**Do not set Root Directory to `/`.** GitHub Dockerfiles copy `PipQuiz.sln` / `package.json` from inside `/src/api` and `/src/web`. Root `/` is why migrations never built. Dockerfile path in Settings is `Dockerfile.migrations` or `Dockerfile`, not `src/api/Dockerfile.migrations`.

## Variables

### `migrations` and `api`

| Variable | Value |
| --- | --- |
| `ConnectionStrings__pipquiz` | `Host=${{Postgres.PGHOST}};Port=${{Postgres.PGPORT}};Database=${{Postgres.PGDATABASE}};Username=${{Postgres.PGUSER}};Password=${{Postgres.PGPASSWORD}}` |
| `ASPNETCORE_ENVIRONMENT` | `Production` (api only) |
| `ASPNETCORE_URLS` | `http://+:$PORT` (api only) |

Aspire names the connection string `pipquiz`, so the env key is `ConnectionStrings__pipquiz`, not `DATABASE_URL`. Npgsql needs the key-value format above. Do not use `${{Postgres.DATABASE_URL}}`: that is a `postgresql://` URL and fails with "Format of the initialization string does not conform".

### Browser sessions

Run migration `202612130300` before updating the API. In Production, all API replicas use the same ASP.NET Core Data Protection key ring in the `data_protection_keys` table. Keep that table and its backups private. A cookie issued by an older container whose local keys were lost will need one fresh login.

Set the API secret `DataProtection__CertificatePem` before the first start. Supply a PEM certificate and its matching RSA private key together, with newlines intact. Production does not start without that private key. Keep this secret outside the database and use the same value across replicas and redeploys. Adding a certificate later only protects newly generated keys. Keep the certificate available to read existing keys.

After rollout, sign in, choose a child, redeploy the API and reopen `/hub` in the same browser. Check that the same player resumes and that opening Account requires only the parent password. Reopen reports twice to verify that the password prompt stays gone until the next **Play as**.

### `api` email — Mailgun (required in Production)

**Railway Free, Trial and Hobby plans block outbound SMTP.** On those plans set `Email__Mailgun__ApiKey` on the `api` service (Mailgun → API security → API keys). The API then sends through Mailgun's HTTPS API and ignores the SMTP host, port, username, password and TLS variables. The sending domain is taken from the domain in `Email__From`; override with `Email__Mailgun__Domain`. For an EU Mailgun domain set `Email__Mailgun__BaseUrl` to `https://api.eu.mailgun.net`. `Email__From` and `Email__PublicBaseUrl` are still required. On Pro and above, leave the API key unset and use SMTP as below.

Without an API key, the API sends over SMTP with MailKit, and the tables below are the SMTP values. Do **not** put API keys or SMTP passwords in the repo. Set them only on the Railway `api` service Variables tab.

#### While `pipquiz.com` DNS is still verifying (sandbox)

Sandbox can only deliver to recipients you authorize in the Mailgun dashboard.

| Variable | Value |
| --- | --- |
| `Email__From` | `PipQuiz <postmaster@sandboxbdc6fc5841e24c3192141d25d3ef53e9.mailgun.org>` |
| `Email__PublicBaseUrl` | `https://${{web.RAILWAY_PUBLIC_DOMAIN}}` |
| `Email__Smtp__Host` | `smtp.mailgun.org` |
| `Email__Smtp__Port` | `587` |
| `Email__Smtp__Username` | `postmaster@sandboxbdc6fc5841e24c3192141d25d3ef53e9.mailgun.org` |
| `Email__Smtp__Password` | the **SMTP password** for that sandbox domain (Mailgun → Sending → Domain settings → SMTP credentials). Not committed here. |
| `Email__Smtp__UseTls` | `true` |

#### After GoDaddy DNS for `mg.pipquiz.com` is verified

Switch off the sandbox. Use the SMTP user for the verified domain (create the user `support` on that domain so the login is `support@mg.pipquiz.com`). Keep host `smtp.mailgun.org`, port `587`, `UseTls` `true`.

| Variable | Value |
| --- | --- |
| `Email__From` | `PipQuiz <support@mg.pipquiz.com>` |
| `Email__PublicBaseUrl` | `https://www.pipquiz.com` |
| `Email__Smtp__Host` | `smtp.mailgun.org` |
| `Email__Smtp__Port` | `587` |
| `Email__Smtp__Username` | `support@mg.pipquiz.com` |
| `Email__Smtp__Password` | that SMTP password. Not committed here. |
| `Email__Smtp__UseTls` | `true` |

`Email__PublicBaseUrl` is the origin of the confirmation link. The site that serves pages is `https://www.pipquiz.com`. If this value is still `https://pipquiz.com`, the API rewrites the host to `www` before it builds a link. `https://pipquiz.com/verify` still 404s on the apex forwarder, which is not this app. Point that name at the web service, or forward every path, before an old link will open.

`POST /api/contact` always sends **To** `support@mg.pipquiz.com`. The address typed in the form is Reply-To. Mailgun’s route on that recipient forwards the message to Gmail. Sandbox SMTP will not deliver this unless `support@mg.pipquiz.com` is an authorized sandbox recipient, and that path does not exercise the verified domain. Use the credentials above for the live test.

Also keep the SPF, DKIM, DMARC, and MX records Mailgun shows for `mg.pipquiz.com`. MX is what lets the route receive mail.

### `web`

| Variable | Value |
| --- | --- |
| `API_URL` | `http://${{api.RAILWAY_PRIVATE_DOMAIN}}:${{api.PORT}}` |
| `NODE_ENV` | `production` |

PipQuiz serves the Nori design for all visitors. Remove any retired design selection variables from the web service when updating its configuration. See [site review](../docs/nori/review.md) for local review and rollback guidance.

Generate a public domain on `web` (and on `api` only if you need it outside the private network). Prefer private networking for `API_URL`.

## Deploy order

1. Deploy Postgres.
2. Deploy `migrations` once. It runs FluentMigrator and exits (`restartPolicyType = NEVER`). Redeploy it after schema changes. Migration `202612240000` turns Sound, Pip Sound, and Pip Narration on for existing profiles that still have the old muted defaults.
3. Deploy `api`. Health check is `/health`.
4. Deploy `web`.

## Local image check

```sh
docker compose up --build
curl -fsS http://localhost:5088/health
# site: http://localhost:3000
# mail: http://localhost:8025
```

Day-to-day development still uses `cd src && aspire run`.

## Open production todos

These stay open in `ai/specs/todos.md` until hosting is hardened:

- Confirm on the live site that two networks do not share one auth rate-limit bucket, and that one network is limited.
- Point `pipquiz.com` at the web service, or forward every path to `www`. `/verify` on the apex host still 404s.
- Verify session continuity across a live API redeploy as described above. The process now refuses to start without `DataProtection__CertificatePem`.
- Finish DNS for `mg.pipquiz.com` (SPF / DKIM / DMARC / MX) and send one real verification email.
