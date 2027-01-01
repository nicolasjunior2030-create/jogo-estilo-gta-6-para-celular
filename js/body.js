// Sculpted, skinned people: head, hair, layered clothes and hands, plus the skin / cloth / hair shader.
import { T, sin, cos, PI, abs, min, max, hypot, atan2, clamp, lerp, smooth, col, mat4, floor } from './core.js';
// Bones: 0 hips 1 spine 2 head 3 armL 4 foreL 5 armR 6 foreR 7 thighL 8 shinL 9 thighR 10 shinR
const SKIN = ['#e6b692', '#cf966e', '#ad734e', '#8d5a3e', '#6b4431'], exp = Math.exp, sqrt = Math.sqrt;
const C = { cloth: 0, skin: 1, hair: 2, eye: 3, leather: 4 };
class Skin {
  constructor() { this.p = []; this.c = []; this.j = []; this.w = []; this.m = []; this.i = []; }
  vert(x, y, z, o, m, b0, b1 = 0, t = 1) { this.p.push(x, y, z); this.c.push(o.r, o.g, o.b); this.m.push(m); this.j.push(b0, b1, 0, 0); this.w.push(t, 1 - t, 0, 0); }
  // rings: [y, rx, rz, x, z]; a0..a1 leaves an opening; fold adds soft cloth volume
  tube(rings, seg, color, mat, weight, a0 = 0, a1 = PI * 2, fold = 0) {
    const k = this.p.length / 3, o = col(color), full = a1 - a0 > 6.28, n = full ? seg : seg + 1;
    for (const [y, rx, rz, x = 0, z = 0] of rings) for (let s = 0; s < n; s++) { const a = a0 + s / seg * (a1 - a0), f = 1 + fold * (sin(a * 3 + y * 31) * .5 + sin(a * 5 - y * 47 + 1) * .35 + sin(y * 88 + a) * .3); this.vert(x + cos(a) * rx * f, y, z + sin(a) * rz * f, o, mat, ...weight(y)); }
    for (let r = 0; r < rings.length - 1; r++) for (let s = 0; s < (full ? seg : seg); s++) { const e = full ? (s + 1) % seg : s + 1, a = k + r * n + s, b = k + r * n + e, c = a + n, d = b + n; this.i.push(a, c, b, b, c, d); }
  }
  add(geo, m, color, bone, mat = 0) { const g = geo.clone().applyMatrix4(m), k = this.p.length / 3, P = g.attributes.position, o = col(color); for (let i = 0; i < P.count; i++) this.vert(P.getX(i), P.getY(i), P.getZ(i), o, mat, bone); for (const i of g.index.array) this.i.push(k + i); }
  geo() { const g = new T.BufferGeometry, f = (a, n) => new T.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('mid', f(this.m, 1)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.j, 4)); g.setAttribute('skinWeight', f(this.w, 4)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}
const SPH = new T.SphereGeometry(1, 14, 10), SPL = new T.SphereGeometry(1, 8, 6), BALL = new T.SphereGeometry(1, 16, 12), BX = new T.BoxGeometry(1, 1, 1), DOME = new T.SphereGeometry(1, 16, 9, 0, PI * 2, 0, PI * .56), LID = new T.SphereGeometry(1, 14, 7, 0, PI * 2, 0, PI * .5), LIDL = new T.SphereGeometry(1, 7, 3, 0, PI * 2, 0, PI * .5);

const HY = 1.668; // head centre
// Face relief around the front of the skull. Returns the surface point for a direction.
function face(u, v, o) {
  const sv = sin(v), x = sin(u) * sv, y = cos(v), z = cos(u) * sv, F = o.female; let X = x * (F ? .0735 : .0765), Y = y * .119, Z = z * .096; const t = max(0, -y), fr = smooth(.05, .4, z);
  X *= 1 - (F ? .4 : .3) * t * t; Z *= z < 0 ? 1 - .42 * t : 1 - .12 * t; if (z < 0) Z *= 1.06; X *= 1 - .05 * exp(-(((Y - .03) / .02) ** 2)) * fr;
  const g = (cx, cy, sx, sy) => fr * exp(-(((abs(X) - cx) / sx) ** 2) - (((Y - cy) / sy) ** 2)), k = o.age || 0;
  Z += -.0085 * g(.031, .003, .0165, .0115) + (F ? .0015 : .0042) * g(.027, .0225, .022, .0075) + .010 * g(0, -.004, .0085, .024) + .0205 * g(0, -.0325, .0105, .0115) + .0085 * g(.0115, -.037, .0075, .0075) - .0035 * g(0, -.0505, .0055, .006) + .0055 * g(.006, -.0575, .016, .0045) + .0068 * g(0, -.0685, .0165, .0052) - .0048 * g(0, -.0627, .0215, .0022) + .0075 * g(0, -.1, .0185, .013) + .0045 * g(.043, -.019, .018, .016) - .0035 * g(.045, -.055, .016, .018) - .0025 * k * g(.03, -.05, .004, .02);
  return [X, Y, Z, g];
}
const line = a => a < .3 ? lerp(.07, .052, a / .3) : a < .44 ? lerp(.052, -.012, (a - .3) / .14) : a < .56 ? lerp(-.012, -.02, (a - .44) / .12) : lerp(-.02, -.068, min(1, (a - .56) / .2)); // hairline by angle around the head
function head(s, o) {
  const hi = o.hi, nu = hi ? 60 : 24, nv = hi ? 52 : 20, sk = col(SKIN[o.skin]), hr = col(o.hair), lip = col(SKIN[o.skin]).lerp(col(o.female ? '#8f3038' : '#7a3a34'), o.female ? .5 : .3), rows = [0]; let sum = 0;
  for (let i = 1; i <= nv; i++) { const v = i / nv * PI; sum += 1 / (1 + 2.6 * exp(-(((v - 1.9) / .42) ** 2))); rows.push(sum); } const S = o.style, k = s.p.length / 3, c = col('#fff');
  const vol = S == 'fade' ? [.004, .016] : S == 'short' ? [.013, .02] : S == 'curly' ? [.03, .04] : S == 'long' ? [.014, .018] : S == 'bun' ? [.008, .012] : S == 'mohawk' ? [.002, .002] : [0, 0];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const t = i / nu * 2 - 1, u = Math.sign(t) * abs(t) ** (hi ? 1.55 : 1.3) * PI, v = rows[j] / sum * PI; let [X, Y, Z, g] = face(u, v, o); const a = abs(u) / PI, l = line(a) + sin(u * 9) * .0015, hm = o.hat || o.helmet ? 0 : smooth(-.002, .006, Y - l);
    c.copy(sk); const shade = .2 * g(.031, .003, .0175, .0125) + .1 * g(0, -.0505, .006, .005); c.multiplyScalar(1 - shade); c.lerp(col('#b5533f'), .1 * (g(.043, -.03, .02, .016) + g(0, -.033, .012, .012))); c.lerp(lip, clamp((g(.006, -.0575, .0165, .0052) + g(0, -.068, .0175, .0062) - .42) * 3, 0, 1)); c.lerp(col('#2a1210'), clamp(.75 * g(0, -.0627, .0215, .0016), 0, .75)); c.lerp(col('#1c0d0a'), .6 * g(.0062, -.0425, .0032, .0026));
    let m = C.skin; if (o.beard) { const by = lerp(-.052, -.006, clamp((a - .1) / .26, 0, 1)), b = smooth(.004, -.016, Y - by) * smooth(.95, .66, a * 1.9) * (1 - clamp(1.5 * (g(.004, -.058, .016, .0055) + g(0, -.068, .016, .0065)), 0, 1)) * smooth(-.13, -.118, Y); const mus = g(.011, -.049, .015, .0052), bb = clamp(max(b, mus * 1.25), 0, 1); if (bb > .02) { c.lerp(hr, bb * .84); X *= 1 + .025 * bb; Z += .0025 * bb; if (bb > .75) m = C.hair; } }
    if (hi) { const br = fw => g(.0285, .0245 + .002 * sin(abs(X) * 60), .0155, fw); c.lerp(col(o.brow || o.hair), clamp(br(.0042) * 1.35 - .25, 0, .92)); }
    if (S == 'bald') c.lerp(hr, hm * .16); else if (S == 'mohawk') { const r = hm * smooth(.026, .014, abs(X)); c.lerp(hr, max(hm * .35, r)); if (r > .5) m = C.hair; Y += r * .05; } else if (hm > 0) {
      const top = smooth(.0, .1, Y), lump = S == 'curly' ? .75 + .5 * abs(sin(u * 7 + v * 11) * sin(v * 17 - u * 5)) : 1 + .12 * sin(u * 13 + v * 5), h = hm * lerp(vol[0], vol[1], top) * lump, L = hypot(X, Y, Z) || 1; X += X / L * h; Y += Y / L * h * 1.05; Z += Z / L * h; c.lerp(hr, hm * (S == 'fade' ? lerp(.62, 1, smooth(.01, .05, Y)) : 1)); if (hm > .45) m = C.hair; }
    s.vert(X, HY + Y, Z + .008, c, m, 2);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; s.i.push(a, c, b, b, c, d); }
}

export function body(o) {
  const s = new Skin, hi = o.hi, BA = hi ? BALL : SPL, sk = SKIN[o.skin], sh = o.shirt, pt = o.pants, F = o.female, w = (o.wide || 1) * (F ? .92 : 1), dk = '#' + col(sk).multiplyScalar(.8).getHexString(), N = hi ? 30 : 14, M = hi ? 16 : 9, hem = o.hem ? o.hem - .02 : .93, fold = hi ? .022 : .016;
  const nk = F ? .9 : 1.06, trunk = y => y > 1.5 ? [2, 1, smooth(1.5, 1.56, y)] : [1, 0, smooth(1, 1.12, y)], hip = F ? 1.07 : 1;
  // neck, hips, shirt
  s.tube([[1.43, .09, .07], [1.47, .07, .064], [1.505, .0585 * nk, .06 * nk, 0, .002], [1.55, .056 * nk, .059 * nk, 0, .004], [1.61, .06 * nk, .064 * nk, 0, .0]], N, sk, C.skin, trunk);
  s.tube([[.835, .09, .08], [.87, .15 * hip, .112], [.93, .166 * hip, .122], [.98, .158 * hip, .116], [1.05, .14, .104]], N, pt, C.cloth, trunk, 0, PI * 2, fold * .4); if (o.hem) s.tube([[1.03, .144, .109], [o.hem, .15 * w, .114 * w]], N, pt, C.cloth, trunk, 0, PI * 2, fold * .5);
  const T0 = [[hem, .17 * hip * lerp(1, w, .5), .126], [hem + .012, .172 * hip * lerp(1, w, .5), .128], [1.06, .158 * w, .117], [1.14, .15 * w, .116], [1.23, .16 * w, .127, 0, .003], [1.31, .17 * w, .132, 0, .004], [1.37, .172 * w, .125, 0, .001], [1.415, .166 * w, .108, 0, -.004], [1.447, .142 * w, .092, 0, -.005], [1.47, .105, .078, 0, -.003], [1.484, .074, .068, 0, .002]].filter(r => r[0] >= hem); s.tube(T0, N, sh, C.cloth, trunk, 0, PI * 2, fold); s.tube([[1.478, .072, .068, 0, .002], [1.49, .069, .066, 0, .002], [1.476, .064, .061, 0, .002]], N, '#' + col(sh).multiplyScalar(.88).getHexString(), C.cloth, trunk);
  if (o.jacket) { // open front shell with collar
    const J = '#' + col(o.jacket).getHexString(), D = '#' + col(o.jacket).multiplyScalar(.72).getHexString(), op = .34, A0 = PI / 2 + op, A1 = PI * 2.5 - op, R = T0.filter(r => r[0] > hem + .02).map(r => [r[0], r[1] + .013, r[2] + .013, r[3] || 0, (r[4] || 0) - .001]); R.unshift([hem - .03, .176 * hip * w, .134], [hem - .012, .182 * hip * w, .14], [hem + .02, .178 * hip * w, .136]); s.tube(R.slice(0, -1), N, J, C.cloth, trunk, A0, A1, fold); s.tube([[hem - .034, .178 * hip * w, .136], [hem - .004, .186 * hip * w, .144]], N, D, C.cloth, trunk, A0, A1); s.tube([[1.455, .104, .092, 0, -.004], [1.5, .082, .08, 0, -.006], [1.525, .084, .084, 0, -.008]], N, D, C.cloth, trunk, PI / 2 + .55, PI * 2.5 - .55);
  }
  if (o.vest) { s.tube([[1.0, .168 * w, .135], [1.06, .176 * w, .142], [1.2, .186 * w, .15], [1.34, .198 * w, .155], [1.4, .16 * w, .13]], N, o.vest, C.leather, trunk); for (const q of [-.07, .07]) s.add(BX, mat4(q, 1.13, .152, 0, .07, .08, .03), '#' + col(o.vest).multiplyScalar(.8).getHexString(), 1, C.leather); s.add(BX, mat4(0, 1.3, .158, 0, .13, .035, .006), '#d8dcd8', 1, C.leather); }
  for (const q of [1, -1]) {
    const L = q > 0, x = .092 * q, A = .184 * q * w, leg = y => [L ? 7 : 9, y > .7 ? 0 : L ? 8 : 10, y > .7 ? smooth(1.0, .86, y) : smooth(.44, .56, y)], arm = y => y > 1.3 ? [L ? 3 : 5, 1, smooth(1.49, 1.39, y)] : [L ? 3 : 5, L ? 4 : 6, smooth(1.1, 1.2, y)];
    const LG = [[.94, .07, .1, x * .9], [.88, .09, .108, x], [.78, .089, .1, x], [.65, .078, .086, x * 1.01], [.54, .065, .072, x * 1.03, .002], [.49, .062, .068, x * 1.04, .004], [.42, .058, .064, x * 1.05, -.004], [.34, .058, .064, x * 1.06, -.01], [.22, .046, .05, x * 1.06, -.008], [.12, .039, .044, x * 1.06, -.004], [.07, .04, .05, x * 1.06]], k0 = o.shorts ? .5 : .085;
    s.tube(LG.filter(r => r[0] <= k0 + .1), M, sk, C.skin, leg); const e = o.shorts ? .012 : .007; s.tube([...LG.filter(r => r[0] > k0 + .02).map(r => [r[0], r[1] + e * (r[0] < .7 ? 1.3 : .6), r[2] + e, r[3], r[4]]), [k0, o.shorts ? .084 : .055, o.shorts ? .088 : .062, x * 1.05]], M, pt, C.cloth, leg, 0, PI * 2, fold * 1.3);
    const sb = L ? 8 : 10, sc = o.shoes || '#ece9e2', X = x * 1.08; s.add(BA, mat4(X, .058, .07, 0, .048, .046, .1), sc, sb, C.leather); s.add(BA, mat4(X, .075, -.018, 0, .046, .062, .066), sc, sb, C.leather); s.add(BA, mat4(X, .024, .045, 0, .054, .024, .142), '#ddd9d0', sb, C.leather); s.add(BX, mat4(X, .012, .045, 0, .084, .024, .21), '#25292b', sb, C.leather); if (hi) for (let i = 0; i < 4; i++) s.add(BX, mat4(X, .099 - i * .006, .052 + i * .02, 0, .044, .005, .006, .35), '#f5f2ea', sb, C.leather);
    // arm, sleeve, hand
    const AR = [[1.44, .04, .046, A * .84], [1.4, .056, .058, A * .94], [1.33, .053, .056, A * 1.01], [1.25, .046, .049, A * 1.06], [1.17, .041, .044, A * 1.1], [1.12, .042, .045, A * 1.115, .002], [1.04, .039, .041, A * 1.13, .005], [.95, .029, .032, A * 1.15, .009], [.895, .026, .03, A * 1.16, .012]]; s.tube(AR, M, sk, C.skin, arm);
    const end = o.jacket || o.long ? .925 : 1.235, sl = o.jacket || sh, g = o.jacket ? .014 : .01; s.tube([[1.468, .006, .014, A * .66], [1.462, .03, .044, A * .74], [1.446, .049, .058, A * .84], [1.415, .061, .066, A * .93], ...AR.filter(r => r[0] < 1.4 && r[0] > end + .01).map(r => [r[0], r[1] + g, r[2] + g, r[3], r[4]]), [end, .05 - (1.235 - end) * .035 + g * .4, .053 - (1.235 - end) * .035 + g * .4, A * (1.07 + (1.235 - end) * .28), end < 1 ? .01 : 0]], M, sl, C.cloth, arm, 0, PI * 2, fold * 1.6);
    const hb = L ? 4 : 6, hx = A * 1.165; s.add(SPL, mat4(hx, .85, .014, 0, .015, .044, .034, 0, 0), sk, hb, C.skin); if (hi) for (let f = 0; f < 4; f++) { const fz = .038 - f * .0165, l = [.021, .0245, .023, .018][f]; s.add(SPL, mat4(hx - q * .001, .806, fz, 0, .0082, l, .0078, 0, -q * .12), sk, hb, C.skin); s.add(SPL, mat4(hx - q * .0075, .774 + (f == 3 ? .006 : 0), fz + .001, 0, .0074, l * .8, .007, 0, -q * .42), sk, hb, C.skin); } else s.add(SPL, mat4(hx - q * .004, .795, .012, 0, .011, .036, .03, 0, -q * .2), sk, hb, C.skin); s.add(SPL, mat4(hx - q * .006, .842, .047, 0, .0095, .029, .0095, -.45, 0), sk, hb, C.skin);
    // eye, lid, ear
    const ex = .031 * q, fz = (() => { const v = Math.acos(.003 / .119), u = Math.asin(min(1, .031 / (.0755 * sin(v)))); return face(u, v, o)[2] + .008; })(), R = .0122, ez = fz - R + .0042; s.add(hi ? BALL : SPL, mat4(ex, HY + .003, ez, 0, R), '#e9e4dc', 2, C.eye); s.add(hi ? BALL : SPL, mat4(ex, HY + .0025, ez + R * .62, 0, .0062, .0062, .0052), o.eyes || '#3a2415', 2, C.eye); if (hi) s.add(SPL, mat4(ex, HY + .0025, ez + R * .9, 0, .0029, .0029, .0024), '#060404', 2, C.eye);
    s.add(hi ? LID : LIDL, mat4(ex, HY + .003, ez, 0, R * 1.16, R * 1.1, R * 1.16, -.28), F ? '#' + col(sk).lerp(col('#3a1c16'), .35).getHexString() : dk, 2, C.skin); s.add(hi ? LID : LIDL, mat4(ex, HY + .003, ez, 0, R * 1.1, R * 1.06, R * 1.1, PI + .5), sk, 2, C.skin); if (F && hi) s.add(BX, mat4(ex + q * .001, HY + .0082, ez + R * .98, q * .18, .022, .0016, .005, -.4), '#120a08', 2, C.hair);
    if (!hi) s.add(BX, mat4(.03 * q, HY + .025, fz + .012, q * .25, .03, .006, .008, 0, -.1 * q), o.brow || o.hair, 2, C.hair); s.add(hi ? BALL : SPL, mat4(.0775 * q, HY - .008, -.002, q * .35, .009, .03, .018, -.12), sk, 2, C.skin); if (hi) s.add(SPL, mat4(.083 * q, HY - .007, .002, q * .35, .006, .018, .01, -.12), dk, 2, C.skin);
  }
  head(s, o); const h = o.hair, S = o.style, cover = o.hat || o.helmet;
  if (S == 'curly' && !cover) { const n = hi ? 70 : 20; for (let i = 0; i < n; i++) { const a = i * 2.39996, y = 1 - i / (n - 1) * 1.35, r = sqrt(max(0, 1 - y * y)), fx = sin(a) * r, fz = cos(a) * r; if (fz > .35 && y < .62 || fz > .05 && y < .1) continue; const z = hi ? .024 + .009 * sin(i * 7) : .04; s.add(SPL, mat4(fx * .102, HY + .018 + y * .122, fz * .112 - .004, i, z, z * .92, z), h, 2, C.hair); } }
  if (S == 'long') { s.tube([[1.735, .082, .088, 0, -.014], [1.68, .09, .092, 0, -.018], [1.6, .094, .088, 0, -.022], [1.5, .102, .078, 0, -.03], [1.42, .1, .062, 0, -.046], [1.37, .07, .04, 0, -.058]], hi ? 26 : 12, h, C.hair, y => y > 1.5 ? [2, 1, 1] : [2, 1, .55], PI * .86, PI * 2.14, .05); }
  if (S == 'bun' && !o.helmet) { s.add(BA, mat4(0, HY + .075, -.1, 0, .046, .042, .044), h, 2, C.hair); s.add(SPL, mat4(0, HY + .066, -.07, 0, .026), h, 2, C.hair); }
  if (o.hat) { s.add(DOME, mat4(0, HY + .035, .002, 0, .088, .098, .107, -.04), o.hat, 2, C.cloth); s.tube([[1.722, .0885, .107, 0, .002], [1.74, .0895, .108, 0, .002]], 18, '#' + col(o.hat).multiplyScalar(.8).getHexString(), C.cloth, () => [2, 2, 1]); s.add(BA, mat4(0, HY + .04, .118, 0, .07, .007, .068, .16), o.hat, 2, C.cloth); s.add(SPH, mat4(0, HY - .02, -.03, 0, .078, .062, .075), h, 2, C.hair); }
  if (o.helmet) { s.add(BA, mat4(0, HY + .018, .002, 0, .128, .142, .145), o.helmet, 2, C.eye); s.add(BA, mat4(0, HY + .012, .04, 0, .113, .058, .116), '#10171b', 2, C.eye); s.add(BA, mat4(0, HY - .07, .07, 0, .07, .03, .07), o.helmet, 2, C.eye); }
  if (o.bag) { s.add(BA, mat4(0, 1.24, -.165, 0, .135, .19, .075), o.bag, 1, C.cloth); s.add(BA, mat4(0, 1.17, -.215, 0, .09, .09, .045), o.bag, 1, C.cloth); for (const q of [1, -1]) s.add(BX, mat4(q * .1, 1.32, .125, 0, .03, .24, .012, -.12), o.bag, 1, C.cloth); }
  if (o.shades) { for (const q of [1, -1]) { s.add(BA, mat4(.031 * q, HY + .002, .099, q * .22, .021, .0155, .005), '#07090a', 2, C.eye); s.add(BX, mat4(.071 * q, HY + .006, .05, 0, .003, .005, .09), '#15181a', 2, C.leather); } s.add(BX, mat4(0, HY + .007, .107, 0, .018, .004, .004), '#15181a', 2, C.leather); }
  if (o.chain) s.add(new T.TorusGeometry(1, .035, 6, 30), mat4(0, 1.463, .012, 0, .088, .088, .088, 2.02), '#d9a83a', 1, C.eye);
  return s.geo();
}

export function bodyMat(rich) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: T.DoubleSide });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float mid;varying float vM;varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=mid;vO=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vM;varying vec3 vO;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bmp(vec3 N,vec3 P,float h){vec3 a=dFdx(P),b=dFdy(P),r=cross(b,N),q=cross(N,a);float d=dot(a,r);vec3 g=sign(d)*(dFdx(h)*r+dFdy(h)*q);return normalize(abs(d)*N-g);}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
vec3 wp=vO+vec3(1.);float mm=vM;if(vM>1.02&&vM<1.98)mm+=(n3(wp*vec3(300.,60.,300.))-.5)*.9;float cl=1.-step(.5,mm),sn=step(.5,mm)*(1.-step(1.5,mm)),hr=step(1.5,mm)*(1.-step(2.5,mm)),ey=step(2.5,mm)*(1.-step(3.5,mm));
float fo=n3(wp*vec3(17.,11.,17.))*.6+n3(wp*vec3(41.,23.,41.)+5.)*.4,st=n3(wp*vec3(420.,34.,420.)),po=n3(wp*520.);
diffuseColor.rgb*=1.+cl*(fo*.42-.24)+hr*(st*.75-.34)+sn*(po*.07-.035);roughnessFactor=mix(.84,.47+po*.1,sn);roughnessFactor=mix(roughnessFactor,.46,hr);roughnessFactor=mix(roughnessFactor,.12,ey);if(vM>3.5)roughnessFactor=.5;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${rich ? 'normal=bmp(normal,-vViewPosition,cl*(fo*.011+n3(wp*vec3(900.,900.,900.))*.00005)+hr*st*.0007+sn*po*.00006);' : ''}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.5);totalEmissiveRadiance+=diffuseColor.rgb*sn*vec3(.1,.03,.015)*(.4+rim);');
  }; m.customProgramCacheKey = () => 'body' + rich; return m;
}
