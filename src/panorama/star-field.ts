import { transmission } from "./visibility";
import { smooth, type SkyLight } from "./daylight";
import { intensity, type Mark, type Model } from "./sky-model";
import type { Projection } from "./camera";

const vertex = `#version 300 es
layout(location=0) in vec3 direction;
layout(location=1) in vec3 color;
layout(location=2) in float flux;
uniform mat3 basis;
uniform vec2 scale;
uniform float ratio;
out vec3 tint;
out float power;
out float size;
void main() {
  vec3 local = direction * basis;
  gl_Position = vec4(local.xy * scale, 0., local.z);
  size = ceil(4. + flux * 34.);
  gl_PointSize = size * ratio;
  tint = color;
  power = flux;
}`;

const fragment = `#version 300 es
precision highp float;
in vec3 tint;
in float power;
in float size;
uniform bool enhanced;
out vec4 pixel;
void main() {
  if (power <= 0.) discard;
  vec2 p = (gl_PointCoord - .5) * size;
  float r = length(p);
  float core = exp(-dot(p,p) / (0.26 + 2.1 * power * power));
  float glow = exp(-r / (1. + 3. * power)) * .54 * power;
  float spike = exp(-min(abs(p.x),abs(p.y))*2.5 - r*.24) * power * power;
  float strength = core * min(1.5, .12 + 2.6*power) + glow + spike;
  // Confine the halo to the existing point sprite and taper before its edge.
  if (enhanced && power > .18) {
    float halo = exp(-r*r / (10. + 115.*power*power));
    strength += .34 * power * smoothstep(.18,.65,power) * halo * (1. - smoothstep(.33,.5,r/size));
  }
  pixel = vec4(tint * strength, min(1.,strength));
}`;

function shader(gl: WebGL2RenderingContext, type: number, code: string) {
  const obj = gl.createShader(type)!;
  gl.shaderSource(obj, code);
  gl.compileShader(obj);
  if (!gl.getShaderParameter(obj, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(obj) ?? "shader");
  return obj;
}

function pointRenderer(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()!;
  gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "program");
  gl.useProgram(program);
  const basis = gl.getUniformLocation(program, "basis");
  const scale = gl.getUniformLocation(program, "scale");
  const ratio = gl.getUniformLocation(program, "ratio");
  const enhanced = gl.getUniformLocation(program, "enhanced");
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [i, count] of [3, 3, 1].entries()) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, count, gl.FLOAT, false, 28, 12 * i);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  let previous: SkyLight | undefined;
  return (model: Model, p: Projection, density: number, sky: SkyLight, glow: boolean) => {
    if (sky !== previous) {
      const data = new Float32Array(7 * model.points.length);
      model.points.forEach(({ vector, magnitude, color }, i) => {
        data.set(vector, i * 7);
        const rgb = parseInt(color.slice(1), 16);
        data[7*i+3] = (rgb >> 16) / 255;
        data[7*i+4] = ((rgb >> 8) & 255) / 255;
        data[7*i+5] = (rgb & 255) / 255;
        const visibility = transmission(sky, model.points[i]);
        data[7*i+6] = visibility < .015 ? 0 : intensity(magnitude) * visibility;
      });
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      if (gl.getError() !== gl.NO_ERROR) throw new Error("Star buffer unavailable");
      previous = sky;
    }
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniformMatrix3fv(basis, false, [...p.right, ...p.up, ...p.forward]);
    gl.uniform2f(scale, 2 * p.focal / p.width, 2 * p.focal / p.height);
    gl.uniform1f(ratio, density);
    gl.uniform1i(enhanced, Number(glow));
    gl.drawArrays(gl.POINTS, 0, model.points.length);
  };
}

export function starField(canvas: HTMLCanvasElement, redraw: () => void) {
  let draw: ReturnType<typeof pointRenderer> | undefined;
  function start() {
    try {
      const gl = canvas.getContext("webgl2", { alpha: true, antialias: false });
      if (gl) draw = pointRenderer(gl);
    } catch { draw = undefined; }
    canvas.dataset.renderer = draw ? "webgl2" : "canvas";
  }
  start();
  canvas.addEventListener("webglcontextlost", e => {
    e.preventDefault();
    draw = undefined;
    canvas.dataset.renderer = "canvas";
    redraw();
  });
  canvas.addEventListener("webglcontextrestored", () => { start(); redraw(); });
  return (model: Model, p: Projection, density: number, ctx: CanvasRenderingContext2D, marks: Mark[], sky: SkyLight, glow: boolean) => {
    if (draw) {
      try { return draw(model,p,density,sky,glow); }
      catch {
        // A driver can reject an allocation without a context-loss event.
        draw = undefined;
        canvas.dataset.renderer = "canvas";
        canvas.width = canvas.width;
      }
    }
    for (const { x, y, light } of marks) {
      if (light.radius) continue;
      const flux = intensity(light.magnitude);
      const visible = transmission(sky, light);
      const power = flux * visible;
      if (glow && power > .18) {
        const radius = Math.ceil(4 + power*34) / 2;
        const halo = ctx.createRadialGradient(x,y,0,x,y,radius);
        halo.addColorStop(0,light.color);
        halo.addColorStop(.5,light.color+"80");
        halo.addColorStop(1,light.color+"00");
        ctx.fillStyle = halo;
        ctx.globalAlpha = .34 * power * smooth(.18,.65,power);
        ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
      }
      ctx.fillStyle = light.color;
      ctx.globalAlpha = Math.min(1, .18 + flux * 1.8) * visible;
      ctx.beginPath();
      ctx.arc(x, y, .4 + flux * 1.65, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
}
