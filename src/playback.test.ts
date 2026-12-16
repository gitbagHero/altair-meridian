import { expect, it } from "vitest";
import { advance } from "./playback";

it("advances real elapsed minutes across both DST transitions", () => {
  const zone = "America/New_York";
  expect(advance(new Date("2026-03-08T06:59Z"), 1, zone, "2100-12-31").time).toBe("03:00");
  const repeated = advance(new Date("2026-11-01T05:59Z"), 1, zone, "2100-12-31");
  expect(repeated.time).toBe("01:00");
  expect(repeated.instant.toISOString()).toBe("2026-11-01T06:00:00.000Z");
});

it("stops at the last local minute and crosses midnight without a date-strip limit", () => {
  expect(advance(new Date("2100-12-31T15:58Z"), 60, "Asia/Shanghai", "2100-12-31"))
    .toMatchObject({ date: "2100-12-31", time: "23:59", atLimit: true });
  expect(advance(new Date("2028-02-27T16:00Z"), 2880, "Asia/Shanghai", "2100-12-31"))
    .toMatchObject({ date: "2028-03-01", time: "00:00", atLimit: false });
});
