import { expect, it } from "vitest";
import { searchCities } from "./cities";

it.each([
  ["北京", "Asia/Shanghai"], ["Beijing", "Asia/Shanghai"], ["七台河", "Asia/Shanghai"],
  ["悉尼", "Australia/Sydney"], ["Sydney", "Australia/Sydney"], ["东京", "Asia/Tokyo"],
  ["纽约", "America/New_York"], ["三沙", "Asia/Shanghai"],
])("finds %s with the location's time zone", (query, timeZone) => {
  expect(searchCities(query)[0]?.timeZone).toBe(timeZone);
});

it("returns distinct locations for an ambiguous city name", () => {
  const results = searchCities("Santiago");
  expect(new Set(results.map(city => city.country)).size).toBeGreaterThan(1);
});
