// Saved progress. Everything the player keeps lives in S.
import { G, clamp, round, money } from './core.js';
const KEY = 'costabrasa.v2';
export const fresh = () => ({ cash: 600, done: [], choices: {}, shells: [], jobs: {}, races: {}, garage: [], props: [], clothes: {}, weapons: ['punho'], ammo: {}, mag: {}, stats: {}, log: [], msgs: [], photos: 0, bestGrau: 0, tod: 9.2, who: 'M', pos: {}, day: 1, rentT: 0, set: { q: null, vol: .7, music: .6, sens: 1, left: false, size: 1, look: true } });
export let S = fresh();
export function load(d) { try { d ||= JSON.parse(localStorage.getItem(KEY)); } catch { d = null; } if (d && d.set) S = { ...fresh(), ...d, set: { ...fresh().set, ...d.set } }; return !!(d && d.done); }
export function save() { S.tod = G.tod; G.beforeSave?.(); try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; } }
export function wipe() { const s = S.set; S = fresh(); S.set = s; }
export function earn(v, why) { v = round(v); S.cash += v; S.log.unshift([why || 'Recebimento', v]); S.log.length = Math.min(S.log.length, 30); G.onCash?.(v, why); }
export function spend(v, why) { v = round(v); if (S.cash < v) { G.say('Faltam ' + money(v - S.cash)); G.sfx?.('no'); return false; } S.cash -= v; S.log.unshift([why || 'Compra', -v]); S.log.length = Math.min(S.log.length, 30); G.onCash?.(-v, why); return true; }
export const text = (from, msg) => { S.msgs.unshift([from, msg, 0]); S.msgs.length = Math.min(S.msgs.length, 40); G.onMsg?.(from, msg); };
