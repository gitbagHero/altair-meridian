// Invoke with Node 24+ from the repository root and a downloaded copy of the atlas.
import { readFile, writeFile } from "node:fs/promises";
import { category, cell, edition, parseAtlas } from "../src/panorama/atlas.ts";
const file = await readFile(process.argv[2]);
const bytes = await parseAtlas(Uint8Array.from(file).buffer);
const sites = JSON.parse(await readFile("src/data/cities.json","utf8"));
const samples = [
  {name:"博尔德样点",latitude:40.015,longitude:-105.27},
  {name:"北京市中心",latitude:39.9042,longitude:116.4074},
  {name:"北京郊区怀柔",latitude:40.316,longitude:116.631},
  {name:"远洋样点",latitude:0,longitude:-140},
  {name:"北极圈外样点",latitude:84,longitude:10},
];
const bins = {};
for (const site of [...sites, ...samples]) {
  const id = cell(site);
  if (id === undefined) continue;
  const level = category(bytes, id);
  if (level === undefined) throw new Error("Unmapped colour at " + site.name);
  bins[id] = level;
}
console.log(samples.map(site => [site.name,cell(site),bins[cell(site)]]));
console.log(sites.length,"cities",Object.keys(bins).length,"cells");
const index = { ...edition, retrieved: process.argv[3] ?? new Date().toISOString().slice(0,10), bins };
await writeFile("src/panorama/atlas-index.json", JSON.stringify(index) + "\n");
