import { readSite, type Site } from "./favorites";
import { wallTime } from "./observation";
import { targetById } from "./targets";

// A visit shares the observation only. View, layers and other controls stay on their own pages.
export type ChartVisit = { site: Site; date: string; time: string; utc: string; target?: string };

export function readVisit(input: unknown): ChartVisit | undefined {
  if (!input || typeof input !== "object") return;
  const {site: raw, date, time, utc, target} = input as ChartVisit;
  const site = readSite(raw);
  if (!site || typeof date !== "string" || typeof time !== "string" || typeof utc !== "string" ||
      date < "1900-01-01" || date > "2100-12-31" || (target !== undefined && !targetById.has(target))) return;
  const instant = new Date(utc);
  if (!Number.isFinite(+instant) || instant.toISOString() !== utc ||
      wallTime(instant, site.timeZone) !== date + "T" + time + ":00") return;
  return {site,date,time,utc,target};
}

export function offerVisit(observation: ChartVisit, apply: (visit: ChartVisit)=>void, figureName?: string) {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>n.toString(16).padStart(2,"0")).join("");
  const channel = new BroadcastChannel("altair-" + id);
  const timer = setTimeout(close, 90000);
  function close() {
    clearTimeout(timer);
    channel.close();
    window.removeEventListener("pagehide",close);
  }
  window.addEventListener("pagehide",close);
  let acceptsFigures = false;
  channel.onmessage = ({data}) => {
    if (data === "accept-figures") {
      acceptsFigures = true;
    } else if (data === "ready") {
      clearTimeout(timer);
      // Older tabs still get an ordinary observation without an unknown target.
      const start = acceptsFigures && figureName && !observation.target
        ? {...observation, target:"figure:" + figureName} : observation;
      channel.postMessage({start});
    } else if (data === "leave") {
      close();
    } else {
      const visit = readVisit(data?.carry);
      if (!visit) return;
      apply(visit);
      channel.postMessage("applied");
      close();
    }
  };
  return "#visit=" + id;
}
