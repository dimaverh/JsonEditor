import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    target: "es2022"
  },
  worker: {
    format: "es"
  }
});
