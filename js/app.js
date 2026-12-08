// CODE NEXUS — appli web. Deux modes par langage :
//   • Exercices guidés (8 langages) : prédire / compléter / corriger / ordonner,
//     avec la vraie réaction du langage (données partagées avec la version guidée).
//   • Missions (code réel) : pour Python, JavaScript et SQL, un éditeur qui
//     EXÉCUTE vraiment le code dans le bac à sable (Pyodide / sql.js), hors-ligne,
//     et corrige la sortie exactement comme le jeu.
import { LANGS, EX } from "../content/guided.js";
import { runCode, warmPython } from "./engine.js";
import { gradeMission } from "./grader.js";
import * as store from "./store.js";

const TYPE_LABEL = { blank: "Compléter", predict: "Prédire la sortie", bug: "Trouver l'erreur", order: "Remettre dans l'ordre" };
const RUNNABLE = new Set(["python", "javascript", "sql"]);
let MISSIONS = {}; // chargé depuis content/missions.json

const view = document.getElementById("view");
function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

/* ── Toast ───────────────────────────────────────────────────────────────── */
let toastT = null;
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("show");
  if (toastT) clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("show"), 2200);
}

/* ── Progression (via store.js) ──────────────────────────────────────────── */
function guidedSolved(lang) { const g = store.guidedFor(lang); return Object.values(g).filter((x) => x && x.correct).length; }
function missionsSolved(lang) { return (MISSIONS[lang] || []).filter((m) => store.isMissionSolved(m.id)).length; }
function totalGuided() { return LANGS.reduce((n, l) => n + guidedSolved(l.id), 0); }
function updateFooter() {
  document.getElementById("globalGuided").textContent = String(totalGuided());
  document.getElementById("globalXp").textContent = String(store.get().xp);
}

/* ── Routeur minimal (sans réseau, basé sur l'état) ──────────────────────── */
const state = { route: "home", lang: null, mode: "guided", mission: null };
function go(route, extra) { Object.assign(state, { route }, extra || {}); render(); window.scrollTo(0, 0); }

/* ── Accueil ─────────────────────────────────────────────────────────────── */
function renderHome() {
  view.innerHTML = "";
  view.appendChild(el("p", "intro",
    "Choisis un langage. Les exercices guidés te montrent la vraie réaction du langage. " +
    "Pour Python, JavaScript et SQL, les missions exécutent vraiment ton code — en local, sans aucune connexion."));
  const grid = el("div", "lang-grid");
  for (const l of LANGS) {
    const card = el("button", "lang-card");
    const top = el("div", "lc-top");
    top.appendChild(el("span", "lc-ico", l.ico));
    top.appendChild(el("span", "lc-name", l.name));
    card.appendChild(top);
    card.appendChild(el("div", "lc-sub", l.sub));
    const tags = el("div", "lc-tags");
    tags.appendChild(el("span", "tag guided", (EX[l.id] ? EX[l.id].length : 0) + " guidés"));
    if (RUNNABLE.has(l.id)) tags.appendChild(el("span", "tag run", (MISSIONS[l.id] || []).length + " missions"));
    card.appendChild(tags);
    const total = (EX[l.id] ? EX[l.id].length : 0) + (MISSIONS[l.id] ? MISSIONS[l.id].length : 0);
    const done = guidedSolved(l.id) + missionsSolved(l.id);
    const prog = el("div", "progress"); const bar = el("i"); bar.style.width = (total ? 100 * done / total : 0) + "%";
    prog.appendChild(bar); card.appendChild(prog);
    card.onclick = () => go("lang", { lang: l.id, mode: "guided" });
    grid.appendChild(card);
  }
  view.appendChild(grid);
  updateFooter();
}

/* ── Vue langage ─────────────────────────────────────────────────────────── */
function crumbs(parts) {
  const c = el("div", "crumbs");
  parts.forEach((p, i) => {
    if (i) c.appendChild(el("span", "sep", "›"));
    if (p.go) { const b = el("button", null, p.label); b.onclick = p.go; c.appendChild(b); }
    else c.appendChild(el("span", null, p.label));
  });
  return c;
}
function renderLang() {
  const l = LANGS.find((x) => x.id === state.lang);
  view.innerHTML = "";
  view.appendChild(crumbs([{ label: "Accueil", go: () => go("home") }, { label: l.name }]));
  const head = el("div", "lang-head");
  head.appendChild(el("h1", null, l.ico + "  " + l.name));
  view.appendChild(head);
  view.appendChild(el("p", "lang-sub", l.sub));

  const subtabs = el("div", "subtabs");
  const tg = el("button", "subtab" + (state.mode === "guided" ? " active" : ""), "Exercices guidés");
  tg.onclick = () => go("lang", { mode: "guided" });
  subtabs.appendChild(tg);
  const tm = el("button", "subtab" + (state.mode === "missions" ? " active" : ""),
    "Missions — code réel" + (RUNNABLE.has(l.id) ? "" : " (bientôt)"));
  tm.disabled = !RUNNABLE.has(l.id);
  tm.onclick = () => go("lang", { mode: "missions" });
  subtabs.appendChild(tm);
  view.appendChild(subtabs);

  if (state.mode === "missions" && RUNNABLE.has(l.id)) renderMissionList(l);
  else renderGuidedList(l);
  updateFooter();
}

/* ── Liste et cartes guidées (portées de la version guidée) ──────────────── */
function renderGuidedList(l) {
  const n = guidedSolved(l.id), tot = EX[l.id].length;
  const prog = el("div", "progress"); const bar = el("i"); bar.style.width = (100 * n / tot) + "%";
  prog.appendChild(bar); view.appendChild(el("p", "lang-sub", n + " / " + tot + " exercices réussis"));
  view.appendChild(prog);
  EX[l.id].forEach((ex, i) => {
    const card = ex.t === "order" ? guidedOrderCard(l.id, i, ex) : guidedChoiceCard(l.id, i, ex);
    if (l.verified === false) card.appendChild(el("div", "unverified", "⚠ Réaction non encore vérifiée avec le vrai compilateur."));
    view.appendChild(card);
  });
}
function codeWithBlank(code) { return esc(code).replace("§", '<span class="blank">?</span>'); }
function termBar() { const b = el("div", "term-bar"); b.innerHTML = '<span class="d"></span><span class="d"></span><span class="d"></span> console'; return b; }
function showTerm(host, ok, text) {
  host.innerHTML = ""; host.className = "term show " + (ok ? "ok" : "ko");
  host.appendChild(termBar());
  const pre = el("pre");
  pre.appendChild(el("div", "verdict", ok ? "✓ Réussi" : "✗ Réessaie"));
  pre.appendChild(document.createTextNode(text.replace(/\\n/g, "\n")));
  host.appendChild(pre);
}
function guidedSolvedMark(lang, i) { const g = store.guidedFor(lang)[i]; return !!(g && g.correct); }
function guidedChoiceCard(lang, i, ex) {
  const card = el("div", "card" + (guidedSolvedMark(lang, i) ? " solved" : ""));
  const top = el("div", "card-top");
  top.appendChild(el("span", "ex-type " + ex.t, TYPE_LABEL[ex.t]));
  top.appendChild(el("span", "ex-concept", ex.c));
  if (guidedSolvedMark(lang, i)) top.appendChild(el("span", "ex-solved", "✓ réussi"));
  card.appendChild(top);
  card.appendChild(el("div", "ex-q", ex.q));
  if (ex.code) { const pre = el("pre", "code"); pre.innerHTML = codeWithBlank(ex.code); card.appendChild(pre); }
  const opts = el("div", "opts"); const term = el("div", "term"); const buttons = [];
  ex.opts.forEach((o, oi) => {
    const btn = el("button", "opt");
    btn.appendChild(el("span", "k", String.fromCharCode(65 + oi)));
    btn.appendChild(document.createTextNode(o.t === "" ? "(rien)" : o.t.replace(/\\n/g, "\n")));
    btn.onclick = () => {
      buttons.forEach((b) => { b.disabled = true; });
      btn.classList.add(o.ok ? "correct" : "wrong");
      showTerm(term, o.ok, o.r);
      store.markGuided(lang, i, o.ok);
      if (o.ok) { markGuidedUI(card, top); toast("Exercice réussi !"); }
      else { setTimeout(() => buttons.forEach((b) => { if (!b.classList.contains("correct")) b.disabled = false; }), 150); btn.disabled = true; }
      updateFooter();
    };
    buttons.push(btn); opts.appendChild(btn);
  });
  card.appendChild(opts); card.appendChild(term);
  return card;
}
function guidedOrderCard(lang, i, ex) {
  const card = el("div", "card" + (guidedSolvedMark(lang, i) ? " solved" : ""));
  const top = el("div", "card-top");
  top.appendChild(el("span", "ex-type order", TYPE_LABEL.order));
  top.appendChild(el("span", "ex-concept", ex.c));
  if (guidedSolvedMark(lang, i)) top.appendChild(el("span", "ex-solved", "✓ réussi"));
  card.appendChild(top);
  card.appendChild(el("div", "ex-q", ex.q));
  const area = el("div", "order-area");
  const slotsWrap = el("div"); slotsWrap.appendChild(el("div", "lbl", "Ton programme"));
  const slots = el("div", "order-slots"); slotsWrap.appendChild(slots);
  const poolWrap = el("div"); poolWrap.appendChild(el("div", "lbl", "Lignes disponibles (clique dans l'ordre)"));
  const pool = el("div", "order-pool"); poolWrap.appendChild(pool);
  area.appendChild(slotsWrap); area.appendChild(poolWrap); card.appendChild(area);
  const term = el("div", "term");
  const actions = el("div", "row-actions"); const resetBtn = el("button", "btn", "Recommencer");
  actions.appendChild(resetBtn); card.appendChild(actions); card.appendChild(term);
  const shuffled = ex.lines.map((_, idx) => idx).reverse();
  let placed = [];
  function redraw() {
    pool.innerHTML = ""; slots.innerHTML = "";
    shuffled.forEach((idx) => {
      if (placed.includes(idx)) return;
      const c = el("button", "chip"); c.appendChild(document.createTextNode(ex.lines[idx]));
      c.onclick = () => { placed.push(idx); check(); redraw(); };
      pool.appendChild(c);
    });
    placed.forEach((idx, pos) => {
      const c = el("button", "chip placed"); c.appendChild(el("span", "num", (pos + 1) + "."));
      c.appendChild(document.createTextNode(ex.lines[idx]));
      c.onclick = () => { placed.splice(pos, 1); term.className = "term"; redraw(); };
      slots.appendChild(c);
    });
  }
  function check() {
    if (placed.length !== ex.lines.length) return;
    const correct = placed.every((idx, pos) => idx === pos);
    if (correct) { showTerm(term, true, ex.r); store.markGuided(lang, i, true); markGuidedUI(card, top); toast("Exercice réussi !"); updateFooter(); }
    else showTerm(term, false, "L'ordre n'est pas correct. Clique sur une ligne placée pour la retirer, puis réessaie.");
  }
  resetBtn.onclick = () => { placed = []; term.className = "term"; redraw(); };
  redraw();
  return card;
}
function markGuidedUI(card, top) {
  card.classList.add("solved");
  if (top && !top.querySelector(".ex-solved")) top.appendChild(el("span", "ex-solved", "✓ réussi"));
}

/* ── Liste des missions (code réel) ──────────────────────────────────────── */
function renderMissionList(l) {
  const list = MISSIONS[l.id] || [];
  const n = missionsSolved(l.id), tot = list.length;
  view.appendChild(el("p", "lang-sub", n + " / " + tot + " missions réussies — ton code est vraiment exécuté, hors-ligne."));
  const prog = el("div", "progress"); const bar = el("i"); bar.style.width = (tot ? 100 * n / tot : 0) + "%"; prog.appendChild(bar); view.appendChild(prog);
  list.forEach((m) => {
    const card = el("div", "card clickable" + (store.isMissionSolved(m.id) ? " solved" : ""));
    const top = el("div", "card-top");
    top.appendChild(el("span", "ex-type mission", "Mission " + m.order));
    top.appendChild(el("span", "ex-concept", (m.concepts || []).join(" · ")));
    if (store.isMissionSolved(m.id)) top.appendChild(el("span", "ex-solved", "✓ réussie"));
    card.appendChild(top);
    card.appendChild(el("div", "ex-q", m.title));
    if (m.story) card.appendChild(el("div", "mission-story", m.story));
    card.onclick = () => go("mission", { mission: m.id });
    view.appendChild(card);
  });
}

/* ── Détail / éditeur de mission ─────────────────────────────────────────── */
function renderMission() {
  const l = LANGS.find((x) => x.id === state.lang);
  const m = (MISSIONS[state.lang] || []).find((x) => x.id === state.mission);
  view.innerHTML = "";
  view.appendChild(crumbs([
    { label: "Accueil", go: () => go("home") },
    { label: l.name, go: () => go("lang", { mode: "missions" }) },
    { label: "Mission " + m.order },
  ]));
  view.appendChild(el("div", "lang-head")).appendChild(el("h1", null, m.title));
  if (m.story) view.appendChild(el("p", "mission-story", m.story));
  view.appendChild(el("div", "ex-q", "Objectif"));
  view.appendChild(el("p", "lang-sub", m.instructions));
  if ((m.objectives || []).length) {
    const ul = el("ul", "mission-obj"); m.objectives.forEach((o) => ul.appendChild(el("li", null, o))); view.appendChild(ul);
  }

  // Pour SQL, montrer le schéma/jeu de données du premier test visible.
  const firstVisible = (m.tests || []).find((t) => !t.hidden) || m.tests[0];
  if (state.lang === "sql" && firstVisible && firstVisible.setup) {
    view.appendChild(el("div", "lbl", "Base de départ (SQLite, en mémoire)"));
    view.appendChild(el("pre", "setup-note", firstVisible.setup));
  }

  const card = el("div", "card");
  const edWrap = el("div", "editor-wrap");
  const ta = el("textarea", "editor"); ta.spellcheck = false;
  ta.value = (m.starter && m.starter.code) || "";
  ta.addEventListener("keydown", (e) => {
    if (e.key === "Tab") { e.preventDefault(); const s = ta.selectionStart, en = ta.selectionEnd;
      ta.value = ta.value.slice(0, s) + "    " + ta.value.slice(en); ta.selectionStart = ta.selectionEnd = s + 4; }
  });
  edWrap.appendChild(ta); card.appendChild(edWrap);

  const actions = el("div", "row-actions");
  const runBtn = el("button", "btn primary", "▶ Exécuter et corriger");
  const resetBtn = el("button", "btn", "Réinitialiser le code");
  const hintBtn = el("button", "btn", "Indice");
  const solBtn = el("button", "btn", "Voir la solution");
  const runState = el("span", "run-state", "");
  actions.appendChild(runBtn); actions.appendChild(resetBtn); actions.appendChild(hintBtn); actions.appendChild(solBtn); actions.appendChild(runState);
  card.appendChild(actions);

  const testsHost = el("div", "tests"); card.appendChild(testsHost);
  const hintsHost = el("div", "hints"); card.appendChild(hintsHost);
  const solHost = el("div"); card.appendChild(solHost);
  view.appendChild(card);

  let hintLevel = 0;
  hintBtn.onclick = () => {
    const hints = (m.hints || []).slice().sort((a, b) => a.level - b.level);
    if (hintLevel >= hints.length) { toast("Plus d'indice disponible."); return; }
    const h = hints[hintLevel++];
    hintsHost.appendChild(el("div", "hint", "Indice " + h.level + " : " + h.text));
    if (hintLevel >= hints.length) hintBtn.disabled = true;
  };
  solBtn.onclick = () => {
    solHost.innerHTML = "";
    const box = el("div", "solution-box");
    box.appendChild(el("div", "lbl", "Solution proposée"));
    const pre = el("pre", "code"); pre.textContent = m.solution.code; box.appendChild(pre);
    if (m.solution.explanation) box.appendChild(el("div", "expl", m.solution.explanation));
    const useBtn = el("button", "btn", "Copier dans l'éditeur");
    useBtn.onclick = () => { ta.value = m.solution.code; toast("Solution copiée dans l'éditeur."); };
    const ba = el("div", "row-actions"); ba.appendChild(useBtn); box.appendChild(ba);
    solHost.appendChild(box);
  };
  resetBtn.onclick = () => { ta.value = (m.starter && m.starter.code) || ""; testsHost.innerHTML = ""; };

  runBtn.onclick = async () => {
    runBtn.disabled = true; testsHost.innerHTML = "";
    runState.textContent = state.lang === "python" ? "Préparation de Python…" : "Exécution…";
    try {
      const graded = await gradeMission({ ...m, __code: ta.value }, (done, total) => {
        runState.textContent = "Test " + done + " / " + total + "…";
      });
      runState.textContent = "";
      renderResults(testsHost, graded);
      if (graded.solved) {
        const already = store.isMissionSolved(m.id);
        store.markMissionSolved(m.id, (m.reward && m.reward.xp) || 0);
        toast(already ? "Mission réussie !" : "Mission réussie ! +" + ((m.reward && m.reward.xp) || 0) + " XP");
        updateFooter();
      } else {
        toast("Certains tests échouent — regarde les détails.");
      }
    } catch (ex) {
      runState.textContent = "";
      testsHost.appendChild(el("div", "test-row ko", "Erreur du bac à sable : " + String(ex && ex.message || ex)));
    } finally { runBtn.disabled = false; }
  };
}
function renderResults(host, graded) {
  host.innerHTML = "";
  const pass = graded.results.filter((r) => r.pass).length;
  const h = el("div", "ex-q", (graded.solved ? "✓ " : "") + pass + " / " + graded.results.length + " tests réussis");
  host.appendChild(h);
  for (const r of graded.results) {
    const row = el("div", "test-row " + (r.pass ? "pass" : "ko"));
    const th = el("div", "th");
    th.appendChild(el("span", "badge", r.pass ? "OK" : "✗"));
    th.appendChild(el("span", null, r.description || r.id));
    if (r.hidden) th.appendChild(el("span", "hidden-tag", "(test caché)"));
    row.appendChild(th);
    if (!r.pass && r.detail) row.appendChild(el("div", "lang-sub", r.detail));
    if (!r.pass && !r.hidden && (r.expected != null)) {
      const cmp = el("div", "cmp");
      const exp = el("div"); exp.appendChild(el("div", "lbl2", "Attendu")); const pe = el("pre"); pe.textContent = r.expected; exp.appendChild(pe);
      const got = el("div"); got.appendChild(el("div", "lbl2", "Obtenu")); const pg = el("pre"); pg.textContent = r.got || "(rien)"; got.appendChild(pg);
      cmp.appendChild(exp); cmp.appendChild(got); row.appendChild(cmp);
    }
    host.appendChild(row);
  }
}

/* ── Rendu principal ─────────────────────────────────────────────────────── */
function render() {
  if (state.route === "home") renderHome();
  else if (state.route === "lang") renderLang();
  else if (state.route === "mission") renderMission();
}

/* ── Export / Import / Reset ─────────────────────────────────────────────── */
function wireIO() {
  const dlg = document.getElementById("ioDlg");
  const ioText = document.getElementById("ioText");
  const ioFile = document.getElementById("ioFile");
  const ioTitle = document.getElementById("ioTitle");
  const ioHelp = document.getElementById("ioHelp");
  const ioOk = document.getElementById("ioOk");
  let mode = "export";
  document.getElementById("btnExport").onclick = () => {
    mode = "export"; ioTitle.textContent = "Exporter ma progression";
    ioHelp.textContent = "Copie ce texte, ou télécharge-le, pour sauvegarder ta progression. Aucune donnée n'est envoyée.";
    ioText.value = store.exportProgress(); ioFile.style.display = "none"; ioOk.textContent = "Télécharger un fichier";
    dlg.showModal();
  };
  document.getElementById("btnImport").onclick = () => {
    mode = "import"; ioTitle.textContent = "Importer une progression";
    ioHelp.textContent = "Colle ici une progression exportée, ou choisis un fichier .json. Lecture locale uniquement.";
    ioText.value = ""; ioFile.style.display = "block"; ioOk.textContent = "Importer le texte";
    dlg.showModal();
  };
  document.getElementById("btnReset").onclick = () => {
    if (confirm("Effacer toute ta progression sur cet appareil ?")) { store.reset(); render(); toast("Progression réinitialisée."); }
  };
  ioFile.onchange = () => { const f = ioFile.files && ioFile.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { ioText.value = String(rd.result || ""); }; rd.readAsText(f); };
  ioOk.onclick = () => {
    if (mode === "export") {
      try {
        const blob = new Blob([ioText.value], { type: "application/json" });
        const url = URL.createObjectURL(blob); const a = document.createElement("a");
        a.href = url; a.download = "code-nexus-progression.json"; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000); toast("Fichier téléchargé.");
      } catch { toast("Copie le texte manuellement si le téléchargement est bloqué."); }
    } else {
      try { store.importProgress(ioText.value || "{}"); render(); toast("Progression importée."); dlg.close(); }
      catch (e) { toast(String(e && e.message || "Import impossible.")); }
    }
  };
  document.getElementById("ioCancel").onclick = () => dlg.close();
  document.getElementById("homeLogo").onclick = () => go("home");
}

/* ── Démarrage ───────────────────────────────────────────────────────────── */
async function boot() {
  wireIO();
  try {
    const res = await fetch("./content/missions.json");
    MISSIONS = await res.json();
  } catch (e) {
    MISSIONS = {};
    toast("Contenu des missions introuvable.");
  }
  render();
  // Précharge Python en tâche de fond pour que la première mission soit rapide.
  warmPython();
}
boot();
