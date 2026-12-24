import { readVisit, type ChartVisit } from "../chart-visit";
import { targetById } from "../targets";
import type { Camera } from "./camera";

const format = "altair-panorama/1";
const key = "altair.panorama.log.v1";
const outcomes = ["未记录", "已看到", "不确定", "未看到"];
const capacity = 50;

export type Entry = {
  visit: ChartVisit; view: Camera; diameter: number; enabled: boolean;
  conditions: string; notes: string; outcome: string;
};

export function encodeLog(entries: Entry[]) {
  return JSON.stringify({format, entries}, null, 2);
}

export function decodeLog(text: string): Entry[] {
  const data = JSON.parse(text);
  if (data?.format !== format || !Array.isArray(data.entries) || data.entries.length > capacity) throw Error();
  return data.entries.map(readEntry);
}

function readEntry(item: Entry): Entry {
  const visit = readVisit(item.visit);
  const {azimuth, altitude, fov} = item.view;
  const {diameter, enabled, notes, outcome, conditions} = item;
  if (!visit || ![azimuth, altitude, fov, diameter].every(Number.isFinite) ||
      azimuth < 0 || azimuth >= 360 || altitude < 0 || altitude > 90 || fov < 3 || fov > 105 ||
      diameter < .5 || diameter > 30 || typeof enabled !== "boolean" || !outcomes.includes(outcome) ||
      typeof notes !== "string" || notes.length > 240 ||
      typeof conditions !== "string" || conditions.length > 800) throw Error();
  return {visit, view:{azimuth, altitude, fov}, diameter, enabled, conditions, notes, outcome};
}

export function observationLog(capture: () => Omit<Entry,"outcome"|"notes">, replay: (entry: Entry) => void) {
  const list = document.querySelector("#log-list")!;
  const feedback = document.querySelector("#log-status")!;
  const note = document.querySelector<HTMLTextAreaElement>("#log-note")!;
  const outcome = document.querySelector<HTMLSelectElement>("#outcome")!;
  const download = document.querySelector<HTMLButtonElement>("#log-export")!;
  const file = document.querySelector<HTMLInputElement>("#log-file")!;
  for (const label of outcomes) outcome.add(new Option(label));
  let entries: Entry[] = [];
  try {
    const saved = localStorage.getItem(key);
    if (saved) entries = decodeLog(saved);
  } catch { feedback.textContent = "无法读取本机记录，请先检查网站存储。"; }

  window.addEventListener("storage", event => {
    if (event.key !== key && event.key !== null) return;
    try {
      entries = event.newValue ? decodeLog(event.newValue) : [];
      refresh();
      feedback.textContent = "本机记录已更新。";
    } catch { feedback.textContent = "无法读取其他窗口的记录。"; }
  });
  function persist(message: string) {
    try {
      if (entries.length) localStorage.setItem(key,encodeLog(entries));
      else localStorage.removeItem(key);
      feedback.textContent = message;
    } catch { feedback.textContent = "浏览器无法保存，更改仅本次有效。请导出备份。"; }
    refresh();
  }
  function refresh() {
    download.disabled = !entries.length;
    list.replaceChildren();
    for (const entry of entries) {
      const {visit, view} = entry;
      const row = document.createElement("details");
      const summary = document.createElement("summary");
      const target = visit.target ? targetById.get(visit.target)!.name : "当前视野";
      summary.textContent = [visit.date+" "+visit.time, visit.site.name, target, entry.outcome].join(" · ");
      const body = document.createElement("p");
      body.textContent = [visit.utc.slice(0,16).replace("T"," ")+" UTC · "+visit.site.timeZone,
        "方位 "+view.azimuth.toFixed(1)+"° · 仰角 "+view.altitude.toFixed(1)+"° · 视场圈 "+
        (entry.enabled ? entry.diameter+"°" : "关闭"), entry.conditions, entry.notes].filter(Boolean).join("\n");
      const play = document.createElement("button");
      play.textContent = "重放";
      play.onclick = () => replay(entry);
      const remove = document.createElement("button");
      remove.textContent = "删除";
      remove.onclick = () => {
        if (!confirm("删除这条观测记录？")) return;
        entries = entries.filter(e => e !== entry);
        persist("已删除。");
      };
      row.append(summary,body,play,remove);
      list.append(row);
    }
  }
  refresh();
  document.querySelector<HTMLButtonElement>("#log-save")!.onclick = () => {
    if (entries.length >= capacity) {
      feedback.textContent = "已满 50 条，请导出并删除部分记录。";
      return;
    }
    const snapshot = {...capture(), notes:note.value.trim(), outcome:outcome.value};
    entries.unshift(readEntry(snapshot));
    note.value = "";
    outcome.selectedIndex = 0;
    persist("已存入本机，共 "+entries.length+" 条。");
  };
  download.onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([encodeLog(entries)],{type:"application/json"}));
    a.download = "altair-panorama.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href),10000);
  };
  document.querySelector<HTMLButtonElement>("#log-import")!.onclick = () => file.click();
  file.onchange = async () => {
    const source = file.files?.[0];
    if (!source) return;
    file.value = "";
    try {
      if (source.size > 1024*1024) throw Error();
      const incoming = decodeLog(await source.text());
      const known = new Set(entries.map(e=>encodeLog([e])));
      const fresh = incoming.filter(e=>{
        const id = encodeLog([e]);
        if (known.has(id)) return false;
        known.add(id);
        return true;
      });
      if (fresh.length + entries.length > capacity) {
        feedback.textContent = "合并后超过 50 条，未导入。";
        return;
      }
      entries.unshift(...fresh);
      persist("已导入 "+fresh.length+" 条，重复记录已跳过。");
    } catch { feedback.textContent = "文件无效或超过 1 MB，已有记录未更改。"; }
  };
}
