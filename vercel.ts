// Settings for the hosted portal, which works on the real server. The repository is public, so the
// server's address comes from the project's environment variables in Vercel.
const server = process.env.API_PROXY_TARGET?.trim().replace(/\/+$/, "");
if (!server?.startsWith("https://") || server.endsWith("/v1")) {
  throw new Error(
    "In Vercel's project settings, set API_PROXY_TARGET to the server's https:// address, without /v1.",
  );
}

export const config = {
  // An address on the same site: the server doesn't answer browsers on other ones (CORS).
  buildCommand: "VITE_DEMO=false VITE_API_URL=/v1 bun run build",
  outputDirectory: "dist",
  rewrites: [
    { source: "/v1/:path*", destination: `${server}/v1/:path*` },
    { source: "/((?!assets/|v1/).*)", destination: "/index.html" },
  ],
  headers: [
    {
      source: "/assets/(.*)",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
    {
      // Replies hold personal details, so Vercel must never keep them.
      source: "/v1/(.*)",
      headers: [{ key: "x-vercel-enable-rewrite-caching", value: "0" }],
    },
    {
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
};
