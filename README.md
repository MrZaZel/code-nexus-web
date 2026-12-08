# CODE NEXUS — version web

Petit outil d'apprentissage de la programmation qui tourne **entièrement dans le
navigateur**, **hors-ligne**, **sans aucun serveur**.

👉 **En ligne : https://mrzazel.github.io/code-nexus-web/**

## Ce que c'est

- **Exécution réelle** de code **Python**, **JavaScript** et **SQL** directement
  dans le navigateur (Python via Pyodide, SQL via sql.js), avec des missions à
  résoudre et une correction automatique.
- **Exercices guidés** pour 8 langages (Python, JavaScript, SQL, Go, Java, C++,
  Rust, C#) : compléter, prédire la sortie, trouver le bug, remettre dans
  l'ordre. Les réactions des langages compilés (Go, Java, C++, Rust, C#) ont été
  **vérifiées avec les vrais compilateurs**.

## Confidentialité : rien n'est collecté

- **Aucune donnée n'est envoyée** nulle part. Pas de compte, pas de traceur, pas
  d'analytique, aucun appel réseau sortant.
- Ta **progression** est enregistrée **uniquement dans ton navigateur**
  (`localStorage`). Tu peux l'**exporter / importer** sous forme de fichier.
- La page est verrouillée par une politique de sécurité stricte (CSP
  `default-src 'none'` + `connect-src 'self'`) et le code que tu lances tourne
  dans des **Web Workers isolés**, dont l'accès réseau est neutralisé : rien ne
  sort, rien ne rentre.

## Utilisation en local

Comme la page utilise des Web Workers et WebAssembly, elle doit être servie en
**HTTP** (pas en ouvrant le fichier en `file://`). Depuis ce dossier :

```
python -m http.server 8000
```

puis ouvrir `http://localhost:8000/`. N'importe quel serveur de fichiers
statiques convient (le seul prérequis est que les `.wasm` soient servis avec le
type MIME `application/wasm`, ce que font les serveurs modernes et GitHub Pages).

## Composants tiers

Ce dépôt embarque, sans modification, des bibliothèques tierces afin de
fonctionner hors-ligne :

- **Pyodide** (CPython compilé en WebAssembly) — licence **MPL-2.0** ; embarque
  CPython 3.14 (licence **PSF**) et sa bibliothèque standard.
- **sql.js** (SQLite compilé en WebAssembly) — licence **MIT** ; embarque SQLite
  (**domaine public**).

Voir [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) pour les textes de licence.

Le code propre à CODE NEXUS (interface, missions, exercices) appartient à son
auteur ; la licence de ce code reste à préciser par l'auteur.
