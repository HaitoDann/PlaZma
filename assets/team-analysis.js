// ARCHI — Analyse d'équipe (PZ_TEAM) : scrims, champion pool, duos
// ----------------------------------------------------------------------------
// Fonctions pures (aucun accès Firestore / DOM), testées par scripts/test-team-analysis.js.
//
//   games(crs, flex)            -> liste à plat des games (scrims + Flex à 5)
//   winConditions(games)        -> taux de victoire selon l'or @15 et les premiers objectifs
//   champPool(pid, ctx)         -> pool d'un joueur : scrim + SoloQ, statut confort/piège/à travailler
//   duos(games, roster)         -> taux de victoire de chaque paire de joueurs
(function (root) {
  'use strict';

  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s'’.-]/g, '');
  const pct = (w, g) => g ? Math.round(w / g * 100) : null;
  const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;

  // ---- Games à plat ----
  // Scrims : cr.g1_stats … g5_stats (players, side, win, tl). Flex : plazma-stats/<pid>.flex (dédoublonnées).
  function games(crs, flexLists) {
    const out = [];
    (crs || []).forEach(cr => {
      for (let i = 1; i <= 5; i++) {
        const st = cr['g' + i + '_stats'];
        if (!st || !Array.isArray(st.players) || typeof st.win !== 'boolean') continue;
        out.push({ src: 'scrim', id: (cr.id || cr.m_date || '') + '#' + i, date: cr.m_date || '', adv: cr.m_adv || '',
          side: st.side === 'red' ? 'red' : 'blue', win: st.win, durationSec: +st.durationSec || 0, players: st.players, tl: st.tl || null });
      }
    });
    const seen = {};
    (flexLists || []).forEach(list => (list || []).forEach(f => {
      if (!f || !Array.isArray(f.players) || seen[f.gameId]) return; seen[f.gameId] = 1;
      out.push({ src: 'flex', id: 'flex#' + f.gameId, date: f.ts ? new Date(f.ts).toISOString().slice(0, 10) : '',
        side: f.side === 'red' ? 'red' : 'blue', win: !!f.win, durationSec: +f.durationSec || 0, players: f.players,
        tl: f.firsts ? { firsts: f.firsts } : null });
    }));
    return out;
  }
  const ours = g => g.players.filter(p => p.team === g.side);

  // ---- Ce qui fait gagner l'équipe (scrims) ----
  const FIRSTS = [['blood', 'Premier sang'], ['grubs', 'Larves du Néant'], ['dragon', 'Premier dragon'], ['herald', 'Héraut'], ['tower', 'Première tour']];
  const LEAD = 1000;   // avance « nette » à 15 min (or d'équipe)
  function goldAt15(g) {
    const gd = g.tl && g.tl.goldDiff; if (!Array.isArray(gd) || gd.length < 16) return null;
    return gd[15] * (g.side === 'blue' ? 1 : -1);
  }
  function winConditions(list) {
    const sc = (list || []).filter(g => g.src === 'scrim');
    const st = () => ({ g: 0, w: 0 });
    const gold = { ahead: st(), even: st(), behind: st() };
    sc.forEach(g => { const v = goldAt15(g); if (v == null) return;
      const k = v >= LEAD ? 'ahead' : v <= -LEAD ? 'behind' : 'even'; gold[k].g++; if (g.win) gold[k].w++; });
    const firsts = FIRSTS.map(([k, label]) => {
      const us = st(), them = st();
      sc.forEach(g => { const f = g.tl && g.tl.firsts && g.tl.firsts[k]; if (!f || !f.team) return;
        const s = f.team === g.side ? us : them; s.g++; if (g.win) s.w++; });
      const n = us.g + them.g;
      return { key: k, label, n, rate: pct(us.g, n), wrUs: pct(us.w, us.g), wrThem: pct(them.w, them.g), us, them,
        // Poids : différence de taux de victoire selon qui le prend (≥ 3 games de chaque côté).
        weight: us.g >= 3 && them.g >= 3 ? pct(us.w, us.g) - pct(them.w, them.g) : null };
    });
    const withGold = gold.ahead.g + gold.even.g + gold.behind.g;
    const read = [];
    if (gold.ahead.g >= 3) read.push({ k: 'convert', text: `Avec une avance à 15 min, l'équipe gagne ${pct(gold.ahead.w, gold.ahead.g)} % du temps.`, bad: pct(gold.ahead.w, gold.ahead.g) < 70 });
    if (gold.behind.g >= 3) read.push({ k: 'comeback', text: `Menée à 15 min, elle revient ${pct(gold.behind.w, gold.behind.g)} % du temps.`, bad: false });
    const key = firsts.filter(f => f.weight != null).sort((a, b) => b.weight - a.weight)[0];
    if (key && key.weight >= 20) read.push({ k: 'key', text: `L'objectif qui pèse le plus : ${key.label.toLowerCase()} (${key.wrUs} % de victoires quand vous le prenez, ${key.wrThem} % sinon). Vous le prenez ${key.rate} % du temps.`, bad: key.rate < 50 });
    return { n: sc.length, withGold, gold: Object.fromEntries(Object.entries(gold).map(([k, v]) => [k, Object.assign({ wr: pct(v.w, v.g) }, v)])), firsts, read };
  }

  // ---- Champion pool d'un joueur ----
  // ctx = { games, riotId, soloMatches, tiers, champName(id) }
  function champPool(ctx) {
    const gn = norm(String(ctx.riotId || '').split('#')[0]);
    const pool = {};
    const get = c => (pool[c] = pool[c] || { champ: c, sg: 0, sw: 0, scs: [], qg: 0, qw: 0, qcs: [] });
    if (gn) (ctx.games || []).forEach(g => {
      const me = ours(g).find(p => norm(p.name) === gn); if (!me || !me.champ || me.champ === '—') return;
      const e = get(me.champ); e.sg++; if (g.win) e.sw++;
      const t = g.tl && Array.isArray(g.tl.players) && g.tl.players.find(x => norm(x.name) === gn);
      if (t && t.diff15) e.scs.push(t.diff15.cs);
    });
    (ctx.soloMatches || []).forEach(m => {
      const c = ctx.champName ? ctx.champName(m.champ) : String(m.champ); if (!c) return;
      const e = get(c); e.qg++; if (m.win) e.qw++;
      if (m.tl && m.tl.diff15 && (m.durationSec || 0) >= 16 * 60) e.qcs.push(m.tl.diff15.cs);
    });
    // Champions prévus dans la tier list du joueur (top 3, prêt pour les officiels / scrims).
    const planned = new Set();
    ['top3', 'offi', 'scrim'].forEach(k => ((ctx.tiers && ctx.tiers[k]) || []).forEach(c => planned.add(norm(c && (c.id || c.name || c)))));
    Object.values(pool).forEach(e => { if (planned.has(norm(e.champ))) e.planned = true; });
    planned.forEach(k => { if (!Object.values(pool).some(e => norm(e.champ) === k)) { const e = get(k); e.planned = true; e.rawKey = true; } });
    return Object.values(pool).map(e => {
      const g = e.sg + e.qg, w = e.sw + e.qw, wr = pct(w, g), cs = mean(e.scs.concat(e.qcs));
      let tag = '';
      if (g >= 5 && wr >= 58 && (cs == null || cs >= -3)) tag = 'confort';
      else if (g >= 5 && (wr <= 42 || (cs != null && cs <= -8))) tag = 'piege';
      else if (e.planned && e.sg + e.qg < 5) tag = 'travailler';
      return { champ: e.champ, rawKey: !!e.rawKey, planned: !!e.planned, scrim: { g: e.sg, w: e.sw, wr: pct(e.sw, e.sg) },
        solo: { g: e.qg, w: e.qw, wr: pct(e.qw, e.qg) }, g, wr, csd15: cs != null ? Math.round(cs * 10) / 10 : null, tag };
    }).sort((a, b) => (b.planned - a.planned) || b.g - a.g);
  }

  // ---- Duos ----
  // En scrim, les 5 mêmes joueurs jouent ensemble : le taux de victoire « ensemble » serait
  // identique pour toutes les paires. On mesure donc ce qui varie : le duel du duo contre
  // le duo adverse au même poste (or @15 cumulé des deux, via la timeline), et le taux de
  // victoire selon que le duo gagne ou perd ce duel. Le taux de victoire ensemble n'est
  // affiché que si la composition a varié (remplaçants, Flex incomplètes).
  // roster = [{ id, name, riotId }] ; un joueur est reconnu par le pseudo de son Riot ID.
  const DUO_LANES = [['adc', 'support', 'Bot'], ['mid', 'jungle', 'Mid · Jungle'], ['top', 'jungle', 'Top · Jungle'], ['mid', 'support', 'Mid · Support']];
  const DUO_LEAD = 300;
  function duos(list, roster) {
    const ids = (roster || []).filter(p => p.riotId).map(p => ({ id: p.id, name: p.name, k: norm(String(p.riotId).split('#')[0]) }));
    let together = 0;
    const pairs = {};
    (list || []).forEach(g => {
      const mine = ours(g);
      const present = ids.map(p => ({ p, me: mine.find(x => norm(x.name) === p.k) })).filter(x => x.me);
      if (present.length < 2) return;
      together++;
      const tlp = g.tl && Array.isArray(g.tl.players) ? g.tl.players : [];
      const d15 = name => { const t = tlp.find(x => norm(x.name) === norm(name)); return t && t.diff15 ? t.diff15.gold : null; };
      const posOf = x => x.me.pos || ((tlp.find(t => norm(t.name) === norm(x.me.name)) || {}).pos) || '';
      for (let i = 0; i < present.length; i++) for (let j = i + 1; j < present.length; j++) {
        const A = present[i], B = present[j], pa = posOf(A), pb = posOf(B);
        const lane = DUO_LANES.find(([x, y]) => (pa === x && pb === y) || (pa === y && pb === x));
        const k = [A.p.id, B.p.id].sort().join('+');
        const e = pairs[k] = pairs[k] || { a: A.p, b: B.p, lane: '', g: 0, w: 0, gd: [], ahead: { g: 0, w: 0 }, behind: { g: 0, w: 0 } };
        e.g++; if (g.win) e.w++;
        if (lane) e.lane = lane[2];
        const ga = d15(A.me.name), gb = d15(B.me.name);
        if (lane && ga != null && gb != null) {
          const v = ga + gb; e.gd.push(v);
          const s = v >= DUO_LEAD ? e.ahead : v <= -DUO_LEAD ? e.behind : null;
          if (s) { s.g++; if (g.win) s.w++; }
        }
      }
    });
    const out = Object.values(pairs).map(e => ({ a: e.a.id, b: e.b.id, an: e.a.name, bn: e.b.name, lane: e.lane, g: e.g, w: e.w, wr: pct(e.w, e.g),
      varied: e.g < together, gd15: e.gd.length ? Math.round(mean(e.gd)) : null, nGd: e.gd.length,
      wrAhead: pct(e.ahead.w, e.ahead.g), nAhead: e.ahead.g, wrBehind: pct(e.behind.w, e.behind.g), nBehind: e.behind.g,
      won: e.gd.length ? pct(e.gd.filter(v => v >= DUO_LEAD).length, e.gd.length) : null }));
    // Duos de lane d'abord, puis paires dont la composition a varié.
    return { n: together, pairs: out.filter(x => x.lane || x.varied).sort((x, y) => (!!y.lane - !!x.lane) || y.g - x.g) };
  }

  const API = { norm, games, winConditions, champPool, duos, goldAt15, FIRSTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.PZ_TEAM = API;
})(typeof window !== 'undefined' ? window : globalThis);
