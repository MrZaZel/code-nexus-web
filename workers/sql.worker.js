"use strict";
// Bac à sable SQL (sql.js / SQLite WebAssembly), worker classique.
// Base de données EN MÉMOIRE, jetable à chaque exécution. Le wasm est chargé
// depuis les fichiers LOCAUX (aucun CDN). Le réseau du worker est neutralisé
// une fois le wasm chargé.

importScripts(new URL("../vendor/sqljs/sql-wasm.js", self.location).href);

let sqlPromise = null;
let locked = false;

function getSQL() {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({ locateFile: (f) => new URL("../vendor/sqljs/" + f, self.location).href });
  }
  return sqlPromise;
}
function lockdown() {
  if (locked) return;
  locked = true;
  const names = ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts", "Worker", "indexedDB", "caches", "navigator"];
  for (const n of names) {
    try { Object.defineProperty(self, n, { value: undefined, configurable: false, writable: false }); }
    catch { try { self[n] = undefined; } catch {} }
  }
}

self.onmessage = async (e) => {
  const d = e.data || {};
  if (d.warmup) { try { await getSQL(); } catch {} return; }
  const { setup, query, nonce } = d;
  const send = (res) => { try { self.postMessage({ nonce, ...res }); } catch {} };

  try {
    const SQL = await getSQL();
    lockdown();
    const db = new SQL.Database(); // base neuve, en mémoire
    try {
      if (setup) db.run(setup);
      const res = db.exec(query);
      let columns = [], rows = [], truncated = false;
      if (res && res.length) {
        const last = res[res.length - 1];
        columns = last.columns || [];
        rows = last.values || [];
      }
      if (rows.length > 5000) { rows = rows.slice(0, 5000); truncated = true; }
      send({ ok: true, columns, rows, truncated, kind: "ok" });
    } finally {
      try { db.close(); } catch {}
    }
  } catch (ex) {
    send({ ok: false, stderr: String((ex && ex.message) || ex), kind: "runtime_error" });
  }
};
