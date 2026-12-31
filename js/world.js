// Costa Brasa: terrain, city, beach, sky, day/night, rain and collisions.
import { T, G, N, C, H, EX, SH, PIER, nodeX, nx, nz, sin, cos, PI, abs, min, max, hypot, floor, round, clamp, lerp, damp, smooth, rnd, pick, noise2, col, std, canvas, tex, grain, Buf, Layer, inst, mat4, V, touch } from './core.js';

/* ---------- places used by the story, the map and the shops ---------- */
const at = (i, j, s) => s == 'W' ? [nodeX(i) + 6.4, nodeX(j) + C / 2] : s == 'E' ? [nodeX(i + 1) - 6.4, nodeX(j) + C / 2] : s == 'N' ? [nodeX(i) + C / 2, nodeX(j) + 6.4] : [nodeX(i) + C / 2, nodeX(j + 1) - 6.4];
export const MIR = { x: -H - 205, z: 20, h: 44 };
export const places = {
  oficina: { n: 'Oficina Dona Zefa', p: at(2, 5, 'W'), s: [2, 5, 'W'], c: '#e2572f' },
  radio: { n: 'Rádio Maré', p: at(5, 2, 'E'), s: [5, 2, 'E'], c: '#13808a' },
  mercado: { n: 'Mercado do Porto', p: at(2, 7, 'W'), s: [2, 7, 'W'], c: '#3c8c4c' },
  banco: { n: 'Banco Tostão', p: at(4, 3, 'W'), s: [4, 3, 'W'], c: '#2b5fa8' },
  hospital: { n: 'Pronto-Socorro', p: at(3, 1, 'E'), s: [3, 1, 'E'], c: '#c8342b' },
  base: { n: 'Base da Patrulha', p: at(6, 6, 'W'), s: [6, 6, 'W'], c: '#27496b' },
  hotel: { n: 'Hotel Miramar', p: at(8, 3, 'E'), s: [8, 3, 'E'], c: '#a8692e' },
  torre: { n: 'Torre Valadão', p: at(4, 5, 'E'), s: [4, 5, 'E'], c: '#2a2f33' },
  loja: { n: 'Pano & Estilo', p: at(6, 3, 'W'), s: [6, 3, 'W'], c: '#8a3f63' },
  concess: { n: 'Pátio de Veículos', p: at(3, 7, 'E'), s: [3, 7, 'E'], c: '#3a5a9a' },
  camara: { n: 'Câmara Municipal', p: at(5, 5, 'W'), s: [5, 5, 'W'], c: '#6b5a3a' },
  galpao: { n: 'Galpão 9', p: at(1, 8, 'W'), s: [1, 8, 'W'], c: '#5a6264' },
  vila: { n: 'Vila do Sol', p: at(0, 5, 'E') }, praca: { n: 'Praça Central', p: at(4, 4, 'W') }, quadra: { n: 'Quadra da Vila', p: at(1, 3, 'W') },
  pier: { n: 'Píer', p: [EX + 5, PIER.z] }, ponta: { n: 'Ponta do píer', p: [PIER.x1 - 10, PIER.z] }, roda: { n: 'Roda-gigante', p: [EX + 5, -120] }, letreiro: { n: 'Letreiro da orla', p: [EX + 5, 10] },
  aeroporto: { n: 'Aeroporto Brasa Sul', p: [60, H + 58], c: '#2b5fa8' }, fazenda: { n: 'Fazenda Boa Safra', p: [-80, -H - 40], c: '#6b4527' }, posto1: { n: 'Posto Pé na Estrada', p: at(7, 2, 'W') }, posto2: { n: 'Posto Vila', p: at(1, 6, 'E') }, posto3: { n: 'Posto da Serra', p: at(2, 3, 'W') },
  shopping: { n: 'Shopping Brasa', p: at(6, 5, 'E'), s: [6, 5, 'E'], c: '#c2572f' }, barbearia: { n: 'Barbearia Navalha', p: at(3, 5, 'W'), s: [3, 5, 'W'], c: '#8c1f2b' }, restaurante: { n: 'Cantina da Orla', p: at(8, 5, 'E'), s: [8, 5, 'E'], c: '#a8442e' }, arsenal: { n: 'Arsenal do Tião', p: at(2, 8, 'E'), s: [2, 8, 'E'], c: '#4a5238' }, apto: { n: 'Apartamentos Centro', p: at(5, 4, 'E'), s: [5, 4, 'E'], c: '#2f6f6a' }, casa: { n: 'Casa da Vila', p: at(0, 6, 'E') }, cobertura: { n: 'Cobertura à beira-mar', p: at(8, 6, 'E'), s: [8, 6, 'E'], c: '#22282b' },
  mirante: { n: 'Mirante', p: [MIR.x + 9, MIR.z] }, antena: { n: 'Antena da serra', p: [MIR.x - 6, MIR.z + 8] }, trilha: { n: 'Início da trilha', p: [-H - 6, 0] },
  areiaN: { n: 'Praia Norte', p: [EX + 40, -260] }, areiaS: { n: 'Praia Sul', p: [EX + 40, 270] }, marina: { n: 'Marina', p: [SH - 4, 128] },
};

/* ---------- terrain ---------- */
const TX0 = -H - 445, TZ0 = -640, CS = 8, TW = floor((EX + 4 - TX0) / CS), TD = 160;
export const AIR = { x0: -230, x1: 230, z0: H + 9, z1: H + 170 }, FARM = { x0: -250, x1: 90, z0: -H - 175, z1: -H - 9 };
const inR = (r, x, z, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
const outD = (r, x, z) => hypot(max(r.x0 - x, 0, x - r.x1), max(r.z0 - z, 0, z - r.z1));
export const trailZ = x => 22 * sin((x + H + 9) * .035);
function rawHill(x, z) {
  const dx = max(0, -(x + H + 16)), dz = max(0, abs(z) - (H + 16)), d = hypot(dx, dz);
  if (!d) return x > -H + 6 && abs(z) < H - 6 ? -2 : -.05;
  let h = smooth(0, 210, d) * smooth(0, 240, EX - 24 - x) * (30 + noise2(x * .008, z * .008) * 70 + noise2(x * .03 + 9, z * .03) * 10) - .05;
  if (x < -H - 9 && x > MIR.x - 40) { const k = smooth(17, 6, abs(z - trailZ(x))); h = lerp(h, MIR.h * smooth(-H - 12, MIR.x + 18, x) - .05, k); }
  h = lerp(h, -.05, max(smooth(60, 6, outD(AIR, x, z)), smooth(60, 6, outD(FARM, x, z))));
  return lerp(h, MIR.h, smooth(32, 20, hypot(x - MIR.x, z - MIR.z)));
}
const HG = new Float32Array((TW + 1) * (TD + 1));
for (let j = 0; j <= TD; j++) for (let i = 0; i <= TW; i++) HG[j * (TW + 1) + i] = rawHill(TX0 + i * CS, TZ0 + j * CS);
function gridH(x, z) {
  const u = clamp((x - TX0) / CS, 0, TW - .001), v = clamp((z - TZ0) / CS, 0, TD - .001), i = floor(u), j = floor(v), f = u - i, g = v - j, k = j * (TW + 1) + i, a = HG[k], b = HG[k + 1], c = HG[k + TW + 1], d = HG[k + TW + 2];
  return f + g < 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g);
}
export const ramps = [];
export const inCity = (x, z) => x > -H - 9 && x < EX && abs(z) < H + 9;
export const onPier = (x, z) => abs(z - PIER.z) < 5 && x > PIER.x0 && x < PIER.x1;
export function terrain(x, z) {
  let h = inCity(x, z) || x > EX ? 0 : gridH(x, z);
  if (onPier(x, z)) h = 1.4 * smooth(PIER.x0, PIER.x0 + 18, x);
  for (const r of ramps) { const dx = x - r.x, dz = z - r.z; if (abs(dx) > 9 || abs(dz) > 9) continue; const a = dx * sin(r.h) + dz * cos(r.h), b = dx * cos(r.h) - dz * sin(r.h); if (abs(b) < r.w / 2 && abs(a) < r.l / 2) h += r.t * (a / r.l + .5); }
  return h;
}
export function curb(x, z) {
  if (x > EX) return x < EX + 10 ? .1 : 0; if (abs(x) > H || abs(z) > H) return 0;
  return abs(((x + H) % C) - C / 2) < 26 && abs(((z + H) % C) - C / 2) < 26 ? .18 : 0;
}
export function surface(x, z) {
  if (onPier(x, z)) return 'wood'; if (x > SH) return 'water'; if (x > EX + 10) return 'sand'; if (x > EX) return 'walk';
  if (inR(AIR, x, z) && abs(z - H - 100) < 62) return 'road';
  if (!inCity(x, z)) return x < -H - 9 && abs(z - trailZ(x)) < 6 ? 'dirt' : 'grass'; return curb(x, z) ? 'walk' : 'road';
}

/* ---------- collisions (spatial hash) ---------- */
const CELL = 20, hashMap = new Map, key = (a, b) => a * 4096 + b;
export const cols = [];
export function addCol(x0, x1, z0, z1, h, extra) {
  const c = { x0, x1, z0, z1, h, ...extra }; cols.push(c);
  for (let i = floor(x0 / CELL); i <= floor(x1 / CELL); i++) for (let j = floor(z0 / CELL); j <= floor(z1 / CELL); j++) { const k = key(i, j); if (!hashMap.has(k)) hashMap.set(k, []); hashMap.get(k).push(c); }
  return c;
}
const none = [];
export const colsAt = (x, z) => hashMap.get(key(floor(x / CELL), floor(z / CELL))) || none;
// Push a circle out of solid boxes. Returns the collider hit (or null). Moves o.x / o.z.
export function solve(o, r, y = 0) {
  let hit = null;
  for (let i = floor((o.x - r) / CELL); i <= floor((o.x + r) / CELL); i++) for (let j = floor((o.z - r) / CELL); j <= floor((o.z + r) / CELL); j++) for (const c of hashMap.get(key(i, j)) || none) {
    if (c.off || y > c.h || o.x < c.x0 - r || o.x > c.x1 + r || o.z < c.z0 - r || o.z > c.z1 + r) continue;
    const qx = clamp(o.x, c.x0, c.x1), qz = clamp(o.z, c.z0, c.z1), dx = o.x - qx, dz = o.z - qz, d = hypot(dx, dz); if (d >= r) continue; hit = c; if (c.prop) continue;
    if (d > 1e-4) { o.x = qx + dx / d * r; o.z = qz + dz / d * r; }
    else { const a = [o.x - c.x0, c.x1 - o.x, o.z - c.z0, c.z1 - o.z], m = a.indexOf(min(...a)); if (m == 0) o.x = c.x0 - r; else if (m == 1) o.x = c.x1 + r; else if (m == 2) o.z = c.z0 - r; else o.z = c.z1 + r; }
  }
  return hit;
}
export function bounds(o, sea) { const x = clamp(o.x, TX0 + 25, sea ? SH + 520 : SH + 3), z = clamp(o.z, -600, 600), hit = x != o.x || z != o.z; o.x = x; o.z = z; return hit; }
export function knock(c) { if (c.off) return; c.off = 1; for (const r of c.prop) { const a = [...r.a]; a[7] = 0; a[8] = 1.45; a[4] ??= 1; a[5] ??= a[4]; a[6] ??= a[4]; r.mesh.setMatrixAt(r.k, mat4(...a)); r.mesh.instanceMatrix.needsUpdate = true; } setTimeout(() => { for (const r of c.prop) { r.mesh.setMatrixAt(r.k, mat4(...r.a)); r.mesh.instanceMatrix.needsUpdate = true; } c.off = 0; }, 45000); }

/* ---------- traffic lights: 0 green, 1 yellow, 2 red ---------- */
export function lightAt(i, j, d) { const t = (G.time + ((i + j) % 2) * 7 + (d % 2) * 12) % 24; return t < 10 ? 0 : t < 12 ? 1 : 2; }

/* ---------- facades ---------- */
function facade(k) {
  const S = 512, q = S / 4, lit = [...Array(16)].map(() => rnd() < .42), curtain = [...Array(16)].map(() => rnd()), glow = ['#ffd08a', '#ffe6b8', '#ffbf6b', '#cfe6ff'];
  const draw = e => canvas(S, S, g => { // e: 0 colour, 1 night light, 2 height
    g.fillStyle = e == 1 ? '#000' : e == 2 ? '#999' : '#fff'; g.fillRect(0, 0, S, S);
    if (!e) for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(60,50,40,${rnd() * .07})`; g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 3, 2 + rnd() * 14); }
    if (k == 4) { for (let x = 0; x < S; x += 16) { g.fillStyle = e == 2 ? '#fff' : '#00000018'; if (e != 1) g.fillRect(x, 0, 7, S); } if (e != 1) { g.fillStyle = e ? '#333' : '#59676b'; g.fillRect(140, 330, 210, 182); g.fillStyle = '#0002'; for (let y = 335; y < 512; y += 12) g.fillRect(140, y, 210, 4); } return; }
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * q, y = floor(i / 4) * q, on = lit[i];
      const win = (a, b, w, h, m = 1) => {
        if (e == 1) { if (on) { g.fillStyle = glow[i % 4]; g.globalAlpha = .55 + curtain[i] * .45; g.fillRect(x + a, y + b, w, h); g.globalAlpha = 1; } return; }
        if (e == 2) { g.fillStyle = '#222'; g.fillRect(x + a, y + b, w, h); return; }
        g.fillStyle = '#00000038'; g.fillRect(x + a - 3, y + b - 3, w + 6, h + 8);
        const l = g.createLinearGradient(x, y + b, x + w * .4, y + b + h); l.addColorStop(0, '#83aeb6'); l.addColorStop(.45, '#3f6470'); l.addColorStop(1, '#182e38'); g.fillStyle = l; g.fillRect(x + a, y + b, w, h);
        if (curtain[i] > .5) { g.fillStyle = '#e8dcc6b0'; g.fillRect(x + a, y + b, w * curtain[i] * .5, h); }
        if (m) { g.fillStyle = '#ece6da'; g.fillRect(x + a + w / 2 - 2, y + b, 4, h); g.fillRect(x + a - 3, y + b + h, w + 6, 5); }
      };
      if (k == 0) { win(22, 24, 84, 84); if (e == 2) { g.fillStyle = '#fff'; g.fillRect(x, y + 120, q, 8); } else if (!e) { g.fillStyle = '#00000022'; g.fillRect(x, y + 121, q, 7); } }
      if (k == 1) { win(0, 30, q, 66, 0); if (!e) { g.fillStyle = '#26343a'; g.fillRect(x + q - 3, y + 30, 3, 66); g.fillStyle = '#0000001c'; g.fillRect(x, y + 96, q, 6); } }
      if (k == 2) { win(2, 2, q - 4, q - 4, 0); if (e == 2) { g.fillStyle = '#888'; g.fillRect(x + 2, y + 2, q - 4, q - 4); } if (!e) { g.fillStyle = '#ffffff10'; g.beginPath(); g.moveTo(x, y + q); g.lineTo(x + q, y); g.lineTo(x + q, y + q * .4); g.lineTo(x + q * .4, y + q); g.fill(); } }
      if (k == 3) { win(36, 26, 56, 70); if (!e) { g.fillStyle = ['#2f7f80', '#8a4b2a', '#3e6a43'][i % 3]; g.fillRect(x + 14, y + 24, 19, 74); g.fillRect(x + 95, y + 24, 19, 74); g.fillStyle = '#0003'; for (let b = 0; b < 9; b++) { g.fillRect(x + 14, y + 28 + b * 8, 19, 2); g.fillRect(x + 95, y + 28 + b * 8, 19, 2); } } if (e == 2) { g.fillStyle = '#fff'; g.fillRect(x + 14, y + 24, 19, 74); g.fillRect(x + 95, y + 24, 19, 74); } }
    }
  });
  return new T.MeshStandardMaterial({ map: tex(draw(0)), emissiveMap: tex(draw(1)), emissive: '#fff', emissiveIntensity: 0, vertexColors: true, roughness: k == 2 ? .12 : .82, metalness: k == 2 ? .6 : 0, ...(G.quality ? { bumpMap: tex(draw(2), false), bumpScale: k == 2 ? .6 : 3 } : {}) });
}
const shopCols = ['#d8432f', '#12808a', '#e9a21b', '#2b5fa8', '#3c8c4c', '#8a3f63'];
const shopTex = e => canvas(1024, 256, g => {
  g.fillStyle = e ? '#000' : '#ddd4c4'; g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 4; i++) {
    const x = i * 256, q = g.createLinearGradient(0, 78, 0, 240); g.fillStyle = shopCols[(i * 5) % 6]; g.globalAlpha = e ? .5 : 1; g.fillRect(x + 8, 12, 240, 50); g.globalAlpha = 1; g.fillStyle = e ? '#fff' : '#fffaf0';
    g.font = '900 34px "Saira Condensed",sans-serif'; g.textAlign = 'center'; g.fillText(['PADARIA', 'FARMÁCIA', 'LANCHES', 'CASA & COR'][i], x + 128, 49);
    q.addColorStop(0, e ? '#b0783c' : '#b98a54'); q.addColorStop(1, e ? '#2c1c0c' : '#2d3a40'); g.fillStyle = q; g.fillRect(x + 12, 78, 150, 164); g.fillRect(x + 176, 78, 66, 178);
    if (!e) { for (let k = 0; k < 9; k++) { g.fillStyle = shopCols[k % 6] + 'aa'; g.fillRect(x + 20 + (k % 5) * 28, 190 - (k % 3) * 8, 18, 44 + (k % 3) * 8); } g.fillStyle = '#22343a'; g.fillRect(x + 84, 78, 5, 164); g.fillRect(x + 168, 78, 6, 178); g.fillRect(x + 206, 78, 4, 178); }
  }
});

export const mats = {}, lights = [];
const L = {};
const paint = ['#f2e3c9', '#e0946d', '#93c9c1', '#efc671', '#fbf7ee', '#d4775a', '#cbdcd2', '#efcfae', '#c9b79a', '#a9c3cf'].map(col), glassC = ['#a6d2d6', '#c8dcd6', '#8ab4c2', '#b9c9d6'].map(col), villaC = ['#e8804f', '#f0c04a', '#58b0a8', '#c65b4a', '#b4764f', '#b4764f', '#e8dcc4', '#6d9ac4', '#d98fa0'].map(col);
const W = col('#fff'), grey = col('#b5b0a6'), dark = col('#4d5557'), wood = col('#8b6a48'), blue = col('#2f6fb0'), steel = col('#7f8b8e');
export const lampPos = [], palmPos = [], treePos = [], shells = [], PARKS = new Set(['4,4', '1,6', '6,1', '7,7', '3,8']);
const villa = (i, j) => (i == 0 && j >= 4) || (i == 1 && (j == 4 || j == 5)), port = (i, j) => j == 8 && i >= 0 && i <= 2 || j == 7 && i == 0;

function tower(x, z, w, d, fl, k, o) {
  const y0 = 4.38, m = L.fac[k].at(x, z), mi = L.misc.at(x, z); let h = fl * 3.3, top = y0 + h;
  L.shop.at(x, z).box(x, .18, z, w + .3, 4.2, d + .3, W, 17, 4.2); mi.box(x, 4.3, z, w + 1.7, .28, d + 1.7, pick(paint));
  if (fl > 14) { const h1 = floor(fl * .6) * 3.3, h2 = h - h1; m.box(x, y0, z, w, h1, d, o, 13.2, 13.2); mi.box(x, y0 + h1, z, w + .5, .5, d + .5, grey); m.box(x, y0 + h1 + .5, z, w * .78, h2, d * .78, o, 13.2, 13.2); top += .5; w *= .78; d *= .78; mi.box(x, top, z, .35, 14, .35, dark); mi.box(x, top, z, 5, 3.4, 5, grey); }
  else m.box(x, y0, z, w, h, d, o, 13.2, 13.2);
  if (k == 0 && fl < 15) for (let f = 1; f <= fl; f++) { mi.box(x, y0 + f * 3.3 - 3.2, z, w + 1.5, .16, d * .72, grey); mi.box(x, y0 + f * 3.3 - 3.2, z, w * .72, .16, d + 1.5, grey); }
  if (k == 3) for (const s of [-1, 1]) for (const t of [-1, 1]) mi.box(x + s * (w / 2 - .3), y0, z + t * (d / 2 - .3), 1, h, 1, W);
  for (const s of [-1, 1]) { mi.box(x, top, z + s * (d / 2 - .15), w, .9, .3, o); mi.box(x + s * (w / 2 - .15), top, z, .3, .9, d, o); }
  mi.box(x + rnd() * 5 - 2.5, top, z + rnd() * 5 - 2.5, 3.6, 2.4, 3, grey); mi.box(x + w * .28, top, z - d * .3, 1.8, 1.1, 1.8, dark); if (rnd() < .6) mi.box(x - w * .3, top, z + d * .28, 1.7, 1.5, 1.7, blue);
  return top;
}
const signs = [];
const sideOf = { W: [-1, 0], E: [1, 0], N: [0, -1], S: [0, 1] };
function buildCity() {
  mats.fac = [0, 1, 2, 3, 4].map(facade); L.fac = mats.fac.map(m => new Layer(m));
  mats.shop = new T.MeshStandardMaterial({ map: tex(shopTex(0)), emissiveMap: tex(shopTex(1)), emissive: '#fff', emissiveIntensity: 0, roughness: .35 }); L.shop = new Layer(mats.shop);
  L.misc = new Layer(std('#fff', .78, 0, { vertexColors: true }));
  mats.walk = std('#fff', .9, 0, { map: tex(canvas(256, 256, g => { g.fillStyle = '#c8c1b3'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(40,35,30,${rnd() * .12})`; g.fillRect(rnd() * 256, rnd() * 256, 3, 3); } g.strokeStyle = '#968f82'; g.lineWidth = 2.5; for (let i = 0; i < 4; i++) { g.strokeRect(i * 64, -4, 64, 270); g.strokeRect(-4, i * 64, 270, 64); } })) }); L.walk = new Layer(mats.walk, false);
  mats.mark = std('#fff', .65, 0, { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }); L.mark = new Layer(mats.mark, false);
  mats.grass = std('#fff', 1, 0, { map: grain('#5b8a40', .25, 3) }); L.grass = new Layer(mats.grass, false);
  const signSpots = {}; for (const k in places) if (places[k].s && k != 'shopping') signSpots[places[k].s.slice(0, 2)] = places[k];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = nodeX(i) + C / 2, z = nodeX(j) + C / 2, mi = L.misc.at(x, z);
    L.walk.at(x, z).box(x, 0, z, 52, .18, 52, W, 0, 1, 4);
    for (let k = -1; k < 2; k++) { lampPos.push([x - 25, z + k * 18, PI], [x + 25, z + k * 18 + 8, 0]); if (k) { (rnd() < .5 ? treePos : palmPos).push([x + k * 9, z - 24.6 * k, .55 + rnd() * .2]); palmPos.push([x + k * 24.6, z + k * 9, .8 + rnd() * .3]); } }
    mi.box(x + 6, .18, z + 24, 2, .45, .5, wood); mi.box(x + 6, .6, z + 24.2, 2, .45, .08, wood); mi.box(x + 9, .18, z + 24, .5, .9, .5, dark); mi.box(x - 23.5, .18, z - 12, .35, .75, .35, col('#c8342b'));
    if ((i + j) % 3 == 0) { mi.box(x + 24, .18, z - 14, 1.6, 2.5, .12, steel); mi.box(x + 24, .18, z - 9, 1.6, 2.5, .12, steel); mi.box(x + 24, 2.65, z - 11.5, 2.1, .14, 6, blue); mi.box(x + 23.5, .5, z - 11.5, .5, .12, 4, wood); }
    if (PARKS.has(i + ',' + j)) {
      const g = L.grass.at(x, z), w = L.walk.at(x, z); g.flat(x, z, 43, 43, .21, W, 6); w.flat(x, z, 4, 43, .24, W, 4); w.flat(x, z, 43, 4, .24, W, 4);
      for (let t = 0; t < 15; t++) { const a = rnd() * PI * 2, r = 9 + rnd() * 11; const p = [x + cos(a) * r, z + sin(a) * r, .8 + rnd() * .5]; treePos.push(p); addCol(p[0] - .25, p[0] + .25, p[1] - .25, p[1] + .25, 5); }
      mi.box(x, .2, z, 7, .7, 7, grey); mi.box(x, .2, z, 1.4, 2.6, 1.4, grey); mi.box(x, 2.8, z, 3, .3, 3, grey); addCol(x - 3.5, x + 3.5, z - 3.5, z + 3.5, .9);
      for (const s of [-1, 1]) for (const t of [-1, 1]) { mi.box(x + s * 6, .22, z + t * 2.8, 2, .45, .5, wood); }
      continue;
    }
    if ((i == 7 && j == 2) || (i == 1 && j == 6) || (i == 2 && j == 3)) { // fuel station
      const g = L.mark.at(x, z), sx = i == 1 ? 1 : -1; g.flat(x, z, 46, 44, .2, col('#8d9290')); mi.box(x + sx * 9, 4.8, z, 17, .7, 26, col('#e2572f')); mi.box(x + sx * 9, 5.5, z, 17.4, .25, 26.4, W); for (const t of [-8, 8]) { mi.box(x + sx * 9, .2, z + t, .6, 4.7, .6, W); mi.box(x + sx * 9, .2, z + t, 2, .2, 5, grey); for (const u of [-1.5, 1.5]) mi.box(x + sx * 9, .4, z + t + u, .8, 1.7, .7, col('#f2b134')); addCol(x + sx * 9 - 1, x + sx * 9 + 1, z + t - 2.5, z + t + 2.5, 3); }
      L.shop.at(x, z).box(x - sx * 13, .18, z, 14, 4.4, 30, W, 17, 4.4); mi.box(x - sx * 13, 4.6, z, 14.6, .5, 30.6, col('#e2572f')); addCol(x - sx * 13 - 7, x - sx * 13 + 7, z - 15, z + 15, 5); mi.box(x + sx * 22, .18, z + 19, .5, 8, .5, dark); mi.box(x + sx * 22, 6.5, z + 19, .7, 3, 4, col('#e2572f')); continue;
    }
    if (i == 6 && j == 5) { // shopping mall
      L.shop.at(x, z).box(x, .18, z, 43, 4.4, 43, W, 17, 4.4); L.fac[1].at(x, z).box(x, 4.58, z, 43.6, 9.9, 43.6, col('#f3d3b4'), 13.2, 13.2); mi.box(x, 14.5, z, 44.6, 1, 44.6, col('#c2572f')); mi.box(x, 15.4, z, 14, 5, 14, col('#a6d2d6')); mi.box(x + 22, .2, z, 3, 7, 12, col('#c2572f')); addCol(x - 21.8, x + 21.8, z - 21.8, z + 21.8, 15); signs.push(['Shopping Brasa', x + 24, 8.8, z, PI / 2, 18, 3.4, '#c2572f']); continue;
    }
    if (i == 1 && j == 3) { // sports court
      const g = L.mark.at(x, z); g.flat(x, z, 40, 40, .2, col('#4c8a72')); g.flat(x, z, 26, 34, .215, col('#c9683f')); for (const s of [-1, 1]) { g.flat(x + s * 12.5, z, .15, 33, .23, W); g.flat(x, z + s * 16.5, 25, .15, .23, W); mi.box(x + s * 1.6, .2, z + s * 0 + 16.8, .1, 2.1, .1, W); mi.box(x + s * 1.6, .2, z - 16.8, .1, 2.1, .1, W); mi.box(x, 2.2, z + s * 16.8, 3.3, .1, .1, W); for (const t of [-1, 1]) mi.box(x + s * 20, .2, z + t * 20, .2, 7, .2, steel); mi.box(x + s * 21, .2, z, 1.2, .9, 30, grey); addCol(x + s * 21 - .6, x + s * 21 + .6, z - 15, z + 15, 1); } g.flat(x, z, 25, .15, .23, W); continue;
    }
    if (villa(i, j)) {
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { if ((a == 1 || a == 2) && (b == 1 || b == 2) && rnd() < .4) continue; const w = 8.4 + rnd() * 1.6, d = 8.4 + rnd() * 1.6, bx = x - 16.2 + a * 10.8, bz = z - 16.2 + b * 10.8, fl = 1 + floor(rnd() * 3.4), h = fl * 3.1, o = pick(villaC); L.fac[3].at(x, z).box(bx, .18, bz, w, h, d, o, 9, 12.4); mi.box(bx, h + .18, bz, w + .7, .2, d + .7, grey); if (rnd() < .5) { L.fac[3].at(x, z).box(bx + 1, h + .3, bz - 1, w * .62, 2.8, d * .6, pick(villaC), 9, 12.4); } mi.box(bx - w * .3, h + .3, bz + d * .3, 1.5, 1.3, 1.5, blue); mi.box(bx, 2.6, bz + d / 2 + .5, w * .7, .1, 1.1, pick(villaC)); addCol(bx - w / 2, bx + w / 2, bz - d / 2, bz + d / 2, h + .4); }
    } else if (port(i, j)) {
      for (const s of [-1, 1]) { const o = pick(['#9db0b3', '#b8856a', '#6f8f9b', '#c2b48e'].map(col)), bx = x + s * 11; L.fac[4].at(x, z).box(bx, .18, z, 19, 8.5, 42, o, 14, 8.5); mi.box(bx, 8.7, z, 19.6, .5, 42.6, dark); for (let k = -1; k < 2; k++) mi.box(bx, 9.2, z + k * 12, 3, 1.1, 3, steel); addCol(bx - 9.5, bx + 9.5, z - 21, z + 21, 9); }
    } else for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const dc = hypot(x + 10, z + 10) / H, w = 18 + rnd() * 3, d = 18 + rnd() * 3, bx = x + a * (21.6 - w / 2), bz = z + b * (21.6 - d / 2), beach = i == N - 1;
      let fl = floor(2 + rnd() * 5 + max(0, .75 - dc) * rnd() * 38 + (beach ? 5 + rnd() * 7 : 0)), k = fl > 11 && rnd() < .65 ? 2 : beach ? pick([0, 0, 1]) : pick([0, 0, 1, 3]); if (k == 3) fl = min(fl, 6);
      const top = tower(bx, bz, w, d, fl, k, k == 2 ? pick(glassC) : pick(paint)); addCol(bx - w / 2 - .2, bx + w / 2 + .2, bz - d / 2 - .2, bz + d / 2 + .2, top);
    }
    const p = signSpots[i + ',' + j]; if (p) { const [sx, sz] = sideOf[p.s[2]]; signs.push([p.n, x + sx * 23.4, 6.2, z + sz * 23.4, atan(sx, sz), 11, 2.1, p.c]); mi.box(x + sx * 22.2, 5.2, z + sz * 22.2, sx ? 2.2 : 11.4, 2.1, sz ? 2.2 : 11.4, dark); if (!port(i, j)) mi.box(x + sx * 21, .18, z + sz * 21, sx ? 1 : 4, 5, sz ? 1 : 4, dark); }
  }
  // Road paint, crossings and traffic lights
  const yel = col('#efb22c'), poles = L.misc;
  for (let k = 0; k <= N; k++) { const l = nodeX(k); for (let s = 0; s < N; s++) { const m = nodeX(s) + C / 2; for (let q = -2; q <= 2; q++) { L.mark.at(l, m).flat(l, m + q * 9, .2, 4.5, .03, yel); L.mark.at(m, l).flat(m + q * 9, l, 4.5, .2, .03, yel); }
    for (const e of [-1, 1]) { L.mark.at(l, m).flat(l + e * 8.2, m, .14, 48, .03, W); L.mark.at(m, l).flat(m, l + e * 8.2, 48, .14, .03, W); L.mark.at(l, m).flat(l - e * 4.2, m + e * 21, 7.6, .4, .03, W); L.mark.at(m, l).flat(m + e * 21, l + e * 4.2, .4, 7.6, .03, W); for (let q = 0; q < 9; q++) { const f = -7 + q * 1.75; L.mark.at(l, m).flat(l + f, m + e * 23.6, .9, 2.8, .035, W); L.mark.at(m, l).flat(m + e * 23.6, l + f, 2.8, .9, .035, W); } } } }
  const lens = [[], [], [], []];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (let d = 0; d < 4; d++) {
    const pi = i - nx[d], pj = j - nz[d]; if (pi < 0 || pj < 0 || pi > N || pj > N) continue; const h = d * PI / 2, rx = -cos(h), rz = sin(h), x = nodeX(i) + nx[d] * 10 + rx * 10, z = nodeX(j) + nz[d] * 10 + rz * 10, b = poles.at(x, z);
    b.box(x, 0, z, .16, 6, .16, dark); b.box(x - rx * 2.4, 5.9, z - rz * 2.4, rx ? 4.8 : .12, .12, rz ? 4.8 : .12, dark); b.box(x - rx * 4.8, 4.9, z - rz * 4.8, .42, 1.3, .42, col('#1d2426'));
    lens[((i + j) % 2) * 2 + d % 2].push([x - rx * 4.8 - nx[d] * .23, 0, z - rz * 4.8 - nz[d] * .23, h + PI]);
  }
  lens.forEach((a, i) => { const m = new T.MeshBasicMaterial({ color: '#0f0', toneMapped: false }), o = new T.InstancedMesh(new T.CircleGeometry(.17, 10), m, a.length); a.forEach((p, k) => o.setMatrixAt(k, mat4(...p))); o.frustumCulled = false; G.scene.add(o); lights.push({ o, m, i }); });
  const boards = [['REFRI PIRÃO', '#c8342b'], ['SORVETE GELADÃO', '#2b7fa8'], ['RÁDIO MARÉ 98,1', '#13808a'], ['CAFÉ SERRA ALTA', '#6b4527'], ['VALADÃO CONSTRUTORA', '#22282b'], ['FESTA DA ORLA', '#e58a1b']];
  let bi = 0; for (const [i, j, s] of [[8, 1, 1], [8, 6, 1], [3, 3, -1], [5, 7, 1], [6, 4, -1], [2, 1, 1]]) { const x = nodeX(i) + C / 2 + s * 11, z = nodeX(j) + C / 2 + 11, c = colsAt(x, z).find(c => c.x0 < x && c.x1 > x && c.z0 < z && c.z1 > z); if (!c) continue; const y = c.h + 5; signs.push([boards[bi][0], c.x1 + .32 * 1, y, z, PI / 2, 15, 4.4, boards[bi][1]]); L.misc.at(x, z).box(c.x1, y - 2.4, z, .5, 4.8, 15.6, dark); for (const t of [-5, 5]) L.misc.at(x, z).box(c.x1 - .3, c.h - .6, z + t, .3, 4, .3, dark); bi++; }
}
function buildSigns() {
  // Every sign shares one atlas
  const rows = signs.length, at2 = canvas(1024, rows * 96, g => signs.forEach((s, i) => { g.fillStyle = s[7]; g.fillRect(0, i * 96, 1024, 96); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(9, i * 96 + 9, 1006, 78); g.fillStyle = '#fff'; g.font = '900 62px "Saira Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s[0], 512, i * 96 + 51, 960); }));
  const sb = new Buf; signs.forEach(([, x, y, z, r, w, h], i) => { const rx = cos(r), rz = -sin(r), a = w / 2, b = h / 2, k = sb.u.length; sb.quad([x - rx * a, y - b, z - rz * a], [x + rx * a, y - b, z + rz * a], [x + rx * a, y + b, z + rz * a], [x - rx * a, y + b, z - rz * a], [sin(r), 0, cos(r)]); const v0 = 1 - (i + 1) / rows, v1 = 1 - i / rows; sb.u.splice(k, 8, 0, v0, 1, v0, 1, v1, 0, v1); });
  const st = tex(at2); mats.sign = new T.MeshStandardMaterial({ map: st, emissiveMap: st, emissive: '#fff', emissiveIntensity: .1, roughness: .5 }); G.scene.add(new T.Mesh(sb.geo(), mats.sign));
}
const atan = (sx, sz) => Math.atan2(sx, sz);

function flatMesh(w, d, x, z, y, m, rep) { const g = new T.PlaneGeometry(w, d), u = g.attributes.uv; if (rep) for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / rep, u.getY(i) * d / rep); const o = new T.Mesh(g, m); o.rotation.x = -PI / 2; o.position.set(x, y, z); o.receiveShadow = true; G.scene.add(o); return o; }
let sea, foam, wheel, shellMesh, lampGlow, rainMesh, moonLight;
const FONT = { C: '01111000010000100001111', O: '', S: '', T: '', A: '', B: '', R: '' };
const GL = { C: ['111', '100', '100', '100', '111'], O: ['111', '101', '101', '101', '111'], S: ['111', '100', '111', '001', '111'], T: ['111', '010', '010', '010', '010'], A: ['111', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'], R: ['110', '101', '110', '101', '101'] };

function buildLand() {
  mats.road = std('#fff', .93, 0, { map: grain('#55585a', .2, 1.6, (g, w) => { g.strokeStyle = '#2f323399'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { let x = rnd() * w, y = rnd() * w; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo(x += rnd() * 46 - 23, y += rnd() * 40 - 12); g.stroke(); } for (let i = 0; i < 4; i++) { g.fillStyle = '#3f424455'; g.fillRect(rnd() * w, rnd() * w, 60 + rnd() * 90, 40 + rnd() * 60); } }) });
  flatMesh(N * C + 18, N * C + 18, 0, 0, 0, mats.road, 16);
  // Hills
  const b = new T.BufferGeometry, p = [], c = [], u = [], idx = [], c1 = col('#7fa052'), c2 = col('#5d8743'), c3 = col('#a08a66'), c4 = col('#c49a63'), t = new T.Color;
  for (let j = 0; j <= TD; j++) for (let i = 0; i <= TW; i++) { const x = TX0 + i * CS, z = TZ0 + j * CS, h = HG[j * (TW + 1) + i], s = i < TW && j < TD ? hypot(HG[j * (TW + 1) + i + 1] - h, HG[(j + 1) * (TW + 1) + i] - h) / CS : 0; p.push(x, h, z); u.push(x / 14, z / 14); t.copy(c1).lerp(c2, noise2(x * .02, z * .02)).lerp(c3, smooth(.45, .9, s)); if (x < -H - 6 && x > MIR.x - 26) t.lerp(c4, max(smooth(9, 5, abs(z - trailZ(x))) * (x > MIR.x ? 1 : 0), smooth(26, 18, hypot(x - MIR.x, z - MIR.z)))); c.push(t.r, t.g, t.b); if (i < TW && j < TD) { const k = j * (TW + 1) + i; idx.push(k, k + TW + 1, k + 1, k + 1, k + TW + 1, k + TW + 2); } }
  b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('color', new T.Float32BufferAttribute(c, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); b.setIndex(idx); b.computeVertexNormals();
  const hill = new T.Mesh(b, std('#fff', 1, 0, { vertexColors: true, map: grain('#e8e8e0', .3, 3) })); hill.receiveShadow = true; G.scene.add(hill);
  for (let i = 0; i < 520; i++) { const x = TX0 + 30 + rnd() * (EX - 60 - TX0), z = rnd() * 1200 - 600; if ((x > -H - 20 && abs(z) < H + 20) || (x < -H && abs(z - trailZ(x)) < 11) || hypot(x - MIR.x, z - MIR.z) < 27 || inR(AIR, x, z, 14) || inR(FARM, x, z, 6)) continue; const h = gridH(x, z); if (h < 1) continue; treePos.push([x, z, .9 + rnd() * .9, h]); addCol(x - .3, x + .3, z - .3, z + .3, h + 6); }
  // Distant mountains
  const mg = new T.SphereGeometry(1, 28, 18), mp = mg.attributes.position; for (let i = 0; i < mp.count; i++) { const k = 1 + (noise2(mp.getX(i) * 3 + 5, mp.getZ(i) * 3 + mp.getY(i) * 2) - .5) * .35; mp.setXYZ(i, mp.getX(i) * k, mp.getY(i) * k, mp.getZ(i) * k); } mg.computeVertexNormals();
  const mm = new T.InstancedMesh(mg, std('#4f7850', 1), 26); for (let i = 0; i < 22; i++) { const a = PI * .47 + i / 21 * PI * 1.06; mm.setMatrixAt(i, mat4(cos(a) * 980, -20, sin(a) * 980, rnd() * 6, 130 + rnd() * 90, 120 + rnd() * 190, 130 + rnd() * 90)); } [[760, 300, 70, 45], [880, 340, 50, 28], [980, -420, 90, 60], [1080, -350, 60, 34]].forEach((q, i) => mm.setMatrixAt(22 + i, mat4(q[0], -8, q[1], i, q[2], q[3], q[2]))); mm.frustumCulled = false; G.scene.add(mm);
  // Promenade, sand and sea
  flatMesh(10, 1300, EX + 5, 0, .1, std('#fff', .8, 0, { map: tex(canvas(256, 256, g => { g.fillStyle = '#ebe4d6'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#2b4549'; for (let k = 0; k < 2; k++) { g.beginPath(); for (let y = 0; y <= 256; y += 4) g.lineTo(k * 128 + 40 + sin(y / 256 * PI * 2) * 24, y); for (let y = 256; y >= 0; y -= 4) g.lineTo(k * 128 + 88 + sin(y / 256 * PI * 2) * 24, y); g.fill(); } g.fillStyle = '#0000000d'; for (let i = 0; i < 1400; i++) g.fillRect(rnd() * 256, rnd() * 256, 5, 5); })) }), 10);
  flatMesh(SH - EX + 22, 1300, (EX + 10 + SH + 22) / 2, 0, .0, std('#fff', 1, 0, { map: grain('#e6cc98', .16, 2, (g, w) => { g.strokeStyle = '#b9985f33'; g.lineWidth = 3; for (let y = 0; y < w; y += 18) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + sin(x * PI * 2 / w * 5) * 4); g.stroke(); } }) }), 12);
  const wh = (x, y) => { const a = x / 256 * PI * 2, b = y / 256 * PI * 2; return sin(2 * a + 3 * b + sin(b * 2)) * .3 + sin(5 * a - 2 * b + sin(a * 3)) * .25 + sin(7 * b + 4 * a + sin(a)) * .16 + sin(11 * a - 9 * b) * .1 + sin(17 * b + 13 * a) * .06; };
  const nm = tex(canvas(256, 256, g => { const d = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const h = wh(x, y), a = (h - wh(x + 1, y)) * 9, b = (h - wh(x, y + 1)) * 9, l = hypot(a, b, 1), i = (y * 256 + x) * 4; d.data[i] = 128 + a / l * 127; d.data[i + 1] = 128 + b / l * 127; d.data[i + 2] = 128 + 127 / l; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }), false); nm.repeat.set(130, 150);
  const sg = new T.PlaneGeometry(1700, 2400, 40, 1), sp = sg.attributes.position, sc = [], s1 = col('#5fc2b4'), s2 = col('#0f7384'), s3 = col('#0a4f66'); for (let i = 0; i < sp.count; i++) { const k = pow1((sp.getX(i) + 850) / 1700); sp.setX(i, k * 1700); t.copy(s1).lerp(s2, smooth(0, .035, k)).lerp(s3, smooth(.04, .3, k)); sc.push(t.r, t.g, t.b); } sg.setAttribute('color', new T.Float32BufferAttribute(sc, 3));
  mats.sea = std('#fff', .1, .1, { vertexColors: true, normalMap: nm, normalScale: new T.Vector2(.55, .55) }); sea = new T.Mesh(sg, mats.sea); sea.rotation.x = -PI / 2; sea.position.set(SH - 3, .07, 0); sea.receiveShadow = true; G.scene.add(sea);
  const ft = tex(canvas(256, 64, g => { for (let i = 0; i < 700; i++) { const y = rnd() * 64; g.fillStyle = `rgba(255,255,255,${(1 - abs(y - 32) / 32) * rnd() * .9})`; g.beginPath(); g.arc(rnd() * 256, y, 1 + rnd() * 5, 0, 7); g.fill(); } })); ft.repeat.set(1, 1); foam = [0, 1].map(i => { const f = flatMesh(1300, 4.5, SH - 2 + i * 7, 0, .1 + i * .02, new T.MeshStandardMaterial({ map: ft, transparent: true, depthWrite: false, roughness: .7 }), 0); f.rotation.z = PI / 2; const u = f.geometry.attributes.uv; for (let k = 0; k < u.count; k++) u.setX(k, u.getX(k) * 60); return f; });
}
const pow1 = k => k * k * k * .7 + k * .3;

function buildBeach() {
  const m = L.misc;
  for (let z = -600; z <= 600; z += 12) { palmPos.push([EX + 1.4, z, .9 + rnd() * .3]); if (abs(z - PIER.z) > 8) palmPos.push([EX + 13 + rnd() * 9, z + 5, .8 + rnd() * .5]); }
  for (let x = PIER.x0; x < PIER.x1; x += 4) { const y = 1.4 * smooth(PIER.x0, PIER.x0 + 18, x + 2), b = m.at(x, PIER.z); b.box(x + 2, y - .22, PIER.z, 3.9, .22, 10, wood); if (x > PIER.x0 + 16) for (const s of [-1, 1]) { b.box(x + 2, y, PIER.z + s * 4.9, .14, 1, .14, W); b.box(x + 2, y + .95, PIER.z + s * 4.9, 4, .1, .14, W); b.box(x + 2, -3, PIER.z + s * 4.2, .4, y + 2.8, .4, wood); } }
  m.at(PIER.x1, PIER.z).box(PIER.x1 - 5, 1.4, PIER.z + 3, 5, 3, 3.4, col('#e58a1b')); m.at(PIER.x1, PIER.z).box(PIER.x1 - 5, 4.4, PIER.z + 3, 6, .3, 4.4, W);
  for (const z of [-230, -60, 70, 220]) { const b = m.at(EX, z), o = pick(villaC); b.box(EX + 12.5, 0, z, 4, 1.1, 5, o); b.box(EX + 12.5, 2.7, z, 5.6, .25, 6.6, col('#c79a5c')); for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(EX + 12.5 + s * 2, 0, z + t * 2.6, .15, 2.7, .15, wood); addCol(EX + 10.5, EX + 14.5, z - 2.5, z + 2.5, 3); for (let k = 0; k < 3; k++) { b.box(EX + 17, 0, z - 4 + k * 4, 1, .75, 1, W); } }
  // Giant letters on the promenade
  'COSTA BRASA'.split('').forEach((ch, i) => { const g = GL[ch]; if (!g) return; const o = col(['#e2572f', '#f2b134', '#13808a', '#fff', '#c8342b'][i % 5]); g.forEach((r, y) => r.split('').forEach((v, x) => { if (v == '1') m.at(EX, 10).box(EX + 11, .1 + (4 - y) * .72, 10 + 19 - i * 3.4 - x * .78, .8, .72, .78, o); })); }); addCol(EX + 10.6, EX + 11.4, -9, 30, 4);
  // Ferris wheel
  const wg = new Buf, o = col('#f3efe4'); for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2; for (const s of [-1.2, 1.2]) { wg.geom(new T.BoxGeometry(.22, 4.8, .22), mat4(cos(a) * 15, sin(a) * 15, s, 0, 1, 1, 1, 0, a), o); if (i % 2 == 0) wg.geom(new T.BoxGeometry(15, .12, .12), mat4(cos(a) * 7.5, sin(a) * 7.5, s, 0, 1, 1, 1, 0, a), o); } }
  wheel = { g: new T.Group, cab: null, a: 0 }; const rim = new T.Mesh(wg.geo(), std('#fff', .5, .2, { vertexColors: true })); rim.castShadow = true; wheel.rim = rim; wheel.g.add(rim); const cb = new Buf; cb.box(0, -2.3, 0, 2, 1, 1.8, W); cb.box(0, -.4, 0, 2.1, .15, 1.9, W); cb.box(-.9, -1.4, 0, .1, 1.1, 1.6, W); cb.box(.9, -1.4, 0, .1, 1.1, 1.6, W);
  wheel.cab = new T.InstancedMesh(cb.geo(), std('#fff', .5, .1), 10); for (let i = 0; i < 10; i++) wheel.cab.setColorAt(i, pick(villaC)); wheel.cab.castShadow = true; wheel.cab.frustumCulled = false; wheel.g.add(wheel.cab); mats.bulb = new T.MeshBasicMaterial({ color: '#ffd08a' }); wheel.bulb = new T.Mesh(new T.TorusGeometry(15.1, .1, 5, 60), mats.bulb); wheel.g.add(wheel.bulb); wheel.g.position.set(EX + 32, 18.5, -120); wheel.g.rotation.y = PI / 2 * .75; G.scene.add(wheel.g);
  const wb = m.at(EX + 32, -120); for (const s of [-1, 1]) for (const t of [-1, 1]) { const a = PI / 2 * .75; wb.geom(new T.BoxGeometry(.6, 20, .6), mat4(EX + 32 + cos(a) * s * 5 + sin(a) * t * 2.4, 9.2, -120 - sin(a) * s * 5 + cos(a) * t * 2.4, a, 1, 1, 1, 0, s * .5), o); } addCol(EX + 25, EX + 39, -127, -113, 3);
  // Lookout and antenna
  const q = m.at(MIR.x, MIR.z); q.box(MIR.x + 14, MIR.h - .5, MIR.z - 16, 12, .8, 5, wood); q.box(MIR.x - 12, MIR.h, MIR.z + 12, 5, 3.4, 5, grey); for (let i = 0; i < 9; i++) { const w = 3.4 * (1 - i / 10); for (const s of [-1, 1]) for (const t of [-1, 1]) q.box(MIR.x - 14 + s * w / 2, MIR.h + i * 4.4, MIR.z + s * 0 + t * w / 2, .28, 4.5, .28, i % 2 ? W : col('#c8342b')); q.box(MIR.x - 14, MIR.h + i * 4.4, MIR.z, w, .2, w, steel); } addCol(MIR.x - 16, MIR.x - 12, MIR.z - 2, MIR.z + 2, MIR.h + 40); addCol(MIR.x - 14.5, MIR.x - 9.5, MIR.z + 9.5, MIR.z + 14.5, MIR.h + 4);
  mats.beacon = new T.MeshBasicMaterial({ color: '#f00', toneMapped: false }); const be = new T.Mesh(new T.SphereGeometry(.6, 8, 6), mats.beacon); be.position.set(MIR.x - 14, MIR.h + 40.4, MIR.z); G.scene.add(be);
  // Airport: runway, apron, terminal, tower and hangar
  { const z = H + 100, rm = std('#fff', .9, 0, { map: mats.road.map, color: '#c9cccb', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }); flatMesh(450, 34, 0, z + 34, .03, rm, 16); flatMesh(300, 50, 20, z - 24, .03, rm, 16); flatMesh(18, 60, -35, H + 30, .03, rm, 16); flatMesh(18, 60, 105, H + 30, .03, rm, 16); const k = L.mark.at(0, z); for (let x = -200; x <= 200; x += 24) L.mark.at(x, z).flat(x, z + 34, 12, .5, .06, W); for (const s of [-1, 1]) { k.flat(0, z + 34 + s * 16, 440, .4, .06, W); for (let q = -5; q <= 5; q++) L.mark.at(s * 215, z).flat(s * 212, z + 34 + q * 2.6, 14, 1.1, .06, W); }
    L.shop.at(60, H + 40).box(60, 0, H + 38, 60, 4.4, 16, W, 17, 4.4); L.fac[1].at(60, H + 40).box(60, 4.4, H + 38, 60, 6.6, 16, W, 13.2, 13.2); m.at(60, H + 40).box(60, 11, H + 38, 64, .7, 20, blue); addCol(30, 90, H + 30, H + 46, 12); signs.push(['Aeroporto Brasa Sul', 60, 8.4, H + 46.3, 0, 24, 3, '#2b5fa8']); m.at(110, H + 40).box(0, 0, H + 34, 5, 19, 5, W); m.at(110, H + 40).box(0, 19, H + 34, 8, 3.6, 8, col('#31525c')); m.at(110, H + 40).box(0, 22.6, H + 34, 8.6, .5, 8.6, W); addCol(-2.5, 2.5, H + 31.5, H + 36.5, 23); L.fac[4].at(-110, H + 42).box(-110, 0, H + 42, 44, 12, 24, col('#9db0b3'), 14, 8.5); m.at(-110, H + 42).box(-110, 12, H + 42, 45, .6, 25, dark); addCol(-132, -88, H + 30, H + 54, 13); }
  // Farm: fields, barn, silo and fences
  { const z = -H - 90; for (let f = 0; f < 5; f++) for (let r = 0; r < 14; r++) for (let q = 0; q < 2; q++) L.misc.at(-200 + f * 62, z).box(-206 + f * 62 + q * 24, -.1, z - 60 + r * 7.4, 22, .5 + (f % 3) * .45, 2.4, col(['#6d9a3c', '#a8a040', '#4f7f34'][f % 3])); const b = m.at(-80, -H - 45); L.fac[4].at(-110, -H - 40).box(-116, 0, -H - 34, 18, 7, 14, col('#b8442e'), 14, 7); b.geom(new T.CylinderGeometry(9.6, 9.6, 14.8, 4, 1, false), mat4(-116, 7, -H - 34, 0, 1, 1, .55, PI / 2, 0), dark); b.geom(new T.CylinderGeometry(3, 3, 13, 18), mat4(-98, 6.5, -H - 34), steel); addCol(-125, -107, -H - 41, -H - 27, 9); addCol(-101, -95, -H - 37, -H - 31, 13); for (let x = -245; x < 85; x += 5) { if (abs(x + 80) < 9) continue; const e = m.at(x, -H - 22); e.box(x, 0, -H - 22, .18, 1.3, .18, wood); e.box(x + 2.5, .9, -H - 22, 5, .12, .08, wood); e.box(x + 2.5, .45, -H - 22, 5, .12, .08, wood); } }
  // Stunt ramps
  for (const [x, z, h, t] of [[EX + 34, -40, 0, 2], [EX + 30, 190, PI, 2.2], [EX + 45, -200, 0, 2.6], [nodeX(4) + 35, nodeX(4) + 12, PI / 2, 1.8], [nodeX(1) - 35, nodeX(8) + 0, PI / 2, 2.2], [nodeX(9), nodeX(8) + 35, PI, 2.2], [MIR.x + 26, MIR.z - 2, PI / 2, 1.8], [nodeX(0), nodeX(2) + 35, 0, 2.2]]) { const r = { x, z, h, t, l: 9, w: 5, id: ramps.length, base: 0 }; r.base = terrain(x, z); ramps.push(r); const b = m.at(x, z), f = (a, s, y) => [x + sin(h) * a + cos(h) * s, r.base + y, z + cos(h) * a - sin(h) * s], n = V(-t * sin(h), 9, -t * cos(h)).normalize().toArray(), oo = col('#e58a1b'); b.quad(f(-4.5, 2.5, .02), f(-4.5, -2.5, .02), f(4.5, -2.5, t), f(4.5, 2.5, t), n, 1, 1, oo); b.quad(f(4.5, -2.5, 0), f(4.5, 2.5, 0), f(4.5, 2.5, t), f(4.5, -2.5, t), [sin(h), 0, cos(h)], 1, 1, dark); for (const s of [-1, 1]) b.quad(...(s > 0 ? [f(-4.5, 2.5, 0), f(4.5, 2.5, t), f(4.5, 2.5, 0), f(-4.5, 2.5, 0)] : [f(-4.5, -2.5, 0), f(4.5, -2.5, 0), f(4.5, -2.5, t), f(-4.5, -2.5, 0)]), [cos(h) * s, 0, -sin(h) * s], 1, 1, dark); }
}

function buildProps() {
  // Palms, trees and lamps
  const fr = new Buf; fr.geom(new T.CylinderGeometry(.12, .23, 7, 8, 5), mat4(0, 3.5, 0), col('#8d7355')); for (let r = 0; r < 9; r++) fr.geom(new T.CylinderGeometry(.21 - r * .009, .19 - r * .009, .1, 8, 1, true), mat4(0, .6 + r * .72, 0), col('#745c42'));
  for (let k = 0; k < 13; k++) { const a = k / 13 * PI * 2 + (k % 2) * .12, ph = k % 3 * .3, c = cos(a), s = sin(a), P = [[0, 0, .08], [.9, .5 + ph, .42], [1.9, .55 + ph, .52], [2.8, 0 + ph * .8, .4], [3.5, -1 + ph * .5, .04]]; for (let i = 0; i < 4; i++) { const [p, y, w] = P[i], [q, v, u] = P[i + 1]; for (const e of [-1, 1]) fr.quad([c * p, 7 + y, s * p], [c * p - s * w * e, 6.8 + y, s * p + c * w * e], [c * q - s * u * e, 6.8 + v, s * q + c * u * e], [c * q, 7 + v, s * q], [c * .25, .9, s * .25], 1, 1, col(['#3f7a34', '#4a8a3a', '#5f9c45', '#83a850'][i])); } }
  const pg = fr.geo(), pm = std('#fff', .75, 0, { vertexColors: true, side: T.DoubleSide }); mats.palm = pm;
  inst(pg, pm, palmPos, (p, i) => [p[0], curb(p[0], p[1]), p[1], i * 2.1, p[2]]); palmPos.forEach(p => addCol(p[0] - .2, p[0] + .2, p[1] - .2, p[1] + .2, 6));
  const tb = new Buf, ic = new T.IcosahedronGeometry(1, 2), ip = ic.attributes.position; for (let i = 0; i < ip.count; i++) { const k = .82 + noise2(ip.getX(i) * 3 + 7, ip.getY(i) * 3 + ip.getZ(i) * 4) * .4; ip.setXYZ(i, ip.getX(i) * k, ip.getY(i) * k, ip.getZ(i) * k); } ic.computeVertexNormals(); tb.geom(new T.CylinderGeometry(.13, .24, 3, 7), mat4(0, 1.5, 0), col('#6d5238')); for (const [x, y, z, s, c] of [[0, 4.3, 0, 1.9, '#4a7f3a'], [1.1, 3.6, .4, 1.3, '#3f7234'], [-.9, 3.7, -.7, 1.35, '#558c42'], [.1, 5.5, .2, 1.2, '#669a4a']]) tb.geom(ic, mat4(x, y, z, x * 3, s, s * .82, s), col(c));
  inst(tb.geo(), std('#fff', .95, 0, { vertexColors: true }), treePos, (p, i) => [p[0], p[3] ?? .2, p[1], i * 1.7, p[2]]);
  const lb = new Buf; lb.box(0, 0, 0, .15, 6.6, .15, W); lb.box(0, 0, 0, .34, .5, .34, W); lb.box(.95, 6.5, 0, 2, .1, .12, W); lb.box(1.75, 6.42, 0, .8, .1, .32, W); mats.lamp = new T.MeshBasicMaterial({ color: '#ffd9a0' });
  const la = inst(lb.geo(), std('#40565a', .5, .5), lampPos, p => [p[0], .18, p[1], p[2]]), lh = inst(new T.BoxGeometry(.66, .05, .24).translate(1.75, 6.39, 0), mats.lamp, lampPos, p => [p[0], .18, p[1], p[2]], false); lampPos.forEach((p, i) => addCol(p[0] - .12, p[0] + .12, p[1] - .12, p[1] + .12, 6, { prop: [la[i], lh[i]] }));
  const gt = tex(canvas(128, 128, g => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(.35, '#777'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); })); mats.glow = new T.MeshBasicMaterial({ map: gt, color: '#ffb765', blending: T.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10 }); lampGlow = new Set(inst(new T.PlaneGeometry(17, 17).rotateX(-PI / 2), mats.glow, lampPos, p => [p[0] + cos(p[2]) * 2.2, .22, p[1], 0], false).map(o => o.mesh));
  const um = []; for (let i = 0; i < 90; i++) { const z = rnd() * 1000 - 500; if (abs(z - PIER.z) > 9) um.push([EX + 24 + rnd() * 36, z]); } const uc = ['#e84f37', '#ffc93c', '#13939a', '#ffffff'].map(col); const ug = new Buf; ug.geom(new T.CylinderGeometry(.04, .04, 2.4, 5), mat4(0, 1.2, 0), W); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2, b = (k + 1) / 8 * PI * 2, o = k % 2 ? W : col('#c9c4ba'); ug.quad([0, 2.75, 0], [cos(b) * 1.7, 2.05, sin(b) * 1.7], [cos(a) * 1.7, 2.05, sin(a) * 1.7], [0, 2.75, 0], [cos(a) * .4, .9, sin(a) * .4], 1, 1, o); } ug.box(1.4, .12, .4, .6, .06, 1.8, W); ug.box(1.4, .1, 1.4, .6, .5, .06, W);
  const ui = inst(ug.geo(), std('#fff', .8, 0, { vertexColors: true, side: T.DoubleSide }), um, (p, i) => [p[0], 0, p[1], i]); ui.forEach((o, i) => o.mesh.setColorAt(o.k, uc[i % 4]));
  // Fifty golden shells
  const sp = []; for (const i of [0, 2, 3, 5, 6, 7, 8]) for (const j of [0, 2, 4, 6, 8]) if (sp.length < 28) sp.push([nodeX(i) + C / 2 + (i % 2 ? 0 : 22.8), nodeX(j) + C / 2 + (i % 2 ? 22.8 : -20)]); for (let i = 0; i < 12; i++) sp.push([EX + 20 + (i * 37 % 46), -560 + i * 98]); for (let i = 0; i < 9; i++) sp.push([-H - 40 - i * 32, -230 + (i * 137 % 460)]); sp.push([PIER.x1 - 2, PIER.z - 3]); sp.forEach((p, id) => shells.push({ x: p[0], z: p[1], y: terrain(...p) + curb(...p), id }));
  const sh = new T.SphereGeometry(.42, 14, 10, 0, PI * 2, 0, PI / 2), pp = sh.attributes.position; for (let i = 0; i < pp.count; i++) { const a = atan(pp.getX(i), pp.getZ(i)), k = 1 + .1 * cos(a * 9); pp.setXYZ(i, pp.getX(i) * k, pp.getY(i) * .7, pp.getZ(i) * k); } sh.computeVertexNormals(); shellMesh = new T.InstancedMesh(sh, std('#ffc53d', .25, .8, { emissive: '#7a4a00' }), shells.length); shellMesh.frustumCulled = false; G.scene.add(shellMesh);
}
export function drawShells(got) { shells.forEach((s, i) => shellMesh.setMatrixAt(i, mat4(s.x, got.includes(i) ? -50 : s.y + .9 + sin(G.time * 2 + i) * .1, s.z, G.time * 1.5, 1, 1, 1, -.9))); shellMesh.instanceMatrix.needsUpdate = true; }

/* ---------- sky, sun, rain ---------- */
const U = { sun: { value: V(0, 1, 0) }, zen: { value: col('#2f7fae') }, hor: { value: col('#cfe3dc') }, glow: { value: col('#ffb060') }, night: { value: 0 }, cloud: { value: .45 }, t: { value: 0 }, lit: { value: 1 } };
let skyM, sky, sun, hemi, pm, env, envScene, lastEnv = -9; export const sunDir = V(0, 1, 0);
function buildSky() {
  skyM = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 sun,zen,hor,glow;uniform float night,cloud,t,lit;
    float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.07+3.1;a*=.5;}return s;}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.),g=max(dot(v,sun),0.);vec3 c=mix(hor,zen,pow(smoothstep(0.,.75,y),.55));
    c+=glow*(pow(g,5.)*.35*(1.-y)+pow(g,60.)*.5);
    if(night>.01){vec2 q=v.xz/(v.y+.35)*70.;vec2 i=floor(q);float s=h(i);c+=vec3(.9,.95,1.)*step(.985,s)*smoothstep(.35,.0,length(fract(q)-.5))*night*smoothstep(.02,.3,y)*(1.-cloud);}
    vec2 p=v.xz/(y+.16)*1.3+t*.004;float k=fb(p),k2=fb(p+sun.xz*.12);float m=smoothstep(1.-cloud,1.35-cloud*.6,k+.22)*smoothstep(.0,.16,y);
    vec3 cl=mix(hor*.75+.12*lit,vec3(1.25,1.2,1.12)*lit+hor*.2,clamp(.55+(k-k2)*2.6,0.,1.))+glow*pow(g,8.)*.8;c=mix(c,cl,m*.88);
    c+=glow*2.*pow(g,1400.)*(1.-m*.8)*8.;gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`});
  sky = new T.Mesh(new T.SphereGeometry(1900, 32, 20), skyM); sky.frustumCulled = false; sky.renderOrder = -1; G.scene.add(sky);
  envScene = new T.Scene; envScene.add(new T.Mesh(new T.SphereGeometry(50, 24, 16), skyM)); const fl = new T.Mesh(new T.CircleGeometry(48, 20).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: '#7a7466' })); fl.position.y = -6; envScene.add(fl); envScene.userData.fl = fl;
  G.scene.fog = new T.FogExp2('#cfe3dc', .0012); hemi = new T.HemisphereLight('#bfe0ee', '#a08a66', .5); G.scene.add(hemi);
  sun = new T.DirectionalLight('#fff', 3); sun.castShadow = true; Object.assign(sun.shadow.camera, { near: 1, far: 420 }); sun.shadow.bias = -.0004; G.scene.add(sun, sun.target); setShadow(); pm = new T.PMREMGenerator(G.renderer);
  const n = 1100, a = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = rnd() * 36, y = rnd() * 18, z = rnd() * 36; a.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; } const rg = new T.BufferGeometry; rg.setAttribute('position', new T.BufferAttribute(a, 3)); rg.setAttribute('e', new T.BufferAttribute(e, 1));
  rainMesh = new T.LineSegments(rg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, c: { value: V(0, 0, 0) }, a: { value: 0 } }, vertexShader: 'attribute float e;uniform float t;uniform vec3 c;void main(){vec3 p=position;p.y-=t*26.;p=mod(p-c,vec3(36.,18.,36.))-vec3(18.,7.,18.)+c;p.y+=e*.7;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'uniform float a;void main(){gl_FragColor=vec4(.8,.88,.92,a);}' })); rainMesh.frustumCulled = false; rainMesh.visible = false; G.scene.add(rainMesh);
}
export function setShadow() { const q = G.quality, s = q ? 62 : 38, c = sun.shadow.camera; c.left = c.bottom = -s; c.right = c.top = s; c.updateProjectionMatrix(); sun.shadow.mapSize.setScalar(q > 1 ? 2560 : q ? 1536 : 768); sun.shadow.normalBias = q ? .05 : .1; sun.shadow.map?.dispose(); sun.shadow.map = null; }
const K = { day: ['#2a78b4', '#c4dde0'], dusk: ['#2f6388', '#f0a468'], nite: ['#04101e', '#12283a'], storm: ['#56666e', '#93a0a2'] }; for (const k in K) K[k] = K[k].map(col);
const c1 = col('#fff'), cSun = col('#fff4e0'), cLow = col('#ff9a4d'), cMoon = col('#8fb4ff');
export function updateSky(dt, fx, fz) {
  const a = (G.tod - 6) / 12 * PI, el = sin(a), day = smooth(-.06, .3, el), dusk = smooth(-.22, .02, el) * smooth(.5, .1, el), night = smooth(.08, -.16, el), rn = G.rain; G.night = night; G.wet = lerp(G.wet, rn > .3 ? 1 : 0, damp(rn > .3 ? .25 : .05, dt));
  const isSun = el > -.04, D = sunDir; if (isSun) D.set(cos(a) * .86, max(el, .1), .42).normalize(); else D.set(-.35, .75, -.5).normalize(); U.sun.value.set(cos(a) * .86, el, .42).normalize();
  U.zen.value.copy(K.nite[0]).lerp(K.day[0], day).lerp(K.dusk[0], dusk * .7).lerp(K.storm[0], rn * .85 * (1 - night)); U.hor.value.copy(K.nite[1]).lerp(K.day[1], day).lerp(K.dusk[1], dusk * .85).lerp(K.storm[1], rn * .8 * (1 - night)); U.glow.value.set('#ffab5e').multiplyScalar((dusk * 1.1 + day * .3) * (1 - rn * .9)); U.night.value = night; U.cloud.value = lerp(.42, .8, rn); U.lit.value = (day * .75 + dusk * .25) * (1 - rn * .5) + .03; U.t.value = G.time;
  sun.color.copy(cLow).lerp(cSun, smooth(.02, .4, el)); sun.intensity = isSun ? 3.6 * smooth(-.04, .22, el) * (1 - rn * .75) : .5 * night * (1 - rn * .6); if (!isSun) sun.color.copy(cMoon); hemi.intensity = lerp(.16, .5, day) + rn * .15; hemi.color.copy(U.zen.value).lerp(c1, .35); G.scene.fog.color.copy(U.hor.value).multiplyScalar(.92); G.scene.fog.density = lerp(.0011, .0034, rn) + night * .0004;
  const s = 4; sun.target.position.set(round(fx / s) * s, 0, round(fz / s) * s); sun.position.copy(sun.target.position).addScaledVector(D, 210); sun.target.updateMatrixWorld();
  const e = G.tod + rn * 5; if (abs(e - lastEnv) > .5) { lastEnv = e; envScene.userData.fl.material.color.set('#6f6a5c').multiplyScalar(.15 + day * .85); const n = pm.fromScene(envScene, .02); G.scene.environment = n.texture; env?.dispose(); env = n; } G.scene.environmentIntensity = lerp(.75, .6, day);
  mats.fac.forEach(m => m.emissiveIntensity = night * 1.15 + rn * .2); mats.shop.emissiveIntensity = .15 + night * 1.5; mats.sign.emissiveIntensity = .08 + night * 1.1; mats.lamp.color.set('#ffd9a0').multiplyScalar(.25 + night * 3.2); mats.glow.color.set('#ffb765').multiplyScalar(night * .62); for (const m of lampGlow) m.visible = night > .03; mats.bulb.color.set('#ffc878').multiplyScalar(.5 + night * 3); mats.beacon.color.setRGB(G.time % 1.6 < .8 ? 3 : .2, 0, 0);
  mats.road.roughness = lerp(.93, .22, G.wet); mats.road.color.setScalar(lerp(1, .55, G.wet)); mats.walk.roughness = lerp(.9, .4, G.wet); mats.walk.color.setScalar(lerp(1, .74, G.wet));
  mats.sea.normalMap.offset.set(G.time * .012, G.time * .017); foam.forEach((f, i) => { const k = (G.time * .12 + i * .5) % 1; f.position.x = SH + 9 - k * 12; f.material.opacity = sin(k * PI) * .95 * (.25 + day * .75); });
  for (const { m, o, i } of lights) { const s = lightAt(floor(i / 2), 0, i % 2); m.color.set(['#19ff7a', '#ffb52e', '#ff2a1a'][s]).multiplyScalar(1.4); o.position.y = [5.12, 5.55, 5.98][s]; }
  wheel.a += dt * .12; wheel.rim.rotation.z = wheel.a; for (let i = 0; i < 10; i++) { const b = wheel.a + i / 10 * PI * 2; wheel.cab.setMatrixAt(i, mat4(cos(b) * 15, sin(b) * 15, 0)); } wheel.cab.instanceMatrix.needsUpdate = true;
  const cam = G.cam.position; sky.position.copy(cam); rainMesh.visible = rn > .05; rainMesh.material.uniforms.a.value = rn * .32; rainMesh.material.uniforms.c.value.copy(cam);
}
export function resetEnv() { lastEnv = -9; }
export async function buildWorld(step) {
  await step('Subindo os morros', buildLand); await step('Erguendo os prédios', buildCity); await step('Arrumando a praia', buildBeach); await step('Pintando as placas', buildSigns); await step('Plantando palmeiras', buildProps);
  await step('Acendendo o sol', () => { for (const l of [...L.fac, L.shop, L.misc, L.walk, L.mark, L.grass]) l.build(); buildSky(); });
}
// Static map picture for the minimap and the big map: 1 px = 1 m.
export const MAP = { x: -760, z: -640, w: 1360, h: 1280 };
export const mapImage = () => canvas(MAP.w, MAP.h, g => {
  g.translate(-MAP.x, -MAP.z); g.fillStyle = '#7fa35d'; g.fillRect(MAP.x, MAP.z, MAP.w, MAP.h);
  for (let x = TX0; x < EX - 20; x += 16) for (let z = TZ0; z < 640; z += 16) { const h = gridH(x, z); if (h > 2) { const k = clamp((gridH(x + 12, z - 12) - h) * .035, -.25, .25); g.fillStyle = k > 0 ? `rgba(0,30,20,${k})` : `rgba(255,255,220,${-k})`; g.fillRect(x, z, 16, 16); } }
  g.strokeStyle = '#d9b87e'; g.lineWidth = 9; g.beginPath(); for (let x = -H - 5; x > MIR.x; x -= 5) g.lineTo(x, trailZ(x)); g.stroke(); g.fillStyle = '#d9b87e'; g.beginPath(); g.arc(MIR.x, MIR.z, 22, 0, 7); g.fill();
  g.fillStyle = '#a7b0ae'; g.fillRect(-225, H + 117, 450, 34); g.fillRect(-130, H + 50, 300, 50); g.fillRect(-44, H, 18, 60); g.fillRect(96, H, 18, 60); g.fillStyle = '#b7b04c'; for (let f = 0; f < 5; f++) g.fillRect(-218 + f * 62, -H - 152, 48, 100); g.fillStyle = '#ecd3a0'; g.fillRect(EX, MAP.z, SH - EX, MAP.h); g.fillStyle = '#e9e2d2'; g.fillRect(EX, MAP.z, 10, MAP.h); g.fillStyle = '#2b8d99'; g.fillRect(SH, MAP.z, 600, MAP.h); g.fillStyle = '#a07a50'; g.fillRect(PIER.x0, PIER.z - 5, PIER.x1 - PIER.x0, 10);
  g.fillStyle = '#fbf8f0'; g.fillRect(-H - 9, -H - 9, 2 * H + 18, 2 * H + 18);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { g.fillStyle = PARKS.has(i + ',' + j) ? '#8bb56a' : '#d6cebc'; g.fillRect(nodeX(i) + 9, nodeX(j) + 9, 52, 52); }
  g.fillStyle = '#9ba59d'; for (const c of cols) if (c.x1 - c.x0 > 3 && c.h < MIR.h) g.fillRect(c.x0, c.z0, c.x1 - c.x0, c.z1 - c.z0);
});
