import { instantAt, wallTime } from "../observation";

// Step along the UTC timeline so both occurrences of a repeated wall hour remain reachable.
export function step(instant: Date, minutes: number, zone: string) {
  const next = new Date(instant.getTime() + minutes * 60000);
  const stamp = wallTime(next, zone).slice(0, 16);
  if (stamp <= "1900-01-01T00:00") return instantAt("1900-01-01", "00:00", zone)!;
  if (stamp >= "2100-12-31T23:59") return instantAt("2100-12-31", "23:59", zone)!;
  return next;
}

export function panoramaClock(date: HTMLInputElement, time: HTMLInputElement, zone: () => string, render: () => void) {
  const play = document.querySelector<HTMLButtonElement>("#play")!;
  const speed = document.querySelector<HTMLSelectElement>("#speed")!;
  const stamp = document.querySelector("#playback-date")!;
  let pinned: Date | undefined;
  let frame = 0, last = 0, fraction = 0;

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    play.textContent = "播放";
    play.setAttribute("aria-pressed", "false");
  }
  function manual() {
    pause();
    pinned = undefined;
  }
  function sync() {
    const instant = date.validity.valid && time.validity.valid ? pinned ?? instantAt(date.value, time.value, zone()) : null;
    const local = date.value + "T" + time.value;
    play.disabled = !instant || (Number(speed.value) > 0 ? local >= date.max + "T23:59" : local <= date.min + "T00:00");
    if (play.disabled && frame) pause();
    stamp.textContent = instant ? local.replace("T", " ") : "无效时刻";
    return instant;
  }
  function restore(instant: Date) {
    pinned = instant;
    const local = wallTime(instant, zone());
    date.value = local.slice(0,10);
    time.value = local.slice(11,16);
  }
  function tick(now: number) {
    fraction += Math.max(0, now - last) * Number(speed.value) / 1000;
    last = now;
    const minutes = Math.trunc(fraction);
    if (minutes) {
      fraction -= minutes;
      const current = sync();
      if (!current || !frame) return;
      restore(step(current, minutes, zone()));
      render();
    }
    if (frame) frame = requestAnimationFrame(tick);
  }
  play.onclick = () => {
    if (frame) return pause();
    last = performance.now();
    fraction = 0;
    play.textContent = "暂停";
    play.setAttribute("aria-pressed", "true");
    frame = requestAnimationFrame(tick);
  };
  speed.onchange = () => { fraction = 0; last = performance.now(); sync(); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("pagehide", pause);
  document.querySelector(".go-now")!.addEventListener("click", () => {
    pause();
    restore(new Date(Math.floor(Date.now() / 60000) * 60000));
    render();
  });
  for (const control of [date, time]) {
    control.addEventListener("input", manual, true);
    control.addEventListener("focus", pause);
  }
  return { manual, sync, restore, pause };
}
