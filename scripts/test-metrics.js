// Tests hors-ligne de assets/metrics.js (données synthétiques). Usage : node scripts/test-metrics.js
'use strict';
const assert = require('assert');
const M = require('../assets/metrics.js');
const now = Date.now(), games = [];
for (let i = 0; i < 40; i++) {
  const win = i % 2 === 0;
  games.push({ gameId: i, ts: now - i * 3600e3, durationSec: 1800, win, k: 5, d: win ? 3 : 7, a: 6, cs: 210, vision: 24, dmg: 21000,
    tl: { pos: 'mid', diff15: { cs: win ? 2 : -14, gold: win ? 200 : -900 }, at15: { cs: 120 }, at25: { cs: 190 },
      wards: { killed: 3 }, dctx: { early: win ? 0 : 2, isolated: 1, beforeObj: 0 } } });
}
const a = M.analyse(games);
assert.strictEqual(a.pos, 'mid');
assert.strictEqual(a.used, 20);
const csd = a.rows.find(r => r.key === 'csd15');
assert.strictEqual(csd.value, -6); assert.strictEqual(csd.win, 2); assert.strictEqual(csd.loss, -14);
assert.ok(a.focus.length >= 1 && a.focus.length <= 2, 'axes');
assert.ok(!(a.focus.some(f => f.key === 'csd15') && a.focus.some(f => f.key === 'gd15')), 'pas d\'axes redondants');
a.focus.forEach(f => assert.ok(f.up ? f.target > f.value : f.target < f.value, 'cible dans le bon sens'));
const o = { metric: 'earlyDeaths', base: 1, target: 0.5, createdAt: now - 10 * 3600e3 };
const pr = M.objectiveProgress(o, games);
assert.ok(pr.n >= 3 && pr.pct >= 0 && pr.pct <= 100);
console.log('✓ test-metrics OK · axes :', a.focus.map(f => f.key + ' ' + f.value + '→' + f.target).join(', '));
