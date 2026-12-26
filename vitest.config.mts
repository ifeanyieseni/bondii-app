import { readFile } from "node:fs/promises";
import { defineConfig, type Plugin } from "vitest/config";

/** Loads .wasm imports as a compiled module, the way Convex does. */
const wasm: Plugin = {
  name: "wasm-module",
  enforce: "pre",
  async load(id) {
    const file = id.split("?")[0];
    if (!file.endsWith(".wasm")) return;
    const bytes = (await readFile(file)).toString("base64");
    return `export default new WebAssembly.Module(Uint8Array.from(atob("${bytes}"), (c) => c.charCodeAt(0)));`;
  },
};

export default defineConfig({
  plugins: [wasm],
  test: {
    // Passwords are really hashed in these tests, which is slow on a busy machine.
    testTimeout: 20_000,
    include: ["convex/**/*.test.ts", "lib/**/*.test.ts"],
    environment: "edge-runtime",
    // Made-up addresses. Convex Auth only checks that they match.
    env: {
      CONVEX_CLOUD_URL: "https://test.convex.cloud",
      CONVEX_SITE_URL: "https://test.convex.site",
      LOCAL_DEV: "true", // Keeps emails in the test database.
    },
    server: { deps: { inline: ["convex-test", "password-hash-wasm"] } },
  },
});
