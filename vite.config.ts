import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: ["cities", "faint", "sky", "traditional"].map(name => ({
            name, test: new RegExp("/data/" + name + "[.]json$"),
          })),
        },
      },
    },
  },
});
