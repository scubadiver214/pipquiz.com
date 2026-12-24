import { fileURLToPath } from "node:url";

if (process.env.PIPQUIZ_MOTION_LESSON !== "1" || process.env.NODE_ENV === "production") {
  throw new Error("Use pnpm demo:motion to opt into the local motion preview.");
}
const path = relative => fileURLToPath(new URL(relative, import.meta.url));
const config = {
  root: path("./"),
  publicDir: path("../../public"),
  envDir: false,
  // The play card uses next/link. No Next runtime flags apply in this story.
  define: { "process.env": {} },
  cacheDir: path("../../node_modules/.cache/pipquiz-motion-vite"),
  optimizeDeps: { entries: ["index.html", "pilot.html"] },
  resolve: { alias: { "@": path("../../src") } },
  server: {
    host: "127.0.0.1",
    port: 5188,
    strictPort: true,
    cors: false,
    fs: { allow: [path("./"), path("../../src"), path("../../public"), path("../../node_modules")] },
  },
};
export default config;
