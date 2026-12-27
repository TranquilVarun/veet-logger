import type { NextConfig } from "next";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY. See README.md#setup.");
const target = new URL(url);
if (target.username || target.password || target.pathname !== "/" || target.search || target.hash) {
  throw new Error("Use only the Supabase project origin.");
}
if (target.protocol !== "https:" &&
    !(target.protocol === "http:" && ["localhost", "127.0.0.1"].includes(target.hostname))) {
  throw new Error("Use HTTPS for a remote study backend.");
}
const legacyRole = key.split(".").length === 3
  ? JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role
  : undefined;
if (!key.startsWith("sb_publishable_") && legacyRole !== "anon") {
  throw new Error("Use a publishable or legacy anon key. Never include a secret key.");
}

const nextConfig: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};
export default nextConfig;
