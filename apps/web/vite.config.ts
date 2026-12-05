import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
// نسخه و مخزن انتشار هنگام build از GitHub Actions تزریق می‌شود
const version = (process.env.BISHEH_VERSION || pkg.version).replace(/^v/i, "");
const repo = process.env.BISHEH_RELEASES_REPO || "";

export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __RELEASES_REPO__: JSON.stringify(repo),
  },
  build: { chunkSizeWarningLimit: 1500 },
});
