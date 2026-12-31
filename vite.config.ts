import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

const mockWorker = new URL("./node_modules/msw/lib/mockServiceWorker.js", import.meta.url);

export default defineConfig(({ command, mode }) => {
  // Sample data while developing, and in a build made with VITE_DEMO=true. A real server always wins.
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const sampleData = !env.VITE_API_URL && (command === "serve" || env.VITE_DEMO === "true");
  // The server doesn't answer browsers on another address (CORS), so with VITE_API_URL=/v1 the
  // development server passes requests on. Never with sample data, so tests can't reach it.
  const target = loadEnv(mode, process.cwd(), "API_PROXY_").API_PROXY_TARGET;
  const live = command === "serve" && env.VITE_API_URL?.startsWith("/");
  if (live && !target) throw new Error("Set API_PROXY_TARGET in .env.local (see .env.example).");
  return {
    server: live ? { proxy: { "/v1": { target, changeOrigin: true } } } : undefined,
    build: {
      rolldownOptions: {
        output: {
          // Libraries change less often than the portal, so browsers keep them after an update.
          codeSplitting: {
            groups: [
              {
                name: "libraries",
                test: /node_modules\/(react|react-dom|scheduler|zod|sonner|cn|@tanstack)\//,
              },
            ],
          },
        },
      },
    },
    define: { __SAMPLE_DATA__: sampleData },
    cacheDir: process.env.VITE_CACHE_DIR,
    // Pages load on demand, so Vite would find their libraries late and reload the page while in use.
    optimizeDeps: { entries: ["index.html", "src/**/*.{ts,tsx}", "!src/**/*.test.*"] },
    plugins: [
      {
        name: "mock-worker",
        generateBundle() {
          if (!sampleData) return;
          this.emitFile({
            type: "asset",
            fileName: "mockServiceWorker.js",
            source: readFileSync(mockWorker),
          });
        },
        configureServer(server) {
          server.middlewares.use("/mockServiceWorker.js", (_req, res) => {
            res.setHeader("Content-Type", "application/javascript");
            res.end(readFileSync(mockWorker));
          });
        },
      },
      // Must come before React: it generates src/routeTree.gen.ts and splits pages.
      tanstackRouter({ target: "react", autoCodeSplitting: true }),
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    test: {
      environment: "jsdom",
      env: { VITE_API_URL: "" },
      setupFiles: ["./src/test/setup.ts"],
      include: ["src/**/*.test.{ts,tsx}"],
    },
  };
});
