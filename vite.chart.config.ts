import { defineConfig } from "vite";
import base from "./vite.config.ts";

// A maintenance build must also handle bookmarks to the public panorama path.
export default defineConfig({
  ...base,
  plugins: [{
    name: "chart-only",
    transformIndexHtml: {
      order: "pre",
      handler: html => html.replace(/<a class="open-panorama"[^>]*>.*?<\/a>/g, ""),
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "panorama/index.html",
        source: `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
          <meta name="viewport" content="width=device-width,initial-scale=1">
          <title>全景星空维护中 · Altair Meridian</title>
          <style>body{background:#101620;color:#efefef;text-align:center;margin:30vh auto;font:16px system-ui}a{color:#f3dbad}</style>
          <h1>全景星空维护中</h1><a href="../">打开二维星图</a></html>`,
      });
    },
  }],
});
