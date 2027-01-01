// Builds the hosted portal, which works on the real server, in Vercel's Build Output format:
// https://vercel.com/docs/build-output-api. A script, because the repository is public and the
// server's address has to come from the project's environment variables.
import { execSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";

const server = process.env.API_PROXY_TARGET?.trim().replace(/\/+$/, "");
if (!server?.startsWith("https://") || server.endsWith("/v1")) {
  console.error(
    "In Vercel's project settings, set API_PROXY_TARGET to the server's https:// address, without /v1.",
  );
  process.exit(1);
}

// An address on the same site: the server doesn't answer browsers on other ones (CORS).
execSync("bun run build", {
  stdio: "inherit",
  env: { ...process.env, VITE_DEMO: "false", VITE_API_URL: "/v1" },
});

const output = ".vercel/output";
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
cpSync("dist", `${output}/static`, { recursive: true });

// Only the portal's own scripts and requests. Styles can be inline: charts and messages set theirs so.
// Logos and photos come from the server's file storage, which can be on any https address.
const contentPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const routes = [
  {
    src: "^/assets/.*$",
    headers: { "Cache-Control": "public, max-age=31536000, immutable" },
    continue: true,
  },
  {
    src: "^/.*$",
    headers: {
      "Content-Security-Policy": contentPolicy,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
    continue: true,
  },
  {
    src: "^/v1/(.*)$",
    dest: `${server}/v1/$1`,
    // Replies hold personal details, so Vercel must never keep them.
    headers: { "x-vercel-enable-rewrite-caching": "0" },
  },
  { handle: "filesystem" },
  // Every page is the same file. A missing asset stays missing.
  { src: "^/(?!assets/).*$", dest: "/index.html" },
];
writeFileSync(`${output}/config.json`, JSON.stringify({ version: 3, routes }, null, 2));
