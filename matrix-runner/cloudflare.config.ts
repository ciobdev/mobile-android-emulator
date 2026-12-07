import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "matrix-runner",
    compatibilityDate: "2026-12-07",
    domains: ["mobile-emulator.thrivesolution.ro"],
    assets: { directory: "./public" }
  }
});
