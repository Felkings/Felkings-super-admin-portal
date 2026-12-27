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
  return {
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
      setupFiles: ["./src/test/setup.ts"],
      include: ["src/**/*.test.{ts,tsx}"],
    },
  };
});
