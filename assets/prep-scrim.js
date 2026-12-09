/* Revue d'avant-scrim : regroupe, pour un adversaire, la fiche scouting, les drafts préparées
   et nos résultats passés contre lui. Rien de nouveau n'est stocké : on relie l'existant.
   PZ.prepScrim('Team X') ouvre la fenêtre ; PZ.prepTeams() donne les noms connus (liste du Planning). */
(function () {
  'use strict';
  if (!window.PZ) return;
  const esc = s => PZ.esc(s), db = PZ.db, A = PZ.auth;
  const norm = s => String(s || '').toLowerCase().replace(/^(vs|contre)\s+/, '').replace(/[^a-z0-9]/g, '');
  /** Même équipe ? (insensible à la casse, aux espaces et « vs ») */
  const same = (a, b) => { a = norm(a); b = norm(b); return !!a && !!b && (a === b || (a.length > 2 && b.length > 2 && (a.includes(b) || b.includes(a)))); };
  const all = async col => { const s = await db.collection(col).get(); const o = []; s.forEach(d => o.push(Object.assign({ id: d.id }, d.data()))); return o; };
  const ms = d => (d && d._savedAt && d._savedAt.toMillis ? d._savedAt.toMillis() : 0);
  const fmt = d => d ? new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '—';

  async function prepTeams() {
    const names = new Set();
    try { if (A.can('scouting')) (await all('plazma-scouting')).forEach(d => d.m_team && names.add(d.m_team.trim())); } catch (e) {}
    try { if (PZ.stats.canSeeScrims()) (await PZ.stats.loadScrimCRs()).forEach(c => c.m_adv && names.add(String(c.m_adv).trim())); } catch (e) {}
    return [...names].sort((a, b) => a.localeCompare(b, 'fr'));
  }

  async function prepScrim(adv) {
    close();
    const ov = document.createElement('div'); ov.id = 'pzPrep'; ov.className = 'pz-set-ov';
    ov.innerHTML = `<div class="pz-set" role="dialog" style="max-width:600px"><div class="pz-set-h"><b>Préparer · vs ${esc(adv)}</b><button type="button" class="btn btn-sm btn-ghost" aria-label="Fermer">✕</button></div><div id="pzPrepB" class="pz-prep"><div class="pz-set-note">Chargement…</div></div></div>`;
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('.pz-set-h button')) close(); });
    document.body.appendChild(ov);
    const parts = [];
    // 1. Fiche scouting
    if (A.can('scouting')) {
      const sc = (await all('plazma-scouting').catch(() => [])).filter(d => same(d.m_team, adv)).sort((a, b) => ms(b) - ms(a));
      const f = sc[0];
      parts.push(`<h4>Fiche scouting</h4>` + (f ? `<a class="pz-prep-it" href="plazma-scouting.html?id=${encodeURIComponent(f.id)}"><b>${esc(f.m_team)}</b>${f.m_tournoi ? ' · ' + esc(f.m_tournoi) : ''}${f.threatLevel ? ` <span class="pz-prep-tag">menace : ${esc(({ high: 'élevée', med: 'moyenne', low: 'faible' })[f.threatLevel] || f.threatLevel)}</span>` : ''}${f.f_comment ? `<div class="pz-prep-sub">${esc(String(f.f_comment).slice(0, 220))}</div>` : ''}</a>`
        : `<div class="pz-prep-sub">Aucune fiche. <a href="plazma-scouting.html">Créer une fiche →</a></div>`));
      // 2. Drafts préparées (un scénario dont l'équipe rouge est l'adversaire)
      const dr = (await all('plazma-drafts').catch(() => [])).filter(d => (d.scenarios || []).some(s => same(s.redTeam, adv) || same(s.blueTeam, adv) && !same(s.blueTeam, 'PlaZma'))).sort((a, b) => ms(b) - ms(a)).slice(0, 3);
      parts.push(`<h4>Drafts préparées</h4>` + (dr.map(d => { const s = (d.scenarios || [])[0] || {};
        return `<a class="pz-prep-it" href="plazma-draft.html?id=${encodeURIComponent(d.id)}">${esc(s.name || 'Draft')}<span class="pz-prep-tag">${(d.scenarios || []).length} scénario(s)</span></a>`; }).join('')
        || `<div class="pz-prep-sub">Aucune draft contre eux. <a href="plazma-draft.html">Préparer une draft →</a></div>`));
    }
    // 3. Nos résultats contre eux
    if (PZ.stats.canSeeScrims()) {
      const crs = (await PZ.stats.loadScrimCRs().catch(() => [])).filter(c => same(c.m_adv, adv)).sort((a, b) => String(b.m_date || '').localeCompare(String(a.m_date || '')));
      const done = crs.filter(c => PZ.stats.scrimResult(c)), w = done.filter(c => PZ.stats.scrimResult(c) === 'W').length;
      parts.push(`<h4>Historique contre eux${done.length ? ` <span class="pz-prep-tag">${w} V – ${done.length - w} D/N</span>` : ''}</h4>` + (crs.slice(0, 4).map(c => { const r = PZ.stats.scrimResult(c);
        return `<a class="pz-prep-it" href="plazma-scrim.html#${encodeURIComponent(c.id)}"><span class="pz-prep-res ${r || ''}">${r ? esc(c.s_plazma) + '–' + esc(c.s_adv) : '…'}</span>${fmt(c.m_date)}</a>`; }).join('')
        || '<div class="pz-prep-sub">Jamais affrontés (ou nom écrit différemment).</div>'));
    }
    const b = document.getElementById('pzPrepB'); if (b) b.innerHTML = parts.join('') || '<div class="pz-prep-sub">Pas d\'accès au scouting ni aux CR.</div>';
  }
  function close() { const o = document.getElementById('pzPrep'); if (o) o.remove(); }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  Object.assign(PZ, { prepScrim, prepTeams, sameTeam: same });
})();
