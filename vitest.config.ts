import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const alias = { "@": fileURLToPath(new URL("./src", import.meta.url)), "server-only": fileURLToPath(new URL("./tests/empty.ts", import.meta.url)) };

export default defineConfig({
  test: {
    projects: [
      { resolve: { alias }, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      { resolve: { alias }, test: { name: "integration", include: ["tests/integration/**/*.test.ts"], globalSetup: "tests/integration/setup.ts", setupFiles: "tests/integration/env.ts", testTimeout: 60_000, fileParallelism: false } },
    ],
  },
});
