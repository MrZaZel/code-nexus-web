// Correcteur des missions à code libre. Reproduit FIDÈLEMENT la comparaison du
// jeu (crates/nexus-core/src/mission.rs et src-tauri/src/engine.rs) :
//   - stdio : comparaison ligne à ligne, espaces de fin ignorés, lignes vides
//     finales ignorées (Compare::TrimmedLines, le défaut) ;
//   - sql_rows : colonnes identiques (nom + ordre) ; lignes dans l'ordre si
//     `ordered`, sinon comme des ensembles (comparaison par JSON).
import { runCode } from "./engine.js";

export function normalizeLines(s) {
  const lines = String(s == null ? "" : s).split("\n").map((l) => l.replace(/[\s]+$/u, ""));
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  return lines;
}
function linesEqual(a, b) {
  const x = normalizeLines(a), y = normalizeLines(b);
  if (x.length !== y.length) return false;
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}
function arrEq(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
function rowsEqual(expRows, gotRows, ordered) {
  if (expRows.length !== gotRows.length) return false;
  const j = (r) => JSON.stringify(r);
  if (ordered) {
    for (let i = 0; i < expRows.length; i++) if (j(expRows[i]) !== j(gotRows[i])) return false;
    return true;
  }
  const ks = (rows) => rows.map(j).sort();
  return arrEq(ks(expRows), ks(gotRows));
}

// Corrige une mission. `onProgress(doneCount, total)` est optionnel.
// Renvoie { solved, results:[{id, description, hidden, pass, kind, detail,
//           expected?, got? }] }.
export async function gradeMission(mission, onProgress) {
  const lang = mission.language;
  const code = mission.__code != null ? mission.__code : (mission.starter && mission.starter.code) || "";
  const tests = mission.tests || [];
  const results = [];
  let solved = true;

  for (let i = 0; i < tests.length; i++) {
    const t = tests[i];
    let res;
    if (t.kind === "sql_rows") {
      const r = await runCode("sql", { setup: t.setup || "", query: code });
      if (r.timedOut) { res = fail(t, "resource_limit", "Temps dépassé."); }
      else if (!r.ok) { res = fail(t, r.kind || "runtime_error", r.stderr || "Erreur SQL."); }
      else {
        const ok = arrEq(t.expected_columns, r.columns || []) &&
          rowsEqual(t.expected_rows, r.rows || [], !!t.ordered);
        res = {
          id: t.id, description: t.description, hidden: !!t.hidden, pass: ok,
          kind: ok ? "passed" : "wrong_output",
          detail: ok ? "" : "Colonnes ou lignes différentes.",
          expected: t.hidden ? null : fmtRows(t.expected_columns, t.expected_rows),
          got: t.hidden ? null : fmtRows(r.columns || [], r.rows || []),
        };
      }
    } else { // stdio
      const r = await runCode(lang, { code, stdin: t.stdin || "" });
      if (r.timedOut) { res = fail(t, "resource_limit", "Temps dépassé : boucle sans fin ?"); }
      else if (!r.ok) { res = fail(t, r.kind || "runtime_error", r.stderr || "Le programme s'est arrêté sur une erreur."); }
      else {
        const ok = linesEqual(t.expected_stdout, r.stdout);
        res = {
          id: t.id, description: t.description, hidden: !!t.hidden, pass: ok,
          kind: ok ? "passed" : (r.truncated ? "resource_limit" : "wrong_output"),
          detail: ok ? "" : (r.truncated ? "Sortie trop longue (tronquée)." : "Sortie différente de l'attendu."),
          expected: t.hidden ? null : String(t.expected_stdout || ""),
          got: t.hidden ? null : String(r.stdout || ""),
        };
      }
    }
    if (!res.pass) solved = false;
    results.push(res);
    if (onProgress) onProgress(i + 1, tests.length);
  }
  return { solved, results };
}

function fail(t, kind, detail) {
  return { id: t.id, description: t.description, hidden: !!t.hidden, pass: false, kind, detail,
    expected: null, got: null };
}
function cell(v) {
  if (v === null || v === undefined) return "NULL";
  return String(v);
}
function fmtRows(cols, rows) {
  const head = (cols || []).join(" | ");
  const body = (rows || []).map((r) => r.map(cell).join(" | ")).join("\n");
  return head + (body ? "\n" + body : "");
}
