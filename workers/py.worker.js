// Bac à sable Python (Pyodide), worker de type module.
// Pyodide est chargé une fois (lourd), depuis les fichiers LOCAUX (aucun CDN).
// Dès le chargement terminé — donc AVANT tout code joueur — le réseau du worker
// est neutralisé et les modules sensibles de Python sont bloqués. Chaque
// exécution tourne dans un espace de noms Python neuf (pas de fuite d'état).

import { loadPyodide } from "../vendor/pyodide/pyodide.mjs";

let pyPromise = null;
let locked = false;

async function getPy() {
  if (!pyPromise) {
    pyPromise = loadPyodide({ indexURL: new URL("../vendor/pyodide/", import.meta.url).href });
  }
  const py = await pyPromise;
  if (!locked) {
    locked = true;
    // 1) Neutralise le réseau du worker (après chargement de Pyodide).
    const names = [
      "fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts",
      "Worker", "SharedWorker", "indexedDB", "caches", "navigator", "crypto",
      "BroadcastChannel",
    ];
    for (const n of names) {
      try { Object.defineProperty(self, n, { value: undefined, configurable: false, writable: false }); }
      catch { try { self[n] = undefined; } catch {} }
    }
    // 2) Bloque l'accès au navigateur et au réseau depuis Python :
    //    le module js (pont vers le navigateur), pyodide.http, micropip et les
    //    modules réseau de la stdlib.
    py.runPython([
      "import sys",
      "for _m in ('js','pyodide_js','pyodide.http','pyodide.ffi','micropip',",
      "          'urllib','urllib.request','urllib.parse','http','http.client',",
      "          'socket','ssl','ftplib','smtplib','requests','asyncio.streams'):",
      "    sys.modules[_m] = None",
    ].join("\n"));
  }
  return py;
}

self.onmessage = async (e) => {
  const d = e.data || {};
  if (d.warmup) { try { await getPy(); } catch {} return; }
  const { code, stdin, nonce, outputCap = 262144 } = d;

  let out = "", err = "", truncated = false;
  const write = (s) => {
    if (truncated) return;
    out += s + "\n";
    if (out.length > outputCap) { out = out.slice(0, outputCap); truncated = true; }
  };
  const send = (res) => { try { self.postMessage({ nonce, ...res }); } catch {} };

  try {
    const py = await getPy();
    py.setStdout({ batched: write });
    py.setStderr({ batched: (s) => { err += s + "\n"; } });

    // Entrée standard : sys.stdin = flux mémoire (input() fonctionne).
    py.globals.set("__stdin_data__", stdin == null ? "" : stdin);
    py.runPython("import sys, io\nsys.stdin = io.StringIO(__stdin_data__)");

    // Espace de noms neuf pour isoler chaque exécution.
    const ns = py.runPython("dict()");
    try {
      await py.runPythonAsync(code, { globals: ns });
      send({ ok: true, stdout: out, stderr: err, truncated, kind: "ok" });
    } finally {
      try { ns.destroy(); } catch {}
    }
  } catch (ex) {
    const msg = (ex && ex.message) ? ex.message : String(ex);
    // msg contient la vraie traceback Python.
    send({ ok: false, stdout: out, stderr: (err ? err : "") + msg, truncated, kind: "runtime_error" });
  }
};
