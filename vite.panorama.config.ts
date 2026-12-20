import { defineConfig } from "vite";
import base from "./vite.config.ts";

// This second build owns only dist/panorama. Keep the original entry and its chunk graph intact.
export default defineConfig({
  base: "./",
  publicDir: false,
  build: {
    emptyOutDir: false,
    assetsDir: "panorama/assets",
    rolldownOptions: {
      input: "panorama/index.html",
      output: base.build!.rolldownOptions!.output,
    },
  },
});
