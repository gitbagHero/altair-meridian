const dayMilliseconds = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

export const defaultObservationTime = "21:00";

export function wallTime(instant: Date, timeZone: string) {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatters.set(timeZone, formatter);
  }
  const parts = Object.fromEntries(formatter.formatToParts(instant).map(({ type, value }) => [type, value]));
  return `${parts.year.padStart(4, "0")}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}

export function dateAt(instant: Date, timeZone: string) {
  return wallTime(instant, timeZone).slice(0, 10);
}

export function instantAt(date: string, time: string, timeZone: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const local = `${date}T${time}:00`;
  const assumedUtc = Date.parse(`${local}Z`);
  if (!Number.isFinite(assumedUtc)) return null;

  // Test offsets on both sides of transitions. Select the earlier instant if a time repeats.
  for (const shift of [-1, 0, 1]) {
    const sample = assumedUtc + dayMilliseconds * shift;
    const offset = Date.parse(`${wallTime(new Date(sample), timeZone)}Z`) - sample;
    const candidate = new Date(assumedUtc - offset);
    if (wallTime(candidate, timeZone) === local) return candidate;
  }
  return null;
}

export function shiftDate(date: string, delta: number) {
  const timestamp = Date.parse(`${date}T00:00:00Z`) + delta * dayMilliseconds;
  return new Date(timestamp).toISOString().slice(0, 10);
}

export function dayOfYear(date: string) {
  const year = Number(date.slice(0, 4));
  const start = Date.parse(`${date.slice(0, 4)}-01-01T00:00:00Z`);
  const index = (Date.parse(`${date}T00:00:00Z`) - start) / dayMilliseconds;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return { year, index, days: leap ? 366 : 365 };
}
