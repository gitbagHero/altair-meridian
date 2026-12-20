import { expect, it } from "vitest";
import { categories, deepSky, legacyCodes } from "./clusters";
import { searchTargets } from "./target-search";
import { describeTarget, targetById } from "./targets";
import { targetFacts } from "./target-position";

it("retains 110 unique Messier numbers and four other clusters", () => {
  expect(deepSky).toHaveLength(114);
  expect(new Set(deepSky.map(item => item.designation)).size).toBe(114);
  for (let i = 1; i <= 110; i++) {
    const item = deepSky[i - 1];
    expect(item.designation).toBe("M" + i);
    expect(categories).toContain(item.category);
    expect(item.raHours >= 0 && item.raHours < 24 && Math.abs(item.decDegrees) <= 90).toBe(true);
    expect(searchTargets(item.designation)[0]).toBe(item);
    if (item.other) expect(searchTargets(item.other)[0]).toBe(item);
  }
  for (const code of legacyCodes) expect(targetById.get("cluster:" + code)).toBeDefined();
});

it("resolves cross-identifications, exceptions and missing V magnitudes", () => {
  expect(searchTargets("NGC 0224")[0]).toBe(searchTargets("仙女座星系")[0]);
  expect(searchTargets("M 042")[0]).toBe(searchTargets("猎户座星云")[0]);
  expect(searchTargets("M40")[0]).toMatchObject({ category: "其他" });
  expect(searchTargets("M22")[0]).not.toHaveProperty("magnitude");
  const m102 = searchTargets("M102")[0];
  expect(describeTarget(m102).group).toContain("有争议");
  expect(targetFacts(m102, new Date(), { latitude: 0, longitude: 0 }).constellation).toBe("天龙座");
  expect(m102).not.toBe(searchTargets("M101")[0]);
});

it("separates automatic zoom thresholds from explicit filters", async () => {
  const { displayDeep } = await import("./clusters");
  const andromeda = deepSky[30];
  expect(displayDeep("自动", andromeda, 2.99)).toBe(false);
  expect(displayDeep("自动", andromeda, 3)).toBe(true);
  expect(displayDeep("星系", andromeda, 1)).toBe(true);
  expect(displayDeep("星云", andromeda, 4)).toBe(false);
  expect(displayDeep("自动", deepSky[44], 2)).toBe(true);
  expect(displayDeep("关闭", deepSky[44], 4)).toBe(false);
});
