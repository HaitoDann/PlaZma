#!/usr/bin/env node
// Met à jour la version d'ARCHI partout en une commande :
//   node scripts/bump-version.js 3.35.1
// - VERSION dans assets/plazma.js (badge de la barre de navigation)
// - ?v=X.Y.Z de toutes les feuilles de style / scripts locaux des pages HTML (cache navigateur)
// - nom du cache du service worker (sw.js) → les anciens caches sont purgés à l'activation
'use strict';
const fs = require('fs'), path = require('path');
const v = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(v || '')) { console.error('Usage : node scripts/bump-version.js X.Y.Z'); process.exit(1); }
const root = path.join(__dirname, '..');
let n = 0;
const edit = (file, fn) => { const p = path.join(root, file), a = fs.readFileSync(p, 'utf8'), b = fn(a); if (a !== b) { fs.writeFileSync(p, b); n++; } };
edit('assets/plazma.js', s => s.replace(/const VERSION = '[^']+';/, `const VERSION = '${v}';`));
edit('sw.js', s => s.replace(/const CACHE = '[^']+';/, `const CACHE = 'archi-${v}';`));
fs.readdirSync(root).filter(f => f.endsWith('.html')).forEach(f =>
  edit(f, s => s.replace(/(assets\/[\w.-]+\.(?:css|js))\?v=[\d.]+/g, `$1?v=${v}`)));
console.log(`Version ${v} appliquée (${n} fichier(s) modifié(s)).`);
