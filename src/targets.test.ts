import { expect, it } from "vitest";
import { clusterId, describeTarget, nearestTarget, planetId, starId, targetById, targets } from "./targets";

it("keeps unique identities and details for stars, planets and clusters", () => {
  expect(targetById.size).toBe(targets.length);
  expect(describeTarget(targetById.get(starId(97649))!)).toEqual({
    aliases: "牛郎星 · Altair", group: "河鼓（星官） · 牛宿（二十八宿）",
  });
  expect(describeTarget(targetById.get(planetId("木星"))!).aliases).toBe("Jupiter");
  expect(describeTarget(targetById.get(clusterId("M45"))!).aliases).toBe("M45");
});

it("picks the closest disk, allows bright edges and rejects empty space", () => {
  const markers = [
    { id: "a", x: 10, y: 10, radius: 9 },
    { id: "b", x: 21, y: 10, radius: 1, faint: true },
  ];
  expect(nearestTarget(markers, 19, 10)).toBe("a");
  expect(nearestTarget(markers, 21, 10)).toBe("b");
  expect(nearestTarget(markers, 26, 10)).toBeUndefined();
});
