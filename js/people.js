// Skinned humans, animation, weapons and pedestrians.
import { T, G, N, C, H, EX, SH, nodeX, sin, cos, PI, abs, min, max, hypot, floor, round, atan2, clamp, lerp, smooth, damp, angd, random, any, col, std, V, mat4, touch } from './core.js';
import { terrain, curb, solve, bounds, colsAt, addCol, inCity } from './world.js';
import { spark, puff } from './vehicles.js';

/* ---------- body ---------- */
// Bones: 0 hips 1 spine 2 head 3 armL 4 foreL 5 armR 6 foreR 7 thighL 8 shinL 9 thighR 10 shinR
const BONES = [[-1, 0, .95, 0], [0, 0, 1.1, 0], [1, 0, 1.52, 0], [1, .2, 1.42, 0], [3, .225, 1.15, 0], [1, -.2, 1.42, 0], [5, -.225, 1.15, 0], [0, .095, .92, 0], [7, .1, .5, 0], [0, -.095, .92, 0], [9, -.1, .5, 0]];
const SKIN = ['#f0c8a4', '#d9a27a', '#b97e57', '#8f5b3c', '#5f3b28'];
class Skin {
  constructor() { this.p = []; this.c = []; this.j = []; this.w = []; this.i = []; }
  tube(rings, seg, color, weight, cap = true) { // rings: [y, rx, rz, x, z]
    const k = this.p.length / 3; for (const [y, rx, rz, x = 0, z = 0] of rings) for (let s = 0; s < seg; s++) { const a = s / seg * PI * 2, px = x + cos(a) * rx, pz = z + sin(a) * rz, o = col(color(y, a)); this.p.push(px, y, pz); this.c.push(o.r, o.g, o.b); const [b0, b1, t] = weight(y); this.j.push(b0, b1, 0, 0); this.w.push(t, 1 - t, 0, 0); }
    for (let r = 0; r < rings.length - 1; r++) for (let s = 0; s < seg; s++) { const a = k + r * seg + s, b = k + r * seg + (s + 1) % seg, c = a + seg, d = b + seg; this.i.push(a, b, c, b, d, c); }
  }
  add(geo, m, color, bone) { const g = geo.clone().applyMatrix4(m), k = this.p.length / 3, P = g.attributes.position, o = col(color); for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.c.push(o.r, o.g, o.b); this.j.push(bone, 0, 0, 0); this.w.push(1, 0, 0, 0); } for (const i of g.index.array) this.i.push(k + i); }
  geo() { const g = new T.BufferGeometry; g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.j, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(this.w, 4)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}
const SPH = new T.SphereGeometry(1, 14, 10), SPL = new T.SphereGeometry(1, 8, 6), BX = new T.BoxGeometry(1, 1, 1), DOME = new T.SphereGeometry(1, 14, 8, 0, PI * 2, 0, PI * .56);
function body(o) {
  const s = new Skin, sk = SKIN[o.skin], sh = o.shirt, pt = o.pants, w = o.wide || 1, br = o.female ? .93 : 1, dk = '#' + col(sk).multiplyScalar(.82).getHexString();
  const collar = o.jacket || sh, hem = o.hem || .96;
  s.tube([[.84, .1, .085], [.9, .158, .118], [.97, .165 * (o.female ? 1.05 : 1), .122], [1.05, .142 * w, .108 * w], [1.14, .145 * w, .11 * w], [1.24, .165 * w * br, .124 * w, 0, .004], [1.33, .184 * w * br, .126 * w, 0, .004], [1.41, .184 * w * br, .108, 0, 0], [1.455, .13, .088], [1.485, .066, .064, 0, .004], [1.53, .055, .058, 0, .008], [1.6, .054, .058, 0, .014]], 16, (y, a) => y < hem ? pt : y > 1.47 ? sk : o.jacket && !(sin(a) > .8 && y > .98) ? o.jacket : sh, y => y > 1.5 ? [2, 1, smooth(1.5, 1.56, y)] : [1, 0, smooth(1, 1.12, y)]);
  for (const q of [1, -1]) {
    const L = q > 0, x = .095 * q, A = .198 * q * w * (o.female ? .94 : 1);
    s.tube([[.93, .085, .1, x], [.8, .092, .1, x], [.65, .078, .084, x], [.52, .063, .068, x * 1.03], [.48, .06, .066, x * 1.04, .004], [.36, .059, .067, x * 1.05, -.012], [.2, .044, .05, x * 1.06, -.008], [.1, .04, .046, x * 1.06]].reverse(), 10, y => y < (o.shorts ? .5 : .12) ? sk : pt, y => [L ? 7 : 9, L ? 8 : 10, smooth(.44, .56, y)]);
    s.add(SPH, mat4(x * 1.08, .062, .045, 0, .053, .062, .135), o.shoes || '#ece9e2', L ? 8 : 10); s.add(BX, mat4(x * 1.08, .016, .045, 0, .1, .032, .25), '#22282a', L ? 8 : 10);
    s.tube([[1.45, .035, .04, A * .93], [1.42, .062, .064, A], [1.34, .056, .06, A * 1.05], [1.22, .048, .05, A * 1.1], [1.15, .043, .045, A * 1.12], [1.06, .042, .044, A * 1.14, .004], [.95, .032, .034, A * 1.16, .008], [.9, .028, .03, A * 1.17, .01]].reverse(), 9, y => y < (o.jacket || o.long ? .93 : 1.24) ? sk : collar, y => y > 1.36 ? [L ? 3 : 5, 1, smooth(1.5, 1.4, y)] : [L ? 3 : 5, L ? 4 : 6, smooth(1.1, 1.2, y)]);
    s.add(SPL, mat4(A * 1.17, .85, .014, 0, .026, .052, .04), sk, L ? 4 : 6); s.add(SPL, mat4(A * 1.1, .865, .042, 0, .012, .03, .014), sk, L ? 4 : 6);
    s.add(SPL, mat4(.036 * q, 1.698, .098, 0, .017, .011, .012), '#f4f1ea', 2); s.add(SPL, mat4(.036 * q, 1.698, .108, 0, .008, .009, .005), o.eyes || '#2a1a10', 2); s.add(BX, mat4(.037 * q, 1.722, .103, 0, .036, .007, .014, 0, -.1 * q), o.brow || o.hair, 2); s.add(SPL, mat4(.099 * q, 1.685, .002, 0, .011, .026, .018), dk, 2);
  }
  const hd = SPH.clone(), hp = hd.attributes.position; for (let i = 0; i < hp.count; i++) { const y = hp.getY(i), z = hp.getZ(i), k = y < 0 ? 1 + y * .26 : 1; hp.setXYZ(i, hp.getX(i) * k, y, z * (y < 0 && z < 0 ? 1 + y * .4 : 1)); } s.add(hd, mat4(0, 1.69, .012, 0, .098, .128, .11), sk, 2);
  s.add(SPL, mat4(0, 1.672, .12, 0, .014, .022, .018), sk, 2); s.add(SPL, mat4(0, 1.632, .108, 0, .025, .007, .008), o.female ? '#a8504a' : dk, 2);
  const h = o.hair, S = o.style; if (o.beard) { s.add(SPH, mat4(0, 1.622, .052, 0, .076, .056, .064), h, 2); s.add(SPL, mat4(0, 1.632, .114, 0, .022, .005, .006), dk, 2); s.add(BX, mat4(0, 1.648, .114, 0, .044, .008, .01), h, 2); }
  if (S != 'bald') s.add(DOME, mat4(0, 1.7, -.004, 0, .104, S == 'fade' ? .122 : .132, .114, -.2), h, 2);
  if (S == 'curly') for (let i = 0; i < 22; i++) { const a = i * 2.4, y = 1 - i / 21 * 1.05, r = Math.sqrt(max(0, 1 - y * y)); if (sin(a) * r > .55 && y < .75) continue; s.add(SPL, mat4(cos(a) * r * .1, 1.71 + y * .12, sin(a) * r * .1 - .012, 0, .045), h, 2); }
  if (S == 'long') { s.add(SPH, mat4(0, 1.6, -.062, 0, .1, .17, .055), h, 2); for (const q of [1, -1]) s.add(SPL, mat4(q * .088, 1.62, .005, 0, .024, .12, .06), h, 2); } if (S == 'bun') s.add(SPL, mat4(0, 1.81, -.07, 0, .052), h, 2); if (S == 'mohawk') s.add(BX, mat4(0, 1.82, -.01, 0, .03, .06, .17), h, 2);
  if (o.hat) { s.add(DOME, mat4(0, 1.735, 0, 0, .112, .105, .122, -.05), o.hat, 2); s.add(SPL, mat4(0, 1.745, .125, 0, .085, .009, .075, .12), o.hat, 2); } if (o.helmet) { s.add(SPH, mat4(0, 1.71, .005, 0, .135, .155, .15), o.helmet, 2); s.add(SPL, mat4(0, 1.705, .055, 0, .113, .06, .108), '#141b1e', 2); }
  if (o.vest) s.add(BX, mat4(0, 1.24, 0, 0, .35, .3, .27), o.vest, 1); if (o.bag) s.add(SPH, mat4(0, 1.24, -.16, 0, .14, .19, .085), o.bag, 1); if (o.shades) s.add(BX, mat4(0, 1.698, .108, 0, .13, .026, .026), '#0d1112', 2); if (o.chain) { s.add(new T.TorusGeometry(.075, .006, 5, 16), mat4(0, 1.43, .062, 0, 1, 1, 1, 1.05), '#e3b341', 1); }
  return s.geo();
}
let mSkin; const lp = damp;
export class Human {
  constructor(o) {
    mSkin ||= std('#fff', .72, 0, { vertexColors: true }); this.o = o; this.b = BONES.map(() => new T.Bone); BONES.forEach(([p, x, y, z], i) => { const q = p < 0 ? [0, 0, 0] : BONES[p].slice(1); this.b[i].position.set(x - q[0], y - q[1], z - q[2]); if (p >= 0) this.b[p].add(this.b[i]); });
    this.g = new T.SkinnedMesh(body(o), mSkin); this.g.add(this.b[0]); this.g.bind(new T.Skeleton(this.b)); this.g.castShadow = true; this.g.frustumCulled = false; this.g.rotation.order = 'YXZ'; this.g.scale.setScalar(o.size || 1); G.scene.add(this.g); this.ph = random() * 6; this.act = 0; this.actT = 0;
  }
  dress(o) { Object.assign(this.o, o); this.g.geometry.dispose(); this.g.geometry = body(this.o); }
  remove() { G.scene.remove(this.g); this.g.geometry.dispose(); }
  to(k, a) { for (const i in a) { const r = this.b[i].rotation, v = a[i]; r.x = lerp(r.x, v[0], k); r.y = lerp(r.y, v[1] || 0, k); r.z = lerp(r.z, v[2] || 0, k); } }
  hip(y, k) { this.b[0].position.y = lerp(this.b[0].position.y, y, k); }
  hold(w) { if (this.w == w) return; this.w = w; if (this.gun) this.b[6].remove(this.gun); this.gun = null; if (w && w.model) { this.gun = gunMesh(w); this.b[6].add(this.gun); } }
  // st: state name, sp: ground speed
  pose(st, sp, dt, x = {}) {
    const k = lp(13, dt), t = G.time + this.ph; let P;
    if (st == 'move') {
      this.ph += sp * dt * (sp > 4.5 ? 1.75 : 2.25); const p = this.ph, a = clamp(sp * .17, 0, 1.02), run = smooth(3.6, 6, sp), q = sin(p), z = sp < .15 ? sin(t * 1.6) * .02 : 0;
      const leg = (s) => [-(s * a * .95) - run * .12, 0, 0], knee = s => [max(0, -cos(p) * s) * a * (1.1 + run * .9) + .06 + run * .2, 0, 0]; const cr = x.crouch ? 1 : 0;
      P = { 0: [cr * .1, q * a * .1, 0], 1: [.03 + run * .2 + z + cr * .4, -q * a * .2, 0], 2: [-run * .1 - z - cr * .3, q * a * .12, 0], 7: leg(q), 9: leg(-q), 8: knee(1), 10: knee(-1), 3: [q * a * .85 + z, 0, .07 + run * .06], 5: [-q * a * .85 + z, 0, -.07 - run * .06], 4: [-.18 - run * 1.25, 0, 0], 6: [-.18 - run * 1.25, 0, 0] }; if (cr) { P[7][0] -= .95; P[9][0] -= .55; P[8][0] += 1.25; P[10][0] += 1.2; } this.hip(.95 + abs(cos(p)) * a * .035 - run * .03 - cr * .28, k);
      if (x.phone) { P[5] = [-.75, 0, .1]; P[6] = [-1.7, 0, .35]; P[2] = [.25, -.1, 0]; } if (x.talk) { P[3] = [-.5 + sin(t * 3.1) * .25, 0, .15]; P[4] = [-1.1 + sin(t * 4.3) * .3, 0, 0]; P[2][1] = sin(t * .9) * .2; } if (x.carry) { P[3] = [-.75, 0, -.12]; P[5] = [-.75, 0, .12]; P[4] = P[6] = [-.75, 0, 0]; }
      if (this.w?.model && !x.aim) { P[5] = this.w.two ? [-.5, 0, .1] : [-.12 + P[5][0] * .4, 0, -.1]; P[6] = this.w.two ? [-1.15, 0, .5] : [-.35, 0, 0]; if (this.w.two) { P[3] = [-.75, 0, -.35]; P[4] = [-1, 0, 0]; } }
      if (x.aim) { const e = x.pitch || 0; P[1][1] = this.w?.two ? .25 : 0; P[5] = [-1.52 - e, 0, .16]; P[6] = [this.w?.two ? -.12 : -.05, 0, 0]; P[3] = [-1.45 - e, 0, -.42]; P[4] = [-.3, 0, 0]; P[2] = [-e * .5, -.12, 0]; if (x.kick) P[6][0] -= .35 * x.kick; } if (x.up) { P[3] = [-2.75, 0, .35]; P[5] = [-2.75, 0, -.35]; P[4] = P[6] = [-.35, 0, 0]; }
      if (x.reload) { P[5] = [-.9, 0, .2]; P[6] = [-1, 0, .3]; P[3] = [-.9, 0, -.3]; P[4] = [-1.2 + sin(t * 9) * .3, 0, 0]; } if (x.work) { P[1][0] = .55; P[3] = P[5] = [-1.1 + sin(t * 7) * .25, 0, 0]; P[4] = P[6] = [-.6, 0, 0]; }
      if (this.act) { this.actT -= dt; const u = clamp(1 - this.actT / .38, 0, 1), s = sin(u * PI), r = this.act == 2 ? 3 : 5; P[1][1] = (r == 5 ? 1 : -1) * s * .55; P[r] = this.act == 3 ? [-2.4 + u * 2.1, 0, -.2] : [-1.5 * s - .3, 0, 0]; P[r + 1] = [this.act == 3 ? -.3 : -1.9 * (1 - s), 0, 0]; if (this.actT <= 0) this.act = 0; }
    } else if (st == 'air') P = { 0: [0, 0, 0], 1: [.12, 0, 0], 2: [0, 0, 0], 7: [-.75, 0, 0], 9: [.1, 0, 0], 8: [.95, 0, 0], 10: [.6, 0, 0], 3: [-.7, 0, .7], 5: [-.5, 0, -.7], 4: [-.6, 0, 0], 6: [-.6, 0, 0] };
    else if (st == 'sit') { P = { 0: [-.12, 0, 0], 1: [.1, 0, 0], 2: [0, 0, 0], 7: [-1.4, 0, .06], 9: [-1.4, 0, -.06], 8: [1.05, 0, 0], 10: [1.05, 0, 0], 3: [-.95, 0, -.08], 5: [-.95, 0, .08], 4: [-.55, 0, 0], 6: [-.55, 0, 0] }; this.hip(.95, 1); }
    else if (st == 'ride') { const s = x.sport ? .62 : x.pedal ? .5 : .22, a = x.a || 0, q = x.pedal ? sin(x.spin * .35) * .4 : 0; P = { 0: [s * .3 + a * .3, 0, 0], 1: [s * .75 - a * .1, 0, -(x.lean || 0) * .25], 2: [-s * .85 + a * .35, 0, -(x.lean || 0) * .4], 7: [-1.32 - s * .3 + q, 0, .28], 9: [-1.32 - s * .3 - q, 0, -.28], 8: [1.55 + s * .2 - q, 0, -.12], 10: [1.55 + s * .2 + q, 0, .12], 3: [-1.05 + s * .1 - a * .28, 0, .2], 5: [-1.05 + s * .1 - a * .28, 0, -.2], 4: [-.38 + a * .3, 0, 0], 6: [-.38 + a * .3, 0, 0] }; this.hip(.95, 1); }
    else if (st == 'swim') { const q = t * (1.5 + sp * 1.3); P = { 0: [0, 0, 0], 1: [0, sin(q) * .25, 0], 2: [-.75, 0, 0], 7: [sin(q * 2) * .3, 0, 0], 9: [-sin(q * 2) * .3, 0, 0], 8: [.25, 0, 0], 10: [.25, 0, 0], 3: [-1.5 + sin(q) * 1.5, 0, .2], 5: [-1.5 - sin(q) * 1.5, 0, -.2], 4: [-.4, 0, 0], 6: [-.4, 0, 0] }; this.hip(.95, k); }
    else if (st == 'down') { P = { 0: [0, 0, 0], 1: [.05, 0, 0], 2: [.2, .4, 0], 7: [-.3, 0, .15], 9: [-.05, 0, -.2], 8: [.5, 0, 0], 10: [.2, 0, 0], 3: [-.4, 0, 1], 5: [.3, 0, -.8], 4: [-.8, 0, 0], 6: [-.4, 0, 0] }; this.hip(.95, k); }
    else if (st == 'lie') { P = { 0: [0, 0, 0], 1: [0, 0, 0], 2: [0, 0, 0], 7: [-.05, 0, .1], 9: [-.6, 0, -.05], 8: [0, 0, 0], 10: [1.1, 0, 0], 3: [-2.8, 0, .5], 5: [0, 0, -.25], 4: [-.9, 0, 0], 6: [0, 0, 0] }; this.hip(.95, 1); }
    else if (st == 'bench') { P = { 0: [-.05, 0, 0], 1: [.05, 0, 0], 2: [sin(t * .5) * .1, sin(t * .7) * .4, 0], 7: [-1.5, 0, .08], 9: [-1.5, 0, -.08], 8: [1.5, 0, 0], 10: [1.5, 0, 0], 3: [-.5, 0, .1], 5: [-.5, 0, -.1], 4: [-.7, 0, 0], 6: [-.7, 0, 0] }; this.hip(.52, 1); }
    this.to(st == 'move' ? (sp > .15 ? 1 : k) : k, P);
  }
}

/* ---------- weapons ---------- */
export const WEAPONS = {
  punho: { n: 'Punhos', cat: 'Corpo a corpo', dmg: 14, rate: .4, range: 1.7, melee: 1 },
  bastao: { n: 'Bastão', cat: 'Corpo a corpo', dmg: 30, rate: .55, range: 2.1, melee: 1, price: 300, model: 'bat' },
  choque: { n: 'Pistola de choque Enguia', cat: 'Não letal', dmg: 10, rate: 1.1, range: 14, mag: 4, stun: 6, price: 1200, ammo: 40, model: 'pistol', c: '#e8b92c' },
  garoa: { n: 'Pistola Garoa', cat: 'Pistola', dmg: 22, rate: .24, range: 45, mag: 14, spread: .012, price: 1800, ammo: 60, model: 'pistol', c: '#30383b' },
  zunido: { n: 'Submetralhadora Zunido', cat: 'Automática', dmg: 13, rate: .085, range: 40, mag: 32, spread: .035, auto: 1, price: 7500, ammo: 120, model: 'smg', c: '#3b4448' },
  trovao: { n: 'Escopeta Trovão', cat: 'Escopeta', dmg: 15, pel: 7, rate: .85, range: 20, mag: 6, spread: .075, price: 9000, ammo: 110, model: 'long', two: 1, c: '#5b3a22' },
  serra: { n: 'Fuzil Serra', cat: 'Fuzil', dmg: 26, rate: .13, range: 85, mag: 28, spread: .015, auto: 1, price: 22000, ammo: 200, model: 'long', two: 1, c: '#46513a' },
};
export const WLIST = Object.keys(WEAPONS);
function gunMesh(w) {
  const g = new T.Group, m = std(w.c || '#8b6a48', .45, .4), d = std('#1c2224', .5, .5), b = (x, y, z, a, h, l, t = d) => { const o = new T.Mesh(BX, t); o.position.set(x, y, z); o.scale.set(a, h, l); o.castShadow = true; g.add(o); };
  if (w.model == 'bat') { const o = new T.Mesh(new T.CylinderGeometry(.035, .018, .75, 10), m); o.position.y = .3; g.add(o); g.rotation.x = PI / 2; } else if (w.model == 'pistol') { b(0, .05, .06, .032, .045, .2, m); b(0, 0, -.01, .03, .1, .045); } else if (w.model == 'smg') { b(0, .05, .1, .045, .07, .32, m); b(0, -.01, -.01, .035, .11, .045); b(0, -.05, .1, .03, .16, .04); b(0, .055, .3, .02, .02, .12); } else { b(0, .05, .14, .045, .07, .42, m); b(0, .06, .5, .022, .022, .42); b(0, .03, -.2, .035, .09, .24, m); b(0, -.02, 0, .03, .1, .04); b(0, -.03, .16, .028, .13, .05); b(0, .1, .1, .016, .03, .14); }
  if (w.model != 'bat') g.rotation.x = PI / 2; const o = new T.Group; o.add(g); o.position.set(0, -.3, .02); return o;
}
// Line of sight / bullet march: distance until a wall blocks the ray.
export function ray(x, y, z, dx, dy, dz, len) { for (let t = 0; t < len; t += 1.2) { const px = x + dx * t, py = y + dy * t, pz = z + dz * t; if (py < terrain(px, pz) - .1) return t; for (const c of colsAt(px, pz)) if (!c.prop && !c.off && py < c.h && px > c.x0 && px < c.x1 && pz > c.z0 && pz < c.z1) return t; } return len; }
export function sees(ax, ay, az, bx, by, bz) { const d = hypot(bx - ax, by - ay, bz - az); return d < 1 || ray(ax, ay, az, (bx - ax) / d, (by - ay) / d, (bz - az) / d, d) >= d - .01; }
const tracers = []; let flash;
export function tracer(a, b, c = '#ffe2a0') { let t = tracers.find(t => t.t <= 0); if (!t) { t = { m: new T.Mesh(new T.CylinderGeometry(.012, .012, 1, 4).rotateX(PI / 2), new T.MeshBasicMaterial({ transparent: true, toneMapped: false })), t: 0 }; G.scene.add(t.m); tracers.push(t); } const d = b.clone().sub(a), l = d.length(); t.m.position.copy(a).addScaledVector(d, .5); t.m.lookAt(b); t.m.scale.set(1, 1, l); t.m.material.color.set(c).multiplyScalar(2); t.t = .07; t.m.visible = true; if (!flash) { flash = new T.PointLight('#ffc36b', 0, 14); G.scene.add(flash); } flash.position.copy(a); flash.intensity = 40; puff(a.x, a.y, a.z, { l: .06, s: .35, g: 0, c: [1, .85, .5], a: .9, vx: 0, vy: 0, vz: 0 }); }
export function stepTracers(dt) { for (const t of tracers) if (t.t > 0) { t.t -= dt; t.m.material.opacity = t.t / .07; if (t.t <= 0) t.m.visible = false; } if (flash) flash.intensity *= .6; }

/* ---------- pedestrians ---------- */
const TOP = ['#f4efe4', '#13838d', '#e8b03a', '#c94f36', '#7fb7a4', '#2f4f6a', '#8a3f63', '#5b6a3c', '#d98fa0', '#30383b'], BOT = ['#34495a', '#c2ae86', '#23292c', '#5c4a3a', '#7d8a8c', '#26364a'], HAIR = ['#17100c', '#2c1a10', '#4f3320', '#8c6238', '#b8b2a8', '#1c1512'];
export const randomLook = () => { const f = random() < .5; return { skin: floor(random() * 5), shirt: any(TOP), pants: any(BOT), hair: any(HAIR), female: f, style: f ? any(['long', 'curly', 'bun', 'long']) : any(['short', 'fade', 'curly', 'bald', 'short']), beard: !f && random() < .35, shorts: random() < .35, long: random() < .3, jacket: random() < .2 ? any(TOP) : null, hat: random() < .16 ? any(TOP) : null, bag: random() < .2 ? any(TOP) : null, shades: random() < .15, wide: .94 + random() * .2, size: f ? .92 + random() * .06 : .97 + random() * .07, shoes: any(['#ece9e2', '#2a2f31', '#a33a2c', '#5a4330']) }; };
export const ringPos = (cx, cz, t, o = 23.4) => { t = ((t % 1) + 1) % 1 * 4; const k = floor(t), u = (t - k) * 2 * o - o; return [cx + [u, o, -u, -o][k], cz + [-o, u, o, -u][k], [1, 0, 3, 2][k] * PI / 2]; };
const LINES = ['Eita, que calor!', 'Olha a brisa boa…', 'Viu o preço do pão?', 'Hoje tem festa na orla.', 'Esse trânsito não anda.', 'Bora no quiosque mais tarde?', 'Dizem que vão fechar a praia…', 'Ouvi na Rádio Maré!'];
export class Ped {
  constructor(kind = 'walk', o) { this.m = new Human(o || randomLook()); this.kind = kind; this.hp = 60; this.st = 'walk'; this.v = 1.1 + random() * .6; this.dir = random() < .5 ? 1 : -1; this.x = 1e5; this.z = 0; this.y = 0; this.h = 0; this.sp = 0; this.t = 0; this.wait = 0; this.ex = {}; G.peds.push(this); }
  remove() { this.m.remove(); const i = G.peds.indexOf(this); if (i >= 0) G.peds.splice(i, 1); this.gone = 1; }
  block(i, j, t = random()) { this.i = i; this.j = j; this.cx = nodeX(i) + C / 2; this.cz = nodeX(j) + C / 2; this.t = t;[this.x, this.z, this.h] = ringPos(this.cx, this.cz, t); this.st = 'walk'; this.hp = 60; this.ex = {}; this.y = .18; this.act = random() < .12 ? 'phone' : ''; }
  scare(x, z, t = 8) { if (this.st == 'down' || this.fixed) return; this.st = 'flee'; this.fx = x; this.fz = z; this.ft = t + random() * 4; this.ex = {}; }
  hit(d, x, z, stun) { if (this.st == 'down') return; this.hp -= d; if (this.hp <= 0 || stun) { this.st = 'down'; this.dt = stun ? stun : 14; this.ko = !stun || !!this.foe; this.fall = 0; return true; } if (!this.foe && !this.cop) this.scare(x, z); }
  step(dt, P) {
    const m = this.m, g = m.g; g.visible = hypot(this.x - G.cam.position.x, this.z - G.cam.position.z) < 150; let st = 'move', sp = 0;
    if (this.st == 'down') { this.dt -= dt; this.fall = min(1, (this.fall || 0) + dt * 3.5); st = 'down'; if (this.dt <= 0 && !this.ko && this.cop) { this.st = 'cop'; this.hp = max(this.hp, 30); } else if (this.dt <= 0 && !this.ko) { this.st = 'flee'; this.fx = P.x; this.fz = P.z; this.ft = 6; this.hp = max(this.hp, 20); } }
    else { this.fall = max(0, (this.fall || 0) - dt * 2.5);
      if (this.st == 'flee') { this.ft -= dt; const a = atan2(this.x - this.fx, this.z - this.fz); this.h += angd(a - this.h) * damp(6, dt); sp = 5.4; this.x += sin(this.h) * sp * dt; this.z += cos(this.h) * sp * dt; if (solve(this, .3, .5)) this.fx += (random() - .5) * 20; if (this.ft <= 0) { const i = clamp(floor((this.x + H) / C), 0, N - 1), j = clamp(floor((this.z + H) / C), 0, N - 1), t = random(); let b = 9e9, bt = 0; for (let k = 0; k < 40; k++) { const [x, z] = ringPos(nodeX(i) + C / 2, nodeX(j) + C / 2, k / 40), d = hypot(x - this.x, z - this.z); if (d < b) { b = d; bt = k / 40; } } if (inCity(this.x, this.z)) { const x = this.x, z = this.z; this.block(i, j, bt); this.x = x; this.z = z; this.st = 'walk'; } else this.ft = 5; } }
      else if (this.st == 'up') { this.ex.up = 1; this.h += angd(atan2(P.x - this.x, P.z - this.z) - this.h) * damp(8, dt); if (!P.aim || hypot(P.x - this.x, P.z - this.z) > 14) { this.ex.up = 0; this.scare(P.x, P.z); } }
      else if (this.ai) sp = this.ai(this, dt, P) || 0;
      else if (this.st == 'walk') {
        if (this.wait > 0) { this.wait -= dt; this.ex.talk = this.mate ? 1 : 0; this.ex.phone = this.act == 'phone'; if (this.mate) this.h += angd(atan2(this.mate.x - this.x, this.mate.z - this.z) - this.h) * damp(5, dt); if (this.wait <= 0) { this.mate = null; this.ex = {}; } }
        else { sp = this.v * (G.rain > .4 ? 2.3 : 1); this.t += this.dir * sp * dt / (23.4 * 8); const [x, z, h] = ringPos(this.cx, this.cz, this.t); this.x = lerp(this.x, x, damp(4, dt)); this.z = lerp(this.z, z, damp(4, dt)); this.h += angd(h + (this.dir < 0 ? PI : 0) - this.h) * damp(6, dt); if (random() < dt * .03) this.wait = 3 + random() * 7; }
        if (P.armed && P.aim && hypot(P.x - this.x, P.z - this.z) < 12 && abs(angd(atan2(this.x - P.x, this.z - P.z) - P.h)) < .5) this.st = random() < .6 ? 'up' : (this.scare(P.x, P.z), this.st);
      } this.y = this.fixed && this.fy != null ? this.fy : terrain(this.x, this.z) + curb(this.x, this.z); }
    this.sp = sp; if (!g.visible) return; g.position.set(this.x, this.y + this.fall * .14, this.z); g.rotation.set(-this.fall * PI / 2, this.h, 0); m.pose(this.pose || st, sp, dt, this.ex);
  }
}
const CIV = touch ? 20 : 34; const civ = [];
export function stepPeds(dt, P) {
  while (civ.length < CIV && civ.length < CIV) { civ.push(new Ped); if (civ.length > 6 && random() < .3) break; }
  const pi = floor((P.x + H) / C), pj = floor((P.z + H) / C), want = CIV * (1 - G.night * .45) * (G.rain > .4 ? .6 : 1); let n = 0;
  for (const p of civ) { const d = hypot(p.x - P.x, p.z - P.z), on = n++ < want; if (d > 135 || p.hp <= 0 && p.dt <= 0 || (!on && d > 60)) { if (!on) { p.x = 1e5; p.m.g.visible = false; continue; } let ok = 0; for (let k = 0; k < 6 && !ok; k++) { const i = pi + floor(random() * 5) - 2, j = pj + floor(random() * 5) - 2; if (i < 0 || j < 0 || i >= N || j >= N) continue; p.block(i, j); const e = hypot(p.x - P.x, p.z - P.z); if (e > 40 || G.time < 2) { ok = 1; p.fall = 0; if (random() < .16) { const q = civ[floor(random() * civ.length)]; if (q != p && q.st == 'walk' && hypot(q.x - P.x, q.z - P.z) > 40) { q.block(i, j, p.t + .006 * p.dir); p.wait = q.wait = 25 + random() * 30; p.mate = q; q.mate = p; } } } } if (!ok) { p.x = 1e5; p.m.g.visible = false; continue; } } }
  for (const p of [...G.peds]) if (p.x < 9e4) p.step(dt, P);
}
export const chatter = () => any(LINES);
export const panic = (x, z, r = 45) => { for (const p of G.peds) if (!p.cop && !p.foe && hypot(p.x - x, p.z - z) < r) p.scare(x, z); };
