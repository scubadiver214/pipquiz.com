# PipQuiz source

Run the complete local application from this directory:

```sh
aspire run
```

Run the API checks:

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
