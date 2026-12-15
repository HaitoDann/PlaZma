// ARCHI — Indicateurs de performance automatiques (PZ.metrics)
// ----------------------------------------------------------------------------
// Entrée : l'historique SoloQ envoyé par ARCHI Link (plazma-stats/<pid>.matches),
// chaque partie pouvant porter un résumé de timeline (m.tl : diffs @10/@15,
// CS @15/@25, wards, contexte des morts).
//
//   perGame(m)                 -> { csmin: 7.8, csd15: -4, … } (null si inconnu)
//   analyse(matches, opts)     -> moyennes glissantes, tendance, victoires/défaites,
//                                 écart à la référence du poste, axes prioritaires
//   objectiveProgress(o, ms)   -> progression d'un objectif automatique (0-100)
//
// Utilisable dans le navigateur (window.PZ_METRICS) et dans Node (module.exports).
(function (root) {
  'use strict';

  const POSES = ['top', 'jungle', 'mid', 'adc', 'support'];
  const r1 = v => Math.round(v * 10) / 10;
  const mins = m => Math.max(1, (m.durationSec || 0) / 60);
  const tl = m => m.tl || {};
  const n = v => (typeof v === 'number' && isFinite(v) ? v : null);

  // ref : référence approximative SoloQ haut elo (Diamant+/Master) par poste.
  //       À recalibrer avec de vraies données (API Riot) : voir ROADMAP.
  // sd  : dispersion typique d'une partie à l'autre (sert à comparer les écarts entre indicateurs).
  // up  : true si « plus haut = mieux ».
  const DEFS = [
    { key: 'csd15', label: 'Écart de CS à 15 min', unit: '', up: true, sd: 12, min15: true,
      ref: { top: 0, jungle: 0, mid: 0, adc: 0, support: 0 },
      get: m => n(tl(m).diff15 && tl(m).diff15.cs),
      tip: 'Phase de lane : last-hit sous pression, gestion de vague, retours (back) bien placés.' },
    { key: 'gd15', label: 'Écart de gold à 15 min', unit: '', up: true, sd: 900, min15: true,
      ref: { top: 0, jungle: 0, mid: 0, adc: 0, support: 0 },
      get: m => n(tl(m).diff15 && tl(m).diff15.gold),
      tip: 'Avantage de lane global : CS, plates, kills, et éviter les morts gratuites.' },
    { key: 'csmin', label: 'CS / min', unit: '', up: true, sd: 0.9, noSupport: true,
      ref: { top: 7.4, jungle: 6.2, mid: 7.9, adc: 8.4, support: 1.2 },
      get: m => n(m.csmin) != null ? m.csmin : n(m.cs) != null ? r1(m.cs / mins(m)) : null,
      tip: 'Farm sur toute la partie : ne pas laisser de vague, farmer entre deux actions.' },
    { key: 'csmid', label: 'CS / min de 15 à 25 min', unit: '', up: true, sd: 1.4, noSupport: true,
      ref: { top: 7.6, jungle: 6.0, mid: 7.6, adc: 8.6, support: 0.8 },
      get: m => { const t = tl(m); return t.at15 && t.at25 ? r1((t.at25.cs - t.at15.cs) / 10) : null; },
      tip: 'Mid-game : récupérer les side lanes et les camps entre les objectifs au lieu de « ARAM ».' },
    { key: 'earlyDeaths', label: 'Morts avant 14 min', unit: '', up: false, sd: 1.0,
      ref: { top: 0.9, jungle: 0.9, mid: 0.8, adc: 0.9, support: 1.1 },
      get: m => { const t = tl(m); return t.dctx ? t.dctx.early : n(t.early && t.early.d); },
      tip: 'Mourir tôt donne la lane et les objectifs : suivre la position du jungler adverse, respecter les timers.' },
    { key: 'isolatedDeaths', label: 'Morts isolées (sans allié proche)', unit: '', up: false, sd: 1.3,
      ref: { top: 1.6, jungle: 1.2, mid: 1.2, adc: 1.0, support: 1.2 },
      get: m => n(tl(m).dctx && tl(m).dctx.isolated),
      tip: 'Placement et vision : ne pas avancer seul dans une zone sans ward, surtout sans info sur l\'adversaire.' },
    { key: 'deathsBeforeObj', label: 'Morts juste avant un objectif adverse', unit: '', up: false, sd: 0.8,
      ref: { top: 0.5, jungle: 0.6, mid: 0.5, adc: 0.5, support: 0.6 },
      get: m => n(tl(m).dctx && tl(m).dctx.beforeObj),
      tip: 'Préparer les objectifs 60 à 90 s avant : vision, vagues poussées, pas de prise de risque.' },
    { key: 'deaths', label: 'Morts par partie', unit: '', up: false, sd: 2.2,
      ref: { top: 4.5, jungle: 4.5, mid: 4.0, adc: 4.2, support: 5.0 },
      get: m => n(m.d),
      tip: 'Chaque mort = temps hors de la carte et or pour l\'adversaire.' },
    { key: 'visionMin', label: 'Score de vision / min', unit: '', up: true, sd: 0.35,
      ref: { top: 0.7, jungle: 1.1, mid: 0.8, adc: 0.75, support: 2.4 },
      get: m => n(m.vision) != null ? Math.round(m.vision / mins(m) * 100) / 100 : null,
      tip: 'Acheter des pinks à chaque back, poser ses wards à des timings utiles (avant les objectifs).' },
    { key: 'wardsKilled', label: 'Wards détruites / 10 min', unit: '', up: true, sd: 0.8,
      ref: { top: 0.8, jungle: 1.4, mid: 0.9, adc: 0.9, support: 1.8 },
      get: m => { const w = tl(m).wards; return w && w.killed != null ? r1(w.killed / mins(m) * 10) : null; },
      tip: 'Utiliser la lentille / balayer les zones clés : priver l\'adversaire d\'info.' },
    { key: 'dmgMin', label: 'Dégâts aux champions / min', unit: '', up: true, sd: 220,
      ref: { top: 620, jungle: 520, mid: 780, adc: 820, support: 330 },
      get: m => n(m.dmg) != null ? Math.round(m.dmg / mins(m)) : null,
      tip: 'Présence en combat : être là au bon moment et rester en vie pour infliger ses dégâts.' },
  ];
  const DEF = {}; DEFS.forEach(d => { DEF[d.key] = d; });

  // Poste d'une partie : celui de la timeline, sinon lane/role du client.
  function posOf(m) {
    const p = tl(m).pos; if (p) return p;
    const lane = String(m.lane || '').toUpperCase(), role = String(m.role || '').toUpperCase();
    if (lane === 'JUNGLE') return 'jungle'; if (lane === 'TOP') return 'top'; if (lane === 'MIDDLE' || lane === 'MID') return 'mid';
    if (lane === 'BOTTOM') return role === 'DUO_SUPPORT' ? 'support' : role === 'DUO_CARRY' ? 'adc' : '';
    return '';
  }

  function perGame(m) {
    const o = { ts: m.ts || 0, win: !!m.win, pos: posOf(m) };
    DEFS.forEach(d => { if ((d.min15 && (m.durationSec || 0) < 16 * 60)) { o[d.key] = null; return; } o[d.key] = d.get(m); });
    return o;
  }

  const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
  const vals = (games, k) => games.map(g => g[k]).filter(v => v != null);

  // Analyse complète.
  //   opts.pos     : poste attendu (sinon : poste le plus joué)
  //   opts.window  : nb de parties de la fenêtre glissante (défaut 20)
  //   opts.minN    : nb minimum de valeurs pour juger un indicateur (défaut 8)
  function analyse(matches, opts) {
    opts = opts || {};
    const W = opts.window || 20, MIN = opts.minN || 8;
    const all = (matches || []).map(perGame).filter(g => g.ts).sort((a, b) => b.ts - a.ts);   // récent d'abord
    const cnt = {}; all.forEach(g => { if (g.pos) cnt[g.pos] = (cnt[g.pos] || 0) + 1; });
    const pos = POSES.indexOf(opts.pos) >= 0 ? opts.pos : (Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || 'mid');
    // On ne compare que les parties au poste principal (ou de poste inconnu).
    const games = all.filter(g => !g.pos || g.pos === pos);
    const cur = games.slice(0, W), prev = games.slice(W, 2 * W);
    const rows = DEFS.filter(d => !(d.noSupport && pos === 'support')).map(d => {
      const vc = vals(cur, d.key);
      if (!vc.length) return { key: d.key, label: d.label, n: 0 };
      const value = mean(vc), vp = vals(prev, d.key), before = vp.length >= Math.min(MIN, 5) ? mean(vp) : null;
      const wins = vals(cur.filter(g => g.win), d.key), losses = vals(cur.filter(g => !g.win), d.key);
      const vw = wins.length >= 3 ? mean(wins) : null, vl = losses.length >= 3 ? mean(losses) : null;
      const ref = d.ref[pos];
      const sign = d.up ? 1 : -1;
      const gapZ = (value - ref) / d.sd * sign;                     // < 0 : en dessous de la référence
      const impact = vw != null && vl != null ? Math.max(0, (vw - vl) * sign / d.sd) : 0;   // différence victoires/défaites
      const trendZ = before != null ? (value - before) / d.sd * sign : null;
      const sd = vc.length > 1 ? Math.sqrt(mean(vc.map(v => (v - value) ** 2))) : null;
      return { key: d.key, label: d.label, up: d.up, n: vc.length, value: r1(value), before: before != null ? r1(before) : null,
        win: vw != null ? r1(vw) : null, loss: vl != null ? r1(vl) : null, ref, gapZ: Math.round(gapZ * 100) / 100,
        impact: Math.round(impact * 100) / 100, trendZ: trendZ != null ? Math.round(trendZ * 100) / 100 : null,
        regular: sd != null ? r1(sd) : null, enough: vc.length >= MIN };
    });
    // Axes prioritaires : sous la référence, pondérés par ce qui fait gagner CE joueur,
    // en évitant deux axes redondants (gold@15 suit souvent CS@15, morts totales suit morts tôt).
    const SAME = { gd15: 'csd15', csd15: 'gd15', deaths: 'earlyDeaths', earlyDeaths: 'deaths', csmin: 'csmid', csmid: 'csmin' };
    const ranked = rows.filter(r => r.enough && r.gapZ < -0.25)
      .map(r => Object.assign({ prio: -r.gapZ * (1 + r.impact) + (r.trendZ != null && r.trendZ < -0.3 ? 0.3 : 0) }, r))
      .sort((a, b) => b.prio - a.prio);
    const focus = [];
    ranked.forEach(r => { if (focus.length < 2 && !focus.some(f => SAME[f.key] === r.key)) focus.push(r); });
    focus.forEach(f => { f.target = targetFor(f); f.tip = DEF[f.key].tip; });
    // Alertes (staff) : indicateur en chute nette ou 3 dernières parties toutes sous la moyenne.
    const alerts = [];
    rows.forEach(r => {
      if (!r.enough) return;
      if (r.trendZ != null && r.trendZ < -0.6) alerts.push({ key: r.key, kind: 'trend', text: r.label + ' en baisse (' + r.before + ' → ' + r.value + ')' });
      const last3 = games.slice(0, 3).map(g => g[r.key]).filter(v => v != null);
      if (last3.length === 3 && last3.every(v => (v - r.value) * (r.up ? 1 : -1) < -DEF[r.key].sd * 0.5))
        alerts.push({ key: r.key, kind: 'streak', text: r.label + ' : 3 dernières parties nettement sous sa moyenne' });
    });
    return { pos, total: all.length, used: cur.length, from: cur.length ? cur[cur.length - 1].ts : null,
      wr: cur.length ? Math.round(cur.filter(g => g.win).length / cur.length * 100) : null,
      rows, focus, alerts };
  }

  // Cible : combler la moitié de l'écart à la référence (au moins un pas « sensible »).
  function targetFor(r) {
    const d = DEF[r.key], gap = r.ref - r.value, step = Math.max(Math.abs(gap) / 2, d.sd * 0.25);
    const t = r.value + Math.sign(gap || (d.up ? 1 : -1)) * step;
    return d.sd >= 50 ? Math.round(t / 10) * 10 : r1(t);
  }

  // Objectif auto { metric, base, target, createdAt } : moyenne des parties jouées depuis sa création.
  function objectiveProgress(o, matches) {
    const d = DEF[o.metric]; if (!d) return null;
    const since = (matches || []).map(perGame).filter(g => g.ts >= (o.createdAt || 0)).sort((a, b) => b.ts - a.ts).map(g => g[o.metric]).filter(v => v != null);
    if (since.length < 3) return { n: since.length, value: null, pct: 0 };
    const value = mean(since.slice(0, 20)), span = o.target - o.base;
    const pct = span ? Math.round(Math.max(0, Math.min(1, (value - o.base) / span)) * 100) : 0;
    return { n: since.length, value: r1(value), pct };
  }

  const API = { DEFS, DEF, POSES, perGame, posOf, analyse, objectiveProgress, targetFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.PZ_METRICS = API;
})(typeof window !== 'undefined' ? window : globalThis);
