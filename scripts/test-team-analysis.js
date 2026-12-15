// Tests hors-ligne de assets/team-analysis.js. Usage : node scripts/test-team-analysis.js
'use strict';
const assert = require('assert');
const T = require('../assets/team-analysis.js');
const roster = [['top', 'Boulou'], ['jungle', 'Zugu'], ['mid', 'Lak'], ['adc', 'Kei'], ['support', 'Joo']].map(([pos, n]) => ({ id: n.toLowerCase(), name: n, riotId: n + '#EUW', pos }));
const crs = [];
for (let i = 0; i < 10; i++) {
  const win = i < 6, ahead = i < 5;                     // devant à 15 min -> gagne (sauf la 6e)
  const players = roster.map(r => ({ name: r.name, team: 'blue', pos: r.pos, champ: r.pos === 'mid' ? (i % 2 ? 'Ahri' : 'Azir') : 'X' + r.pos }))
    .concat(roster.map(r => ({ name: 'Adv' + r.pos, team: 'red', pos: r.pos, champ: 'Y' })));
  const goldDiff = Array.from({ length: 20 }, (_, m) => (ahead ? 1 : -1) * m * 150);
  const tlPlayers = roster.map(r => ({ name: r.name, pos: r.pos, diff15: { gold: r.pos === 'adc' || r.pos === 'support' ? (ahead ? 400 : -400) : 0, cs: ahead ? 5 : -5 } }));
  crs.push({ id: 'cr' + i, m_date: '2026-12-0' + (i % 9 + 1), g1_stats: { side: 'blue', win, durationSec: 1800, players,
    tl: { goldDiff, players: tlPlayers, firsts: { dragon: { team: ahead ? 'blue' : 'red', t: 400 } } } } });
}
const G = T.games(crs, []);
assert.strictEqual(G.length, 10);
const wc = T.winConditions(G);
assert.strictEqual(wc.gold.ahead.g, 5); assert.strictEqual(wc.gold.ahead.wr, 100); assert.strictEqual(wc.gold.behind.wr, 20);
const dr = wc.firsts.find(f => f.key === 'dragon'); assert.strictEqual(dr.wrUs, 100); assert.strictEqual(dr.weight, 80);
assert.ok(wc.read.some(r => r.k === 'key'));
const pool = T.champPool({ games: G, riotId: 'Lak#EUW', soloMatches: [{ champ: 103, win: true, durationSec: 1800, tl: { diff15: { cs: 10 } } }],
  champName: id => id === 103 ? 'Ahri' : '', tiers: { top3: ['Syndra'] } });
const ahri = pool.find(p => p.champ === 'Ahri'); assert.strictEqual(ahri.scrim.g, 5); assert.strictEqual(ahri.solo.g, 1);
assert.ok(pool.find(p => T.norm(p.champ) === 'syndra' && p.tag === 'travailler'));
const du = T.duos(G, roster);
const bot = du.pairs.find(p => p.lane === 'Bot');
assert.ok(bot && bot.gd15 === 0 && bot.wrAhead === 100 && bot.wrBehind === 20, JSON.stringify(bot));
assert.ok(!du.pairs.some(p => !p.lane), 'paires sans lane ni variation masquées');
console.log('✓ test-team-analysis OK');
