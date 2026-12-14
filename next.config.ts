import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

// Changes on every deploy of new code. Baked into the page's JavaScript at build time, so an open
// tab can compare its own version with the server's and offer a refresh (see UpdateBanner).
const appVersion = process.env.VERCEL_GIT_COMMIT_SHA || process.env.APP_VERSION || String(Date.now());

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_APP_VERSION: appVersion },
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  poweredByHeader: false,
  serverExternalPackages: ["pg", "nodemailer", "web-push"],
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Always fetch the latest service worker so notification fixes reach phones quickly.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default nextConfig;
