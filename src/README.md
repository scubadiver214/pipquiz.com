# PipQuiz source

Run the complete local application from this directory:

```sh
aspire run
```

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
