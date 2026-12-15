import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "/patchwork-review/",
  test: { include: ["tests/**/*.test.ts"], environment: "node" },
});
