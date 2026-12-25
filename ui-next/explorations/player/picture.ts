// The film. There is no video here, so one is made from the artwork: cuts, a slow camera, moving water and
// mist, a little grain. It is drawn once per frame, and every small window shows a copy of that same frame.
// In Coast this is the one <video>.
import { chapters } from './library';
type Copy = { canvas: HTMLCanvasElement; /** Another moment, for looking ahead. */ at?: () => number | null };
const vs = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}';
const fs = `precision mediump float;varying vec2 v;uniform sampler2D a;uniform vec2 c;uniform float z,t,still,flip,sea;uniform vec3 g;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float m(vec2 p){return n(p)*.55+n(p*2.1+3.)*.28+n(p*4.3+7.)*.17;}
void main(){vec2 u=v;if(flip>.5)u.x=1.-u.x;u=c+(u-.5)/z;
float low=sea*smoothstep(.6,.95,u.y);u.x+=low*sin(u.y*150.+t*1.9)*.0022;u.y+=low*sin(u.x*46.+t*1.3)*.0016;
u+=(vec2(m(u*3.+t*.05),m(u*3.+9.-t*.04))-.5)*.006*(1.-still);
vec3 k=texture2D(a,clamp(u,.002,.998)).rgb;float l=dot(k,vec3(.3,.6,.1));
float mist=m(vec2(u.x*2.4-t*.035,u.y*3.6+t*.012));k+=g*(mist-.42)*.2*(1.-l);
k*=1.+.5*low*l*(n(u*vec2(70.,240.)+vec2(t*.6,t*2.))-.5);
k*=mix(vec3(1.),g*1.25+.42,.24*(1.-still));k*=1.02-.34*dot(v-.5,v-.5)*2.;
k+=(h(v*vec2(1280.,720.)+fract(t)*91.)-.5)*.035;gl_FragColor=vec4(k,1.);}`;
// Where the camera stands. The first of every four is the whole picture, which is also how a film begins.
const shots = [[.5, .5, 1.02], [.34, .6, 1.8], [.66, .4, 1.55], [.5, .66, 2.05], [.5, .5, 1.02], [.7, .62, 1.9], [.36, .38, 1.5], [.55, .5, 1.3]];
const grades = [[.9, .95, 1.1], [1.1, .95, .85], [.8, 1, 1.15], [1.15, .92, .9], [.85, .9, 1.2], [1.1, 1.02, .8], [.75, .85, 1.1], [.6, .65, .8]];

export class Picture {
  canvas = document.createElement('canvas'); copies = new Set<Copy>();
  #gl: WebGLRenderingContext | null; #at: Record<string, WebGLUniformLocation | null> = {}; #art = new Map<string, WebGLTexture | null>(); #flat = new Map<string, HTMLImageElement>(); #id = '';
  constructor(private src: (id: string) => string) {
    const phone = innerWidth < 768; this.canvas.width = phone ? 960 : 1280; this.canvas.height = phone ? 540 : 720;
    const gl = this.#gl = this.canvas.getContext('webgl', { alpha: false, antialias: false }); if (!gl) return;
    const pr = gl.createProgram()!; for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const sh = gl.createShader(k)!; gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(pr, sh); } gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const p = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    for (const k of ['c', 'z', 't', 'g', 'still', 'flip', 'sea']) this.#at[k] = gl.getUniformLocation(pr, k);
  }
  #load(id: string) {
    if (this.#art.has(id)) return; this.#art.set(id, null); const img = new Image(), gl = this.#gl;
    img.onload = () => { this.#flat.set(id, img); if (!gl) return; const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); this.#art.set(id, tx); };
    img.src = this.src(id);
  }
  #frame(id: string, t: number, length: number, record: boolean) {
    this.#load(id); const gl = this.#gl, tx = this.#art.get(id);
    if (!gl) { const img = this.#flat.get(id); if (img) this.canvas.getContext('2d')?.drawImage(img, 0, 0, this.canvas.width, this.canvas.height); return !!img; }
    if (!tx) return false; const i = Math.floor(t / 8), into = t % 8 / 8, s = record ? [.5, .5, 1.12] : shots[i % 8], ch = chapters(length), part = Math.max(0, ch.findIndex((_, k) => t < (ch[k + 1] ?? Infinity)));
    const reach = .5 - .5 / s[2], cx = Math.min(.5 + reach, Math.max(.5 - reach, s[0] + (into - .5) * .03 * (i % 2 ? 1 : -1))), cy = Math.min(.5 + reach, Math.max(.5 - reach, s[1]));
    const g = record ? [1, 1, 1] : grades[part % 8], u = this.#at; gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.uniform2f(u.c, cx, cy); gl.uniform1f(u.z, s[2] * (1 + into * .05)); gl.uniform1f(u.t, t % 1000); gl.uniform3f(u.g, g[0], g[1], g[2]); gl.uniform1f(u.still, record || i % 4 === 0 ? 1 : 0); gl.uniform1f(u.sea, /salt|ferry|tide|sea|harbour/.test(id) && !record ? 1 : 0); gl.uniform1f(u.flip, i % 8 > 4 ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
  }
  #copy({ canvas }: Copy) {
    const d = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d); if (!w || !h) return; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const W = this.canvas.width, H = this.canvas.height, k = Math.min(W / w, H / h), sw = w * k, sh = h * k; canvas.getContext('2d')!.drawImage(this.canvas, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, w, h);
  }
  draw(id: string, t: number, length: number, record: boolean) {
    for (const c of this.copies) { const at = c.at?.(); if (at != null && this.#frame(id, at, length, record)) this.#copy(c); }
    const ok = this.#frame(id, t, length, record); if (ok) { for (const c of this.copies) if (!c.at && c.canvas.checkVisibility?.({ visibilityProperty: true }) !== false) this.#copy(c); this.#id = id; } return ok;
  }
  get showing() { return this.#id; }
}
let one: Picture | undefined;
export const picture = (src?: (id: string) => string) => one ??= new Picture(src!);
