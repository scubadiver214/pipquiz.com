import { fileURLToPath } from "node:url";

if (process.env.PIPQUIZ_FOCUS_DEMO !== "1" || process.env.NODE_ENV === "production") {
  throw new Error("Use pnpm demo:focus to opt into the local synthetic demo.");
}
const path = relative => fileURLToPath(new URL(relative, import.meta.url));
const config = {
  root: path("./"),
  publicDir: false,
  envDir: false,
  // The shared SiteNav uses next/link. No Next runtime flags apply in this story.
  define: { "process.env": {} },
  cacheDir: path("../../.next/focus-vite"),
  resolve: { alias: { "@": path("../../src") } },
  server: {
    host: "127.0.0.1",
    port: 5186,
    strictPort: true,
    cors: false,
    fs: { allow: [path("./"), path("../../src"), path("../../public/brand"), path("../../node_modules")] },
  },
};
export default config;
