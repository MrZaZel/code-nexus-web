# Avis concernant les composants tiers

CODE NEXUS — version web embarque les bibliothèques tierces suivantes, sans
modification, pour permettre un fonctionnement 100 % hors-ligne. Chacune reste
régie par sa propre licence.

---

## Pyodide

- Rôle : exécute Python dans le navigateur (CPython compilé en WebAssembly).
- Fichiers : `vendor/pyodide/` (dont `pyodide.mjs`, `pyodide.asm.wasm`,
  `python_stdlib.zip`, `pyodide-lock.json`).
- Python embarqué : 3.14.2 (voir `vendor/pyodide/pyodide-lock.json` pour les
  versions exactes des composants).
- Licence : **Mozilla Public License 2.0 (MPL-2.0)**.
- Projet : https://github.com/pyodide/pyodide

Pyodide distribue CPython et sa bibliothèque standard, sous la **PSF License
Agreement**, ainsi que d'autres composants open source sous leurs licences
respectives (voir le projet Pyodide et `pyodide-lock.json`).

Texte de la licence MPL-2.0 : https://www.mozilla.org/MPL/2.0/

---

## sql.js

- Rôle : exécute SQL dans le navigateur (SQLite compilé en WebAssembly).
- Fichiers : `vendor/sqljs/` (`sql-wasm.js`, `sql-wasm.wasm`).
- Licence : **MIT**.
- Projet : https://github.com/sql-js/sql.js

sql.js embarque **SQLite**, placé dans le **domaine public** par ses auteurs
(https://www.sqlite.org/copyright.html).

### Licence MIT (sql.js)

```
MIT License

Copyright (c) 2017 sql.js authors (see AUTHORS on the sql.js project)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

Les textes complets des licences MPL-2.0 (Pyodide) et PSF (CPython) sont
disponibles aux adresses officielles indiquées ci-dessus. Les en-têtes de
licence d'origine présents dans les fichiers de `vendor/` sont conservés tels
quels.
