// Procedural surfaces: facades with depth and glass, shopfronts, foliage, ground detail and world-space grime.
import { T, G, col, canvas, tex, sin, cos, PI, abs, min, max, hypot, floor, round, touch, Buf } from './core.js';

const RN = s => () => (s = s * 16807 % 2147483647, (s - 1) / 2147483646); // own generator, so the city layout never changes
export const wet = { value: 0 };

// Height canvas (bright = high) to a tiling normal map
export function normalFrom(c, k = 2) {
  const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, H = (x, y) => s[((y + h) % h * w + (x + w) % w) * 4];
  return tex(canvas(w, h, g => { const d = g.createImageData(w, h), o = d.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (H(x - 1, y) - H(x + 1, y)) / 255 * k, b = (H(x, y + 1) - H(x, y - 1)) / 255 * k, l = hypot(a, b, 1), i = (y * w + x) * 4; o[i] = 128 + a / l * 127; o[i + 1] = 128 + b / l * 127; o[i + 2] = 128 + 127 / l; o[i + 3] = 255; } g.putImageData(d, 0, 0); }), false);
}

/* ---------- world-space detail ---------- */
const NOISE = `varying vec3 vWP;uniform float uWet;
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
float fbm3(vec2 p){return vn(p)*.55+vn(p*2.3+7.)*.3+vn(p*5.1+3.)*.15;}
vec2 grid(vec2 p){return abs(fract((p+315.)/70.+.5)-.5)*70.;}`;
const KIND = {
  road: [`vec2 gd=grid(vWP.xz);float ma=fbm3(vWP.xz*.09);diffuseColor.rgb*=.74+.5*ma;
    float ln=gd.x<9.&&gd.y>9.?gd.x:(gd.y<9.&&gd.x>9.?gd.y:-1.);if(ln>0.){float tr=exp(-pow((abs(ln-4.)-.82)/.3,2.));diffuseColor.rgb*=1.-.17*tr;diffuseColor.rgb*=1.-.16*exp(-pow((ln-4.)/.35,2.))*vn(vWP.xz*.5);diffuseColor.rgb*=mix(.6,1.,smoothstep(9.,8.1,ln));}
    diffuseColor.rgb*=1.-.35*smoothstep(.72,.8,fbm3(vWP.xz*.33+40.));
    float pud=uWet*smoothstep(.5,.62,fbm3(vWP.xz*.16+11.)+(ln>0.?smoothstep(6.5,8.8,ln)*.22:0.));diffuseColor.rgb*=1.-.5*pud;`, 'roughnessFactor=mix(roughnessFactor,.03,pud);', 'normal=normalize(mix(normal,nonPerturbedNormal,pud*.96));'],
  walk: [`vec2 lc=35.-grid(vWP.xz);float md=max(lc.x,lc.y);float ma=fbm3(vWP.xz*.21);diffuseColor.rgb*=.8+.36*ma;if(md<27.&&max(abs(vWP.x),abs(vWP.z))<316.)diffuseColor.rgb*=mix(.58,1.,smoothstep(21.4,23.3,md));
    diffuseColor.rgb*=1.-.3*smoothstep(.66,.8,fbm3(vWP.xz*.7+20.));float pud=uWet*smoothstep(.56,.66,fbm3(vWP.xz*.3+5.));diffuseColor.rgb*=1.-.35*pud;`, 'roughnessFactor=mix(roughnessFactor,.05,pud);', 'normal=normalize(mix(normal,nonPerturbedNormal,pud*.9));'],
  wall: [`float gy=vWP.y;float gr=fbm3(vec2((vWP.x+vWP.z)*.45,gy*.09));diffuseColor.rgb*=.86+.24*gr;diffuseColor.rgb*=mix(.66,1.,smoothstep(.1,3.4,gy));`, '', ''],
  grass: [`float ma=fbm3(vWP.xz*.07);float mb=fbm3(vWP.xz*.6+9.);diffuseColor.rgb*=mix(vec3(.82,.9,.72),vec3(1.28,1.14,.82),ma)*(.72+.52*mb);`, '', ''],
  sand: [`float ma=fbm3(vWP.xz*.05);diffuseColor.rgb*=.9+.18*ma;float wl=smoothstep(385.,394.,vWP.x+sin(vWP.z*.21)*1.4+ma*3.);diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.52,.47),wl);`, 'roughnessFactor=mix(roughnessFactor,.28,wl);', ''],
};
export function detail(m, kind, glass) {
  const [c, r, n] = KIND[kind]; m.onBeforeCompile = s => {
    s.uniforms.uWet = wet; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWP=(modelMatrix*wq).xyz;');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE); if (glass) f = f.replace('#include <color_fragment>', 'diffuseColor.rgb*=mix(vColor.rgb,vec3(1.),step(.4,texture2D(metalnessMap,vMetalnessMapUv).b));');
    s.fragmentShader = f.replace('#include <alphamap_fragment>', c + '\n#include <alphamap_fragment>').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + r).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + n);
  }; m.customProgramCacheKey = () => kind + (glass ? 'g' : ''); return m;
}

/* ---------- facades: 4 x 4 windows of 3.3 m ---------- */
const GLOW = ['#ffcf8a', '#ffe3b2', '#ffbd6a', '#dfeaff', '#ffd9a0'];
export function facade(k) {
  const r0 = RN(77 + k * 13), R = [...Array(16)].map(() => [r0(), r0(), r0(), r0()]), q = 256, rich = G.quality > 0;
  const lay = (S, e) => canvas(S, S, g => {
    const r = RN(5 + k); g.scale(S / 1024, S / 1024); const F = (x, y, w, h, ...c) => { if (c[e] == null) return; g.fillStyle = c[e]; g.fillRect(x, y, w, h); }; F(0, 0, 1024, 1024, '#f4f2ee', '#000', '#8c8c8c', 'rgb(255,214,0)');
    if (e == 0) { for (let i = 0; i < 9000; i++) { g.fillStyle = r() < .5 ? `rgba(70,60,50,${r() * .1})` : `rgba(255,255,255,${r() * .16})`; g.fillRect(r() * 1024, r() * 1024, 1 + r() * 2, 1 + r() * 3); } for (let i = 0; i < 46; i++) { const x = r() * 1024, y = r() * 1024, h = 60 + r() * 240, l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, `rgba(70,62,52,${.05 + r() * .1})`); l.addColorStop(1, 'rgba(70,62,52,0)'); g.fillStyle = l; g.fillRect(x, y, 2 + r() * 9, h); } }
    if (e == 2) for (let i = 0; i < 12000; i++) { const v = 128 + r() * 24 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * 1024, r() * 1024, 2, 2); }
    // one glazed opening with reveal, frame, curtains and reflections
    const win = (x, y, w, h, i, o = {}) => {
      const [a, b, c, d] = R[i], on = a < .4; if (e == 1) { if (on) { const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, GLOW[i % 5]); l.addColorStop(1, GLOW[(i + 2) % 5]); g.globalAlpha = .4 + b * .6; g.fillStyle = l; g.fillRect(x, y, w, h); g.globalAlpha = .35; g.fillStyle = '#3a2410'; if (c > .4) g.fillRect(x, y, w * c * .4, h); g.globalAlpha = 1; } F(x + w / 2 - 3, y, 6, h, null, '#000'); return; }
      F(x - 9, y - 9, w + 18, h + 18, o.trim || '#dcd8cf', null, '#b8b8b8', 'rgb(255,170,0)'); F(x - 2, y - 2, w + 4, h + 4, '#3c4143', null, '#3a3a3a', 'rgb(255,110,70)'); F(x, y, w, h, '#3d4a50', null, '#1e1e1e', 'rgb(255,16,150)');
      if (e == 0) {
        const l = g.createLinearGradient(x, y, x + w * .5, y + h); l.addColorStop(0, ['#7d929b', '#6d838c', '#8b9a9f'][i % 3]); l.addColorStop(.5, '#465860'); l.addColorStop(1, '#232f35'); g.fillStyle = l; g.fillRect(x, y, w, h);
        if (b > .35) { const cw = w * (.16 + c * .34); for (const s of b > .7 ? [0, 1] : [0]) for (let u = 0; u < cw; u += 7) { const v = 176 + sin(u * .9) * 26 | 0; g.fillStyle = `rgba(${v},${v - 8},${v - 22},.72)`; g.fillRect(s ? x + w - u - 7 : x + u, y, 7, h); } } else if (d > .5) for (let u = 0; u < h * (.3 + c * .6); u += 9) { g.fillStyle = '#d6d2c6b8'; g.fillRect(x, y + u, w, 5); }
        const t = g.createLinearGradient(0, y, 0, y + 34); t.addColorStop(0, 'rgba(0,0,0,.62)'); t.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = t; g.fillRect(x, y, w, 34); const t2 = g.createLinearGradient(x, 0, x + 14, 0); t2.addColorStop(0, 'rgba(0,0,0,.45)'); t2.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = t2; g.fillRect(x, y, 14, h);
      }
      for (const u of o.bars || [.5]) F(x + w * u - 3, y, 6, h, '#c9c8c2', null, '#666', 'rgb(255,100,60)'); if (o.mid) F(x, y + h * o.mid - 3, w, 6, '#c9c8c2', null, '#666', 'rgb(255,100,60)');
      if (!o.flat) { F(x - 14, y + h + 7, w + 28, 11, '#e6e2d8', null, '#eee', 'rgb(255,190,0)'); F(x - 10, y + h + 18, w + 20, 5, 'rgba(0,0,0,.3)', null, '#777'); if (e == 0) for (let z = 0; z < 5; z++) { const X = x - 10 + r() * (w + 12), h2 = 16 + r() * 42, l = g.createLinearGradient(0, y + h + 20, 0, y + h + 20 + h2); l.addColorStop(0, 'rgba(60,50,42,.26)'); l.addColorStop(1, 'rgba(60,50,42,0)'); g.fillStyle = l; g.fillRect(X, y + h + 20, 3 + r() * 9, h2); } }
    };
    if (k == 4) { for (let x = 0; x < 1024; x += 32) { F(x, 0, 16, 1024, '#00000012', null, '#e0e0e0'); F(x + 14, 0, 4, 1024, '#00000030', null, '#b0b0b0'); } for (let y = 0; y < 1024; y += 256) F(0, y, 1024, 5, '#00000030', null, '#555'); F(280, 560, 430, 464, '#6b7a7d', null, '#3a3a3a', 'rgb(255,120,110)'); for (let y = 566; y < 1024; y += 22) F(280, y, 430, 6, '#00000045', null, '#888'); for (const x of [90, 800]) win(x, 130, 150, 90, x % 7, { bars: [.33, .66] }); if (e == 0) for (let i = 0; i < 30; i++) { const x = r() * 1024, l = g.createLinearGradient(0, 0, 0, 500); l.addColorStop(0, 'rgba(120,62,28,.3)'); l.addColorStop(1, 'rgba(120,62,28,0)'); g.fillStyle = l; g.fillRect(x, r() * 500, 4 + r() * 12, 200 + r() * 300); } return; }
    for (let i = 0; i < 16; i++) {
      const x = i % 4 * q, y = floor(i / 4) * q;
      if (k == 0) { win(x + 36, y + 48, 184, 168, i, { bars: [.33, .66], flat: 1 }); F(x, y + 232, q, 24, '#d9d5cb', null, '#d4d4d4'); F(x, y + 228, q, 4, 'rgba(0,0,0,.3)', null, '#555'); if (R[i][3] > .62) { F(x + 226, y + 150, 26, 40, '#cfcfca', null, '#fff', 'rgb(255,140,90)'); F(x + 229, y + 154, 20, 32, '#6e7476', null, '#bbb'); } }
      if (k == 1) { win(x + 4, y + 58, q - 8, 132, i, { bars: [.25, .5, .75], flat: 1, trim: '#b9b9b4' }); F(x, y + 198, q, 3, '#00000040', null, '#333'); F(x + q / 2 - 1, y + 200, 3, 56, '#00000030', null, '#333'); F(x, y + 52, q, 3, '#00000030', null, '#333'); F(x - 1, y, 3, 56, '#00000030', null, '#333'); }
      if (k == 2) { for (const u of [0, 1]) for (const v of [0, 1]) { const j = (i * 4 + u + v * 2) % 16, X = x + u * 128, Y = y + v * 128, on = R[j][0] < .36; F(X, Y, 128, 128, '#5b6265', '#000', '#8a8a8a', 'rgb(255,90,160)'); F(X + 4, Y + 4, 120, 120, null, on ? GLOW[j % 5] : '#000', '#7a7a7a', 'rgb(255,12,205)'); if (e == 0) { const z = 92 + R[j][1] * 54 | 0, l = g.createLinearGradient(X, Y, X + 50, Y + 128); l.addColorStop(0, `rgb(${z},${z + 16},${z + 24})`); l.addColorStop(1, `rgb(${z * .62 | 0},${z * .74 | 0},${z * .8 | 0})`); g.fillStyle = l; g.fillRect(X + 4, Y + 4, 120, 120); if (R[j][2] > .6) { g.fillStyle = 'rgba(226,222,210,.2)'; g.fillRect(X + 4, Y + 4, 120, 120 * R[j][3]); } } } F(x, y + 222, q, 34, '#49545a', '#000', '#8f8f8f', 'rgb(255,50,150)'); F(x, y + 220, q, 4, '#2c3336', '#000', '#c8c8c8', 'rgb(255,110,90)'); }
      if (k == 3) { const sh = ['#3d6f6c', '#7a4a30', '#45664a', '#35536e'][(i * 7 + 1) % 4]; win(x + 76, y + 52, 104, 152, i, { bars: [.5], mid: .34 }); for (const s of [26, 190]) { F(x + s, y + 46, 42, 164, sh, null, '#e4e4e4', 'rgb(255,170,0)'); for (let b = 0; b < 15; b++) { F(x + s + 4, y + 52 + b * 10, 34, 3, '#00000050', null, '#888'); F(x + s + 4, y + 55 + b * 10, 34, 3, '#ffffff22', null, '#fff'); } } F(x + 66, y + 30, 124, 12, '#ece7db', null, '#fff'); F(x + 66, y + 42, 124, 4, 'rgba(0,0,0,.28)', null, '#777'); F(x, y + 236, q, 14, '#e8e3d7', null, '#f0f0f0'); F(x, y + 250, q, 5, 'rgba(0,0,0,.25)', null, '#666'); }
    }
  });
  const lo = touch ? 512 : 1024, m = new T.MeshStandardMaterial({ map: tex(lay(1024, 0)), emissiveMap: tex(lay(512, 1)), emissive: '#fff', emissiveIntensity: 0, vertexColors: true, roughness: rich ? 1 : .75, metalness: rich ? 1 : 0 });
  if (rich) { m.roughnessMap = m.metalnessMap = tex(lay(lo, 3), false); m.normalMap = normalFrom(lay(lo, 2), touch ? 1.6 : 2.4); m.envMapIntensity = 1.25; } return detail(m, 'wall', rich);
}

/* ---------- shopfronts: 8 bays of 4.25 m ---------- */
const SHOP = [['PADARIA TRIGO BOM', '#8f2f22', '#fff3dc'], ['FARMÁCIA VIDA', '#1f6f58', '#ffffff'], ['LANCHES DO PORTO', '#c8861a', '#2b1a08'], ['CASA & COR', '#2f4a6b', '#f4ead6'], ['ÓTICA CLARA', '#e9e4d8', '#25343a'], ['FECHADO', '#70777a', '#d8d8d2'], ['MERCADINHO SOL', '#a8402a', '#ffe9b0'], ['SALÃO DA NAIR', '#5f3350', '#ffe3ea']];
export function shopMat() {
  const lay = (S, e) => canvas(S, S / 4, g => {
    const r = RN(31); g.scale(S / 2048, S / 2048); const F = (x, y, w, h, ...c) => { if (c[e] == null) return; g.fillStyle = c[e]; g.fillRect(x, y, w, h); }; F(0, 0, 2048, 512, '#cfc8ba', '#000', '#999', 'rgb(255,200,0)');
    if (e == 0) for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(60,50,40,${r() * .1})`; g.fillRect(r() * 2048, r() * 512, 2, 2); }
    SHOP.forEach(([n, c, t], i) => {
      const x = i * 256, shut = i == 5; F(x, 0, 14, 512, '#b8b0a1', '#000', '#e4e4e4'); F(x + 14, 24, 236, 84, c, i % 3 ? '#1a1208' : '#3a2a14', '#eee', 'rgb(255,120,30)'); F(x + 14, 108, 236, 8, 'rgba(0,0,0,.45)', null, '#444');
      if (e < 2) { g.fillStyle = e ? (shut ? '#000' : '#fff2d8') : t; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${n.length > 11 ? 30 : 38}px "Saira Condensed",sans-serif`; g.fillText(n, x + 132, 68, 220); }
      if (shut || i == 3 && e == 9) { F(x + 20, 122, 224, 390, '#8b9294', '#000', '#777', 'rgb(255,110,150)'); for (let y = 126; y < 512; y += 14) { F(x + 20, y, 224, 4, '#00000055', null, '#333'); F(x + 20, y + 4, 224, 3, '#ffffff30', null, '#ccc'); } if (e == 0) { g.lineWidth = 9; g.lineCap = 'round'; for (const [q, z] of [['#1f7f82', 0], ['#d9582f', 26]]) { g.strokeStyle = q; g.beginPath(); for (let u = 0; u < 9; u++) g.lineTo(x + 50 + u * 20, 330 + z + sin(u * 2.1 + z) * 46); g.stroke(); } } return; }
      const gx = x + 20, gw = i % 2 ? 150 : 224, dx = x + 176, glass = (a, w, y0, y1) => {
        F(a - 4, y0 - 4, w + 8, y1 - y0 + 8, '#2e3436', '#000', '#bbb', 'rgb(255,90,120)'); if (e == 0 || e == 1) { const l = g.createLinearGradient(0, y0, 0, y1); if (e) { l.addColorStop(0, '#f2c888'); l.addColorStop(.45, '#a8743c'); l.addColorStop(1, '#33200f'); } else { l.addColorStop(0, '#8d8471'); l.addColorStop(.5, '#5c564b'); l.addColorStop(1, '#33312c'); } g.fillStyle = l; g.fillRect(a, y0, w, y1 - y0); }
        F(a, y0, w, y1 - y0, null, null, '#333', 'rgb(255,14,110)');
        if (e < 2) { g.save(); g.beginPath(); g.rect(a, y0, w, y1 - y0); g.clip(); for (let s = 0; s < 4; s++) { const y = y0 + 70 + s * 62, pw = w; g.fillStyle = e ? '#8a5c2c' : '#3e372e'; g.fillRect(a, y, pw, 6); let u = a + 6 + r() * 10; while (u < a + pw - 10) { const hh = 14 + r() * 32, ww = 8 + r() * 15; g.fillStyle = `hsl(${r() * 360 | 0},${8 + r() * 26 | 0}%,${(e ? 20 : 30) + r() * 26 | 0}%)`; g.fillRect(u, y - hh, ww, hh); u += ww + 2 + r() * 9; } } for (let u = 0; u < 3; u++) { g.fillStyle = e ? '#fff6dd' : '#efe7cf'; g.fillRect(a + 20 + u * 70, y0 + 10, 42, 5); } if (!e) { g.fillStyle = 'rgba(210,228,236,.16)'; g.beginPath(); g.moveTo(a + w * .1, y1); g.lineTo(a + w * .5, y0); g.lineTo(a + w * .78, y0); g.lineTo(a + w * .36, y1); g.fill(); const t = g.createLinearGradient(0, y0, 0, y0 + 46); t.addColorStop(0, 'rgba(0,0,0,.6)'); t.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = t; g.fillRect(a, y0, w, 46); } g.restore(); }
      };
      glass(gx, gw, 130, 432); F(x + 14, 440, 236, 72, ['#6f5a48', '#8f9a98', '#4a5257', '#a2937c'][i % 4], '#000', '#aaa', 'rgb(255,120,0)'); for (let u = 0; u < 8; u++) F(x + 14 + u * 30, 440, 2, 72, '#00000040', null, '#555'); if (i % 2) { F(dx, 124, 74, 388, '#2b3032', '#000', '#888', 'rgb(255,100,100)'); glass(dx + 8, 58, 134, 500); F(dx + 12, 300, 6, 60, '#d8d8d4', null, '#fff', 'rgb(255,50,255)'); } else F(x + 130, 130, 5, 302, '#2b3032', '#000', '#aaa');
    });
  });
  const rich = G.quality > 0, s = touch ? 1024 : 2048, m = new T.MeshStandardMaterial({ map: tex(lay(2048, 0)), emissiveMap: tex(lay(1024, 1)), emissive: '#fff', emissiveIntensity: 0, roughness: rich ? 1 : .5, metalness: rich ? 1 : 0 }); if (rich) { m.roughnessMap = m.metalnessMap = tex(lay(s, 3), false); m.normalMap = normalFrom(lay(s, 2), 1.6); m.envMapIntensity = 1.2; } return detail(m, 'wall');
}
let bay = 3; // each wall starts on a different shop
export function shopBox(b, x, y, z, w, h, d, o) {
  const X0 = x - w / 2, X1 = x + w / 2, Z0 = z - d / 2, Z1 = z + d / 2, Y = y + h, f = (a, c, e, g, n, len) => { const k = b.u.length, u = max(1, round(len / 4.25)) / 8, s = (bay = bay * 5 + 3 & 7) / 8; b.quad(a, c, e, g, n, 1, 1, o); b.u.splice(k, 8, s, 0, s + u, 0, s + u, 1, s, 1); };
  f([X0, y, Z1], [X1, y, Z1], [X1, Y, Z1], [X0, Y, Z1], [0, 0, 1], w); f([X1, y, Z0], [X0, y, Z0], [X0, Y, Z0], [X1, Y, Z0], [0, 0, -1], w); f([X1, y, Z1], [X1, y, Z0], [X1, Y, Z0], [X1, Y, Z1], [1, 0, 0], d); f([X0, y, Z0], [X0, y, Z1], [X0, Y, Z1], [X0, Y, Z0], [-1, 0, 0], d); b.flat(x, z, w, d, Y, o);
}
const AW = ['#b5452f', '#2f6a66', '#c28a2c', '#39506e', '#e8e2d4'].map(col), AWW = col('#efe9dc'); let aw = 1;
export function awnings(b, x, z, w, d) { // sloped canopies with a striped valance
  for (let s = 0; s < 4; s++) { const nx = [0, 1, 0, -1][s], nz = [1, 0, -1, 0][s], len = s % 2 ? d : w, off = (s % 2 ? w : d) / 2 + .15, n = round(len / 4.25), cw = len / n; for (let i = 0; i < n; i++) { aw = aw * 7 + 5 & 1023; if (aw % 5 > 1) continue; const c = (i + .5) * cw - len / 2, tx = nz, tz = -nx, P = (t, o, y) => [x + nx * (off + o) + tx * (c + t), y, z + nz * (off + o) + tz * (c + t)], h = cw * .46, o = AW[aw % 5 * 2 + (aw >> 4) % 3]; b.quad(P(-h, 1.35, 2.72), P(h, 1.35, 2.72), P(h, 0, 3.35), P(-h, 0, 3.35), [nx * .42, .9, nz * .42], 1, 1, o); b.quad(P(h, 1.35, 2.7), P(-h, 1.35, 2.7), P(-h, 0, 3.3), P(h, 0, 3.3), [-nx * .42, -.9, -nz * .42], 1, 1, o); for (let q = 0; q < 6; q++) { const a = -h + q * h / 3; b.quad(P(a, 1.36, 2.42), P(a + h / 3, 1.36, 2.42), P(a + h / 3, 1.36, 2.73), P(a, 1.36, 2.73), [nx, 0, nz], 1, 1, q % 2 ? AWW : o); } } }
}

/* ---------- ground ---------- */
const speck = (g, r, w, n, a, z = 2, c = null) => { for (let i = 0; i < n; i++) { const v = r() * 255 | 0; g.fillStyle = c ? c(r) : `rgba(${v},${v},${v},${a * r()})`; g.fillRect(r() * w, r() * w, 1 + r() * z, 1 + r() * z); } };
export function roadMat() {
  const S = 1024, mk = e => canvas(S, S, g => { const r = RN(9); g.fillStyle = e ? '#808080' : '#5e5d5a'; g.fillRect(0, 0, S, S); speck(g, r, S, 70000, e ? .7 : .22, 1.5); speck(g, r, S, 7000, e ? .8 : .22, 2.4);
    for (let i = 0; i < 4; i++) { let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) g.lineTo(x += r() * 50 - 25, y += r() * 46 - 12); g.strokeStyle = e ? '#101010' : 'rgba(28,27,26,.5)'; g.lineWidth = 1 + r() * 1.5; g.stroke(); } { const x = 300, y = 420, w = 250, h = 110; g.fillStyle = e ? '#8c8c8c' : 'rgba(54,53,51,.3)'; g.fillRect(x, y, w, h); g.strokeStyle = e ? '#606060' : 'rgba(30,29,28,.35)'; g.lineWidth = 2; g.strokeRect(x, y, w, h); } });
  const m = new T.MeshStandardMaterial({ map: tex(mk(0)), roughness: .9 }); if (G.quality) m.normalMap = normalFrom(mk(1), 1.1); m.map.anisotropy = touch ? 8 : 16; return detail(m, 'road');
}
export function walkMat() {
  const mk = e => canvas(512, 512, g => { const r = RN(21); g.fillStyle = e ? '#b0b0b0' : '#b3aca0'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 64; i++) { const v = r() * 22 - 11; g.fillStyle = e ? `rgb(${176 + v | 0},${176 + v | 0},${176 + v | 0})` : `rgba(${v > 0 ? 255 : 40},${v > 0 ? 250 : 36},${v > 0 ? 240 : 30},${abs(v) * .012})`; g.fillRect(i % 8 * 64, floor(i / 8) * 64, 64, 64); } speck(g, r, 512, 14000, e ? .35 : .2, 2); g.strokeStyle = e ? '#303030' : '#7d766a'; g.lineWidth = 3; for (let i = 0; i < 8; i++) { g.strokeRect(i * 64, -4, 64, 520); g.strokeRect(-4, i * 64, 520, 64); } for (let i = 0; i < 26; i++) { g.fillStyle = e ? '#a0a0a0' : 'rgba(50,46,42,.35)'; g.beginPath(); g.arc(r() * 512, r() * 512, 2 + r() * 4, 0, 7); g.fill(); } });
  const m = new T.MeshStandardMaterial({ map: tex(mk(0)), roughness: .86 }); if (G.quality) m.normalMap = normalFrom(mk(1), 1.3); return detail(m, 'walk');
}
export const grassMat = (extra = {}) => { const mk = e => canvas(512, 512, g => { const r = RN(4); g.fillStyle = e ? '#606060' : extra.vertexColors ? '#b9bdae' : '#55713a'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 15000; i++) { const x = r() * 512, y = r() * 512, v = r(); g.strokeStyle = e ? `rgba(${v * 255 | 0},${v * 255 | 0},${v * 255 | 0},.7)` : extra.vertexColors ? `rgba(${v * 255 | 0},${v * 255 | 0},${v * 225 | 0},.25)` : `hsla(${78 + r() * 34},${30 + r() * 22}%,${16 + v * 32}%,.7)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 8 - 4, y - 4 - r() * 9); g.stroke(); } }), m = new T.MeshStandardMaterial({ map: tex(mk(0)), roughness: .95, ...extra }); if (G.quality) m.normalMap = normalFrom(mk(1), 1); return detail(m, 'grass'); };
export function sandMat() { const mk = e => canvas(512, 512, g => { const r = RN(8); g.fillStyle = e ? '#808080' : '#d9c195'; g.fillRect(0, 0, 512, 512); speck(g, r, 512, 26000, e ? .3 : .13, 1.6); for (let i = 0; i < 520; i++) { const x = r() * 512, y = r() * 512, q = 5 + r() * 13, l = g.createRadialGradient(x, y, 0, x, y, q); l.addColorStop(0, e ? 'rgba(20,20,20,.5)' : 'rgba(120,92,56,.2)'); l.addColorStop(.7, e ? 'rgba(60,60,60,.2)' : 'rgba(120,92,56,.08)'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(x - q, y - q, q * 2, q * 2); } }), m = new T.MeshStandardMaterial({ map: tex(mk(0)), roughness: .96 }); if (G.quality) m.normalMap = normalFrom(mk(1), 2.2); return detail(m, 'sand'); }

/* ---------- foliage ---------- */
const clamp1 = v => max(0, min(1, v)), leafTex = (S, draw) => { const t = tex(canvas(S, S, draw)); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t; };
const bark = (g, r, x, y, s, a, b) => { g.fillStyle = a; g.fillRect(x, y, s, s); for (let i = 0; i < 420; i++) { g.fillStyle = r() < .5 ? b : `rgba(0,0,0,${r() * .3})`; g.fillRect(x + r() * s, y + r() * s, 1 + r() * 3, 6 + r() * 22); } };
const leafMat = t => new T.MeshStandardMaterial({ map: t, vertexColors: true, side: T.DoubleSide, alphaTest: .42, roughness: .72, envMapIntensity: .55 });
const trunkUV = (b, k, n, u0, v0, s, h) => { for (let i = 0; i < n; i++) { const a = Math.atan2(b.n[(k + i) * 3 + 2], b.n[(k + i) * 3]) / PI * .5 + .5; b.u[(k + i) * 2] = u0 + a * s; b.u[(k + i) * 2 + 1] = v0 + b.p[(k + i) * 3 + 1] / h % 1 * s; } };
export function treeModel(mat4) {
  const r = RN(12), t = leafTex(512, g => { for (let c = 0; c < 3; c++) { const X = c % 2 * 256 + 128, Y = floor(c / 2) * 256 + 128; for (let i = 0; i < 900; i++) { const a = r() * 7, d = Math.sqrt(r()) * 112 * (.72 + .28 * sin(a * 5 + c * 2)), x = X + cos(a) * d, y = Y + sin(a) * d * .9, l = 13 + (i / 900) * 22 + r() * 8; g.save(); g.translate(x, y); g.rotate(r() * 7); g.fillStyle = `hsl(${70 + r() * 34},${26 + r() * 18}%,${l}%)`; g.beginPath(); g.ellipse(0, 0, 6.5 + r() * 3.5, 2.8 + r() * 1.6, 0, 0, 7); g.fill(); g.restore(); } } bark(g, r, 256, 256, 256, '#5d4a38', 'rgba(150,126,98,.35)'); });
  const b = new Buf, c0 = col('#fff'); const cyl = (r1, r2, h, m) => { const k = b.p.length / 3, q = new T.CylinderGeometry(r1, r2, h, 8, 2, true); b.geom(q, m, c0); trunkUV(b, k, q.attributes.position.count, .52, .02, .46, 3); }; cyl(.13, .27, 3.2, mat4(0, 1.6, 0)); cyl(.05, .12, 2.2, mat4(.5, 3.5, .1, 0, 1, 1, 1, 0, -.6)); cyl(.05, .11, 2.1, mat4(-.45, 3.4, -.25, 0, 1, 1, 1, -.25, .55)); cyl(.05, .1, 2, mat4(.05, 3.9, .3, 0, 1, 1, 1, .2, 0));
  const N = 74, e = new T.Euler, Q = new T.Quaternion, v = new T.Vector3, n = new T.Vector3; for (let i = 0; i < N; i++) { const y = 1 - (i + .5) / N * 1.72, a = i * 2.39996, q = Math.sqrt(max(0, 1 - y * y)), R = .66 + r() * .42, cx = cos(a) * q * 2.15 * R, cy = 4.55 + y * 1.55 * R, cz = sin(a) * q * 2.15 * R, s = .78 + r() * .42, til = i % 3, u0 = til % 2 * .5, v0 = til < 2 ? .5 : 0, k = b.p.length / 3; Q.setFromEuler(e.set(r() * 1.5 - .75, r() * 7, r() * 1.5 - .75)); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([p, w], j) => { v.set(p * s, w * s, 0).applyQuaternion(Q); const X = cx + v.x, Y = cy + v.y, Z = cz + v.z; n.set(X, (Y - 4.1) * 1.35, Z).normalize(); const o = (.5 + .62 * clamp1((Y - 2.6) / 3.4)) * (.66 + .34 * clamp1(hypot(X, Y - 4.4, Z) / 2.1)); b.p.push(X, Y, Z); b.n.push(n.x, n.y, n.z); b.c.push(o, o, o * .94); b.u.push(u0 + (p > 0 ? .496 : .004), v0 + (w > 0 ? .496 : .004)); }); b.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  return [b.geo(), leafMat(t)];
}
export function palmModel(mat4) {
  const r = RN(15), t = leafTex(512, g => { // lower half: one frond seen from above; upper strip: bark
    for (let i = 0; i < 74; i++) { const u = i / 73, x = 8 + u * 470, l = 108 * Math.sin(PI * min(1, u * .92 + .1)) ** .55 * (1 - u * .35); for (const s of [-1, 1]) { g.strokeStyle = `hsl(${76 + r() * 22},${34 + r() * 16}%,${21 + r() * 17}%)`; g.lineWidth = 6.4 - u * 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, 384); g.quadraticCurveTo(x + 14, 384 + s * l * .6, x + 30 + r() * 10, 384 + s * l); g.stroke(); } } g.strokeStyle = '#8d9a52'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 384); g.lineTo(500, 384); g.stroke(); bark(g, r, 0, 0, 250, '#877258', 'rgba(190,170,140,.35)'); for (let y = 0; y < 250; y += 25) { g.fillStyle = 'rgba(40,30,22,.5)'; g.fillRect(0, y, 250, 4); } });
  const b = new Buf, W = col('#fff'), ly = [[.3, 0], [.18, 2.4], [0, 4.8], [-.06, 7]]; for (let i = 0; i < 3; i++) { const k = b.p.length / 3, q = new T.CylinderGeometry(.15 - i * 0 + (2 - i) * .018, .15 + (3 - i) * .022, 2.44, 9, 1, true); b.geom(q, mat4((ly[i][0] + ly[i + 1][0]) / 2, 1.2 + i * 2.36, 0, 0, 1, 1, 1, 0, (ly[i][0] - ly[i + 1][0]) / 2.4), W); trunkUV(b, k, q.attributes.position.count, .01, .52, .46, 2.2); }
  const F = 19; for (let f = 0; f < F; f++) { const a = f * 2.39996, lift = 1 - f / F * 1.9, L = 2.9 + r() * .8, c = cos(a), s = sin(a), pt = []; let p = 0, y = 0, an = .5 + lift * .55; for (let i = 0; i <= 5; i++) { pt.push([p, y]); p += cos(an) * L / 5; y += sin(an) * L / 5; an -= .34 + r() * .09; } for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const [p0, y0] = pt[i], [p1, y1] = pt[i + 1], k = b.p.length / 3, w0 = .78 * (i ? 1 : .55), w1 = .78 * (i > 3 ? .6 : 1), dr = .3; const P = [[c * p0, y0, s * p0, i / 5, .25, 0], [c * p0 - s * w0 * e, y0 - w0 * dr, s * p0 + c * w0 * e, i / 5, .25 + e * .23, 1], [c * p1 - s * w1 * e, y1 - w1 * dr, s * p1 + c * w1 * e, (i + 1) / 5, .25 + e * .23, 1], [c * p1, y1, s * p1, (i + 1) / 5, .25, 0]]; for (const [x, yy, z, u, v, o] of P) { b.p.push(x - .06, 7.05 + yy, z); const nn = new T.Vector3(x * .22 - s * e * o * .3, 1, z * .22 + c * e * o * .3).normalize(); b.n.push(nn.x, nn.y, nn.z); const g = .6 + .42 * min(1, hypot(x, z) / 2); b.c.push(g, g, g * .92); b.u.push(.01 + u * .96, v); } b.i.push(k, k + 1, k + 2, k, k + 2, k + 3); } }
  return [b.geo(), leafMat(t)];
}
