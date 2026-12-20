import { expect, it } from "vitest";
import { parseSnapshot, settingsOf, shareURL, type Snapshot } from "./snapshot";
import { createLayers, showRegion } from "./sky-layers";
import { byGroupName } from "./traditional";

const layers = createLayers();
showRegion(layers, "紫微垣", byGroupName.get("北斗"));
layers.mode = "compare";
const sample: Snapshot = {
  version: 1, date: "2026-11-01", time: "01:30", instant: "2026-11-01T06:30:00.000Z",
  site: { name: "纽约", latitude: 40.7128, longitude: -74.006, timeZone: "America/New_York" },
  settings: settingsOf(layers), night: true, trail: true, target: "star:54061", view: { zoom: 2, x: 0.2, y: -0.1 },
};
it("round trips the second 01:30, asterism and zoom while sharing coarser coordinates", () => {
  expect(parseSnapshot(JSON.stringify(sample))).toEqual(sample);
  const url = new URL(shareURL("https://example.org/path/#old", sample));
  const copy = parseSnapshot(decodeURIComponent(url.hash.slice(5)))!;
  expect(copy.site).toMatchObject({ name: "纽约", latitude: 40.71, longitude: -74.01 });
  expect(copy.instant).toBe(sample.instant);
  expect(copy.settings.focus).toBe("北斗");
  expect(sample.site.latitude).toBe(40.7128);
});
it("rejects malformed input before applying changes", () => {
  for (const change of [{ target: "invalid" }, { date: "2026-02-30" }, { version: 2 }, { site: null },
    { view: { zoom: 9, x: 0, y: 0 } }, { settings: { ...sample.settings, region: "胃宿" } },
    { settings: { ...sample.settings, color: "yes" } }, { instant: "invalid" }]) {
    expect(parseSnapshot(JSON.stringify({ ...sample, ...change }))).toBeUndefined();
  }
  expect(parseSnapshot("{")).toBeUndefined();
});
