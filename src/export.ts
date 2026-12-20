import { parseSnapshot, shareURL, type Snapshot } from "./snapshot";
import { targetById } from "./targets";

function download(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

async function chartImage(source: HTMLCanvasElement, shot: Snapshot) {
  const image = document.createElement("canvas");
  const scale = window.devicePixelRatio;
  image.width = source.width;
  image.height = source.height + Math.round(80 * scale);
  const ctx = image.getContext("2d")!;
  ctx.fillStyle = "#101620";
  ctx.fillRect(0, 0, image.width, image.height);
  ctx.drawImage(source, 0, 0);
  ctx.translate(0, source.height);
  ctx.scale(scale, scale);
  const width = image.width / scale - 40;
  ctx.font = "bold 17px sans-serif";
  ctx.fillStyle = "#f3dbad";
  const title = shot.target ? targetById.get(shot.target)?.name : "";
  const mode = { modern: "现代星座", traditional: "传统星官", compare: "中西对照" }[shot.settings.mode];
  ctx.fillText(["Altair Meridian", mode, title].filter(Boolean).join("  ·  "), 20, 29, width);
  ctx.font = "14px sans-serif";
  ctx.fillStyle = "#c5cddd";
  ctx.fillText([shot.site.name, shot.date, shot.time, shot.site.timeZone].join("  ·  "), 20, 56, width);
  if (shot.night) {
    const pixels = ctx.getImageData(0, 0, image.width, image.height);
    const p = pixels.data;
    for (let i = 0; i < p.length; i += 4) {
      p[i] = .22 * p[i] + .67 * p[i+1] + .08 * p[i+2] - .045 * 255;
      p[i+1] = p[i+2] = 0;
    }
    ctx.putImageData(pixels, 0, 0);
  }
  return new Promise<Blob>((resolve, reject) => image.toBlob(blob => blob ? resolve(blob) : reject()));
}

export function bindExport(dialog: HTMLDialogElement, capture: () => { data: Snapshot; canvas: HTMLCanvasElement } | undefined,
  restore: (shot: Snapshot) => void) {
  const message = dialog.querySelector("#export-message")!;
  const field = dialog.querySelector<HTMLInputElement>("#share-url")!;
  const upload = dialog.querySelector<HTMLInputElement>("#import-file")!;
  for (const action of ["png", "json", "share"]) {
    dialog.querySelector("#export-" + action)!.addEventListener("click", async () => {
      const shot = capture();
      field.hidden = true;
      if (!shot) {
        message.textContent = "请先选择有效的日期和时间。";
        return;
      }
      const { data, canvas } = shot;
      const name = "altair-" + data.date + "-" + data.time.replace(":", "");
      if (action === "share") {
        field.value = shareURL(window.location.href, data);
        field.hidden = false;
        field.select();
        try {
          await navigator.clipboard.writeText(field.value);
          message.textContent = "链接已复制，可在新窗口打开。";
        } catch {
          message.textContent = "请手动复制下方链接。";
        }
        return;
      }
      try {
        const blob = action === "png" ? await chartImage(canvas, data)
          : new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        download(blob, name + "." + action);
        message.textContent = "已生成 " + name + "." + action;
      } catch {
        message.textContent = "导出失败，请缩小浏览器窗口后重试。";
      }
    });
  }
  dialog.querySelector("#import-json")!.addEventListener("click", () => upload.click());
  upload.addEventListener("change", async () => {
    const file = upload.files?.[0];
    upload.value = "";
    if (!file) return;
    const shot = file.size <= 16384 ? parseSnapshot(await file.text().catch(() => "")) : undefined;
    if (!shot) {
      message.textContent = "文件无效或版本不支持，已保留当前星图。";
      return;
    }
    dialog.close();
    restore(shot);
  });
  dialog.addEventListener("close", () => {
    field.hidden = true;
    field.value = "";
    message.textContent = "";
  });
}
