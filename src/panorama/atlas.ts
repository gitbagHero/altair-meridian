// David Lorenz, world2025_low3. The source is an indexed, unfiltered raster.
// Look up published categories only. Do not infer continuous SQM or Bortle values.
export const edition = {
  year: 2025, published: "2026-08-02",
  url: "https://djlorenz.github.io/astronomy/lp2025/world2025_low3.png",
  digest: "eb6a5067bc701055a12b4193ff104f790ebdcb05f9ac7a9fefc174f53fdc5b4e",
};
export const edges = [0,.01,.06,.11,.19,.33,.58,1,1.73,3,5.2,9,15.59,27,46.77];
const levels = [1,2,0,3,4,5,6,7,8,9,10,11,12,13,14];
const width = 14400, height = 5600, stride = 1 + width / 2;
export function cell({latitude,longitude}: {latitude:number;longitude:number}) {
  if (!(longitude >= -180 && longitude <= 180 && latitude >= -65 && latitude <= 75)) return;
  const x = Math.floor((longitude + 180) * 40) % width;
  const y = Math.min(height-1, Math.floor((75-latitude) * 40));
  return y*width + x;
}
export function category(bytes: Uint8Array, id: number) {
  const value = bytes[Math.floor(id/width) * stride + 1 + Math.floor(id%width/2)];
  if (value === undefined) return;
  return levels[id % 2 ? value & 15 : value >> 4];
}
export async function parseAtlas(file: ArrayBuffer) {
  const digest = await crypto.subtle.digest("SHA-256", file);
  const hex = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,"0")).join("");
  if (hex !== edition.digest) throw new Error("图集版本或完整性校验失败");
  const view = new DataView(file);
  const chunks: ArrayBuffer[] = [];
  for (let i=8; i<file.byteLength;) {
    const size = view.getUint32(i);
    if (view.getUint32(i+4) === 0x49444154) chunks.push(file.slice(i+8,i+8+size));
    i += 12 + size;
  }
  const stream = new Blob(chunks).stream().pipeThrough(new DecompressionStream("deflate"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  if (bytes.length !== height*stride) throw new Error("图集尺寸异常");
  for (let i=0; i<bytes.length; i+=stride) if (bytes[i] !== 0) throw new Error("图集行编码异常");
  return bytes;
}
