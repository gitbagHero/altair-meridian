import { expect, it } from "vitest";
import catalog from "./data/sky.json";
import { representativeStars } from "./star-labels";

it("includes all modern constellations with catalog-backed line endpoints", () => {
  const hips = new Set(catalog.stars.map(star => star[0]));
  expect(hips.size).toBe(catalog.stars.length);
  expect(new Set(catalog.constellations.map(constellation => constellation.name)).size).toBe(88);
  expect(catalog.constellations.every(constellation => constellation.paths.length > 0)).toBe(true);
  expect(catalog.constellations.flatMap(constellation => constellation.paths.flat()).every(hip => hips.has(hip))).toBe(true);
  expect(catalog.details.every(star => hips.has(star.hip))).toBe(true);
});

it("resolves Altair and Betelgeuse to their traditional names and mansion", () => {
  expect(catalog.details.find(star => star.hip === 97649)).toMatchObject({
    name: "河鼓二", alias: "牛郎星", english: "Altair", asterism: "河鼓", region: "牛宿",
  });
  expect(catalog.details.find(star => star.hip === 27989)).toMatchObject({
    name: "参宿四", english: "Betelgeuse", asterism: "参宿", region: "参宿",
  });
});

it("defines one or two representative stars per constellation with named stars", () => {
  const names = new Map(catalog.details.map(star => [star.hip, star]));
  expect(new Set(Object.keys(representativeStars))).toEqual(new Set(catalog.details.map(star => star.constellation)));
  for (const [constellation, hips] of Object.entries(representativeStars)) {
    expect(hips.length).toBeGreaterThanOrEqual(1);
    expect(hips.length).toBeLessThanOrEqual(2);
    expect(Array.from(hips, hip => names.get(hip)?.constellation)).toEqual(Array(hips.length).fill(constellation));
  }
  expect(representativeStars.Ori.map(hip => names.get(hip)?.name)).toEqual(["参宿四", "参宿七"]);
  expect(representativeStars.CMi.map(hip => names.get(hip)?.name)).toEqual(["南河三"]);
  expect(representativeStars.UMa.map(hip => names.get(hip)?.name)).toEqual(["北斗一", "北斗二"]);
});
