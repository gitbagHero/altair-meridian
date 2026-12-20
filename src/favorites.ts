import { targetById } from "./targets";
import { resultTitle } from "./target-search";
import type { Location } from "./sky";

export interface Site extends Location { name: string; timeZone: string }
const key = "altair-meridian.favorites.v1";
export function readSite(input: unknown): Site | undefined {
  if (!input || typeof input !== "object") return;
  const { name, latitude, longitude, timeZone } = input as Site;
  if (typeof name !== "string" || !name.trim() || name.length > 120 ||
      !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
      !Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
      typeof timeZone !== "string" || !timeZone || timeZone.length > 80) return;
  try { new Intl.DateTimeFormat("en", { timeZone }); } catch { return; }
  return { name, latitude, longitude, timeZone };
}

const siteKey = (site: Site) => [site.latitude, site.longitude, site.timeZone].join("/");
export function favoritesStore(storage: () => Pick<Storage, "getItem" | "setItem">) {
  const sites = new Map<string, Site>();
  const targets = new Set<string>();
  let problem = "";
  try {
    const saved = JSON.parse(storage().getItem(key) ?? '{"sites":[],"targets":[]}');
    if (!Array.isArray(saved.sites) || !Array.isArray(saved.targets)) throw new Error();
    for (const item of saved.sites) {
      const site = readSite(item);
      if (site) sites.set(siteKey(site), site);
    }
    for (const id of saved.targets) if (targetById.has(id)) targets.add(id);
  } catch {
    problem = "无法读取本机收藏，当前列表为空。";
  }
  function persist() {
    try {
      storage().setItem(key, JSON.stringify({ sites: [...sites.values()], targets: [...targets] }));
      problem = "";
    } catch {
      problem = "浏览器无法保存，变更仅在本次打开期间有效。";
    }
  }
  return {
    sites, targets, message: () => problem,
    toggleSite(input: Site) {
      const site = readSite(input);
      if (!site) return;
      const id = siteKey(site);
      if (!sites.delete(id)) sites.set(id, site);
      persist();
    },
    toggleTarget(id: string) {
      if (!targetById.has(id)) return;
      if (!targets.delete(id)) targets.add(id);
      persist();
    },
  };
}

export function bindFavorites(dialog: HTMLDialogElement, useSite: (site: Site) => void, choose: (id: string) => void) {
  const store = favoritesStore(() => window.localStorage);
  const saveSite = dialog.querySelector<HTMLButtonElement>("#save-site")!;
  const saveTarget = dialog.querySelector<HTMLButtonElement>("#save-target")!;
  function row(label: string, open: () => void, remove: () => void) {
    const line = document.createElement("div");
    const item = document.createElement("button");
    item.textContent = label;
    item.onclick = () => { dialog.close(); open(); };
    const del = document.createElement("button");
    del.textContent = "移除";
    del.setAttribute("aria-label", "移除 " + label);
    del.onclick = remove;
    line.append(item, del);
    return line;
  }
  function refresh(site: Site, id?: string) {
    const target = id && targetById.get(id);
    const again = () => refresh(site, id);
    saveSite.textContent = "保存地点 · " + site.name;
    saveSite.disabled = store.sites.has(siteKey(site));
    saveSite.onclick = () => { store.toggleSite(site); again(); };
    saveTarget.textContent = target ? "收藏 · " + target.name : "请先选择天体";
    saveTarget.disabled = !target || store.targets.has(target.id);
    saveTarget.onclick = () => { if (id) store.toggleTarget(id); again(); };
    dialog.querySelector("#favorites-status")!.textContent = store.message() || "仅保存在当前浏览器。地点包含经纬度和时区。";
    dialog.querySelector("#favorites")!.replaceChildren(
      ...[...store.sites.values()].map(entry => row(
        `${entry.name} · ${entry.latitude.toFixed(3)}°, ${entry.longitude.toFixed(3)}° · ${entry.timeZone}`,
        () => useSite(entry), () => { store.toggleSite(entry); again(); })),
      ...[...store.targets].map(key => row(resultTitle(targetById.get(key)!),
        () => choose(key), () => { store.toggleTarget(key); again(); })),
    );
  }
  return refresh;
}
