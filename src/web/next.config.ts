import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  // Isolate pilot cookies from localhost and keep the dev badge off the response pad.
  ...(process.env.NODE_ENV === "development" && ["1", "read"].includes(process.env.PIPQUIZ_FOCUS_PILOT ?? "")
    ? { allowedDevOrigins: ["127.0.0.1"], devIndicators: false as const }
    : {}),
  async headers() {
    // Tour releases live at immutable URLs. Always bump the version for a new encode.
    return [{
      source: "/tour/:version/:asset",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }];
  },
};

export default nextConfig;
