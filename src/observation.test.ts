import { expect, it } from "vitest";
import { dateAt, dayOfYear, instantAt, shiftDate } from "./observation";

it("uses the local date even when UTC is still on the preceding day", () => {
  expect(dateAt(new Date("2026-12-02T17:00:00Z"), "Asia/Shanghai")).toBe("2026-12-03");
  expect(instantAt("2026-12-03", "21:00", "Asia/Shanghai")?.toISOString())
    .toBe("2026-12-03T13:00:00.000Z");
});

it("retains the local time while stepping across months, leap day, and year end", () => {
  expect(shiftDate("2028-02-28", 1)).toBe("2028-02-29");
  expect(shiftDate("2028-02-28", 2)).toBe("2028-03-01");
  expect(shiftDate("2026-12-31", 1)).toBe("2027-01-01");
  expect(shiftDate("2027-01-01", -1)).toBe("2026-12-31");
  expect(dayOfYear("2028-03-01")).toEqual({ year: 2028, index: 60, days: 366 });
});

it("handles non-hour offsets and daylight-saving transitions", () => {
  expect(instantAt("2026-08-15", "21:00", "Asia/Kathmandu")?.toISOString())
    .toBe("2026-08-15T15:15:00.000Z");
  expect(instantAt("2026-03-08", "02:30", "America/New_York")).toBeNull();
  expect(instantAt("2026-11-01", "01:30", "America/New_York")?.toISOString())
    .toBe("2026-11-01T05:30:00.000Z");
});
