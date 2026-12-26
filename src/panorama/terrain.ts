import sample from "./boulder.json";
import { blend } from "./daylight";
import { paintResidences, roofAngle } from "./residences";
import { direction, radians, type Aim, type Projection } from "./camera";

export type Profile = {
  angles:Float32Array; layer:HTMLCanvasElement;
  photo:{image:ImageData; north:number; horizon:number; trace:Float32Array};
};
export type Landscape = "none" | "hills" | "city" | "boulder" | Profile;
export const boulder = {name:"博尔德样点",latitude:sample.latitude,longitude:sample.longitude,timeZone:"America/Denver"};
const samples = 360 * 50;

function ring(fn: (az: number) => number) {
  return Float32Array.from({ length: samples }, (_, i) => fn(i * 360 / samples));
}
function index(i: number) { return (i % samples + samples) % samples; }
function height(table: Float32Array, az: number) {
  const f = az * table.length / 360;
  const i = Math.floor(f);
  const at = (i%table.length+table.length)%table.length;
  return table[at]*(1-(f-i))+table[(at+1)%table.length]*(f-i);
}
export function random(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Periodic noise keeps the terrain continuous where east and west meet north.
const rand = random(550);
function noise(count: number) {
  const values = Array.from({ length: count }, () => rand() * 2 - 1);
  return (az: number) => {
    const k = az / 360 * count, i = Math.floor(k);
    const a = k - i, t = a * a * (3 - 2 * a);
    return values[i] * (1 - t) + values[(i + 1) % count] * t;
  };
}
function ridge(base: number, span: number, scale: number) {
  const layers = Array.from({ length: 10 }, (_, i) => noise(scale * 2 ** i));
  return ring(az => {
    const detail = layers.reduce((s, layer, i) => s + layer(az) * .58 ** i, 0);
    const valley = .08 + .92 * Math.min(1, (1 - Math.cos((az - 69) * radians)) * 13);
    return Math.min(5.95, Math.max(.12, base + span * detail) * valley);
  });
}
const distant = ridge(3.25, 1.84, 14);
const near = ridge(1.74, 1.15, 24);
const grove = ridge(.53, .43, 40);
// Conifers in clumps of different ages, measured in angular height.
for (let group = 0; group < 80; group++) {
  const center = rand() * samples;
  if (Math.abs(center / 50 - 69) < 12) continue;
  const size = .55 + rand() ** 3 * 3.7;
  for (let tree = 0; tree < 12; tree++) {
    const at = index(Math.round(center + (rand() - .5) * 340));
    const h = size * (.38 + .62 * rand());
    const width = Math.ceil(h * (6 + 5 * rand()));
    for (let dx = -width; dx <= width; dx++) {
      const i = index(at + dx);
      const crown = h * (1 - Math.abs(dx) / width) * (.7 + .3 * rand());
      grove[i] = Math.max(grove[i], crown + .25);
    }
  }
}
const street = ring(az => .34 + .18 * Math.cos(az * radians * 33) + rand() * .12);
const hedge = ring(az => {
  const offset = (az + 30) % 90;
  const tree = [7, 10, 15, 23, 25, 44, 52, 53, 72, 79, 83]
    .reduce((h, at) => Math.max(h, Math.max(0, 1 - ((offset - at) / 1.8) ** 2) ** .45 * (1.7 + Math.sin(at))), 0);
  return Math.min(1, Math.max(0, Math.min(offset - 4, 86 - offset))) *
    (.16 + .24 * rand() + tree * (.82 + .18 * rand()));
});
const skyline = distant.map((v, i) => Math.max(v, near[i], grove[i]));

const profile=Float32Array.from(sample.angles);
const mountains=ring(az=>height(profile,az));

export function obstruction(scene: Landscape, az: number) {
  if (scene==="boulder") return height(mountains,az);
  if (typeof scene==="object") return height(scene.angles,az);
  if (scene === "city") return Math.max(roofAngle(az), height(street, az), height(hedge, az));
  return scene === "none" ? 0 : height(skyline, az);
}
export function blocked(scene: Landscape, aim: Aim) {
  return aim.altitude < obstruction(scene, aim.azimuth);
}

export function sightLine(p: Projection, x: number, y: number) {
  const dx = (x - p.width / 2) / p.focal, dy = (p.height / 2 - y) / p.focal;
  const v = p.forward.map((value, i) => value + p.right[i] * dx + p.up[i] * dy);
  return { azimuth: Math.atan2(v[0], v[1]) / radians, altitude: Math.atan2(v[2], Math.hypot(v[0], v[1])) / radians };
}

function hill(ctx: CanvasRenderingContext2D, p: Projection, table: Float32Array, color: string | CanvasGradient) {
  const mid = Math.round(p.view.azimuth * samples / 360);
  const span = Math.ceil(Math.min(89.98, Math.atan2(p.width / 2, p.focal) / radians + 9) * samples / 360);
  ctx.beginPath();
  ctx.moveTo(-p.width, p.height * 2);
  for (let i = mid - span; i <= mid + span; i++) {
    const v = direction({ azimuth: i * 360 / samples, altitude: table[index(i)] });
    const pt = p.project(v);
    if (pt) ctx.lineTo(pt.x, pt.y);
  }
  ctx.lineTo(p.width * 2, p.height * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

// World-space grass is deterministic. Build only rows that have entered the
// frustum, keeping the original random sequence and draw order.
const grass: Float64Array[] = [];
const seedGrass = random(1701);
function grassRow(row: number) {
  if (grass[row]) return grass[row];
  const data = new Float64Array(480 * 4);
  for (let j=0; j<480; j++) {
    const r = 1 / (.015 + .9 * ((row + 1.6 * seedGrass()) / 170) ** 2);
    const angle = (j + seedGrass()) * Math.PI / 240;
    const x = r * Math.sin(angle), z = r * Math.cos(angle);
    const scale = seedGrass();
    const k = j*4;
    data[k] = x;
    data[k+1] = z;
    data[k+2] = z > 0 && Math.abs(x-bend(z)) < .55 ? -1 : scale;
    data[k+3] = Math.sin(angle * 1241) * .45;
  }
  return grass[row] = data;
}
const bend = (z: number) => 1.6 * Math.sin(z / 8) + .9 * Math.sin(z / 3.8);

// A level meadow with a wandering trail, projected from an eye height of 1.6 m.
function meadow(ctx: CanvasRenderingContext2D, p: Projection, light: number) {
  const horizon = p.height / 2 + p.focal * Math.tan(p.view.altitude * radians);
  if (horizon >= p.height) return;
  const fill = ctx.createLinearGradient(0, horizon, 0, horizon + .52 * p.focal);
  fill.addColorStop(0, blend([18,34,41], [107,128,75], light));
  fill.addColorStop(1, blend([5,12,18], [62,86,42], light));
  ctx.fillStyle = fill;
  ctx.fillRect(0, horizon, p.width, p.height - horizon);
  const a = (150 - p.view.azimuth) * radians;
  const pitch = p.view.altitude * radians;
  const cos = Math.cos(pitch), sin = Math.sin(pitch);
  // Project the trail from fixed metre coordinates, clipping at the near plane.
  const road = new Path2D();
  for (const sign of [-1, 1]) {
    for (let step = 0; step <= 250; step++) {
      const z = .4 + 60 * ((sign < 0 ? step : 250 - step) / 250) ** 2;
      const x = bend(z) + sign * (.58 + .042 * Math.sin(z * 11));
      const d = Math.max(.05, (z * Math.cos(a) - x * Math.sin(a)) * cos - 1.6 * sin);
      road.lineTo(p.width / 2 + p.focal * (x * Math.cos(a) + z * Math.sin(a)) / d,
        horizon + p.focal * 1.6 / (cos * d));
    }
  }
  ctx.fillStyle = blend([33,43,49], [181,162,117], light);
  ctx.fill(road);
  const ca = Math.cos(a), sa = Math.sin(a);
  for (let row = 0; row < 170; row++) {

    const far = cos / (.015 + .9*(row/170)**2) - 1.6*sin;
    if (far <= 0 || horizon + p.focal*1.6/(cos*far) > p.height+32) break;
    const data = grassRow(row);
    ctx.beginPath();
    for (let k = 0; k < data.length; k+=4) {
      const scale = data[k+2];
      if (scale < 0) continue;
      const d = (data[k+1]*ca - data[k]*sa) * cos - 1.6 * sin;
      if (d <= 0) continue;
      const y = horizon + p.focal * 1.6 / (cos * d);
      const x = p.width / 2 + p.focal * (data[k]*ca + data[k+1]*sa) / d;
      if (x < -20 || x > p.width + 20 || y > p.height + 32) continue;
      const h = Math.min(30, .5 + p.focal * .1 * scale / d);
      ctx.moveTo(x, y);
      ctx.lineTo(x + h * data[k+3], y - h);
    }
    ctx.strokeStyle = row % 3 ? "#0b171a38" : blend([74,97,88], [222,224,143], light);
    ctx.globalAlpha = row % 3 ? 1 : .23;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

export function paintTerrain(ctx: CanvasRenderingContext2D, p: Projection, scene: Landscape, light: number, moving = false) {
  if (scene==="boulder") {
    if (sightLine(p,0,p.height).altitude<=11) {
      hill(ctx,p,mountains,blend([17,33,48],[86,111,136],light));
      meadow(ctx,p,light);
    }
    return;
  }
  if (typeof scene==="object") return rasterTerrain(ctx,p,scene,light,moving);
  if (scene === "none" || sightLine(p, 0, p.height).altitude > (scene === "city" ? 15 : 6)) return;
  if (scene === "city") {
    hill(ctx, p, street, blend([19,35,55], [96,123,137], light));
    const horizon = p.height / 2 + p.focal * Math.tan(p.view.altitude * radians);
    if (horizon < p.height) {
      const floor = ctx.createLinearGradient(0, horizon, 0, horizon + p.focal * .45);
      floor.addColorStop(0, blend([30,46,64], [153,159,163], light));
      floor.addColorStop(.24, blend([18,30,44], [140,145,147], light));
      floor.addColorStop(1, blend([8,15,26], [109,117,125], light));
      ctx.fillStyle = floor;
      ctx.fillRect(0, horizon, p.width, p.height - horizon);
      // Paving joints on the horizontal plaza.
      ctx.beginPath();
      for (let line = -30; line <= 30; line++) {
        for (const axis of [0,1]) {
          let started = false;
          for (let i = -30; i <= 30; i++) {
            const pt = p.project(axis ? [line*2, i*2, -1.6] : [i*2, line*2, -1.6]);
            if (!pt) { started = false; continue; }
            if (!started) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
            started = true;
          }
        }
      }
      ctx.strokeStyle = "#02081350";
      ctx.stroke();
    }
    paintResidences(ctx, p, light);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, p.width, horizon + p.focal * .033);
    ctx.clip();
    // Shade the existing hedge down to the paving without moving its outline.
    const foliage = ctx.createLinearGradient(0,horizon-p.focal*.045,0,horizon+p.focal*.033);
    foliage.addColorStop(0,blend([18,33,41],[80,111,73],light));
    foliage.addColorStop(.57,blend([9,21,27],[50,81,59],light));
    foliage.addColorStop(1,blend([4,11,19],[27,50,43],light));
    hill(ctx,p,hedge,foliage);
    ctx.restore();
    return;
  }
  hill(ctx, p, distant, blend([32,53,74], [107,136,150], light));
  hill(ctx, p, near, blend([16,34,51], [77,108,109], light));
  hill(ctx, p, grove, blend([7,18,28], [44,74,63], light));
  meadow(ctx, p, light);
}

// A horizontal pan changes only the longitude of each ray. Keep the angular
// offsets for one pitch and focal length, limited to rows that can hit terrain.
export function photoRays(p:Projection,w:number,h:number,peak:number,storage?:Float64Array) {
  const pitch = p.view.altitude*radians;
  const cos = Math.cos(pitch), sin = Math.sin(pitch);
  const half = Math.ceil(w/2);
  const limit = Math.tan(peak*radians);
  const edge = p.width/(2*p.focal);
  const scale = p.height/p.focal;
  let first=0;
  for (;first<h;first++) {
    const dy=(.5-(first+.5)/h)*scale;
    const up=sin+dy*cos, forward=cos-dy*sin;
    // For a sky ray the lowest elevation in a row occurs at its outer edges.
    if (up<=limit*Math.hypot(forward,edge)) break;
  }
  const size=(h-first)*half*2;
  const offsets=storage && storage.length>=size ? storage : new Float64Array(size);
  for(let j=first,k=0;j<h;j++) {
    const dy=(.5-(j+.5)/h)*scale;
    const up=sin+dy*cos, forward=cos-dy*sin;
    for(let i=0;i<half;i++) {
      const dx=((i+.5)/w-.5)*p.width/p.focal;
      offsets[k++]=Math.atan2(dx,forward)/radians;
      offsets[k++]=Math.atan2(up,Math.sqrt(dx*dx+forward*forward))/radians;
    }
  }
  return {first,half,offsets};
}

// Bound pixel count in both portrait and landscape. Small windows already
// within budget retain their native resolution throughout the gesture.
export function photoSize(width:number,height:number,moving:boolean) {
  const budget=moving ? Math.sqrt(256000*width/height) : 1120;
  const w=Math.max(1,Math.min(1120,Math.ceil(width),Math.floor(budget)));
  return {w,h:Math.ceil(w*height/width)};
}

function rasterCache(p:Projection,scene:Profile,w:number,h:number) {
  const layer = scene.layer;
  layer.width=w; layer.height=h;
  const buffer=layer.getContext("2d")!;
  const peak=scene.angles.reduce((max,v)=>Math.max(max,v),0);
  const rays=photoRays(p,w,h,peak);
  return {width:p.width,height:p.height,pitch:p.view.altitude,fov:p.view.fov,peak,
    buffer,pixels:buffer.createImageData(w,h),...rays};
}
const rasters=new WeakMap<Profile,ReturnType<typeof rasterCache>>();

function rasterTerrain(ctx:CanvasRenderingContext2D,p:Projection,scene:Profile,light:number,moving:boolean) {
  const {photo} = scene;
  const {w,h}=photoSize(p.width,p.height,moving);
  let cache=rasters.get(scene);
  if (!cache || cache.width!==p.width || cache.height!==p.height ||
      cache.pixels.width!==w || cache.pixels.height!==h) {
    cache=rasterCache(p,scene,w,h);
    rasters.set(scene,cache);
  } else if (cache.pitch!==p.view.altitude || cache.fov!==p.view.fov) {
    const rays=photoRays(p,w,h,cache.peak,cache.offsets);
    // Rows vacated when looking up must no longer cover the sky.
    if (rays.first>cache.first) cache.buffer.clearRect(0,cache.first,w,rays.first-cache.first);
    Object.assign(cache,rays,{pitch:p.view.altitude,fov:p.view.fov});
  }
  const {first,half,offsets,buffer,pixels}=cache;
  if (first===h) return;
  const gain=.19+.81*light;
  const data=pixels.data, image=photo.image;
  for(let j=first;j<h;j++) {
    for(let i=0;i<w;i++) {
      const index=((j-first)*half+(i<half?i:w-1-i))*2;
      const az=p.view.azimuth+(i<half?offsets[index]:-offsets[index]);
      const alt=offsets[index+1];
      const k=(j*w+i)*4;
      if (alt>obstruction(scene,az)) { data[k+3]=0; continue; }
      const u=Math.floor(((az+photo.north+720)%360)/360*image.width);
      const v=Math.min(image.height-1,Math.max(0,Math.floor((photo.horizon-alt/180)*image.height)));
      const source=(v*image.width+u)*4;
      for(let c=0;c<3;c++) data[k+c]=image.data[source+c]*gain;
      data[k+3]=255;
    }
  }
  buffer.putImageData(pixels,0,0,0,first,w,h-first);
  ctx.drawImage(scene.layer,0,0,p.width,p.height);
}
