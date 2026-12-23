import { it, expect } from "vitest";
import cities from "../data/cities.json";
import { cell, category, edition, parseAtlas } from "./atlas";
import index from "./atlas-index.json";
import { beijing } from "./observer";

it("checks the published atlas edition and city coverage", () => {
  expect(index).toMatchObject(edition);
  const covered = cities.filter(c => cell(c) !== undefined);
  expect(covered.length).toBe(926);
  expect(covered.every(c => Object.hasOwn(index.bins, cell(c)!))).toBe(true);
});
it.each([[beijing,14], [{latitude:40.316,longitude:116.631},12], [{latitude:0,longitude:-140},0]] as const)(
  "preserves the class at %o", (site, bin) => {
    const bins:Record<number,number> = index.bins;
    expect(bins[cell(site)!]).toBe(bin);
  });
it("does not treat white-space, unsupported latitude or a corrupt archive as dark sky", async () => {
  expect(cell({latitude:84,longitude:10})).toBeUndefined();
  expect(category(new Uint8Array([0,0xf2]), 0)).toBeUndefined();
  expect(category(new Uint8Array([0,0xf2]), 1)).toBe(0);
  await expect(parseAtlas(new ArrayBuffer(32))).rejects.toThrow(/校验/);
});
