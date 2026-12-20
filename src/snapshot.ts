import { readSite, type Site } from "./favorites";
import { deepModes } from "./clusters";
import { wallTime } from "./observation";
import { createLayers, showRegion, type Layers } from "./sky-layers";
import { byGroupName, regions } from "./traditional";
import { targetById } from "./targets";

type Settings = Omit<Layers, "members" | "groups" | "focus"> & { focus?: string };
export interface Snapshot {
  version: 1;
  site: Site;
  date: string;
  time: string;
  instant: string;
  target?: string;
  settings: Settings;
  view?: { zoom: number; x: number; y: number };
  trail: boolean;
  night: boolean;
}

export function settingsOf({ groups, members, focus, ...rest }: Layers): Settings {
  return { ...rest, focus: focus?.name };
}

export function restoreLayers(settings: Settings) {
  const layers = createLayers();
  for (const key of Object.keys(layers) as (keyof Layers)[]) {
    if (key === "mode" || key === "deep" || key === "members" || key === "groups" || key === "region" || key === "focus") continue;
    if (typeof settings[key] !== "boolean") throw new Error("Invalid layer");
    layers[key] = settings[key];
  }
  if (!["modern", "traditional", "compare"].includes(settings.mode) || !deepModes.includes(settings.deep)) throw new Error("Invalid mode");
  layers.mode = settings.mode;
  layers.deep = settings.deep;
  const focus = settings.focus === undefined ? undefined : byGroupName.get(settings.focus);
  if (settings.region !== undefined && !regions.includes(settings.region) ||
      settings.focus !== undefined && (!focus || focus.region !== settings.region)) throw new Error("Invalid region");
  showRegion(layers, settings.region, focus);
  return layers;
}

export function parseSnapshot(text: string): Snapshot | undefined {
  if (text.length > 16384) return;
  try {
    const data: Snapshot = JSON.parse(text);
    const site = readSite(data.site);
    if (data.version !== 1 || !site || typeof data.night !== "boolean" || typeof data.trail !== "boolean" ||
        (data.target !== undefined && !targetById.has(data.target))) return;
    const { date, time, instant, view } = data;
    if (typeof date !== "string" || typeof time !== "string" || typeof instant !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < "1900-01-01" || date > "2100-12-31" ||
        new Date(instant).toISOString() !== instant || wallTime(new Date(instant), site.timeZone) !== date + "T" + time + ":00") return;
    if (view !== undefined && (!view || !Number.isFinite(view.zoom) || view.zoom < 1 || view.zoom > 8 ||
        !Number.isFinite(view.x) || !Number.isFinite(view.y) || Math.max(Math.abs(view.x), Math.abs(view.y)) > view.zoom / 2)) return;
    const settings = settingsOf(restoreLayers(data.settings));
    return { version: 1, site, date, time, instant, settings, view, target: data.target, trail: data.trail, night: data.night };
  } catch {
    return;
  }
}

export function shareURL(base: string, data: Snapshot) {
  const url = new URL(base);
  const { latitude, longitude } = data.site;
  const site = { ...data.site, latitude: Number(latitude.toFixed(2)), longitude: Number(longitude.toFixed(2)) };
  url.hash = "sky=" + encodeURIComponent(JSON.stringify({ ...data, site }));
  return url.href;
}
