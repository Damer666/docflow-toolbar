import { build } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";

await mkdir("dist", { recursive: true });

await build({
  entryPoints: ["src/main.ts"],
  outfile: "dist/main.js",
  bundle: true,
  minify: true,
  sourcemap: false,
  format: "cjs",
  target: "es2020",
  external: ["obsidian", "electron"],
  legalComments: "none",
});

await Promise.all([
  copyFile("styles.css", "dist/styles.css"),
  copyFile("manifest.json", "dist/manifest.json"),
]);

console.log("Built dist/main.js, dist/styles.css, dist/manifest.json");
