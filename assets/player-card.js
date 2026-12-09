/* Carte « mes moyennes » d'un joueur : moyennes simples de ses parties (SoloQ, scrims, Flex à 5)
   sur une période. Pas de note, pas de tendance. Utilisée par Historique et Mon espace.
   PZ.playerCard.render(el, pid, { days, crs, stats })  — crs = CR de scrim, stats = { pid: doc plazma-stats } */
(function () {
  'use strict';
  if (!window.PZ) return;
  const esc = s => PZ.esc(s), DAY = 864e5;
  const key = s => String(s || '').toLowerCase().replace(/^pz\s+/, '').replace(/[^a-z0-9]/g, '');
  // Retrouve « le joueur » dans une équipe de 5 : par poste d'abord, sinon par pseudo.
  function findMe(players, side, pl) {
    const ours = (players || []).filter(q => q.team === side);
    const role = pl.roleKey || String(pl.role || '').toLowerCase();
    return ours.find(q => q.pos === role) || ours.find(q => key(q.name) && key(q.name) === key(pl.name)) || null;
  }
  function teamLine(st, pl, win) {
    if (!st || !Array.isArray(st.players)) return null;
    const p = findMe(st.players, st.side, pl); if (!p) return null;
    const tp = st.tl && Array.isArray(st.tl.players) ? findMe(st.tl.players, st.side, pl) : null;
    return { win, k: p.k, d: p.d, a: p.a, cs: p.cs, vision: p.vision, dmg: p.dmg, dur: st.durationSec, d15: tp && tp.diff15 };
  }
  /** Lignes de stats du joueur : [{ type: 'soloq'|'scrim'|'flex', ts, l }] */
  function collect(pid, crs, stats) {
    const pl = PZ.player(pid) || { id: pid, name: pid }, out = [], seen = new Set();
    (crs || []).forEach(cr => { const ts = Date.parse((cr.m_date || '') + 'T12:00') || 0;
      for (let g = 1; g <= 5; g++) { const st = cr['g' + g + '_stats']; if (!st) continue;
        const l = teamLine(st, pl, cr['g' + g + '_result'] ? cr['g' + g + '_result'] === 'V' : !!st.win); if (l) out.push({ type: 'scrim', ts, l }); } });
    Object.values(stats || {}).forEach(s => (s.flex || []).forEach(f => { if (seen.has(f.gameId)) return; seen.add(f.gameId);
      const l = teamLine({ players: f.players, side: f.side, tl: f.tl, durationSec: f.durationSec }, pl, !!f.win); if (l) out.push({ type: 'flex', ts: f.ts, l }); }));
    (((stats || {})[pid] || {}).matches || []).forEach(m => out.push({ type: 'soloq', ts: m.ts,
      l: { win: !!m.win, k: m.k, d: m.d, a: m.a, cs: m.cs, csmin: m.csmin, vision: m.vision, dmg: m.dmg, dur: m.durationSec, d15: m.tl && m.tl.diff15 } }));
    return out;
  }
  function avgRow(label, L) {
    const n = L.length; if (!n) return '';
    const av = f => { const v = L.map(f).filter(v => v != null && isFinite(v)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const k = av(l => +l.k), d = av(l => +l.d), a = av(l => +l.a), min = l => (l.dur || 0) / 60;
    const csm = av(l => l.csmin != null ? +l.csmin : (min(l) ? l.cs / min(l) : null));
    const vm = av(l => min(l) ? l.vision / min(l) : null), dm = av(l => min(l) ? l.dmg / min(l) : null);
    const gd = av(l => l.d15 ? +l.d15.gold : null), cd = av(l => l.d15 ? +l.d15.cs : null);
    const nd15 = L.filter(l => l.d15).length, w = L.filter(l => l.win).length;
    const f1 = v => v == null ? '—' : (Math.round(v * 10) / 10).toLocaleString('fr-FR');
    const sg = (v, r) => v == null ? '<span>—</span>' : `<span class="${v >= 0 ? 'up' : 'dn'}">${v >= 0 ? '+' : ''}${(Math.round(v * r) / r).toLocaleString('fr-FR')}</span>`;
    return `<tr><td>${label}<small>${n} partie${n > 1 ? 's' : ''} · ${Math.round(w / n * 100)} % V</small></td>
      <td>${sg(gd, 1)}${nd15 && nd15 < n ? `<small>sur ${nd15}</small>` : ''}</td><td>${sg(cd, 10)}</td><td>${f1(csm)}</td>
      <td>${k == null ? '—' : f1(k) + ' / ' + f1(d) + ' / ' + f1(a)}<small>KDA ${d ? f1((k + a) / d) : f1(k + a)}</small></td>
      <td class="opt">${f1(vm)}</td><td class="opt">${dm == null ? '—' : Math.round(dm)}</td></tr>`;
  }
  function render(el, pid, o) {
    if (!el) return; if (!pid) { el.innerHTML = ''; return; }
    o = o || {}; const lim = o.days ? Date.now() - o.days * DAY : 0, pl = PZ.player(pid) || { name: pid };
    const E = collect(pid, o.crs, o.stats).filter(x => (x.ts || 0) >= lim), by = t => E.filter(x => x.type === t).map(x => x.l);
    const rows = avgRow('SoloQ', by('soloq')) + avgRow('Scrims', by('scrim')) + avgRow('Flex à 5', by('flex'));
    el.innerHTML = `<div class="pc"><div class="pc-h"><b>${esc(o.title || pl.name || pid)}</b><small>moyennes · ${o.days ? o.days + ' derniers jours' : 'toute la période'}</small>${o.link ? `<a href="${o.link}" style="margin-left:auto;font-size:12.5px;color:var(--accent)">Voir mes parties →</a>` : ''}</div>` +
      (rows ? `<div style="overflow-x:auto"><table><tr><th></th><th title="Écart de gold avec ton vis-à-vis à 15 min">Gold @15</th><th title="Écart de CS avec ton vis-à-vis à 15 min">CS @15</th><th>CS/min</th><th>K / D / A</th><th class="opt">Vision/min</th><th class="opt">Dégâts/min</th></tr>${rows}</table></div>
        <div class="pc-n">@15 = écart avec ton adversaire direct à 15 minutes (vert = devant).</div>` : '<div class="pc-n">Pas encore de partie sur cette période : ARCHI Link les envoie automatiquement.</div>') + '</div>';
  }
  PZ.playerCard = { render, collect };
})();
