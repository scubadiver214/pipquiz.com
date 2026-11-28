# PipQuiz source

Run the complete local application from this directory:

```sh
aspire run
```

This needs the Aspire CLI at version 17, the same version the app host uses. `aspire --version` shows it and `aspire update --self` updates it. The Aspire host is for local development only. It is not what Railway runs.

That also starts Mailpit, which catches every email the API sends. Nothing leaves your machine. `aspire describe` lists the address of its web page, where the confirmation emails show up.

Run the API checks. Docker has to be running: the auth tests start a Postgres container.

```sh
cd api
dotnet build
dotnet test
```

Run the web checks:

```sh
cd web
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## Production images (Railway)

Dockerfiles live next to each app:

| Path | Role |
| --- | --- |
| `api/Dockerfile` | API |
| `api/Dockerfile.migrations` | FluentMigrator one-shot |
| `web/Dockerfile` | Next.js standalone |

Smoke-test the images from the repo root with `docker compose up --build`. Railway setup is in [../deploy/railway.md](../deploy/railway.md).
