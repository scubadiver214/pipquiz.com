import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const design = process.argv[2];
if (design !== "classic" && design !== "nori") throw new Error("Choose classic or nori.");
const src = fileURLToPath(new URL("../../", import.meta.url));
if (!existsSync(join(src, "web/.next/standalone/server.js"))) {
  throw new Error("Run pnpm build once in src/web before starting the review sites.");
}

// Aspire stops an existing instance at the same AppHost path, even with
// --isolated. Give each launch its own host file and a snapshot of the web build.
const dir = mkdtempSync(join(tmpdir(), "pipquiz-" + design + "-"));
try {
  for (const name of ["apphost.cs", "aspire.config.json", "global.json"]) {
    copyFileSync(join(src, name), join(dir, name));
  }
  // Give each .NET build its own obj and bin paths, including migrations.
  cpSync(join(src, "api/src"), join(dir, "api/src"), {
    recursive: true,
    filter: path => !["bin", "obj"].includes(basename(path)),
  });
  // Mirror the Railway image. Rebuilding in the checkout must not change
  // the chunks served by an already-running review site.
  const build = join(src, "web/.next");
  const site = join(dir, "web/.next/standalone");
  cpSync(join(build, "standalone"), site, { recursive: true, verbatimSymlinks: true });
  cpSync(join(build, "static"), join(site, ".next/static"), { recursive: true });
  cpSync(join(src, "web/public"), join(site, "public"), { recursive: true });
  console.log("Review AppHost directory", dir);
  console.log("Site address", design === "classic" ? "http://localhost:3426" : "http://127.0.0.1:3428");
  const run = spawnSync("aspire", ["run", "--isolated"], {
    cwd: dir, stdio: "inherit", env: { ...process.env, PIPQUIZ_REVIEW_DESIGN: design },
  });
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
