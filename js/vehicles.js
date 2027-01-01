// Vehicle models (procedural), wheels, driving physics, wheelies, flight and effects.
import { T, G, EX, SH, sin, cos, tan, PI, abs, min, max, hypot, floor, sign, atan2, clamp, lerp, smooth, damp, angd, random, any, col, std, canvas, tex, V, mat4, coarse, behind } from './core.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { carBody, bikeBody } from './carbody.js';
import { terrain, curb, surface, solve, bounds, knock, ramps } from './world.js';

// L half length, w width, hood/belt/roof heights, ws/rw windshield and rear glass [base z, top z], wb half wheelbase, r wheel radius
export const SPEC = {
  pipoca: { n: 'Pipoca 1.0', cls: 'Popular', L: 1.9, w: 1.7, hood: .95, belt: 1, roof: 1.5, ws: [.98, .3], rw: [-1.78, -1.4], wb: 1.2, r: .31, top: 40, acc: 8, grip: 9, price: 9000 },
  itauna: { n: 'Itaúna Sedã', cls: 'Sedã', L: 2.25, w: 1.8, hood: .95, belt: 1, roof: 1.46, ws: [1, .3], rw: [-1.55, -.95], wb: 1.38, r: .33, top: 46, acc: 9.5, grip: 10, price: 22000 },
  relampago: { n: 'Relâmpago GT', cls: 'Esportivo', L: 2.2, w: 1.92, hood: .8, belt: .88, roof: 1.2, ws: [.95, -.05], rw: [-1.75, -.75], wb: 1.36, r: .35, top: 66, acc: 16, grip: 14, price: 90000, wing: 1 },
  aurora: { n: 'Aurora X', cls: 'Supercarro', L: 2.28, w: 2, hood: .72, belt: .84, roof: 1.1, ws: [1.2, .05], rw: [-1.9, -.6], wb: 1.4, r: .36, top: 78, acc: 20, grip: 16, price: 240000, wing: 1 },
  jatoba: { n: 'Jatobá SUV', cls: 'SUV', L: 2.35, w: 1.95, hood: 1.12, belt: 1.18, roof: 1.8, ws: [1.05, .5], rw: [-2.2, -1.95], wb: 1.42, r: .4, top: 48, acc: 10, grip: 9.5, price: 48000, off: 1 },
  carcara: { n: 'Carcará 4x4', cls: 'Caminhonete', L: 2.6, w: 1.95, hood: 1.15, belt: 1.2, roof: 1.82, ws: [1.05, .5], rw: [-.55, -.45], wb: 1.6, r: .43, top: 45, acc: 10, grip: 9, price: 41000, off: 1, bed: 1 },
  sabia: { n: 'Van Sabiá', cls: 'Van', L: 2.45, w: 1.9, hood: 1.15, belt: 1.15, roof: 2.05, ws: [2.05, 1.45], rw: [-2.35, -2.25], wb: 1.45, r: .35, top: 38, acc: 7, grip: 7.5, price: 26000, win: 3 },
  circular: { n: 'Ônibus Circular', cls: 'Ônibus', L: 5.4, w: 2.5, hood: 1.3, belt: 1.35, roof: 3.05, ws: [5.32, 5.16], rw: [-5.36, -5.3], wb: 3.1, r: .5, top: 28, acc: 4.5, grip: 7, price: 70000, win: 7 },
  buggy: { n: 'Buggy Caranguejo', cls: 'Buggy', L: 1.75, w: 1.75, hood: .85, belt: .85, wb: 1.1, r: .4, top: 42, acc: 12, grip: 10, price: 18000, off: 1, open: 1, seat: [.36, .42, -.25] },
  vespeiro: { n: 'Vespeiro 160', cls: 'Moto popular', L: 1, w: .55, wb: .66, r: .31, top: 38, acc: 10, grip: 11, price: 6500, bike: 1, bal: .82, seat: [0, .8, -.12] },
  trovoada: { n: 'Trovoada 600', cls: 'Moto esportiva', L: 1.05, w: .6, wb: .7, r: .32, top: 70, acc: 19, grip: 14, price: 52000, bike: 1, bal: .9, sport: 1, seat: [0, .82, -.2] },
  trilheira: { n: 'Trilheira 300', cls: 'Moto de trilha', L: 1.05, w: .55, wb: .72, r: .35, top: 44, acc: 13, grip: 11, price: 17000, bike: 1, bal: .74, off: 1, seat: [0, .92, -.12] },
  magrela: { n: 'Magrela BMX', cls: 'Bicicleta', L: .85, w: .4, wb: .52, r: .29, top: 11, acc: 5, grip: 9, price: 800, bike: 1, bal: .7, pedal: 1, seat: [0, .74, -.14] },
  marola: { n: 'Jet ski Marola', cls: 'Náutico', L: 1.5, w: 1.1, wb: .8, r: 0, top: 30, acc: 11, grip: 3, price: 28000, boat: 1, seat: [0, .62, -.3] },
  gaviao: { n: 'Helicóptero Gavião', cls: 'Aéreo', L: 2.4, w: 1.9, wb: 1, r: 0, top: 42, acc: 9, grip: 2, price: 380000, heli: 1 },
  andorinha: { n: 'Avião Andorinha', cls: 'Aéreo', L: 3.2, w: 1.5, wb: 1.4, r: .28, top: 72, acc: 9, grip: 20, price: 300000, plane: 1 },
};
export const PAINTS = ['#e8482e', '#f6f3ea', '#15797f', '#f3b52b', '#20343c', '#8fb8bd', '#2f5fa3', '#b9502c', '#5b6a3c', '#8c1f2b', '#c9ccca', '#101415'];

const flat = g => { const n = g.index ? g.toNonIndexed() : g; for (const k in n.attributes) if (!['position', 'normal', 'color'].includes(k)) n.deleteAttribute(k); return n; };
const tint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), o = col(c); for (let i = 0; i < n; i++) a.set([o.r, o.g, o.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
const box = (x, y, z, w, h, d, c, rx = 0) => { const g = new T.BoxGeometry(w, h, d); g.applyMatrix4(mat4(x, y, z, 0, 1, 1, 1, rx)); return tint(flat(g), c || '#fff'); };
const part = (g, m, c) => { g = g.clone(); g.applyMatrix4(m); return tint(flat(g), c || '#fff'); };
const extr = (pts, w, b = .05, holes = []) => { const s = pts instanceof T.Shape ? pts : new T.Shape(pts.map(p => new T.Vector2(...p))); for (const h of holes) s.holes.push(new T.Path(h.map(p => new T.Vector2(...p)))); return flat(new T.ExtrudeGeometry(s, { depth: w - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 9, steps: 1 }).translate(0, 0, -w / 2 + b).rotateY(-PI / 2)); };

const cache = {};
function models(id) {
  if (cache[id]) return cache[id]; const s = SPEC[id], kit = { box, part, tint }, [P, GL, TR, HL, TL] = s.bike && !s.pedal ? bikeBody(s, kit) : !s.bike && !s.boat && !s.heli && !s.plane && !s.open ? carBody(s, kit) : [[], [], [], [], []], made = P.length;
  if (made) { }
  else if (s.bike) {
    const cyl = (a, b, r, c, l = TR) => { const d = V(...b).sub(V(...a)), g = new T.CylinderGeometry(r, r, d.length(), 8); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); l.push(tint(flat(g), c)); }, w = s.wb, r = s.r, sy = s.seat[1];
    if (s.pedal) { for (const [a, b] of [[[0, r, -w], [0, .3, 0]], [[0, .3, 0], [0, .62, w - .22]], [[0, .62, -.12], [0, .62, w - .22]], [[0, .3, 0], [0, .7, -.15]], [[0, r, -w], [0, .62, -.13]]]) cyl(a, b, .022, '#fff', P); cyl([0, r, w], [0, .8, w - .24], .022, '#20272a'); cyl([-.28, .88, w - .26], [.28, .88, w - .26], .016, '#20272a'); TR.push(box(0, .72, -.15, .14, .05, .24, '#15191b')); cyl([-.05, .3, 0], [.05, .3, 0], .1, '#8a9294'); }
    else {
      const tk = new T.SphereGeometry(.2, 16, 12); P.push(part(tk, mat4(0, sy + .06, .2, 0, .85, .8, 1.35, .15))); P.push(part(tk, mat4(0, sy + .02, -.62, 0, .5, .32, 1.1, -.3)));
      const fend = new T.TorusGeometry(r + .05, .055, 6, 12, PI * .75); P.push(part(fend, mat4(0, r, w, PI / 2, 1, 1, 1.4))); if (!s.sport) P.push(part(fend, mat4(0, r, -w, PI / 2, 1, 1, 1.6)));
      TR.push(box(0, sy + .03, -.25, .24, .09, .62, '#15191b', -.05)); TR.push(box(0, .45, .02, .26, .34, .4, '#565f62')); TR.push(box(0, .62, .02, .3, .05, .34, '#3b4447')); TR.push(box(0, .54, .02, .3, .03, .34, '#3b4447'));
      for (const x of [-.1, .1]) { cyl([x, r, w], [x * .9, sy + .16, w - .3], .028, '#c9cfd0'); cyl([x * .7, r, -w], [x, .45, -.1], .024, '#2a3133'); } cyl([0, .32, .15], [0, sy, .4], .03, '#2a3133'); cyl([0, .5, -.2], [0, sy, -.55], .025, '#2a3133');
      cyl([-.33, sy + .24, w - .4], [.33, sy + .24, w - .4], .017, '#1a1f21'); cyl([.13, .36, .1], [.15, .5, -w - .1], .045, '#aab2b4'); for (const x of [-.36, .36]) { cyl([x * .7, sy + .24, w - .4], [x, sy + .42, w - .42], .008, '#1a1f21'); TR.push(box(x, sy + .43, w - .42, .11, .06, .02, '#20272a')); }
      HL.push(part(new T.SphereGeometry(.09, 12, 8), mat4(0, sy + .1, w - .2, 0, 1.2, 1, .7))); TL.push(box(0, sy + .04, -.8 - (s.sport ? .02 : 0), .16, .05, .04)); TR.push(box(0, sy - .2, -.86, .18, .13, .01, '#e8e4da'));
      if (s.sport) { P.push(extr([[.02, .34], [.3, .3], [.52, .5], [w - .12, sy + .05], [w - .2, sy + .2], [.1, sy - .05]], .36, .04)); GL.push(part(new T.SphereGeometry(.17, 12, 8, 0, PI * 2, 0, PI / 2), mat4(0, sy + .16, w - .28, 0, .9, 1.1, 1.1, .5))); }
    }
  } else if (s.boat) {
    P.push(extr([[-1.45, .1], [-1.5, .5], [-.9, .62], [.4, .6], [1.1, .52], [1.55, .38], [1.2, .08]], 1, .1)); TR.push(box(0, .72, -.35, .4, .16, 1.3, '#15191b')); P.push(extr([[.1, .55], [.25, .98], [.5, 1], [.95, .55]], .5, .06)); TR.push(box(0, 1.06, .28, .74, .04, .05, '#20272a')); TR.push(box(0, .3, 0, 1.16, .1, 2.7, '#fff')); HL.push(box(0, .72, .92, .2, .06, .05)); TL.push(box(0, .45, -1.52, .5, .06, .03));
  } else if (s.heli) {
    const b = new T.SphereGeometry(1, 22, 16); P.push(part(b, mat4(0, 1.35, 0, 0, 1, .95, 1.7))); P.push(part(new T.CylinderGeometry(.13, .34, 4, 12), mat4(0, 1.75, -3.2, 0, 1, 1, 1, PI / 2 + .06))); P.push(box(0, 2.3, -5.1, .1, 1.3, .6)); P.push(box(0, 2, -4.7, 1.5, .06, .4)); GL.push(part(new T.SphereGeometry(1.01, 22, 14, PI * .08, PI * .84, PI * .22, PI * .42), mat4(0, 1.35, .04, 0, 1, .95, 1.7))); TR.push(box(0, 2.35, -.1, .5, .3, 1, '#31393c')); TR.push(box(0, 2.62, -.1, .12, .4, .12, '#31393c'));
    for (const x of [-.95, .95]) { TR.push(box(x, .1, 0, .09, .09, 3.2, '#31393c')); for (const z of [-.8, .8]) TR.push(box(x * .8, .45, z, .07, .75, .07, '#31393c')); } HL.push(box(0, .55, 1.25, .3, .14, .1)); TL.push(box(0, 2.95, -5.1, .12, .1, .12));
  } else if (s.plane) {
    P.push(part(new T.SphereGeometry(1, 22, 16), mat4(0, 1.3, .3, 0, .62, .68, 2.6))); P.push(part(new T.CylinderGeometry(.12, .5, 3.6, 12), mat4(0, 1.45, -2.9, 0, 1, 1, 1, -PI / 2 + .04))); P.push(box(0, 1.98, .5, 10.4, .12, 1.45)); P.push(box(0, 1.6, -4.4, 3.4, .08, .8)); P.push(extr([[-4.9, 1.5], [-4.8, 2.9], [-4.3, 2.9], [-3.6, 1.55]], .12, .03)); GL.push(part(new T.SphereGeometry(1.01, 20, 12, 0, PI * 2, PI * .1, PI * .32), mat4(0, 1.3, .55, 0, .62, .72, 1.6))); for (const x of [-1, 1]) { TR.push(box(x * .55, .75, .3, .08, .9, .1, '#5a6467')); TR.push(box(x * 2.2, 1.4, .5, .05, 1.2, .1, '#5a6467')); } HL.push(box(0, 1.05, 2.78, .2, .12, .05)); TL.push(box(0, 2.95, -4.6, .06, .08, .2));
  } else {
    const { L, w, hood: hd, belt: b, roof: rf, wb, r } = s, ra = r + .07, sh = new T.Shape, tr = s.bed ? b - .06 : s.rw && s.rw[0] < -L + .3 ? b : b + .02, W = s.ws, Q = s.rw;
    sh.moveTo(-L + .05, .34); sh.lineTo(-L - .02, .5); sh.lineTo(-L, tr - .14); sh.lineTo(-L + .1, tr); if (Q) sh.lineTo(Q[0], b); if (W) sh.lineTo(W[0], b); sh.quadraticCurveTo(L * .72, hd + .04, L - .22, hd - .1); sh.quadraticCurveTo(L + .02, hd - .18, L + .03, .56); sh.lineTo(L - .04, .3); sh.lineTo(wb + ra, .28); sh.absarc(wb, r, ra, 0, PI, false); sh.lineTo(-wb + ra, .28); sh.absarc(-wb, r, ra, 0, PI, false); sh.closePath(); P.push(extr(sh, w, .07));
    TR.push(box(0, .24, 0, w - .52, .55, L * 2 - .3, '#15191b')); TR.push(box(0, .4, L + .02, w - .16, .16, .1, '#1c2224')); TR.push(box(0, .42, -L - .01, w - .16, .16, .1, '#1c2224')); TR.push(box(0, hd - .32, L + .035, w * .5, .15, .05, '#14181a'));
    for (const x of [-1, 1]) { HL.push(box(x * (w / 2 - .27), hd - .27, L - .01, .36, .13, .1)); TL.push(box(x * (w / 2 - .25), b - .22, -L - .005, .34, .13, .07)); TR.push(box(x * (w / 2 - .01), .32, 0, .06, .1, wb * 2 - ra * 2.2, '#1c2224')); if (!s.open) { P.push(box(x * (w / 2 + .1), b + .06, W[0] - .28, .2, .13, .1)); TR.push(box(x * (w / 2 + .004), b - .13, W[0] - 1.05, .02, .03, .17, '#2a3133')); } TR.push(box(x * (w / 2 - .42), .27, -L - .04, .09, .07, .1, '#9aa3a5')); }
    for (const z of [L + .075, -L - .065]) TR.push(box(0, .48, z, .42, .13, .012, '#ece8de'));
    if (s.open) { TR.push(box(0, b, -.45, w - .5, .34, .14, '#22282a', -.2)); TR.push(box(0, b - .1, -.15, w - .5, .1, .7, '#22282a')); for (const x of [-1, 1]) { P.push(box(x * (w / 2 - .22), b + .36, -.75, .07, .85, .07)); GL.push(box(x * 0, b + .2, .52, w - .5, .42, .03, '#fff', -.4)); } P.push(box(0, b + .8, -.75, w - .4, .07, .07)); TR.push(box(.36, b + .1, .28, .34, .34, .04, '#15191b', -.5)); }
    else {
      const at = (u, v) => [lerp(lerp(Q[0], W[0], u), lerp(Q[1], W[1], u), v), lerp(b - .03, rf, v)], n = s.win || 2, holes = []; for (let i = 0; i < n; i++) { const a = .05 + i * (.9 / n) + .012, c = .05 + (i + 1) * (.9 / n) - .012; holes.push([at(a, .14), at(c, .14), at(c, .84), at(a, .84)]); }
      P.push(extr([at(0, 0), at(1, 0), at(1, .93), at(.94, 1), at(.06, 1), at(0, .93)], w - .14, .045, holes)); GL.push(extr([at(.02, .03), at(.98, .03), at(.98, .92), at(.02, .92)], w - .2, .02));
      for (const u of [0, 1]) { const [z0, y0] = at(u, .12), [z1, y1] = at(u, .88), e = u ? 1 : -1, l = hypot(z1 - z0, y1 - y0), nz = (y1 - y0) / l * e, ny = abs(z1 - z0) / l; if (s.bed && !u) { } const a = w / 2 - .17, g = new T.BufferGeometry, q = [[-a, y0, z0], [a, y0, z0], [a, y1, z1], [-a, y1, z1]].map(([x, y, z]) => [x * e, y + ny * .055, z + nz * .055]); g.setAttribute('position', new T.Float32BufferAttribute([...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]], 3)); g.computeVertexNormals(); GL.push(g); }
      if (s.bed) { TR.push(box(0, b - .05, -1.6, w - .4, .04, 1.8, '#1a1f21')); for (const x of [-1, 1]) P.push(box(x * (w / 2 - .12), b - .05, -1.58, .12, .16, 1.95)); P.push(box(0, b - .05, -L + .08, w - .2, .16, .1)); }
    }
    if (s.wing) { P.push(box(0, b + .26, -L + .22, w - .2, .05, .34)); for (const x of [-.6, .6]) TR.push(box(x, b + .1, -L + .25, .05, .3, .2, '#1c2224')); }
    // Tumblehome and tapered nose
    const taper = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i); const y = p.getY(i), z = abs(p.getZ(i)); if (rf && y > b) x *= 1 - .15 * (y - b) / (rf - b) * (s.win ? .35 : 1); x *= 1 - .11 * clamp((z - (L - .75)) / .75, 0, 1.2) ** 2; p.setX(i, x); } return g; }; for (const a of [P, GL, TR, HL, TL]) a.forEach(taper);
  }
  const out = {}; for (const [k, a] of [['paint', P], ['glass', GL], ['trim', TR], ['head', HL], ['tail', TL]]) { if (!a.length) continue; const l = a.map(g => { if (!g.attributes.color) tint(g, '#fff'); if (!g.attributes.normal) g.computeVertexNormals(); return g; }); let g = mergeGeometries(l); if (k == 'paint' || k == 'glass') g = toCreasedNormals(g, .65); out[k] = g; }
  const lo = out.lo = {}; for (const k in out) if (k != 'lo') lo[k] = coarse(out[k], k == 'paint' ? .11 : k == 'glass' ? .16 : k == 'trim' ? .13 : .07);
  return cache[id] = out;
}
let mGlass, mTrim, mHead, mTail, mBrake, wheels, wheelsLo, beams, skid, smoke; const paints = {}; const WMAX = 320;
const paintMat = c => paints[c] ||= G.quality > 1 ? new T.MeshPhysicalMaterial({ color: c, roughness: .34, metalness: .35, clearcoat: 1, clearcoatRoughness: .06 }) : std(c, .24, .42, { envMapIntensity: 1.35 });
export function initVehicles() {
  mGlass = std('#0c1519', .04, .1, { transparent: true, opacity: .8, envMapIntensity: 1.7, side: T.DoubleSide }); mTrim = std('#fff', .5, .3, { vertexColors: true, side: T.DoubleSide }); mHead = std('#a9b6bb', .08, .25, { emissive: '#fff0cc', emissiveIntensity: 0 }); mTail = std('#8a1010', .35, 0, { emissive: '#ff2312', emissiveIntensity: .2 }); mBrake = std('#c01515', .35, 0, { emissive: '#ff2312', emissiveIntensity: 3 });
  const a = [], tire = new T.LatheGeometry([[.62, -.28], [.9, -.3], [.98, -.24], [1, -.12], [1, .12], [.98, .24], [.9, .3], [.62, .28]].map(p => new T.Vector2(...p)), 24).rotateZ(PI / 2); a.push(tint(flat(tire), '#1b1d1e')); a.push(part(new T.CylinderGeometry(.63, .63, .34, 20, 1, true).rotateZ(PI / 2), mat4(0, 0, 0), '#5d6668')); a.push(part(new T.CylinderGeometry(.6, .6, .06, 20).rotateZ(PI / 2), mat4(0, 0, 0), '#23292b')); for (let i = 0; i < 5; i++) for (const x of [-.2, .2]) a.push(part(new T.BoxGeometry(.06, .6, .13), mat4(x, cos(i / 5 * PI * 2) * .32, sin(i / 5 * PI * 2) * .32, 0, 1, 1, 1, i / 5 * PI * 2), '#a4abad')); a.push(part(new T.CylinderGeometry(.14, .14, .5, 10).rotateZ(PI / 2), mat4(0, 0, 0), '#aab2b4'));
  wheels = new T.InstancedMesh(mergeGeometries(a), std('#fff', .55, .3, { vertexColors: true }), WMAX); wheels.castShadow = true; wheels.frustumCulled = false; const rim = [part(new T.CylinderGeometry(1, 1, .6, 10).rotateZ(PI / 2), mat4(0, 0, 0), '#1b1d1e'), part(new T.CylinderGeometry(.6, .6, .63, 8).rotateZ(PI / 2), mat4(0, 0, 0), '#6b7476')]; wheelsLo = new T.InstancedMesh(mergeGeometries(rim), wheels.material, WMAX); wheelsLo.castShadow = true; wheelsLo.frustumCulled = false; G.scene.add(wheels, wheelsLo);
  const bt = tex(canvas(64, 128, g => { const d = g.createImageData(64, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const t = 1 - y / 128, w = .16 + t * .8, k = max(0, 1 - abs((x - 32) / 32) / w), v = 255 * k * smooth(0, .12, t) * (1 - t) ** 1.3 * 1.4, i = (y * 64 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); })); beams = new T.InstancedMesh(new T.PlaneGeometry(9, 22).rotateX(-PI / 2).rotateY(PI).translate(0, 0, 11), new T.MeshBasicMaterial({ map: bt, color: '#ffedc4', blending: T.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -12 }), 80); beams.frustumCulled = false; G.scene.add(beams);
  // Skid marks and particles
  const n = 500, sg = new T.BufferGeometry, idx = []; sg.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 12), 3)); for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); sg.setIndex(idx); skid = { m: new T.Mesh(sg, new T.MeshBasicMaterial({ color: '#0c0d0d', transparent: true, opacity: .42, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 })), i: 0, n }; skid.m.frustumCulled = false; G.scene.add(skid.m);
  const pn = 260, pg = new T.BufferGeometry; pg.setAttribute('position', new T.BufferAttribute(new Float32Array(pn * 3), 3)); pg.setAttribute('q', new T.BufferAttribute(new Float32Array(pn * 4), 4)); pg.setAttribute('s', new T.BufferAttribute(new Float32Array(pn), 1)); smoke = { m: new T.Points(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 600 } }, vertexShader: 'attribute vec4 q;attribute float s;varying vec4 c;uniform float h;void main(){c=q;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(s*h/-p.z,260.);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.15,r));\n#include <colorspace_fragment>\n}' })), p: Array.from({ length: pn }, () => ({ t: 0 })), i: 0 }; smoke.m.frustumCulled = false; G.scene.add(smoke.m);
}
export function puff(x, y, z, o = {}) { const p = smoke.p[smoke.i = (smoke.i + 1) % smoke.p.length]; Object.assign(p, { x, y, z, vx: (random() - .5) * 2, vy: .6 + random(), vz: (random() - .5) * 2, t: 1, l: 1, s: .5, g: 2, c: [.75, .75, .74], a: .4, w: 0 }, o); p.t = p.l; }
export function spark(x, y, z, n = 6, c = [1, .75, .3]) { for (let i = 0; i < n; i++) puff(x, y, z, { vx: (random() - .5) * 9, vy: random() * 5, vz: (random() - .5) * 9, l: .35 + random() * .3, s: .09, g: 0, c, a: 1, w: 14 }); }
function mark(c, x, z, y) { const px = c.kx1, pz = c.kz1; c.kx1 = x; c.kz1 = z; if (px == null || hypot(x - px, z - pz) > 3) return; const d = hypot(x - px, z - pz) || 1, ax = (z - pz) / d * .11, az = -(x - px) / d * .11, a = skid.m.geometry.attributes.position, i = skid.i = (skid.i + 1) % skid.n; a.array.set([px - ax, y, pz - az, px + ax, y, pz + az, x + ax, y, z + az, x - ax, y, z - az], i * 12); a.needsUpdate = true; }

export class Vehicle {
  constructor(id, x, z, h = 0, color) {
    const s = this.s = SPEC[id], m = models(id); Object.assign(this, { id, x, z, h, y: 0, v: 0, sl: 0, vy: 0, st: 0, pitch: 0, roll: 0, a: 0, av: 0, lean: 0, spin: 0, dmg: 0, fuel: 1, eng: 0, tires: 0, kx: 0, kz: 0, cy: 0, air: 0, airT: 0, thr: 0, color: color || any(PAINTS) });
    this.y = terrain(x, z); this.g = new T.Group; this.b = new T.Group; this.g.add(this.b); this.pv = s.bike ? s.wb : 0; this.b.position.z = -this.pv; this.g.rotation.order = 'YXZ';
    const add = (g, mat, cast) => { if (!g) return; const o = new T.Mesh(g, mat); o.position.z = this.pv; o.castShadow = cast; this.b.add(o); return o; }; this.hi = m; this.isHi = true;
    this.paint = add(m.paint, paintMat(this.color), true); this.glass = add(m.glass, mGlass, !s.bike); this.trim = add(m.trim, mTrim, !!s.bike); this.head = add(m.head, mHead); this.tail = add(m.tail, mTail);
    if (s.heli || s.plane) { this.rotor = new T.Group; const bl = std('#22282a', .5); for (let i = 0; i < (s.heli ? 2 : 1); i++) { const o = new T.Mesh(s.heli ? new T.BoxGeometry(9.4, .04, .26) : new T.BoxGeometry(2, .2, .05), bl); if (i) o.rotation.y = PI / 2; o.castShadow = true; this.rotor.add(o); } this.rotor.position.set(0, s.heli ? 2.85 : 1.3, s.heli ? -.1 : 2.95); this.b.add(this.rotor); }
    G.scene.add(this.g); G.cars.push(this); this.sync(0);
  }
  setColor(c) { this.color = c; if (this.paint) this.paint.material = paintMat(c); }
  kit(kind) { // taxi sign or patrol light bar
    this.kitKind = kind; const g = new T.Group, y = this.s.roof || 1.3; const B = (x, w, c, mt) => { const o = new T.Mesh(new T.BoxGeometry(w, .14, .26), mt || std(c, .4)); o.position.set(x, y + .1, this.s.bike ? -1 : -.35); g.add(o); return o; };
    if (kind == 'taxi') { const o = B(0, .6, '#ffd84a'); o.material.emissive = col('#ffb020'); o.material.emissiveIntensity = .7; } else { this.barL = B(.3, .5, 0, new T.MeshBasicMaterial({ color: '#f22', toneMapped: false })); this.barR = B(-.3, .5, 0, new T.MeshBasicMaterial({ color: '#24f', toneMapped: false })); if (!this.s.bike) for (const x of [-1, 1]) { const o = new T.Mesh(new T.BoxGeometry(.015, .3, this.s.wb * 1.5), std('#1c3f7a', .4)); o.position.set(x * (this.s.w / 2 + .004), .74, 0); g.add(o); } } this.b.add(g); return this;
  }
  remove() { G.scene.remove(this.g); const i = G.cars.indexOf(this); if (i >= 0) G.cars.splice(i, 1); this.gone = 1; }
  get tuneAcc() { return (1 + this.eng * .12) * (this.dmg > 85 ? .45 : 1); }
  sync(dt) {
    const s = this.s, cu = s.boat || s.heli || s.plane ? 0 : curb(this.x, this.z); this.cy = this.air ? this.cy : lerp(this.cy, cu, dt ? damp(16, dt) : 1); this.g.position.set(this.x, this.y + (this.y > .5 ? 0 : this.cy) + (s.boat ? sin(G.time * 1.7 + this.x * .3) * .08 : 0), this.z); this.g.rotation.set(-this.pitch, this.h, this.roll + this.lean); this.b.rotation.x = -this.a + (s.bike ? 0 : -clamp(this.dv || 0, -14, 10) * .0032); if (!s.bike) this.b.rotation.z = clamp(this.v * this.st * .045, -.06, .06);
    this.spin += this.v * dt / (s.r || 1); if (this.rotor) { this.rpm = lerp(this.rpm || 0, this.driver ? 1 : 0, damp(1, dt)); if (s.heli) this.rotor.rotation.y += this.rpm * dt * 26; else this.rotor.rotation.z += this.rpm * dt * 34; }
    if (this.tail) this.tail.material = this.braking ? mBrake : mTail; if (this.barL) { const f = this.siren && G.time % .5 < .25; this.barL.material.color.setRGB(f ? 5 : .3, .02, .02); this.barR.material.color.setRGB(.02, .05, !this.siren || f ? .3 : 5); }
  }
  hurt(n) { this.dmg = min(100, this.dmg + n); if (this.paint && n > 3) { this.b.rotation.y = (random() - .5) * .02; if (this.dmg > 60 && this.glass && !this.s.bike) this.glass.scale.y = .985; } }
}
const _m = new T.Matrix4; let blob;
const mkBlob = () => { const t = tex(canvas(64, 64, g => { const q = g.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.55, '#999'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }), false); blob = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: '#000', alphaMap: t, transparent: true, opacity: .72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -9 }), 220); blob.frustumCulled = false; blob.renderOrder = 1; G.scene.add(blob); };
export function drawWheels() {
  let n = 0, b = 0, q = 0, f = 0; const c0 = G.cam.position; if (!blob) mkBlob(); for (const p of [...G.peds, ...(G.leads || [])]) if (q < 120 && p.x < 9e4 && !p.car && hypot(p.x - c0.x, p.z - c0.z) < 70) blob.setMatrixAt(q++, mat4(p.x, max(0, p.y) + .035, p.z, 0, .85, 1, .85)); mHead.emissiveIntensity = .15 + G.night * 3.4; mTail.emissiveIntensity = .15 + G.night * 1.6; beams.material.opacity = 1; beams.material.color.set('#ffedc4').multiplyScalar(max(G.night, G.rain * .3) * .8);
  for (const c of G.cars) {
    const s = c.s, d = hypot(c.x - c0.x, c.z - c0.z); c.g.visible = d < 420 && !behind(c.x, c.z, d - s.L); if (!c.g.visible) continue; const near = d < (G.quality > 1 ? 60 : G.quality ? 38 : 26); if (near != c.isHi) { c.isHi = near; for (const k of ['paint', 'glass', 'trim', 'head', 'tail']) if (c[k]) c[k].geometry = (near ? c.hi : c.hi.lo)[k]; } for (const o of [c.trim, c.head, c.tail]) if (o) o.visible = d < 170; c.g.updateMatrixWorld(); if (d < 110 && q < 215 && c.y < 30 && !s.boat && !s.heli && !(c.air && c.y > 1)) blob.setMatrixAt(q++, mat4(c.x, c.y + c.cy + .03, c.z, c.h, s.w * 1.25, 1, s.L * 2.16));
    if (s.r && d < 230 && n < WMAX - 4) { const w = s.bike ? (s.pedal ? .035 : .085) : .2 + s.r * .04, L = s.bike ? [[0, -s.wb], [0, s.wb]] : s.plane ? [[-.55, .3], [.55, .3], [0, 2.2]] : [[-1, s.wb], [1, s.wb], [-1, -s.wb], [1, -s.wb]].map(([x, z]) => [x * (s.w / 2 - .165), z]); for (const [x, z] of L) { _m.copy(c.b.matrixWorld).multiply(mat4(x, s.r, z + c.pv, z > .4 && !s.plane ? c.st : 0, w / .3, s.r, s.r, c.spin)); if (near) wheels.setMatrixAt(n++, _m); else if (f < WMAX) wheelsLo.setMatrixAt(f++, _m); } }
    if ((c.driver || c.ai) && G.night > .05 && d < 160 && b < 80 && !s.heli && !s.plane && c.y < 1.5) beams.setMatrixAt(b++, mat4(c.x + sin(c.h) * s.L * .9, c.y + .24, c.z + cos(c.h) * s.L * .9, c.h, s.bike ? .55 : 1, 1, 1));
  } blob.count = q; blob.instanceMatrix.needsUpdate = true; wheelsLo.count = f; wheelsLo.instanceMatrix.needsUpdate = true; wheels.count = n; wheels.instanceMatrix.needsUpdate = true; beams.count = b; beams.visible = b > 0; beams.instanceMatrix.needsUpdate = true;
}
export function stepFx(dt) {
  const g = smoke.m.geometry, P = g.attributes.position, Q = g.attributes.q, S = g.attributes.s; smoke.p.forEach((p, i) => { if (p.t <= 0) { S.array[i] = 0; return; } p.t -= dt; p.vy -= p.w * dt; p.x += p.vx * dt; p.y = max(.03, p.y + p.vy * dt); p.z += p.vz * dt; p.s += p.g * dt; P.setXYZ(i, p.x, p.y, p.z); Q.setXYZW(i, ...p.c, max(0, p.a * p.t / p.l)); S.array[i] = p.s; }); P.needsUpdate = Q.needsUpdate = S.needsUpdate = true;
}

// Input: th throttle -1..1, st steer -1 (left)..1 (right), hb handbrake, up lift/wheelie, dn descend. Returns the crash strength.
export function drive(c, I, dt) {
  const s = c.s; let crash = 0; const v0 = c.v; if (s.heli || s.plane) return fly(c, I, dt); if (c.fuel <= 0 && !s.pedal && I.th > 0) I = { ...I, th: 0 };
  const sf = surface(c.x, c.z), off = s.boat ? 1 : { sand: .5, grass: .66, dirt: .85, water: .12 }[sf] || 1, k = s.off ? lerp(off, 1, .7) : off, wet = 1 - G.wet * .25, air = c.air; c.braking = I.th < 0 && c.v > 1 || I.hb;
  if (!air) {
    const top = s.top * (.45 + .55 * k) * (1 + c.eng * .06), acc = s.acc * (.6 + .4 * k) * c.tuneAcc; c.thr = I.th;
    if (I.th > 0) c.v += (c.v < 0 ? 24 : acc * max(0, 1 - (c.v / top) ** 1.6)) * I.th * dt; else if (I.th < 0) c.v += (c.v > .3 ? 25 * wet : s.bike ? 4 * (1 + c.v / 3) : 8 * max(0, 1 + c.v / 11)) * I.th * dt; else c.v -= sign(c.v) * min(abs(c.v), (1.4 + abs(c.v) * .035) * dt);
    if (I.hb && !s.boat) c.v -= sign(c.v) * min(abs(c.v), (s.bike ? 16 : 9) * dt); if (c.v > top) c.v -= (c.v - top) * 2 * dt; c.v -= 9.8 * sin(c.pitch) * dt * .75;
    const lim = (s.bike ? .5 : .62) / (1 + abs(c.v) * (s.bike ? .07 : .042)), a0 = c.a > .15 ? .35 : 1; c.st = lerp(c.st, -I.st * lim * a0, damp(s.bike ? 7 : 9, dt)); const gr = s.grip * (1 + c.tires * .1) * wet * (.55 + .45 * k); let yaw = c.v / (s.wb * 2) * tan(c.st) * (s.boat ? .6 : 1); const cap = gr * 1.3 / max(3, abs(c.v)); yaw = clamp(yaw, -cap, cap); if (I.hb && !s.bike) yaw *= 1.7;
    const dh = yaw * dt, cs = cos(dh), sn = sin(dh), v = c.v * cs + c.sl * sn; c.sl = -c.v * sn + c.sl * cs; c.v = v; c.h += dh; c.sl *= exp1(-(I.hb && !s.bike ? 1.5 : gr * .85) * dt); c.yaw = yaw; c.fuel = max(0, c.fuel - (s.pedal ? 0 : abs(I.th) * dt * .0011));
    const sk = abs(c.sl) > 2.6 || (I.hb && abs(c.v) > 5) || (I.th < 0 && c.v > 14); c.skid = sk && !s.boat ? 1 : 0; if (c.skid) { const bx = c.x - sin(c.h) * s.wb, bz = c.z - cos(c.h) * s.wb; if (sf == 'road' || sf == 'walk') mark(c, bx, bz, c.y + (sf == 'walk' ? .2 : .045)); if (random() < .6) puff(bx, c.y + .2, bz, { c: k < .9 ? [.7, .6, .42] : [.8, .8, .8], a: .22 }); } else c.kx1 = null; if (k < .9 && abs(c.v) > 8 && random() < .35) puff(c.x - sin(c.h) * s.L, c.y + .15, c.z - cos(c.h) * s.L, { c: sf == 'grass' ? [.45, .5, .3] : [.78, .66, .46], a: .28, s: .7 }); if (s.boat && abs(c.v) > 4) for (let i = 0; i < 2; i++) puff(c.x - sin(c.h) * 1.4, .25, c.z - cos(c.h) * 1.4, { vy: 1 + abs(c.v) * .08, c: [.92, .97, 1], a: .5, s: .5, w: 7, g: 1.4 });
  }
  // Wheelie: torque lifts the bike, gravity pulls it down before the balance point and over after it
  if (s.bike) {
    if (!air) { const bp = s.bal + (c.skill || 0) * .06, push = I.up ? (6.4 + (c.skill || 0)) * clamp(c.v / 4, 0, 1) * (I.th < 0 ? 0 : 1) : 0, on = c.a > 0 || push > 0; if (on) { c.av += (push * (1 - c.a / (bp * 1.9)) + sin(c.a - bp) * 6.2 - (I.up ? 0 : .5) - c.av * (2.2 + (c.skill || 0) * .5) - (I.th < 0 ? 9 : 0)) * dt; c.a += c.av * dt; if (c.a <= 0) { if (c.av < -2.5) G.shake = max(G.shake, .15); c.a = c.av = 0; } if (c.a > 1.32) { crash = 99; c.a = c.av = 0; } } } else c.a = lerp(c.a, max(0, c.a), .1);
    c.lean = lerp(c.lean, air ? 0 : clamp(-(c.yaw || 0) * c.v / 10, -.85, .85) * -1 * -1, damp(8, dt)); if (abs(c.v) < 1.2) c.lean = lerp(c.lean, c.driver ? 0 : -.18, damp(6, dt));
  }
  const f = [sin(c.h), cos(c.h)], l = [cos(c.h), -sin(c.h)]; let wx = f[0] * c.v + l[0] * c.sl + c.kx, wz = f[1] * c.v + l[1] * c.sl + c.kz; c.kx *= exp1(-3 * dt); c.kz *= exp1(-3 * dt); c.x += wx * dt; c.z += wz * dt;
  // Walls
  const R = s.w / 2 + .12, n = s.bike || s.boat ? [0] : s.L > 4 ? [-s.L + 1.3, -1.6, 1.6, s.L - 1.3] : [s.L - R * .95, -s.L + R * .95];
  for (const o of n) { const q = { x: c.x + f[0] * o, z: c.z + f[1] * o }, x = q.x, z = q.z, h = solve(q, R, c.y + .3); if (!h) continue; if (h.prop) { if (abs(c.v) > 4) { knock(h); c.v *= .8; crash = max(crash, 5); spark(x, 1, z); } continue; } const dx = q.x - x, dz = q.z - z, d = hypot(dx, dz); if (d < 1e-5) continue; c.x += dx; c.z += dz; const ux = dx / d, uz = dz / d, vn = wx * ux + wz * uz; if (vn < 0) { crash = max(crash, -vn); wx -= ux * vn * 1.25; wz -= uz * vn * 1.25; c.v = (wx * f[0] + wz * f[1]) * .985; c.sl = wx * l[0] + wz * l[1]; c.h += clamp((ux * l[0] + uz * l[1]) * o * .02 * -vn, -.05, .05); if (vn < -4) spark(q.x - ux * R, .6, q.z - uz * R, 8); } }
  if (s.boat) { if (c.x < SH + 3) { c.x = SH + 3; c.v *= .9; } } if (bounds(c, s.boat)) { c.v *= .6; }
  // Height, jumps and tilt
  const gy = s.boat ? 0 : terrain(c.x, c.z), e = max(.7, s.wb); let ny = c.y + c.vy * dt; if (s.boat) { c.y = 0; }
  else if (ny > gy + .02 && !(ny - gy < .3 && c.vy < 2.2 && !air)) { c.vy -= 13 * dt; c.y = ny; c.air = 1; c.airT += dt; c.pitch = lerp(c.pitch, clamp(c.vy * .02, -.3, .3), damp(1.2, dt)); c.roll *= .98; }
  else { if (c.air) { if (c.vy < -7) { crash = max(crash, (-c.vy - 7) * .8); G.shake = max(G.shake, .3); } c.lastAir = c.airT; c.airT = 0; c.air = 0; c.vy = 0; } const g2 = (gy - c.y) / dt; c.vy = clamp(g2, -14, 14); c.y = gy; const F = o => terrain(c.x + f[0] * o, c.z + f[1] * o), S = o => terrain(c.x + l[0] * o, c.z + l[1] * o), t = damp(14, dt); c.pitch = lerp(c.pitch, clamp(atan2(F(e) - F(-e), e * 2), -.7, .7), t); c.roll = lerp(c.roll, s.bike ? 0 : clamp(atan2(S(.8) - S(-.8), 1.6), -.6, .6), t); }
  c.dv = lerp(c.dv || 0, (c.v - v0) / max(dt, .001), .15); if (crash > 3 && crash < 90) c.hurt((crash - 3) * (s.bike ? 1.2 : .9)); if (c.dmg > 70 && random() < .3) puff(c.x + f[0] * s.L * .7, c.y + 1, c.z + f[1] * s.L * .7, { c: c.dmg > 88 ? [.12, .12, .12] : [.6, .6, .6], vy: 2, a: .4, l: 1.4 });
  return crash;
}
const exp1 = Math.exp;
function fly(c, I, dt) {
  const s = c.s, gy = max(terrain(c.x, c.z), 0), w = 1; let crash = 0; c.braking = false; c.fuel = max(0, c.fuel - dt * .0008); const run = c.fuel > 0;
  if (s.heli) { const up = run ? (I.up ? 1 : 0) - (I.dn ? 1 : 0) : -1, fl = c.y > gy + .15; c.vy = lerp(c.vy, up * 11, damp(1.6, dt)); c.v = lerp(c.v, fl ? I.th * s.top : 0, damp(.75, dt)); c.h -= I.st * 1.35 * dt * (fl ? 1 : 0); c.pitch = lerp(c.pitch, -c.v / s.top * .34, damp(3, dt)); c.lean = lerp(c.lean, I.st * .22 * (fl ? 1 : 0), damp(3, dt)); }
  else { c.v += ((I.up && run ? s.acc * (1 - c.v / s.top) : -1.2) - (I.dn ? 13 : 0) - 9.8 * sin(c.a2 || 0) * .6) * dt; c.v = max(0, c.v); const lift = smooth(20, 32, c.v), fl = c.y > gy + .15; c.a2 = lerp(c.a2 || 0, lift * -I.th * .55 * -1 * -1, damp(1.7, dt)); if (!fl) c.a2 = max(0, c.a2); c.vy = lerp(c.vy, c.v * sin(c.a2) - (1 - lift) * 14, damp(2.4, dt)); c.bank = lerp(c.bank || 0, fl ? I.st * .85 : 0, damp(2.2, dt)); c.lean = c.bank; c.h -= (fl ? c.bank * .95 : I.st * min(1, c.v / 8) * .9) * dt; c.pitch = c.a2; }
  c.x += sin(c.h) * c.v * dt; c.z += cos(c.h) * c.v * dt; const vb = c.vy; c.y = min(260, c.y + c.vy * dt); if (c.y <= gy) { if (vb < -9) crash = -vb; c.y = gy; c.vy = max(0, c.vy); if (s.plane && !I.up) c.v *= 1 - .3 * dt; } c.air = 0;
  const q = { x: c.x, z: c.z }; if (solve(q, 1.6, c.y)) { const d = hypot(q.x - c.x, q.z - c.z); if (d > 1e-4) { crash = max(crash, abs(c.v) * .8); c.x = q.x; c.z = q.z; c.v *= -.3; } } if (bounds(c, true)) c.h += PI * .6 * dt; if (crash > 5) { c.hurt(crash * 1.6); spark(c.x, c.y + 1, c.z, 14); } return crash;
}
// Two vehicles touching: separate them and swap momentum. Returns the relative impact speed.
export function bump(a, b) {
  if (abs(a.y - b.y) > 2) return 0; const dx = b.x - a.x, dz = b.z - a.z; if (abs(dx) > 9 || abs(dz) > 9) return 0; let hit = 0;
  const pts = c => { const q = c.s.w / 2 + .1, o = max(0, c.s.L - q); return o < .4 ? [[c.x, c.z, max(.55, q)]] : (c.s.L > 4 ? [-o, -o / 3, o / 3, o] : [-o, 0, o]).map(k => [c.x + sin(c.h) * k, c.z + cos(c.h) * k, q]); };
  for (const p of pts(a)) for (const q of pts(b)) { const x = q[0] - p[0], z = q[1] - p[1], d = hypot(x, z), m = p[2] + q[2]; if (d >= m || d < .001) continue; const u = x / d, w = z / d, o = (m - d) / 2, ma = a.s.L * a.s.w * (a.s.bike ? .25 : 1), mb = b.s.L * b.s.w * (b.s.bike ? .25 : 1), k = mb / (ma + mb); a.x -= u * o * 2 * k; a.z -= w * o * 2 * k; b.x += u * o * 2 * (1 - k); b.z += w * o * 2 * (1 - k); const rv = (sin(a.h) * a.v - sin(b.h) * b.v) * u + (cos(a.h) * a.v - cos(b.h) * b.v) * w; if (rv > .5) { hit = max(hit, rv); a.v -= rv * k * .9 * (sin(a.h) * u + cos(a.h) * w); b.kx += u * rv * (1 - k) * 1.1; b.kz += w * rv * (1 - k) * 1.1; if (b.ai) b.v *= .6; if (rv > 4) spark(p[0] + u * p[2], .7, p[1] + w * p[2], 7); } }
  return hit;
}
