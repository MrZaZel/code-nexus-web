// Moteur d'exécution côté navigateur.
//
// Chaque exécution part dans un Web Worker dédié. Le code joueur ne tourne
// JAMAIS sur le thread principal : il est isolé dans un worker dont les API
// réseau sont neutralisées (voir les fichiers workers/*.js), avec un délai
// maximum (terminate()) et une sortie bornée.
//
// JS et SQL : un worker neuf à chaque exécution (isolation totale, coût nul).
// Python : un worker « chaud » réutilisé (le chargement de Pyodide est lourd),
//   mais le réseau y est neutralisé dès le chargement — donc AVANT tout code
//   joueur — et chaque exécution tourne dans un espace de noms Python neuf.
//   En cas de dépassement de délai, le worker est tué et recréé.

const PY = { worker: null };

function spawn(lang) {
  if (lang === "python") {
    return new Worker(new URL("../workers/py.worker.js", import.meta.url), { type: "module" });
  }
  if (lang === "sql") {
    return new Worker(new URL("../workers/sql.worker.js", import.meta.url));
  }
  return new Worker(new URL("../workers/js.worker.js", import.meta.url));
}

/**
 * Exécute du code dans le bac à sable.
 * @param {"python"|"javascript"|"sql"} lang
 * @param {object} payload  JS/Py : {code, stdin}. SQL : {setup, query}.
 * @param {object} opts     {wallMs, outputCap}
 * @returns {Promise<object>} {ok, stdout?, stderr?, columns?, rows?, truncated, timedOut?, kind}
 */
export function runCode(lang, payload, opts = {}) {
  const wallMs = opts.wallMs ?? (lang === "python" ? 15000 : 5000);
  const outputCap = opts.outputCap ?? 262144;
  const nonce = "n" + Math.random().toString(36).slice(2) + Date.now().toString(36);

  return new Promise((resolve) => {
    let worker;
    const warm = lang === "python";
    try {
      if (warm) {
        if (!PY.worker) PY.worker = spawn("python");
        worker = PY.worker;
      } else {
        worker = spawn(lang);
      }
    } catch (err) {
      resolve({ ok: false, timedOut: false, stdout: "", stderr: "Initialisation du worker impossible : " + err, kind: "environment_failure" });
      return;
    }

    let done = false;
    const cleanup = (killWarm) => {
      worker.onmessage = null;
      worker.onerror = null;
      if (!warm || killWarm) { try { worker.terminate(); } catch {} }
      if (warm && killWarm) PY.worker = null;
    };
    const finish = (res, killWarm) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      cleanup(killWarm);
      resolve(res);
    };

    const timer = setTimeout(() => {
      // Délai dépassé : on TUE le worker (boucle infinie, bombe mémoire…).
      finish({ ok: false, timedOut: true, stdout: "", stderr: "Temps dépassé (" + wallMs + " ms) : l'exécution a été interrompue.", kind: "resource_limit" }, true);
    }, wallMs);

    worker.onmessage = (e) => {
      // Le nonce empêche le code joueur de « fabriquer » un faux résultat
      // en appelant postMessage lui-même.
      if (!e.data || e.data.nonce !== nonce) return;
      finish(e.data, false);
    };
    worker.onerror = (e) => {
      finish({ ok: false, timedOut: false, stdout: "", stderr: "Erreur du worker : " + (e.message || e), kind: "environment_failure" }, true);
    };

    worker.postMessage({ ...payload, nonce, outputCap });
  });
}

/** Pré-charge le worker Python (chargement de Pyodide) pour accélérer la 1re exécution. */
export function warmPython() {
  if (!PY.worker) {
    try { PY.worker = spawn("python"); PY.worker.postMessage({ warmup: true, nonce: "warmup" }); } catch {}
  }
}
