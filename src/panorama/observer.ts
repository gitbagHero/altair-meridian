import { readSite, type Site } from "../favorites";
import { instantAt, wallTime } from "../observation";
import { parseSnapshot } from "../snapshot";

export const beijing = { name: "北京", latitude: 39.9042, longitude: 116.4074, timeZone: "Asia/Shanghai" };

export function observe(input: Site, date: string, time: string, pinned?: Date | null) {
  const site = readSite(input);
  if (!site || date < "1900-01-01" || date > "2100-12-31") return;
  const instant = pinned === undefined ? instantAt(date, time, site.timeZone) : pinned;
  if (!instant || !Number.isFinite(instant.getTime()) || wallTime(instant, site.timeZone) !== date + "T" + time + ":00") return;
  return Object.freeze({ site: Object.freeze(site), date, time, utc: instant.toISOString() });
}
export type Observation = NonNullable<ReturnType<typeof observe>>;

export function fromLink(hash: string) {
  if (!hash.startsWith("#sky=")) return;
  try {
    const shot = parseSnapshot(decodeURIComponent(hash.slice(5)));
    if (!shot) return;
    const observation = observe(shot.site, shot.date, shot.time, new Date(shot.instant));
    if (observation) return { observation, target: shot.target };
  } catch { /* Malformed URL escape. */ }
}
