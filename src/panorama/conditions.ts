import { indexed, matchRemote, regional, source } from "./regional";
import { cell, edition } from "./atlas";
import type { Site } from "../favorites";
import { wallTime } from "../observation";
import type { Aim } from "./camera";
import { describe, keyOf, reading, validAt, type Method, type Reading } from "./reading";

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.querySelector<T>("#" + id)!;
const input = (id: string) => get<HTMLInputElement>(id);

export function conditions(view: () => Aim, refresh: () => void, pause: () => void, choose: (site: Site) => void) {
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
  let comparing = false, directional = false, estimated = false;
  let personal: { timestamp: number; offset: number; label: string } | undefined;
  const compare = get<HTMLButtonElement>("darker");
  const quick = get("quick-dark");
  const undo = get("undo-calibration");
  function reset() { personal = undefined; comparing = false; }
  const calibrated = () => personal && now && Math.abs(+now-personal.timestamp) <= 3600000 ? personal.offset : undefined;
  quick.onclick = compare.onclick = () => { pause(); comparing = !comparing; show(); refresh(); };
  undo.onclick = () => { reset(); show(); refresh(); };
  let level: number | undefined;
  let fetching: AbortController | undefined;
  let revision = 0;
  const locationMessage = get("location-result");
  const locate = get<HTMLButtonElement>("use-location");
  const retry = get<HTMLButtonElement>("retry");
  get("source-info").textContent = source;
  const year = () => now ? Number(wallTime(now,site.timeZone).slice(0,4)) : 0;
  const baseline = () => regional(site, year(), level);
  const searchable = () => year() >= edition.year && cell(site) !== undefined && level === undefined;
  async function query() {
    if (!searchable() || fetching) return;
    const task = fetching = new AbortController();
    const timer = setTimeout(() => task.abort(), 25000);
    locationMessage.textContent = "正在核对图集版本…";
    show();
    try {
      const result = await matchRemote(site,task.signal);
      if (fetching !== task || task.signal.aborted) return;
      level = result; reset();
      locationMessage.textContent = result === undefined ? "当前网格缺测" :
        "已匹配 · 获取于 " + new Date().toISOString().slice(0,16).replace("T"," ") + " UTC";
    } catch {
      if (fetching === task) locationMessage.textContent = "网络或图集校验失败，可重试或手动输入";
    } finally {
      clearTimeout(timer);
      if (fetching === task) {
        fetching = undefined;
        show(); refresh();
      }
    }
  }
  retry.onclick = query;
  locate.onclick = () => {
    if (!navigator.geolocation) { locationMessage.textContent = "设备不支持定位，可搜索城市"; return; }
    const ticket = ++revision;
    locate.disabled = true;
    locationMessage.textContent = "等待定位授权…";
    navigator.geolocation.getCurrentPosition(pos => {
      if (ticket !== revision) return;
      locate.disabled = false;
      const {latitude,longitude,accuracy} = pos.coords;
      choose({name:"我的位置",latitude,longitude,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone});
      locationMessage.textContent = "定位精度约 " + Math.round(accuracy) + " 米";
      void query();
    }, () => {
      if (ticket !== revision) return;
      locate.disabled = false;
      locationMessage.textContent = "未取得位置，已保留原地点。可搜索城市或输入读数。";
    }, { timeout:12000, maximumAge:60000 });
  };
  const storageKey = () => "altair.panorama.reading.v1/" + keyOf(site);
  function active() {
    return manual && now && (assume || validAt(manual, site, now)) ? manual : undefined;
  }
  function show() {
    const current = active();
    const auto = baseline();
    const ready = auto.ratio !== undefined;
    const hypothetical = !!current || !ready;
    compare.textContent = comparing ? "返回当前条件" : hypothetical ? "假设暗夜" : "较暗天空";
    compare.setAttribute("aria-pressed",String(comparing));
    quick.setAttribute("aria-pressed",String(comparing));
    quick.textContent = comparing ? "还原亮度" : "暗夜对比";
    quick.title = comparing ? "恢复原有亮度条件" : "暂停时间，对照同一视角下的较暗天空";
    undo.hidden = !personal;
    get("personal").textContent = personal ? personal.label + (calibrated() === undefined ? " · 已超时停用" : " · 前后 1 小时有效") : "";
    button.textContent = "夜空亮度 · " + (current ? assume ? "假设" : "手动" : ready ? "2025 模型" : "待输入");
    if (comparing) button.textContent = hypothetical ? "夜空亮度 · 假设暗夜" : "夜空亮度 · 较暗";
    else if (calibrated() !== undefined) button.textContent = "夜空亮度 · 已校准";
    get("auto-result").textContent = auto.label;
    retry.hidden = !searchable() || !!fetching;
    get("quality-site").textContent = site.name + " · " + site.timeZone;
    get("quality-value").textContent = current ? describe(current) : auto.label + (ready ? "" : " · 可手动输入");
    if (comparing) get("quality-value").textContent = hypothetical ? "假设暗夜 · 暂停本地覆盖" : "较暗天空 · 仅降低人工天光";
    if (directional && !comparing) {
      button.textContent="夜空亮度 · 分方向";
      if (estimated) get("quality-value").textContent="天顶缺测 · 用各方向均值估算";
    }
    get("sky-source").textContent = comparing ? "暗夜模拟" : button.textContent;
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
    if (get<HTMLDialogElement>("practice").open) { e.stopPropagation(); return; }
    if (e.key === "Escape" && !panel.hidden) { e.stopPropagation(); open(false); button.focus(); }
  });
  function apply(value?: Reading) {
    reset();
    panel.scrollTop = 0;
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
    } catch (error) { message.textContent = (error as Error).message; message.scrollIntoView({block:"nearest"}); }
  };
  get("reuse").onclick = () => { reset(); assume = true; show(); refresh(); };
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
    compare: () => comparing,
    setDirectional(on:boolean,average:boolean) {
      if (on===directional && average===estimated) return;
      directional=on; estimated=average;
      show();
    },
    calibrated,
    setOffset(offset:number, label:string) {
      if (!now) return;
      personal = {timestamp:+now, offset, label:wallTime(now,site.timeZone).slice(11,16) + " 校准 " + label};
      show(); refresh();
    },
    active, baseline, assumed: () => assume,
    update(next: Site, instant?: Date) {
      const changed = !site || keyOf(site) !== keyOf(next);
      site = next; now = instant;
      if (changed) {
        reset();
        revision++;
        fetching?.abort(); fetching = undefined;
        level = indexed(site);
        locate.disabled = false;
        locationMessage.textContent = "";
        manual = undefined; assume = false;
        form.reset(); fields(); resetTime();
        message.textContent = "";
      }
      show();
    },
  };
}
