/* CRT post-process. Everything is drawn in greyscale into an offscreen 2D
   canvas; this shader bends it through a curved tube, tints it with the
   chosen phosphor, adds bloom, scanlines, an aperture grille and a power
   collapse. If WebGL is missing, the 2D canvas is shown as-is (tinted with CSS). */

const VERT = `
attribute vec2 p;
varying vec2 uv;
void main(){ uv = p*0.5+0.5; uv.y = 1.0-uv.y; gl_Position = vec4(p,0.,1.); }`;

const FRAG = `
precision mediump float;
varying vec2 uv;
uniform sampler2D tex;
uniform vec2 res;
uniform vec3 phos;
uniform vec3 hot;
uniform float time;
uniform float power;   // 0 off .. 1 on
uniform float curve;
uniform float glitch;

vec2 bend(vec2 c){
  c = c*2.0-1.0;
  vec2 o = abs(c.yx)/vec2(5.2,4.2)*curve;
  c = c + c*o*o;
  return c*0.5+0.5;
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }

void main(){
  vec2 c = bend(uv);
  // power collapse: squash to a line, then to a dot
  float py = clamp(power*2.0, 0.0, 1.0);
  float px = clamp(power*2.0-1.0, 0.0, 1.0);
  vec2 cc = c - 0.5;
  float sy = mix(0.004, 1.0, py*py);
  float sx = mix(0.02, 1.0, px);
  cc.y /= sy; cc.x /= mix(sx, 1.0, py);
  vec2 q = cc + 0.5;

  // edge of tube
  vec2 e = smoothstep(vec2(0.0), vec2(0.012), c) * smoothstep(vec2(0.0), vec2(0.012), 1.0-c);
  float edge = e.x*e.y;

  // tiny horizontal tear when glitching
  float tear = glitch * (step(0.985, hash(vec2(floor(q.y*90.0), floor(time*14.0)))) * 0.012);
  q.x += tear;

  vec2 px1 = 1.0/res;
  float base = texture2D(tex, q).r;
  // chromatic offset in luma space (fake RGB misconvergence)
  float lr = texture2D(tex, q + vec2(px1.x*0.9, 0.)).r;
  float lb = texture2D(tex, q - vec2(px1.x*0.9, 0.)).r;

  // bloom: 2 rings of taps
  float b = 0.0;
  for (int i=0;i<8;i++){
    float a = float(i)*0.785398;
    vec2 d = vec2(cos(a), sin(a));
    b += texture2D(tex, q + d*px1*3.0).r;
    b += texture2D(tex, q + d*px1*7.5).r*0.6;
  }
  b /= 12.8;

  float lum = base + b*0.85;
  // scanlines + aperture grille
  float scan = 0.78 + 0.22*sin((q.y*res.y)*3.14159);
  float grille = 0.9 + 0.1*sin(gl_FragCoord.x*2.094);
  float flick = 0.985 + 0.015*sin(time*120.0);
  float noise = (hash(gl_FragCoord.xy + time) - 0.5)*0.05;

  vec3 col = phos * lum;
  col.r += (lr-base)*0.18*phos.r;
  col.b += (lb-base)*0.18*phos.b;
  col = mix(col, hot, clamp(base*base*0.55, 0.0, 1.0));   // white-hot cores
  col *= scan*grille*flick;
  col += noise*phos*0.6;
  col += phos*0.018; // phosphor floor: a lit tube is never pure black

  // vignette
  vec2 v = c*(1.0-c);
  float vig = pow(clamp(v.x*v.y*18.0, 0.0, 1.0), 0.28);
  col *= vig;

  // power-off afterglow dot
  float dotg = (1.0-py) * exp(-length((c-0.5)*vec2(1.0, 1.6))*38.0) * 2.2 * step(0.001, power+0.02);
  col += hot*dotg;

  float inside = step(abs(cc.y), 0.5)*step(abs(cc.x), 0.5);
  gl_FragColor = vec4(col*edge*inside + hot*dotg*edge, 1.0);
}`;

export type RGB = [number, number, number];

export class CrtScreen {
  readonly src: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private gl: WebGLRenderingContext | null = null;
  private loc: Record<string, WebGLUniformLocation | null> = {};
  private texture: WebGLTexture | null = null;
  phos: RGB = [1, 0.54, 0.24];
  hot: RGB = [1, 0.93, 0.78];
  power = 1;
  glitch = 0;
  curve = 1;
  readonly webgl: boolean;

  constructor(private out: HTMLCanvasElement) {
    this.src = document.createElement("canvas");
    this.ctx = this.src.getContext("2d", { alpha: false })!;
    let gl: WebGLRenderingContext | null = null;
    try {
      gl = out.getContext("webgl", { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true }) as WebGLRenderingContext | null;
    } catch {
      gl = null;
    }
    this.webgl = !!gl && this.setup(gl);
    if (!this.webgl) {
      // fall back: show the source canvas directly
      this.src.className = out.className + " crt-fallback";
      out.replaceWith(this.src);
    }
  }

  private setup(gl: WebGLRenderingContext) {
    const sh = (type: number, s: string) => {
      const o = gl.createShader(type)!;
      gl.shaderSource(o, s);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) {
        console.warn(gl.getShaderInfoLog(o));
        return null;
      }
      return o;
    };
    const v = sh(gl.VERTEX_SHADER, VERT);
    const f = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!v || !f) return false;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, v);
    gl.attachShader(prog, f);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    for (const n of ["tex", "res", "phos", "hot", "time", "power", "curve", "glitch"]) this.loc[n] = gl.getUniformLocation(prog, n);
    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    this.gl = gl;
    return true;
  }

  resize(w: number, h: number, dpr: number) {
    const W = Math.max(2, Math.round(w * dpr));
    const H = Math.max(2, Math.round(h * dpr));
    this.src.width = W;
    this.src.height = H;
    if (this.gl) {
      this.out.width = W;
      this.out.height = H;
      this.gl.viewport(0, 0, W, H);
    } else {
      this.src.style.width = w + "px";
      this.src.style.height = h + "px";
    }
  }

  present(time: number) {
    const gl = this.gl;
    if (!gl) return;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.src);
    gl.uniform1i(this.loc.tex, 0);
    gl.uniform2f(this.loc.res, this.src.width, this.src.height);
    gl.uniform3f(this.loc.phos, ...this.phos);
    gl.uniform3f(this.loc.hot, ...this.hot);
    gl.uniform1f(this.loc.time, time);
    gl.uniform1f(this.loc.power, this.power);
    gl.uniform1f(this.loc.curve, this.curve);
    gl.uniform1f(this.loc.glitch, this.glitch);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}

export const PHOSPHORS: { id: string; label: string; key: string; rgb: RGB; hot: RGB; css: string }[] = [
  { id: "ember", label: "Ember", key: "1", rgb: [1, 0.5, 0.2], hot: [1, 0.9, 0.72], css: "#ff8a3d" },
  { id: "amber", label: "Amber", key: "2", rgb: [1, 0.72, 0.18], hot: [1, 0.95, 0.75], css: "#ffb12e" },
  { id: "pearl", label: "Pearl", key: "3", rgb: [0.92, 0.88, 0.84], hot: [1, 1, 1], css: "#f4ede8" },
  { id: "signal", label: "Signal", key: "4", rgb: [0.36, 1, 0.55], hot: [0.85, 1, 0.9], css: "#57f287" },
];
