import { it, expect, vi } from "vitest";
import { readVisit, offerVisit } from "./chart-visit";

const visit = {
  site:{ name:"纽约",latitude:40.7128,longitude:-74.006,timeZone:"America/New_York" },
  date:"2026-11-01", time:"01:30",utc:"2026-11-01T06:30:00.000Z",target:"star:97649",
};
it("transfers just the observation and keeps precision and the second repeated hour",()=>{
  expect(readVisit({...visit,settings:{},view:{zoom:8},night:true})).toEqual(visit);
  expect(readVisit({...visit,utc:"2026-11-01T05:30:00.000Z"})?.time).toBe("01:30");
  expect(readVisit({...visit,target:undefined})).toBeDefined();
});
it.each([{utc:"invalid"},{date:"2026-10-30"},{time:"00:30"},{target:"unknown"},{site:{latitude:91}}])(
  "rejects bad observation %o",bad=>expect(readVisit({...visit,...bad})).toBeUndefined());

it("leaves legacy panorama launches unchanged and sends group IDs only to capable tabs", async () => {
  const win = new EventTarget();
  vi.stubGlobal("window",win);
  try {
    for (const supports of [false,true]) {
      const hash = offerVisit({...visit, target:undefined}, () => {}, "北斗");
      const channel = new BroadcastChannel("altair-" + hash.slice("#visit=".length));
      try {
        const initial = new Promise(resolve => { channel.onmessage = event => resolve(event.data.start); });
        if (supports) channel.postMessage("accept-figures");
        channel.postMessage("ready");
        expect(await initial).toEqual({...visit, target:supports ? "figure:北斗" : undefined});
      } finally {
        channel.close();
        win.dispatchEvent(new Event("pagehide"));
      }
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
