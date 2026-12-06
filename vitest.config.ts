import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    // opening hours are checked in office time
    env: { TZ: "Asia/Bangkok" },
  },
});
