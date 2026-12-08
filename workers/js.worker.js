"use strict";
// Bac à sable JavaScript.
// Le code joueur s'exécute ici, dans un worker sans DOM, après neutralisation
// de toutes les API réseau. Les noms dangereux sont aussi « masqués » (passés
// en paramètres undefined) dans la portée du code joueur.

let locked = false;
function lockdown() {
  if (locked) return;
  locked = true;
  const names = [
    "fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts",
    "Worker", "SharedWorker", "indexedDB", "caches", "navigator", "crypto",
    "BroadcastChannel", "openDatabase",
  ];
  for (const n of names) {
    try { Object.defineProperty(self, n, { value: undefined, configurable: false, writable: false }); }
    catch { try { self[n] = undefined; } catch {} }
  }
}

function inspect(v) {
  try {
    if (v === null) return "null";
    if (v === undefined) return "undefined";
    if (typeof v === "bigint") return v + "n";
    if (typeof v === "string") return v;
    if (Array.isArray(v)) return "[ " + v.map(inner).join(", ") + " ]";
    if (typeof v === "object") return JSON.stringify(v);
    return String(v);
  } catch { return String(v); }
}
function inner(v) { return typeof v === "string" ? "'" + v + "'" : inspect(v); }
function errStr(e) { return (e && e.stack) ? String(e.stack) : String((e && e.message) || e); }

self.onmessage = (e) => {
  const d = e.data || {};
  if (d.warmup) return;
  const { code, stdin, nonce, outputCap = 262144 } = d;
  lockdown();

  let out = "", truncated = false;
  const write = (s) => {
    if (truncated) return;
    out += String(s);
    if (out.length > outputCap) { out = out.slice(0, outputCap); truncated = true; }
  };
  const toLine = (a) => a.map(inspect).join(" ") + "\n";
  const con = {
    log: (...a) => write(toLine(a)), info: (...a) => write(toLine(a)),
    warn: (...a) => write(toLine(a)), error: (...a) => write(toLine(a)), debug: () => {},
  };
  // Les missions JS lisent l'entrée via require('fs').readFileSync(0, 'utf8').
  const requireShim = (m) => {
    if (m === "fs") return { readFileSync: () => (stdin == null ? "" : stdin) };
    throw new Error("Cannot find module '" + m + "'");
  };
  const proc = {
    stdout: { write: (s) => { write(s); return true; } },
    stderr: { write: () => true },
    argv: ["node", "main.js"], env: {},
    exit: () => { throw new Error("process.exit() n'est pas disponible ici."); },
  };

  // Noms masqués dans la portée du code joueur (empêche l'accès au global,
  // au postMessage du worker, etc.).
  const shadow = [
    "self", "globalThis", "postMessage", "fetch", "XMLHttpRequest", "WebSocket",
    "EventSource", "importScripts", "Worker", "SharedWorker", "indexedDB",
    "caches", "navigator", "location", "crypto", "BroadcastChannel",
    "addEventListener", "removeEventListener", "close", "onmessage",
  ];

  const send = (res) => { try { self.postMessage({ nonce, ...res }); } catch {} };

  try {
    const params = ["console", "require", "process", ...shadow];
    const fn = new Function(...params, '"use strict";\n' + code + "\n");
    const args = [con, requireShim, proc, ...shadow.map(() => undefined)];
    const r = fn.apply(undefined, args);
    Promise.resolve(r)
      .then(() => send({ ok: true, stdout: out, stderr: "", truncated, kind: "ok" }))
      .catch((err) => send({ ok: false, stdout: out, stderr: errStr(err), truncated, kind: "runtime_error" }));
  } catch (err) {
    send({ ok: false, stdout: out, stderr: errStr(err), truncated, kind: "runtime_error" });
  }
};
