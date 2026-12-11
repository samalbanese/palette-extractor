/// <reference types="vitest/config" />
/// <reference types="node" />
import { execFileSync } from "node:child_process";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { serviceWorkerPlugin } from "./scripts/sw-build.mjs";

/** The commit being built: the CI's own value first, else the checkout's. Undefined when neither is a full sha. */
function builtCommit(): string | undefined {
  let sha =
    process.env.GITHUB_SHA ||
    process.env.CF_PAGES_COMMIT_SHA ||
    process.env.WORKERS_CI_COMMIT_SHA;
  if (!sha) {
    try {
      sha = execFileSync("git", ["rev-parse", "HEAD"], {
        encoding: "utf8",
      }).trim();
    } catch {
      return undefined;
    }
  }
  return /^[0-9a-f]{40}$/i.test(sha) ? sha.toLowerCase() : undefined;
}

/** Writes /version.json so the project dashboard can tell which commit is live. Never fails the build. */
function versionJson(): Plugin {
  return {
    name: "version-json",
    apply: "build",
    generateBundle() {
      const commit = builtCommit();
      if (!commit) {
        this.warn("version.json skipped: no commit sha found");
        return;
      }
      const source =
        JSON.stringify({ commit, builtAt: new Date().toISOString() }) + "\n";
      this.emitFile({ type: "asset", fileName: "version.json", source });
    },
  };
}

export default defineConfig({
  plugins: [react(), serviceWorkerPlugin(), versionJson()],
  build: {
    // The chunk graph lets the bundle budget check follow imports.
    manifest: true,
    // Two pages, no router: the app and the explainer each get an entry.
    rollupOptions: {
      input: { main: "index.html", how: "how.html" },
    },
  },
  test: {
    environment: "node",
    include: [
      "src/**/*.test.ts",
      "packages/*/src/**/*.test.ts",
      "scripts/**/*.test.mjs",
    ],
  },
});
