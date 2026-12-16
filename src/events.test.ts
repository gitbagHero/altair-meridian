import { expect, it } from "vitest";
import { Body } from "astronomy-engine";
import { bodyTimes, dailyRows, localDay, targetTimes } from "./events";
import { searchTargets } from "./target-search";

const site = { latitude: 39.9042, longitude: 116.4074, timeZone: "Asia/Shanghai" };
const winter = localDay("2026-01-15", site);
it("matches Beijing's winter sunrise and twilight to within two minutes", () => {
  // https://www.timeanddate.com/sun/china/beijing?month=1&year=2026
  const rows = dailyRows(winter);
  for (const [index, am, pm] of [[0, 454, 1033], [2, 424, 1063], [3, 391, 1096], [4, 358, 1128]]) {
    for (const [column, expected] of [[1, am], [3, pm]]) {
      const [h, m] = rows[index][column].split(":").map(Number);
      expect(Math.abs(h * 60 + m - expected)).toBeLessThanOrEqual(2);
    }
  }
});
it("keeps missing events separate from midnight and from transit", () => {
  const arctic = localDay("2026-06-21", { latitude: 70, longitude: 20, timeZone: "Europe/Oslo" });
  expect(bodyTimes(arctic, Body.Sun)).toMatchObject({ rise: "—", set: "—" });
  expect(targetTimes(winter, searchTargets("北极星")[0])).toMatchObject({ rise: "—", set: "—" });
  expect(targetTimes(winter, searchTargets("M45")[0]).transit).toMatch(/^\d\d:\d\d$/);
});
it("handles daylight saving, a midnight skip and local day boundaries", () => {
  const ny = { latitude: 40.7, longitude: -74, timeZone: "America/New_York" };
  for (const [date, hours] of [["2026-03-08", 23], ["2026-11-01", 25]] as const) {
    const { start, end } = localDay(date, ny);
    expect(end.getTime() - start.getTime()).toBe(hours * 3600000);
  }
  expect(localDay("2018-11-04", { ...site, timeZone: "America/Sao_Paulo" }).start.toISOString()).toBe("2018-11-04T03:00:00.000Z");
});
