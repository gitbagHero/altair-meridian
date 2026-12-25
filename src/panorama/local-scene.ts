import type { Site } from "../favorites";
import { boulder, type Landscape, type Profile } from "./terrain";

export function photoProfile(rows: Float32Array, north:number, horizon:number) {
  const shift = Math.round(north/360*rows.length);
  return rows.map((_,i)=>Math.max(0,Math.min(89,(horizon-rows[(i+shift)%rows.length])*180)));
}

export function localScene(select:HTMLSelectElement,schedule:()=>void,pause:()=>void,site:()=>Site,change:(s:Site)=>void) {
  const get = <T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
  const dialog=get<HTMLDialogElement>("photo-editor"), file=get<HTMLInputElement>("photo-file");
  const editor=get<HTMLCanvasElement>("trace"), ctx=editor.getContext("2d")!;
  const north=get<HTMLInputElement>("north"), level=get<HTMLInputElement>("level");
  const accept=get<HTMLButtonElement>("use-photo"), status=get("photo-status");
  const option=get<HTMLOptionElement>("photo-option");
  let saved:Profile|undefined, rows=new Float32Array(720), source:HTMLCanvasElement|undefined;
  let generation=0, previous=select.value;
  const horizon=()=>Number(level.value)/100;
  function show() {
    get("north-value").textContent=north.value+"°";
    get("level-value").textContent=level.value+"%";
    if (!source) return;
    const w=editor.width,h=editor.height;
    ctx.drawImage(source,0,0,w,h);
    ctx.fillStyle="#07152799"; ctx.beginPath(); ctx.moveTo(0,0);
    for (const [i,row] of rows.entries()) ctx.lineTo(i*w/rows.length,row*h);
    ctx.lineTo(w,rows[0]*h); ctx.lineTo(w,0); ctx.fill();
    ctx.strokeStyle="#ffc365"; ctx.lineWidth=3; ctx.stroke();
    ctx.fillStyle="#70f3ff";
    ctx.fillRect(0,horizon()*h,w,2);
    const x=w*Number(north.value)/360;
    ctx.fillRect(x,0,2,h);
    ctx.font="bold 18px system-ui"; ctx.fillText("北",Math.min(x+6,w-26),24);
  }
  function reset() { rows.fill(horizon()); show(); }
  get("clear-trace").onclick=reset;
  north.oninput=level.oninput=show;
  let point:{i:number;v:number}|undefined;
  function mark(e:PointerEvent) {
    const i=Math.max(0,Math.min(rows.length-1,Math.floor(e.offsetX/editor.clientWidth*rows.length)));
    const v=Math.min(horizon(),Math.max(0,e.offsetY/editor.clientHeight));
    if (point && point.i!==i) {
      for (let j=Math.min(point.i,i);j<=Math.max(point.i,i);j++)
        rows[j]=point.v+(v-point.v)*(j-point.i)/(i-point.i);
    } else rows[i]=v;
    point={i,v}; show();
  }
  editor.onpointerdown=e=>{
    if (!e.isPrimary || e.button!==0) return;
    editor.setPointerCapture(e.pointerId); mark(e);
  };
  editor.onpointermove=e=>{ if (editor.hasPointerCapture(e.pointerId)) mark(e); };
  editor.onlostpointercapture=()=>{ point=undefined; };
  file.onchange=async()=>{
    const image=file.files?.[0];
    if (!image) return;
    const ticket=++generation;
    accept.disabled=true;
    status.textContent="正在本机读取…";
    let bitmap:ImageBitmap|undefined;
    try {
      if (image.size>24*1024*1024 || !["image/jpeg","image/png","image/webp"].includes(image.type))
        throw Error("请使用 24 MB 以内的 JPEG、PNG 或 WebP 照片。");
      bitmap=await createImageBitmap(image);
      if (ticket!==generation) return;
      if (Math.abs(bitmap.width/bitmap.height-2)>.02) throw Error("需要宽高比 2:1 的完整球形全景。");
      source=document.createElement("canvas");
      source.width=Math.min(4096,bitmap.width); source.height=Math.round(source.width/2);
      source.getContext("2d")!.drawImage(bitmap,0,0,source.width,source.height);
      north.value="0"; level.value="50"; reset();
      get("photo-controls").hidden=false;
      status.textContent="蓝线标出正北和水平线。沿屋顶或山脊拖画金线，暗色区域将替换为模拟天空。";
      accept.disabled=false;
    } catch (error) {
      if (ticket!==generation) return;
      status.textContent=error instanceof DOMException ? "照片无法解码，请换一张。" : (error as Error).message;
    } finally { bitmap?.close(); }
  };
  function resetEditor() {
    generation++;
    source=undefined;
    file.value="";
    editor.width=editor.width;
  }
  function edit() {
    pause();
    resetEditor();
    status.textContent="选择一张 360° × 180° 全景。照片只留在本页，刷新即清除。";
    get("photo-controls").hidden=!saved;
    get("forget-photo").hidden=!saved;
    accept.disabled=!saved;
    dialog.showModal();
    if (!saved) return;
    status.textContent="可重新描画轮廓或选择另一张照片。关闭窗口会放弃本次修改。";
    const {image,north:n,horizon:h,trace} = saved.photo;
    source=document.createElement("canvas"); source.width=image.width; source.height=image.height;
    source.getContext("2d")!.putImageData(image,0,0);
    rows=trace.slice(); north.value=String(n); level.value=String(h*100); show();
  }
  function choose(value:string) {
    previous=select.value=value;
    schedule();
  }
  accept.onclick=()=>{
    if (!source) return;
    const image=source.getContext("2d")!.getImageData(0,0,source.width,source.height);
    const n=Number(north.value);
    saved={angles:photoProfile(rows,n,horizon()),layer:document.createElement("canvas"),
      photo:{image,north:n,horizon:horizon(),trace:rows.slice()}};
    option.hidden=false;
    choose("photo"); dialog.close();
  };
  get("forget-photo").onclick=()=>{
    saved=undefined; option.hidden=true;
    if (previous==="photo") choose("hills");
    dialog.close();
  };
  dialog.onclose=()=>{
    // A queued close event can arrive after another edit has started.
    if (!dialog.open) resetEditor();
  };
  const sample=get<HTMLDialogElement>("terrain-sample");
  let original:Site|undefined;
  get("use-sample").onclick=()=>{
    original ??= site();
    choose("boulder");
    get("leave-sample").hidden=false;
    change(boulder);
    sample.close();
  };
  function leave(restore:boolean) {
    const old=original;
    original=undefined;
    get("leave-sample").hidden=true;
    if (previous==="boulder") choose("hills");
    if (old && restore) change(old);
  }
  select.onchange=()=>{
    if (select.value==="boulder") {
      select.value=previous;
      pause(); sample.showModal();
      return;
    }
    if (select.value==="leave") { leave(true); return; }
    if (select.value==="edit") { select.value=previous; edit(); }
    else choose(select.value);
  };
  return {
    current:()=> (select.value==="photo" ? saved! : select.value) as Landscape,
    update(next:Site) { if (original && next!==boulder) leave(false); },
  };
}
