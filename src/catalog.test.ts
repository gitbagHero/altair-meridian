import { expect, it } from "vitest";
import catalog from "./data/sky.json";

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
