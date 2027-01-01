// Shared math, state, textures and static-geometry helpers.
import * as T from 'three';
export { T };
export const { sin, cos, tan, PI, abs, min, max, hypot, floor, ceil, round, sign, atan2, exp, sqrt, random } = Math;
export const clamp = (v, a, b) => max(a, min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const angd = a => atan2(sin(a), cos(a));
export const damp = (k, dt) => 1 - exp(-k * dt);
export const $ = id => document.getElementById(id);
export const money = v => 'R$ ' + round(v).toLocaleString('pt-BR');

let seed = 11;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const pick = a => a[floor(rnd() * a.length)];
export const any = a => a[floor(random() * a.length)];
const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
export function noise2(x, y) {
  const i = floor(x), j = floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), f), lerp(hash(i, j + 1), hash(i + 1, j + 1), f), g);
}

// City layout: N x N blocks, C metres apart. East is the sea.
export const N = 9, C = 70, H = N * C / 2, EX = H + 9, SH = EX + 72, PIER = { z: 140, x0: EX + 8, x1: SH + 95 };
export const nodeX = i => i * C - H;
// Directions: 0 +z, 1 +x, 2 -z, 3 -x. Heading h has forward (sin h, cos h) and right (-cos h, sin h).
export const nx = [0, 1, 0, -1], nz = [1, 0, -1, 0];

export const touch = matchMedia('(pointer:coarse)').matches;
export const G = {
  time: 0, tod: 9.2, rain: 0, wet: 0, night: 0, quality: touch ? 1 : 2, mode: 'menu',
  scene: new T.Scene(), cam: new T.PerspectiveCamera(60, 1, .2, 2400),
  cars: [], peds: [], who: 'M', shake: 0, waypoint: null, alert: 0,
};

export const col = c => new T.Color(c);
export const std = (color, roughness = .8, metalness = 0, extra = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
export function tex(c, srgb = true) {
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = touch ? 4 : 8;
  if (srgb) t.colorSpace = T.SRGBColorSpace; return t;
}
export const grain = (base, a, sz = 1.5, extra) => tex(canvas(512, 512, (g, w) => {
  g.fillStyle = base; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 40; i++) { const x = rnd() * w, y = rnd() * w, r = 40 + rnd() * 90, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rnd() < .5 ? `rgba(0,0,0,${a * .3})` : `rgba(255,255,255,${a * .3})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 15000; i++) { g.fillStyle = rnd() < .5 ? `rgba(0,0,0,${a * rnd()})` : `rgba(255,255,255,${a * rnd()})`; g.fillRect(rnd() * w, rnd() * w, rnd() * sz + 1, rnd() * sz + 1); }
  extra && extra(g, w);
}));

const WHITE = col('#fff');
const _v = new T.Vector3, _n = new T.Matrix3;
export class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  quad(a, b, c, d, n, u = .01, v = .01, o = WHITE) {
    const k = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d);
    for (let j = 0; j < 4; j++) { this.n.push(...n); this.c.push(o.r, o.g, o.b); }
    this.u.push(0, 0, u, 0, u, v, 0, v); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  flat(x, z, w, d, y, o, t = 0) { this.quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], [0, 1, 0], t ? w / t : .01, t ? d / t : .01, o); }
  // Box standing on y. tw/th are the metres covered by one texture repeat on the walls.
  box(x, y, z, w, h, d, o, tw = 0, th = 1, tt = 0) {
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, Y = y + h, u = tw ? max(1, round(w / tw * 4) / 4) : .01, q = tw ? max(1, round(d / tw * 4) / 4) : .01, v = tw ? h / th : .01;
    this.quad([a, y, f], [b, y, f], [b, Y, f], [a, Y, f], [0, 0, 1], u, v, o); this.quad([b, y, e], [a, y, e], [a, Y, e], [b, Y, e], [0, 0, -1], u, v, o);
    this.quad([b, y, f], [b, y, e], [b, Y, e], [b, Y, f], [1, 0, 0], q, v, o); this.quad([a, y, e], [a, y, f], [a, Y, f], [a, Y, e], [-1, 0, 0], q, v, o);
    this.flat(x, z, w, d, Y, o, tt);
  }
  geom(g, m, o) {
    const k = this.p.length / 3, P = g.attributes.position, Q = g.attributes.normal; _n.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(Q, i).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z); this.u.push(0, 0); this.c.push(o.r, o.g, o.b); }
    if (g.index) for (const i of g.index.array) this.i.push(k + i); else for (let i = 0; i < P.count; i++) this.i.push(k + i);
  }
  geo() {
    const g = new T.BufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('color', f(this.c, 3)); g.setIndex(this.i); return g;
  }
}
// One material, split into map chunks so the camera and the shadow pass can cull it.
const chunk = (x, z) => clamp(floor((x + H + 20) / 170), -3, 6) + ',' + clamp(floor((z + H + 20) / 170), -3, 6);
export class Layer {
  constructor(mat, cast = true) { this.mat = mat; this.cast = cast; this.m = new Map; }
  at(x, z) { const k = chunk(x, z); if (!this.m.has(k)) this.m.set(k, new Buf); return this.m.get(k); }
  build() { for (const b of this.m.values()) { const o = new T.Mesh(b.geo(), this.mat); o.castShadow = this.cast; o.receiveShadow = true; o.matrixAutoUpdate = false; G.scene.add(o); } this.m.clear(); }
}
const M4 = new T.Matrix4, Q4 = new T.Quaternion, E3 = new T.Euler;
export const V = (x, y, z) => new T.Vector3(x, y, z);
export const mat4 = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => M4.clone().compose(V(x, y, z), Q4.setFromEuler(E3.set(rx, ry, rz)), V(sx, sy, sz));
// Instanced copies, chunked the same way. f(item, index) -> mat4 arguments.
export function inst(geo, mat, items, f, cast = true) {
  const groups = new Map, out = [];
  items.forEach((p, i) => { const a = f(p, i), k = chunk(a[0], a[2]); if (!groups.has(k)) groups.set(k, []); groups.get(k).push([a, i]); });
  for (const g of groups.values()) {
    const o = new T.InstancedMesh(geo, mat, g.length); g.forEach(([a, i], k) => { o.setMatrixAt(k, mat4(...a)); out[i] = { mesh: o, k, a }; });
    o.castShadow = cast; o.receiveShadow = cast; o.computeBoundingSphere(); G.scene.add(o);
  }
  return out;
}

// Cheap distant version of a mesh: vertices snap together on a grid and collapsed triangles are dropped.
export function coarse(g, cell) {
  const A = g.attributes, P = A.position, C = A.color, K = A.mid, n = P.count, ix = g.index ? g.index.array : null, map = new Map, rep = [], sum = [], to = new Uint32Array(n);
  for (let i = 0; i < n; i++) { const k = round(P.getX(i) / cell) + ',' + round(P.getY(i) / cell) + ',' + round(P.getZ(i) / cell) + (C ? ',' + round(C.getX(i) * 7) + round(C.getY(i) * 7) + round(C.getZ(i) * 7) : ''); let v = map.get(k); if (v === undefined) { map.set(k, v = rep.length); rep.push(i); sum.push([0, 0, 0, 0]); } const s = sum[v]; s[0] += P.getX(i); s[1] += P.getY(i); s[2] += P.getZ(i); s[3]++; to[i] = v; }
  const idx = [], m = ix ? ix.length : n, seen = new Set; for (let i = 0; i < m; i += 3) { const a = to[ix ? ix[i] : i], b = to[ix ? ix[i + 1] : i + 1], c = to[ix ? ix[i + 2] : i + 2]; if (a == b || b == c || a == c) continue; const lo = min(a, b, c), hi = max(a, b, c), q = lo + ',' + (a + b + c - lo - hi) + ',' + hi; if (seen.has(q)) continue; seen.add(q); idx.push(a, b, c); }
  const o = new T.BufferGeometry; o.setAttribute('position', new T.Float32BufferAttribute(sum.flatMap(s => [s[0] / s[3], s[1] / s[3], s[2] / s[3]]), 3));
  for (const k of ['color', 'mid', 'skinIndex', 'skinWeight']) { const a = A[k]; if (!a) continue; const z = a.itemSize, out = new a.array.constructor(rep.length * z); rep.forEach((r, j) => { for (let q = 0; q < z; q++) out[j * z + q] = a.array[r * z + q]; }); o.setAttribute(k, new T.BufferAttribute(out, z, a.normalized)); }
  o.setIndex(idx); o.computeVertexNormals(); return o;
}
// Something far behind the camera does not need drawing.
export const behind = (x, z, d) => { const e = G.cam.matrixWorld.elements; return d > 26 && (x - e[12]) * -e[8] + (z - e[14]) * -e[10] < -6; };
