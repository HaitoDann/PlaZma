// Tests hors-ligne des alertes staff (sans envoi réel). Usage : node test-alerts.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const Alerts = require('./alerts');
assert.strictEqual(fs.readFileSync(__dirname + '/metrics.js', 'utf8'), fs.readFileSync(__dirname + '/../assets/metrics.js', 'utf8'), 'metrics.js doit rester identique à assets/metrics.js');
const now = Date.now(), games = [];
for (let i = 0; i < 40; i++) {
  const recent = i < 20, win = i % 2 === 0;
  games.push({ gameId: i, ts: now - i * 3600e3, durationSec: 1800, win, k: 5, d: i < 3 ? 10 : 4, a: 6, cs: 210, vision: 24, dmg: 21000,
    tl: { pos: 'mid', diff15: { cs: recent ? -15 : 5, gold: 0 }, at15: { cs: 120 }, at25: { cs: 190 }, wards: { killed: 3 }, dctx: { early: 1, isolated: 1, beforeObj: 0 } } });
}
const r = Alerts.buildAlerts(games, { playerId: 'lakrael', name: 'Lakraël', sent: {}, now: new Date(now) });
const keys = r.messages.map(m => m.key);
assert.ok(keys.some(k => k.includes('|csd15|trend|')), 'alerte de tendance CS@15');
assert.ok(keys.some(k => k.includes('|deaths|streak|')), 'alerte de série sur les morts');
assert.ok(keys.some(k => k.includes('|digest|')), 'point hebdo');
const sent = {}; keys.forEach(k => { sent[k] = now; });
assert.strictEqual(Alerts.buildAlerts(games, { playerId: 'lakrael', sent, now: new Date(now) }).messages.length, 0, 'pas de doublon dans la semaine');
assert.ok(!Alerts.isWebhook('https://evil.com/x') && Alerts.isWebhook('https://discord.com/api/webhooks/1/a'));
console.log('✓ test-alerts OK · ' + keys.length + ' message(s) : ' + keys.join(', '));
