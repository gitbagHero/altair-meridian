import type { Site } from "../favorites";
import { wallTime } from "../observation";
import type { Aim } from "./camera";
import { describe, keyOf, reading, validAt, type Method, type Reading } from "./reading";

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.querySelector<T>("#" + id)!;
const input = (id: string) => get<HTMLInputElement>(id);

export function conditions(view: () => Aim, refresh: () => void, pause: () => void) {
  const button = get("quality");
  const panel = get("conditions");
  const method = get<HTMLSelectElement>("method");
  const form = get<HTMLFormElement>("reading");
  const local = input("measured");
  const raw = input("raw");
  const message = get("quality-message");
  let site: Site, now: Date | undefined;
  let manual: Reading | undefined;
  let assume = false;
  const storageKey = () => "altair.panorama.reading.v1/" + keyOf(site);
  function active() {
    return manual && now && (assume || validAt(manual, site, now)) ? manual : undefined;
  }
  function show() {
    const current = active();
    button.textContent = "夜空亮度 · " + (current ? assume ? "假设" : "手动" : "自动");
    get("quality-site").textContent = site.name + " · " + site.timeZone;
    get("quality-value").textContent = current ? describe(current) : "等待匹配 · 可输入当地条件";
    const expired = manual && now && !validAt(manual,site,now);
    get("reuse").hidden = !expired || assume;
    get("automatic").hidden = !manual;
    get("reading-info").textContent = manual ? [
      expired ? assume ? "超时 · 沿用作假设" : "读数相差超过 1 小时，已恢复自动" : "",
      !current ? describe(manual) : "",
      wallTime(new Date(manual.timestamp),site.timeZone).slice(0,16).replace("T"," "),
      ["sqm","nelm"].includes(manual.method) ? manual.aim.altitude === 90 ? "天顶" :
        `方位 ${manual.aim.azimuth.toFixed(1)}° 高度 ${manual.aim.altitude.toFixed(1)}°` : "",
      manual.notes].filter(Boolean).join(" · ") : "";
    get<HTMLButtonElement>("apply-reading").disabled = !now;
  }
  function resetTime() {
    local.value = now ? wallTime(now,site.timeZone).slice(0,16) : "";
  }
  function fields() {
    const type = method.value;
    get("numbers").hidden = type === "preset";
    get("preset-row").hidden = type !== "preset";
    get("measurement").hidden = type === "bortle" || type === "preset";
    get("units").textContent = type === "sqm" ? "SQM 总亮度 · mag/arcsec²" : type === "nelm" ? "肉眼极限星等 · 等" : "波特尔等级 · 1–9 整数";
    raw.placeholder = type === "sqm" ? "多次读数用逗号分隔" : type === "nelm" ? "例如 4.5" : "例如 6";
    raw.value = "";
  }
  method.onchange = fields;
  fields();
  function open(value: boolean) {
    panel.hidden = !value;
    button.setAttribute("aria-expanded",String(value));
    if (value) { pause(); resetTime(); show(); }
  }
  button.onclick = () => open(!!panel.hidden);
  get("close-conditions").onclick = () => open(false);
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !panel.hidden) { e.stopPropagation(); open(false); button.focus(); }
  });
  function apply(value?: Reading) {
    manual = value;
    assume = false;
    message.textContent = "";
    show();
    refresh();
  }
  form.onsubmit = e => {
    e.preventDefault();
    if (!now) return;
    try {
      const measure = !get("measurement").hidden;
      const aim = measure && get<HTMLSelectElement>("direction").value === "view" ? view() : {azimuth:0, altitude:90};
      const item = reading(site,method.value as Method, method.value === "preset" ? get<HTMLSelectElement>("preset").value : raw.value,
        measure ? local.value : wallTime(now,site.timeZone).slice(0,16),aim,measure ? input("notes").value : "",now);
      apply(item);
      if (input("remember").checked) {
        try { localStorage.setItem(storageKey(),JSON.stringify(item)); message.textContent = "已保存到本机"; }
        catch { message.textContent = "保存失败，仅本次使用"; }
      }
    } catch (error) { message.textContent = (error as Error).message; }
  };
  get("reuse").onclick = () => { assume = true; show(); refresh(); };
  get("automatic").onclick = () => apply();
  get("restore-reading").onclick = () => {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey()) ?? "null");
      if (!stored || stored.site !== keyOf(site)) { message.textContent = "该地点没有保存的读数"; return; }
      const stamp = new Date(stored.timestamp);
      apply(reading(site,stored.method,stored.raw,wallTime(stamp,site.timeZone).slice(0,16),stored.aim,stored.notes,stamp));
    } catch { message.textContent = "无法读取该地点记录"; }
  };
  get("forget").onclick = () => {
    apply();
    form.reset(); fields(); resetTime();
    try { localStorage.removeItem(storageKey()); message.textContent = "已清除该地点记录"; }
    catch { message.textContent = "已取消覆盖，本机存储不可用"; }
  };
  return {
    active,
    update(next: Site, instant?: Date) {
      const changed = !site || keyOf(site) !== keyOf(next);
      site = next; now = instant;
      if (changed) {
        manual = undefined; assume = false;
        form.reset(); fields(); resetTime();
        message.textContent = "";
      }
      show();
    },
  };
}
