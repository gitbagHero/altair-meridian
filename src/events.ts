import { Body, DefineStar, Observer, SearchAltitude, SearchHourAngle, SearchRiseSet } from "astronomy-engine";
import { dateAt, instantAt, shiftDate, wallTime } from "./observation";
import type { Location } from "./sky";
import type { Target } from "./targets";

type Site = Location & { timeZone: string };
const dayMs = 86400000;

// Some zones skip midnight or even an entire local date.
function dayStart(date: string, zone: string) {
  const midnight = instantAt(date, "00:00", zone);
  if (midnight) return midnight;
  const nominal = Date.parse(date + "T00:00Z");
  let lo = nominal - 2 * dayMs, hi = nominal + 2 * dayMs;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (dateAt(new Date(mid), zone) < date) lo = mid;
    else hi = mid;
  }
  return new Date(hi);
}

export function localDay(date: string, site: Site) {
  const start = dayStart(date, site.timeZone);
  const end = dayStart(shiftDate(date, 1), site.timeZone);
  const observer = new Observer(site.latitude, site.longitude, 0);
  return { start, end, observer, zone: site.timeZone };
}

type Day = ReturnType<typeof localDay>;

function firstTime(day: Day, event?: Date) {
  if (!event || event < day.start || event >= day.end) return "—";
  const rounded = new Date(Math.min(day.end.getTime() - 1, event.getTime() + 30000));
  return wallTime(rounded, day.zone).slice(11, 16);
}

export function bodyTimes(day: Day, body: Body) {
  const { observer, start, end } = day;
  const days = (end.getTime() - start.getTime()) / dayMs;
  return {
    rise: firstTime(day, SearchRiseSet(body, observer, 1, start, days)?.date),
    transit: firstTime(day, SearchHourAngle(body, observer, 0, start).time.date),
    set: firstTime(day, SearchRiseSet(body, observer, -1, start, days)?.date),
  };
}

export function targetTimes(day: Day, target: Target) {
  if ("body" in target) return bodyTimes(day, target.body);
  // Synchronous scratch slot for the catalog's fixed J2000 direction, with negligible parallax.
  DefineStar(Body.Star1, target.raHours, target.decDegrees, 1e6);
  return bodyTimes(day, Body.Star1);
}

export function dailyRows(day: Day) {
  const { observer, start, end } = day;
  const days = (end.getTime() - start.getTime()) / dayMs;
  const twilight = (altitude: number, direction: number) =>
    firstTime(day, SearchAltitude(Body.Sun, observer, direction, start, days, altitude)?.date);
  const sun = bodyTimes(day, Body.Sun), moon = bodyTimes(day, Body.Moon);
  return [
    ["日出", sun.rise, "日落", sun.set],
    ["月出", moon.rise, "月落", moon.set],
    ...["民用", "航海", "天文"].map((name, i) => {
      const altitude = -6 * (i + 1);
      return [name + "晨光始", twilight(altitude, 1), name + "昏影终", twilight(altitude, -1)];
    }),
  ];
}
