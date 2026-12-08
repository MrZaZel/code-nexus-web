// Progression du joueur : stockée en local (localStorage), avec export et
// import. Aucune donnée ne quitte l'appareil. Structure :
//   { version, xp, missions:{ [missionId]: {solved:true, at} },
//     guided:{ [lang]: { [index]: {done:true, correct:bool} } } }
const KEY = "code-nexus-app-v1";
const EMPTY = () => ({ version: 1, xp: 0, missions: {}, guided: {} });

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY();
    const d = JSON.parse(raw);
    if (!d || typeof d !== "object") return EMPTY();
    return { ...EMPTY(), ...d, missions: d.missions || {}, guided: d.guided || {} };
  } catch { return EMPTY(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
}

export function get() { return state; }
export function isMissionSolved(id) { return !!(state.missions[id] && state.missions[id].solved); }
export function markMissionSolved(id, xp) {
  if (!state.missions[id] || !state.missions[id].solved) {
    state.missions[id] = { solved: true, at: Date.now() };
    state.xp += Number(xp || 0);
    save();
  }
}
export function guidedFor(lang) { return state.guided[lang] || {}; }
export function markGuided(lang, index, correct) {
  state.guided[lang] = state.guided[lang] || {};
  const prev = state.guided[lang][index];
  state.guided[lang][index] = { done: true, correct: !!(correct || (prev && prev.correct)) };
  save();
}

export function exportProgress() {
  return JSON.stringify(state, null, 1);
}
export function importProgress(text) {
  const d = JSON.parse(text);
  if (!d || typeof d !== "object" || typeof d.missions !== "object") {
    throw new Error("Fichier de progression invalide.");
  }
  state = { ...EMPTY(), ...d, missions: d.missions || {}, guided: d.guided || {}, xp: Number(d.xp) || 0 };
  save();
  return state;
}
export function reset() { state = EMPTY(); save(); return state; }
