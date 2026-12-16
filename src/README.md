# PipQuiz source

**Before upgrading an existing database**, review [Pip history retention](../ai/specs/pip-intelligent-animation/LEARNING.md). Once migration `202612130100` is applied, the updated API permanently removes expired chats and saved help at startup and hourly. The default is 30 days, including existing conversations.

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

## Independent design review

From `src/web`, run `pnpm build` and then `pnpm start:classic` or `pnpm start:nori`. Both can run at once in separate terminals. Each uses a disposable database and a separate local mailbox. See [design review](../docs/nori/review.md) for the links, feedback workflow and server settings.

## Local family demo

Run `pnpm test:e2e` in `src/web` with Aspire running. Use the web and Mailpit HTTP addresses from `aspire describe` if the ports differ from the local defaults.

```sh
PIPQUIZ_WEB_URL=http://localhost:65117 PIPQUIZ_MAIL_URL=http://localhost:65118 pnpm test:e2e
```

The suite uses installed Chrome on macOS or a Playwright Chromium installation (`pnpm exec playwright install chromium`). It creates disposable households and uses local Mailpit links. Run it against a local development stack with a fresh minute of the shared auth and play limits. Five households use fifteen successful auth writes. Allow an extra minute for the fixture to retry after the shared rate limit.

See [release checks](RELEASE.md) for the review path and outstanding launch work. The [Pip guide](../ai/specs/pip-intelligent-animation/IMPLEMENTATION.md) covers coaching, animations, optional model configuration and local verification.

## Production images (Railway)

Dockerfiles live next to each app:

| Path | Role |
| --- | --- |
| `api/Dockerfile` | API |
| `api/Dockerfile.migrations` | FluentMigrator one-shot |
| `web/Dockerfile` | Next.js standalone |

Smoke-test the images from the repo root with `docker compose up --build`. Railway setup is in [../deploy/railway.md](../deploy/railway.md).
