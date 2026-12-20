import { instantAt, wallTime } from "./observation";

export function advance(instant: Date, minutes: number, zone: string, maxDate: string) {
  const next = new Date(instant.getTime() + minutes * 60000);
  const local = wallTime(next, zone);
  const atLimit = local.slice(0, 16) >= maxDate + "T23:59";
  return atLimit
    ? { instant: instantAt(maxDate, "23:59", zone)!, date: maxDate, time: "23:59", atLimit }
    : { instant: next, date: local.slice(0, 10), time: local.slice(11, 16), atLimit };
}

export function setupPlayback(
  date: HTMLInputElement, time: HTMLInputElement, zone: () => string, render: () => void,
) {
  const toggle = document.querySelector<HTMLButtonElement>("#play")!;
  const speed = document.querySelector<HTMLSelectElement>("#speed")!;
  const stamp = document.querySelector("#playback-date")!;
  let frame: number | undefined;
  let previous = 0, fraction = 0;
  // Preserve the exact UTC minute through a repeated local hour, including after pause.
  let pinned: ReturnType<typeof advance> | undefined;

  function current() {
    if (!date.validity.valid || !time.validity.valid) return null;
    if (pinned && pinned.date === date.value && pinned.time === time.value) return pinned.instant;
    return instantAt(date.value, time.value, zone());
  }

  function pause() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    toggle.textContent = "播放";
    toggle.setAttribute("aria-pressed", "false");
  }

  function manual() {
    pause();
    pinned = undefined;
  }

  function apply(instant: Date, minutes: number) {
    pinned = advance(instant, minutes, zone(), date.max);
    date.value = pinned.date;
    time.value = pinned.time;
    if (pinned.atLimit) pause();
    render();
  }

  function tick(now: number) {
    fraction += Math.max(0, now - previous) * Number(speed.value) / 1000;
    previous = now;
    const minutes = Math.floor(fraction);
    if (minutes) {
      fraction -= minutes;
      const instant = current();
      if (!instant) return pause();
      apply(instant, minutes);
    }
    if (frame !== undefined) frame = requestAnimationFrame(tick);
  }

  toggle.addEventListener("click", () => {
    if (frame !== undefined) return pause();
    previous = performance.now();
    fraction = 0;
    frame = requestAnimationFrame(tick);
    toggle.textContent = "暂停";
    toggle.setAttribute("aria-pressed", "true");
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  for (const button of document.querySelectorAll(".go-now")) {
    button.addEventListener("click", () => {
      pause();
      apply(new Date(Math.floor(Date.now() / 60000) * 60000), 0);
    });
  }
  for (const control of document.querySelectorAll("#date, #time, #expanded-date, #expanded-time")) {
    control.addEventListener("input", manual, true);
    control.addEventListener("focus", pause);
  }
  for (const strip of document.querySelectorAll(".timeline-strip")) {
    strip.addEventListener("pointerdown", pause);
    strip.addEventListener("wheel", pause, { passive: true });
  }

  return {
    pause, manual,
    restore(instant: Date) {
      pause();
      pinned = { instant, date: date.value, time: time.value, atLimit: false };
    },
    sync() {
      const instant = current();
      toggle.disabled = !instant || (date.value === date.max && time.value === "23:59");
      stamp.textContent = instant ? `${date.value} ${time.value}` : "无效时刻";
      return instant;
    },
  };
}
