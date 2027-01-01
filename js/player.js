// The two protagonists: walking, swimming, driving, combat and health.
import { T, G, EX, SH, sin, cos, PI, abs, min, max, hypot, floor, atan2, clamp, lerp, smooth, damp, angd, random, V } from './core.js';
import { terrain, curb, solve, bounds, surface, onPier, places, colsAt } from './world.js';
import { drive, bump, puff, spark } from './vehicles.js';
import { Human, WEAPONS, WLIST, ray, sees, tracer, panic, Ped } from './people.js';

const base = (x, z, h) => ({ x, z, h, y: 0, vy: 0, v: 0, hp: 100, armor: 0, car: null, weapon: 'punho', down: 0, st: 100 });
export const CH = {
  M: { id: 'M', n: 'Marcos', bio: 'Mototaxista. Ninguém segura um grau como ele.', skill: 'Equilíbrio nas motos', look: { hi: 1, skin: 3, shirt: '#f4efe4', jacket: '#d99a1e', pants: '#2b3a46', hair: '#15100d', style: 'fade', beard: 1, shoes: '#e9e6df', chain: 1, size: 1 }, ...base(places.oficina.p[0] + 5, places.oficina.p[1] - 6, 0) },
  G: { id: 'G', n: 'Geralda', bio: 'Mecânica e ex-caminhoneira. Mira firme e mão boa no volante.', skill: 'Direção e pontaria', look: { hi: 1, skin: 4, shirt: '#f2ead8', jacket: null, pants: '#1f7f82', hem: 1.08, hair: '#7a3416', brow: '#2a130a', style: 'curly', female: 1, shoes: '#d9582f', chain: 1, wide: 1.02, size: .97 }, ...base(places.oficina.p[0] + 5, places.oficina.p[1] + 8, PI) },
};
export let P = CH.M;
export const ammo = {}, mag = {}, owned = new Set(['punho']);
export const stats = { km: 0, grau: 0, bestGrau: 0, jump: 0, crimes: 0, ko: 0, shots: 0, time: 0, mission: 0, jobs: 0, races: 0 };
export function initPlayers() { for (const k in CH) { const c = CH[k]; c.m = new Human(c.look); c.y = terrain(c.x, c.z); } G.leads = Object.values(CH); }
export function control(id) { const old = P; old.v = 0; old.aim = false; if (old.car) { old.car.v = 0; old.car.driver = old; } P = CH[id]; G.who = id; P.hp = max(P.hp, 40); if (P.car?.gone) P.car = null; G.cy = P.car ? P.car.h : P.h; G.crouch = false; }
export const pos = () => P.car || P;
export const body = () => P.car ? { x: P.car.x, y: P.car.y + 1, z: P.car.z } : { x: P.x, y: P.y + 1.2, z: P.z };
export const wpn = () => WEAPONS[P.weapon];

export function nearCar(r = 3.4) { let b = null, d = r; for (const c of G.cars) { if (c.locked || c.gone || abs(c.y - P.y) > 2.5) continue; const dx = P.x - c.x, dz = P.z - c.z, a = dx * sin(c.h) + dz * cos(c.h), q = dx * cos(c.h) - dz * sin(c.h), e = hypot(max(0, abs(a) - c.s.L), max(0, abs(q) - c.s.w / 2)); if (e < d) { d = e; b = c; } } return b; }
export function enter(c) {
  if (c.driver && c.driver.id && c.driver != P) return G.say('Esse está com o ' + c.driver.n);
  if (c.ai) { const cop = c.kitKind == 'patrulha'; const p = c.rider || new Ped('walk'); const m = p.m || p; if (c.rider) { m.remove(); c.rider = null; } const q = new Ped('walk', c.riderLook); q.x = c.x + cos(c.h) * 1.8; q.z = c.z - sin(c.h) * 1.8; q.i = 4; q.j = 4; q.cx = q.x; q.cz = q.z; q.temp = 1; q.scare(P.x, P.z, 14); if (!c.rider && p instanceof Ped) p.remove(); G.crime?.(cop ? 45 : 14, cop ? 'Roubo de viatura' : 'Roubo de veículo', c.x, c.z); }
  c.ai = null; c.parked = 0; c.driver = P; c.kx = c.kz = 0; c.skill = P.id == 'M' && c.s.bike ? 1 : P.id == 'G' ? .4 : 0; c.siren = false; P.car = c; P.aim = false; G.crouch = false; G.sfx?.('door'); G.lastDrag = -9; G.onEnter?.(c);
}
export function leave(force) {
  const c = P.car; if (!c) return; if (!force && (abs(c.v) > 7 || c.y > terrain(c.x, c.z) + 2)) return G.say(c.s.heli || c.s.plane ? 'Pouse para sair' : 'Pare o veículo para sair'); P.car = null; c.driver = null; c.thr = 0; c.a = c.av = 0; c.braking = false;
  if (c.s.heli || c.s.plane || c.s.boat) c.v = 0; for (const s of [1, -1]) { const q = { x: c.x + cos(c.h) * s * (c.s.w / 2 + .75), z: c.z - sin(c.h) * s * (c.s.w / 2 + .75) }, x = q.x, z = q.z; solve(q, .35, c.y + .3); P.x = q.x; P.z = q.z; if (hypot(q.x - x, q.z - z) < .1) break; } P.y = max(terrain(P.x, P.z), c.y > 1 ? terrain(P.x, P.z) : 0); P.h = c.h; P.v = 0; P.vy = 0; G.sfx?.('door'); G.onLeave?.(c);
}
export function throwRider(v) { const c = P.car; leave(true); P.down = 1.7; P.vx = sin(c.h) * min(v, 16) * .6; P.vz = cos(c.h) * min(v, 16) * .6; P.vy = 3.2; P.y += .6; hurt(min(38, v * 1.3), null, 'queda'); G.shake = .5; G.sfx?.('crash', 1); }
export function hurt(d, src, why) { if (P.dead || G.god) return; if (src && G.crouch && P.cover) d *= .25; if (P.car && src) d *= P.car.s.bike || P.car.s.open ? .8 : .35; const a = min(P.armor, d * .7); P.armor -= a; P.hp -= d - a; P.hurtT = 6; G.hurtFx = min(1, (G.hurtFx || 0) + d / 40); if (P.hp <= 0) { P.hp = 0; P.dead = 1; G.onDead?.(why); } }

/* ---------- combat ---------- */
const hostile = p => p.foe || p.cop && G.alert > 0;
export function target(range) {
  let best = null, bs = 1e9; const o = pos(), y = (P.car ? P.car.y : P.y) + 1.35, w = wpn(), R = range || w.range; for (const p of G.peds) { if (p.st == 'down' || p.x > 9e4 || p.friend) continue; const dx = p.x - o.x, dz = p.z - o.z, d = hypot(dx, dz); if (d > R || !hostile(p) && !P.aim && !w.melee) continue; const a = abs(angd(atan2(dx, dz) - (w.melee ? P.h : G.cy))); if (a > (w.melee ? 1.2 : hostile(p) ? .75 : .3)) continue; const s = d * (1 + a * 3) * (hostile(p) ? .4 : 1); if (s < bs && (w.melee || sees(o.x, y, o.z, p.x, p.y + 1.2, p.z))) { bs = s; best = p; } } return best;
}
let cd = 0, kick = 0;
export function selectWeapon(id) { if (!owned.has(id)) return; P.weapon = id; P.reload = 0; P.m.hold(WEAPONS[id].melee && !WEAPONS[id].model ? null : WEAPONS[id]); P.armed = !WEAPONS[id].melee; }
export function cycleWeapon() { const l = WLIST.filter(w => owned.has(w)); selectWeapon(l[(l.indexOf(P.weapon) + 1) % l.length]); G.sfx?.('click'); }
export function giveWeapon(id, n = 0) { owned.add(id); const w = WEAPONS[id]; if (w.mag) { mag[id] ??= w.mag; ammo[id] = (ammo[id] || 0) + n; } }
export function reload() { const w = wpn(); if (!w.mag || P.reload > 0 || mag[P.weapon] >= w.mag || !(ammo[P.weapon] > 0)) return; P.reload = 1.5; G.sfx?.('reload'); }
// One bullet from (x,y,z) along a direction. from: 'me' or the shooter ped.
export function bullet(o, d, w, from) {
  let t = ray(o.x, o.y, o.z, d.x, d.y, d.z, w.range), hit = null; const test = (x, y, z, r, h, ob) => { const ax = x - o.x, az = z - o.z, k = ax * d.x + az * d.z; if (k < .3 || k > t) return; const e = hypot(ax - d.x * k, az - d.z * k), py = o.y + d.y * k; if (e < r && py > y - .1 && py < y + h) { t = k; hit = ob; } };
  if (from == 'me') for (const p of G.peds) { if (p.st != 'down' && !p.friend) test(p.x, p.y, p.z, .42, 1.85, p); } else { const b = pos(); test(b.x, P.car ? P.car.y : P.y, b.z, P.car ? 1.1 : .42, G.crouch ? 1.15 : 1.85, P); } for (const c of G.cars) if (c != P.car && c != from.car) test(c.x, c.y, c.z, c.s.w * .75, 1.4, c);
  const e = V(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t); tracer(V(o.x, o.y, o.z), e, w.stun ? '#9fe8ff' : '#ffe2a0'); if (hit == P) hurt(w.dmg * (from.acc || .5), from, 'tiro'); else if (hit?.s) { hit.hurt(w.dmg * .22); spark(e.x, e.y, e.z, 5); if (from == 'me' && hit.ai) hit.panic = 8; } else if (hit) { puff(e.x, e.y, e.z, { c: [.85, .8, .72], s: .2, l: .35, a: .6 }); hitPed(hit, w.dmg * (P.id == 'G' ? 1.15 : 1), w.stun); } else if (t < w.range) spark(e.x, e.y, e.z, 4, [.85, .8, .7]);
}
export function hitPed(p, d, stun) { const was = p.st; p.hit(d, P.x, P.z, stun); p.angry = 1; if (!p.foe) G.crime?.(p.cop ? 26 : p.hp <= 0 ? 24 : 11, p.cop ? 'Ataque a patrulheiro' : 'Agressão', p.x, p.z); if (p.st == 'down' && was != 'down') { stats.ko++; G.onKO?.(p); } G.hitMark = .16; }
export function attack(dt, held, first) {
  const w = wpn(); if (cd > 0 || P.reload > 0 || P.down > 0 || P.dead || !held || (!w.auto && !first && !w.melee) || P.swim) return; const T1 = target();
  if (w.melee) { if (P.car) return; cd = w.rate; P.m.act = P.weapon == 'bastao' ? 3 : (G.jab = !G.jab) ? 1 : 2; P.m.actT = .38; G.sfx?.('swing'); if (T1) { P.h = atan2(T1.x - P.x, T1.z - P.z); if (hypot(T1.x - P.x, T1.z - P.z) < w.range) setTimeout(() => { hitPed(T1, w.dmg * (P.id == 'G' ? 1.3 : 1)); G.sfx?.('hit'); T1.x += sin(P.h) * .35; T1.z += cos(P.h) * .35; }, 150); } return; }
  if (!mag[P.weapon]) { if (ammo[P.weapon] > 0) reload(); else if (first) { G.say('Sem munição'); G.sfx?.('click'); } return; }
  mag[P.weapon]--; stats.shots++; cd = w.rate; kick = 1; P.fireT = .9; const o = pos(), h = T1 ? atan2(T1.x - o.x, T1.z - o.z) : G.cy; if (!P.car) P.h = h; const oy = (P.car ? P.car.y + 1.2 : P.y + (G.crouch ? 1.05 : 1.42)), q = { x: o.x + sin(h) * .75 - cos(h) * .14, y: oy, z: o.z + cos(h) * .75 + sin(h) * .14 }, dist = T1 ? hypot(T1.x - o.x, T1.z - o.z) : 0, py = T1 ? (T1.y + 1.2 - oy) / max(1, dist) : clamp(-G.cp + .16, -.4, .5);
  for (let i = 0; i < (w.pel || 1); i++) { const s = (w.spread || 0) * (P.id == 'G' ? .6 : 1) * (G.crouch ? .6 : 1), a = h + (random() - .5) * s * 2, d = V(sin(a), py + (random() - .5) * s, cos(a)).normalize(); bullet(q, d, w, 'me'); } G.shake = max(G.shake, w.pel ? .22 : .07); G.sfx?.(w.stun ? 'zap' : w.pel ? 'boom' : 'shot'); if (!w.stun) panic(o.x, o.z); G.crime?.(w.stun ? 3 : 6, 'Disparo de arma', o.x, o.z); if (!mag[P.weapon]) reload();
}

/* ---------- movement ---------- */
export function stepPlayer(I, dt) {
  cd -= dt; kick = max(0, kick - dt * 9); P.hurtT = (P.hurtT || 0) - dt; if (P.hurtT <= 0 && P.hp < 60 && !P.dead) P.hp = min(60, P.hp + dt * 4); if (P.fireT > 0) P.fireT -= dt; const m = P.m, g = m.g, w = wpn();
  if (P.reload > 0 && (P.reload -= dt) <= 0) { const n = min(w.mag - mag[P.weapon], ammo[P.weapon] || 0); mag[P.weapon] += n; ammo[P.weapon] -= n; }
  if (P.car) return ride(I, dt); g.visible = true; g.scale.setScalar(m.o.size || 1);
  if (P.down > 0 || P.dead) { P.down -= dt; const gy = terrain(P.x, P.z) + curb(P.x, P.z); P.vy = (P.vy || 0) - 13 * dt; P.y = max(gy, P.y + P.vy * dt); P.x += (P.vx || 0) * dt; P.z += (P.vz || 0) * dt; const k = Math.exp(-(P.y > gy + .05 ? .3 : 3.5) * dt); P.vx = (P.vx || 0) * k; P.vz = (P.vz || 0) * k; solve(P, .4, P.y + .3); P.fall = min(1, (P.fall || 0) + dt * 5); m.pose('down', 0, dt); g.position.set(P.x, P.y + .16 * P.fall, P.z); g.rotation.set(-P.fall * PI / 2, P.h, 0); return; } P.fall = 0;
  const f = [sin(G.cy), cos(G.cy)], l = min(1, hypot(I.x, I.y)), mx = f[0] * I.y - f[1] * I.x, mz = f[1] * I.y + f[0] * I.x, gy = terrain(P.x, P.z) + curb(P.x, P.z); P.swim = P.x > SH + 2.5 && !onPier(P.x, P.z) && P.y < 1; if (P.swim) G.crouch = false; const run = I.run && P.st > 2 && !G.crouch; if (run && l > .3) P.st = max(0, P.st - dt * 6); else P.st = min(100, P.st + dt * 14);
  const aim = P.aim || P.fireT > 0 && !w.melee, top = P.swim ? (run ? 3.1 : 2) : G.crouch ? 1.9 : aim ? 2.6 : run ? 7.2 : 3.5; P.v = lerp(P.v, l * top, damp(9, dt)); if (aim) P.h += angd(G.cy - P.h) * damp(16, dt); else if (l > .08) P.h += angd(atan2(mx, mz) - P.h) * damp(11, dt); const mh = l > .08 ? atan2(mx, mz) : P.mh ?? P.h; P.mh = mh; const dh = aim ? mh : P.h; P.x += sin(dh) * P.v * dt; P.z += cos(dh) * P.v * dt;
  for (const c of G.cars) { const dx = P.x - c.x, dz = P.z - c.z; if (abs(dx) > 7 || abs(dz) > 7) continue; const a = dx * sin(c.h) + dz * cos(c.h), b = dx * cos(c.h) - dz * sin(c.h), hw = c.s.w / 2 + .32, hl = c.s.L + .3; if (abs(a) < hl && abs(b) < hw && P.y < c.y + (c.s.roof || 1.1) - .1 && P.y > c.y - 1.5) { if (abs(c.v) > 6) { const s = abs(c.v); P.down = 1.6; P.vx = sin(c.h) * c.v * .7; P.vz = cos(c.h) * c.v * .7; P.vy = 3; hurt(min(55, s * 1.8), null, 'atropelamento'); G.sfx?.('crash', .7); G.shake = .4; } const pa = hl - abs(a), pb = hw - abs(b); if (pb < pa) { const s = (b < 0 ? -1 : 1) * pb; P.x += cos(c.h) * s; P.z -= sin(c.h) * s; } else { const s = (a < 0 ? -1 : 1) * pa; P.x += sin(c.h) * s; P.z += cos(c.h) * s; } } }
  solve(P, .34, P.y + .3); bounds(P, true); P.cover = G.crouch && (() => { for (let i = 0; i < 8; i++) { const x = P.x + sin(i * PI / 4) * 1.1, z = P.z + cos(i * PI / 4) * 1.1; if (colsAt(x, z).some(c => !c.off && c.h > .8 && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) || G.cars.some(c => hypot(c.x - P.x, c.z - P.z) < 2.6)) return true; } })();
  if (P.swim) { P.y = lerp(P.y, -1.12, damp(5, dt)); P.vy = 0; m.pose('swim', P.v, dt); g.position.set(P.x, P.y + 1.05 + sin(G.time * 2) * .05, P.z); g.rotation.set(lerp(g.rotation.x, P.v > .4 ? 1.25 : .25, damp(5, dt)), P.h, 0); if (P.v > .4) { g.position.y -= .05; if (random() < .3) puff(P.x + sin(P.h) * .8, .1, P.z + cos(P.h) * .8, { c: [.92, .97, 1], s: .25, a: .5, w: 5 }); } else g.position.y -= .75; return; }
  const on = P.y <= gy + .03; if (I.jump && on && P.vy <= 0) { P.vy = 5.2; G.crouch = false; G.sfx?.('jump'); } P.vy -= 14 * dt; P.y += P.vy * dt; if (P.y < gy || on && P.vy <= 0 && P.y < gy + .3) { if (P.vy < -11) hurt((-P.vy - 11) * 9, null, 'queda'); P.y = P.y < gy ? lerp(P.y, gy, damp(18, dt)) : gy; if (gy - P.y > .25) P.y = gy; P.vy = 0; }
  const air = P.y > gy + .22; m.pose(air ? 'air' : 'move', P.v, dt, { aim: aim && !w.melee, pitch: -G.cp + .16, crouch: G.crouch, reload: P.reload > 0, kick, carry: P.carry, phone: G.phoneOpen, work: P.work }); g.position.set(P.x, P.y, P.z); g.rotation.set(0, P.h, 0);
  P.step = (P.step || 0) + P.v * dt; if (!air && P.step > (P.v > 4.5 ? 1.55 : .85)) { P.step = 0; G.sfx?.('step', P.v > 4.5 ? .5 : .28, surface(P.x, P.z)); }
}
function ride(I, dt) {
  const c = P.car, s = c.s, v0 = c.v; const J = { th: I.th, st: I.x, hb: I.hb, up: I.up, dn: I.dn }; if (s.heli) { J.th = I.y; } if (s.plane) { J.th = I.y; J.up = I.up || I.gas; J.dn = I.dn || I.brk; }
  const x0 = c.x, z0 = c.z, crash = drive(c, J, dt); stats.km += hypot(c.x - x0, c.z - z0) / 1000;
  for (const o of [...G.cars]) if (o != c && !o.gone) { const r = bump(c, o); if (r > 3) { c.hurt((r - 3) * .8); o.hurt((r - 3) * .8); G.shake = max(G.shake, min(.5, r * .03)); G.sfx?.('crash', min(1, r / 16)); G.onBump?.(o, r); if (o.ai && r > 6) G.crime?.(o.kitKind == 'patrulha' ? 16 : 4, o.kitKind == 'patrulha' ? 'Batida em viatura' : 'Batida', c.x, c.z); if (s.bike && r > 13) { return throwRider(r); } } }
  for (const p of G.peds) { if (p.st == 'down' || p.x > 9e4 || abs(p.y - c.y) > 1.6) continue; const dx = p.x - c.x, dz = p.z - c.z; if (abs(dx) > 9 || abs(dz) > 9) continue; const a = dx * sin(c.h) + dz * cos(c.h), b = dx * cos(c.h) - dz * sin(c.h), sg = Math.sign(c.v); if (abs(c.v) > 6 && a * sg > 0 && a * sg < 8 && abs(b) < s.w / 2 + .5 && !p.dodge && random() < .5) { p.dodge = 1; setTimeout(() => p.dodge = 0, 2500); p.x += cos(c.h) * Math.sign(b || 1) * 1.6; p.z -= sin(c.h) * Math.sign(b || 1) * 1.6; p.scare(c.x, c.z, 4); G.sfx?.('shout', .5); } else if (abs(a) < s.L + .2 && abs(b) < s.w / 2 + .25) { if (abs(c.v) > 4) { p.hit(abs(c.v) * 3.2, c.x, c.z); if (p.st != 'down' && abs(c.v) > 7) { p.st = 'down'; p.dt = 5; p.ko = 0; p.fall = 0; } p.x += sin(c.h) * sg * 1.2; p.z += cos(c.h) * sg * 1.2; c.v *= .86; G.sfx?.('hit'); if (!p.foe) G.crime?.(p.cop ? 26 : 16, 'Atropelamento', c.x, c.z); if (p.st == 'down') G.onKO?.(p); } else { p.x += cos(c.h) * Math.sign(b || 1) * .1; p.z -= sin(c.h) * Math.sign(b || 1) * .1; } } }
  if (crash > 3) { G.shake = max(G.shake, min(.7, crash * .035)); G.sfx?.('crash', min(1, crash / 18)); if (crash > 90) { throwRider(max(6, c.v)); G.onFall?.(); return; } if (s.bike && !s.pedal && crash > 12 || s.pedal && crash > 8) return throwRider(crash); if (!s.bike && crash > 14) hurt((crash - 14) * 1.3, null, 'batida'); G.onCrash?.(crash); }
  if (c.dmg >= 100 && !c.dead) { c.dead = 1; G.say('O motor morreu. Leve a uma oficina ou chame o guincho.'); } if (c.dead) c.v *= 1 - dt * .8;
  if (!s.boat && !s.heli && !s.plane && c.x > SH + 2 && c.y < .4) { leave(true); P.y = -.5; c.x = SH - 9; c.v = 0; c.y = 0; c.sync(0); G.say('A maré devolveu o veículo para a areia.'); return; } if (s.heli || s.plane) if (crash > 16) hurt(crash * 1.6, null, 'queda');
  seat(P, dt); P.x = c.x; P.z = c.z; P.y = c.y; if (c.lastAir > .35) { if (c.lastAir > stats.jump) stats.jump = c.lastAir; G.onJump?.(c.lastAir, c); c.lastAir = 0; }
}
export function seat(p, dt) {
  const c = p.car, s = c.s, g = p.m.g; c.sync(dt); if (!s.seat) { g.visible = false; return; } g.visible = true; const k = p.m.o.size || 1; c.g.updateMatrixWorld(); const q = V(s.seat[0], s.seat[1] - .95 * k + .08, s.seat[2] + c.pv).applyMatrix4(c.b.matrixWorld); g.position.copy(q); c.b.getWorldQuaternion(g.quaternion); p.m.pose(s.bike || s.boat ? 'ride' : 'sit', 0, dt, { sport: s.sport, pedal: s.pedal, spin: c.spin, a: c.a, lean: c.lean });
}
export function idleOther(dt) { const o = CH[P.id == 'M' ? 'G' : 'M']; if (o.car) { if (o.car.gone) o.car = null; else { o.car.v = 0; seat(o, dt); o.x = o.car.x; o.z = o.car.z; } return; } const d = hypot(o.x - G.cam.position.x, o.z - G.cam.position.z); o.m.g.visible = d < 160; if (!o.m.g.visible) return; o.y = terrain(o.x, o.z) + curb(o.x, o.z); o.m.pose('move', 0, dt, { phone: true }); o.m.g.position.set(o.x, o.y, o.z); o.m.g.rotation.set(0, o.h, 0); }
