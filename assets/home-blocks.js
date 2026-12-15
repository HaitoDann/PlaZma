/* Accueil ARCHI : tableau de bord en « blocs » personnalisable.
   Chacun choisit, ordonne et retire des blocs parmi une liste FIXE (pas de bloc libre).
   Disposition enregistrée dans plazma-prefs/<uid> (et en local en secours). */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), esc = s => PZ.esc(s), DAY = 864e5;
  const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const TYPES = { scrim: 'Scrim', match: 'Match officiel', soloq: 'SoloQ', coaching: 'Coaching', review: 'Review VOD', flexq: 'FlexQ', atelier: 'Atelier', autre: 'Créneau' };
  const A = PZ.auth, db = PZ.db;
  const me = () => (A.profile || {}).playerId || '';
  const isPlayer = () => !!(A.isPlayerAccount && A.isPlayerAccount());
  const dot = c => `<i class="hb-dot" style="background:${c}"></i>`;
  const R = '#ef4444', O = '#f59e0b', B = '#3b82f6', G = '#22c55e';
  const fmtD = t => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

  // ---- Données (chargées une fois, à la demande) ----
  const cache = {};
  const once = (k, f) => cache[k] || (cache[k] = f().catch(() => null));
  const pad = n => String(n).padStart(2, '0');
  function monday(d) { const m = new Date(d); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m; }
  const events = () => once('ev', async () => {
    if (!A.can('planning')) return null;
    const out = [], now = Date.now();
    for (const off of [0, 7]) {
      const mon = monday(new Date(now + off * DAY));
      const d = await db.collection(PZ.COLLECTION).doc('schedule-' + PZ.stats.isoWeek(mon)).get();
      const sch = (d.exists && d.data().schedule) || {};
      DAYS.forEach((day, i) => (sch[day] || []).forEach(sl => {
        if (!sl || sl.type === 'repos') return;
        const m = /^(\d{1,2})[:h](\d{2})?/.exec(sl.start || ''); const t = new Date(mon); t.setDate(mon.getDate() + i);
        if (m) t.setHours(+m[1], m[2] ? +m[2] : 0); else t.setHours(23, 59);
        out.push({ t: +t, sl });
      }));
    }
    return out.sort((a, b) => a.t - b.t);
  });
  const crs = () => once('crs', () => PZ.stats.canSeeScrims() ? PZ.stats.loadScrimCRs() : Promise.resolve(null));
  const dossiers = () => once('dos', async () => { if (!A.can('team') && !me()) return null;
    if (isPlayer() || !A.can('team')) { const d = await db.collection('plazma-dossiers').doc(me()).get(); return d.exists ? { [me()]: d.data() } : {}; }
    const s = await db.collection('plazma-dossiers').get(); const o = {}; s.forEach(d => o[d.id] = d.data()); return o; });
  const stats = () => once('st', async () => { const s = await db.collection('plazma-stats').get(); const o = {}; s.forEach(d => o[d.id] = d.data()); return o; });
  const scouting = () => once('sc', async () => { if (!A.can('scouting')) return null; const s = await db.collection('plazma-scouting').get(); const a = []; s.forEach(d => a.push(Object.assign({ id: d.id }, d.data()))); return a; });
  const tactics = () => once('tac', async () => { const s = await db.collection('plazma-tactics').orderBy('updatedAt', 'desc').limit(5).get(); const a = []; s.forEach(d => a.push(Object.assign({ id: d.id }, d.data()))); return a; });

  const empty = t => `<div class="hb-empty">${t}</div>`;
  const ROSTER = () => PZ.getRoster().filter(p => p && p.id);
  const pname = id => (PZ.player(id) || { name: id }).name;
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  function whenTxt(t) {
    const dd = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / DAY);
    const h = new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    return (dd === 0 ? "Aujourd'hui" : dd === 1 ? 'Demain' : new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' })) + ' · ' + h;
  }

  // ---- Catalogue des blocs ----
  const BLOCKS = {
    todo: { t: 'À faire maintenant', async r() {
      const items = [], wk = PZ.stats.isoWeek(new Date()), now = Date.now();
      const [C, D] = await Promise.all([crs(), dossiers()]);
      if (isPlayer()) {
        const d = (D || {})[me()] || {};
        if (!(d.checkins || []).some(c => c.w === wk)) items.push(`<a class="hb-it" href="plazma-moi.html">${dot(O)}Check-in de la semaine<span class="hb-tag">20 s</span></a>`);
        (d.objectives || []).filter(o => (o.pct || 0) < 100).forEach(o => { const left = (o.ex || []).filter(e => !e.done);
          left.slice(0, 2).forEach(e => items.push(`<a class="hb-it" href="plazma-moi.html">${dot(B)}${esc(e.name || e.text || 'Exercice')}<span class="hb-tag">${esc((o.name || '').slice(0, 22))}</span></a>`));
          if (o.dl && Date.parse(o.dl + 'T23:59') < now) items.push(`<a class="hb-it" href="plazma-moi.html">${dot(R)}Objectif échu : ${esc(o.name)}<span class="hb-tag">${fmtD(o.dl + 'T12:00')}</span></a>`); });
      } else {
        if (C) { const todo = C.filter(c => !PZ.stats.scrimResult(c));
          todo.slice(0, 3).forEach(c => items.push(`<a class="hb-it" href="plazma-scrim.html#${encodeURIComponent(c.id)}">${dot(R)}CR vs ${esc(c.m_adv || '?')} à compléter<span class="hb-tag">${c.m_date ? fmtD(c.m_date + 'T12:00') : '—'}</span></a>`)); }
        if (D && A.can('team')) {
          const miss = ROSTER().filter(p => !((D[p.id] || {}).checkins || []).some(c => c.w === wk));
          if (miss.length) items.push(`<a class="hb-it" href="plazma-dossier.html?vue=equipe">${dot(O)}${miss.length} check-in${miss.length > 1 ? 's' : ''} manquant${miss.length > 1 ? 's' : ''}<span class="hb-tag">${esc(miss.map(p => p.name).join(', ').slice(0, 28))}</span></a>`);
          ROSTER().forEach(p => { const d = D[p.id] || {};
            (d.objectives || []).filter(o => (o.pct || 0) < 100 && o.dl && Date.parse(o.dl + 'T23:59') < now).forEach(o => items.push(`<a class="hb-it" href="plazma-dossier.html?id=${encodeURIComponent(p.id)}">${dot(O)}Objectif échu · ${esc(p.name)}<span class="hb-tag">${fmtD(o.dl + 'T12:00')}</span></a>`));
            const fb = Math.max(0, ...(d.notes || []).map(n => n.ts || 0));
            if (!fb || now - fb > 7 * DAY) items.push(`<a class="hb-it" href="plazma-dossier.html?id=${encodeURIComponent(p.id)}">${dot(R)}${esc(p.name)} : pas de retour staff<span class="hb-tag">${fb ? Math.floor((now - fb) / DAY) + ' j' : 'jamais'}</span></a>`); });
        }
        if (PZ.ideaUnread) items.push(`<a class="hb-it" href="plazma-site-admin.html">${dot(B)}${PZ.ideaUnread} idée${PZ.ideaUnread > 1 ? 's' : ''} non lue${PZ.ideaUnread > 1 ? 's' : ''}<span class="hb-tag">Système</span></a>`);
      }
      return { n: items.length, h: items.slice(0, 7).join('') + (items.length > 7 ? `<div class="hb-sub" style="padding-top:6px">+ ${items.length - 7} autre(s)</div>` : '') || empty('Rien en attente 👌') };
    } },
    events: { t: 'Prochains événements', sub: '7 jours', async r() {
      const [E, S] = await Promise.all([events(), scouting()]); if (!E) return { h: empty('Pas d\'accès au Planning.') };
      const now = Date.now(), L = E.filter(e => e.t >= now - 3 * 3600e3 && e.t <= now + 7 * DAY).slice(0, 5);
      return { h: L.map(e => { const d = new Date(e.t), sl = e.sl, opp = sl.adv || ((sl.type === 'scrim' || sl.type === 'match') ? sl.note : '');
        let extra = '', prep = '';
        if (S && (sl.type === 'scrim' || sl.type === 'match') && opp) { const f = S.find(x => PZ.sameTeam(x.m_team, opp));
          extra = f ? ' · fiche scouting ✓' : ' · pas de fiche scouting'; }
        if (opp && PZ.prepScrim) prep = `<button type="button" class="btn btn-sm" data-prep="${esc(opp)}" style="margin-left:auto">Préparer</button>`;
        return `<a class="hb-it" href="plazma-schedule.html"><span class="hb-dt">${d.getDate()}<small>${DAYS[(d.getDay() + 6) % 7].slice(0, 3).toUpperCase()}</small></span><span><b>${esc(TYPES[sl.type] || 'Créneau')}${sl.adv ? ' vs ' + esc(sl.adv) : sl.note ? ' · ' + esc(sl.note) : ''}</b><br><span class="hb-sub">${esc(sl.start || '')}${sl.end ? ' – ' + esc(sl.end) : ''}${extra}</span></span>${prep}</a>`; }).join('') || empty('Rien de prévu dans les 7 jours.') };
    } },
    next: { t: 'Prochain scrim', async r() {
      const E = await events(); if (!E) return { h: empty('Pas d\'accès au Planning.') };
      const e = E.find(x => x.t >= Date.now() - 3600e3 && (x.sl.type === 'scrim' || x.sl.type === 'match'));
      return { h: e ? `<a class="hb-it" href="plazma-schedule.html" style="border:0;display:block"><b style="font-size:16px">${esc(whenTxt(e.t))}</b><div class="hb-sub">${esc(TYPES[e.sl.type])}${(e.sl.adv || e.sl.note) ? ' vs ' + esc(e.sl.adv || e.sl.note) : ''}</div></a>${(e.sl.adv || e.sl.note) && A.can('scouting') ? `<button type="button" class="btn btn-sm" data-prep="${esc(e.sl.adv || e.sl.note)}">Préparer</button>` : ''}` : empty('Aucun scrim planifié.') };
    } },
    form: { t: 'Forme récente', sub: 'scrims', async r() {
      const C = await crs(); if (!C) return { h: empty('Pas d\'accès aux CR.') };
      const done = C.filter(c => PZ.stats.scrimResult(c)).sort((a, b) => String(b.m_date || '').localeCompare(String(a.m_date || '')));
      if (!done.length) return { h: empty('Pas encore de scrim terminé.') };
      const month = new Date().toISOString().slice(0, 7), m = done.filter(c => String(c.m_date || '').startsWith(month));
      const w = m.filter(c => PZ.stats.scrimResult(c) === 'W').length;
      const lane = ROSTER().map(p => PZ.stats.laneDiffs(C, p, 10)).flat(); const lg = lane.length ? Math.round(lane.reduce((s, x) => s + x.gold, 0) / lane.length) : null;
      return { h: `<div style="margin-bottom:10px">${done.slice(0, 6).reverse().map(c => { const r = PZ.stats.scrimResult(c); return `<span class="hb-res ${r}" title="${esc((c.m_adv || '') + ' ' + c.s_plazma + '-' + c.s_adv)}">${r === 'W' ? 'V' : r === 'L' ? 'D' : 'N'}</span>`; }).join('')}</div>
        <div class="hb-sub">Ce mois-ci : <b style="color:var(--text)">${m.length ? Math.round(w / m.length * 100) + ' %' : '—'}</b> (${w}/${m.length} séries)${lg != null ? ` · lane @15 <b style="color:${lg >= 0 ? '#4ade80' : '#f87171'}">${lg >= 0 ? '+' : ''}${lg} gold</b>` : ''}</div>` };
    } },
    week: { t: 'Planning de la semaine', async r() {
      const E = await events(); if (!E) return { h: empty('Pas d\'accès au Planning.') };
      const mon = +monday(new Date()), L = E.filter(e => e.t >= mon && e.t < mon + 7 * DAY);
      return { h: L.map(e => `<a class="hb-it" href="plazma-schedule.html"><b style="width:74px">${DAYS[(new Date(e.t).getDay() + 6) % 7]}</b>${esc(e.sl.start || '')} · ${esc(TYPES[e.sl.type] || 'Créneau')}${e.sl.note ? ' · ' + esc(e.sl.note) : ''}</a>`).join('') || empty('Semaine vide.') };
    } },
    lastcr: { t: 'Derniers comptes rendus', async r() {
      const C = await crs(); if (!C) return { h: empty('Pas d\'accès aux CR.') };
      const L = C.slice().sort((a, b) => String(b.m_date || '').localeCompare(String(a.m_date || ''))).slice(0, 4);
      return { h: L.map(c => { const r = PZ.stats.scrimResult(c);
        const mine = me() && String(c['rem_' + me()] || '').trim() ? '<span class="hb-tag" style="color:var(--accent)">remarques pour toi</span>' : `<span class="hb-tag">${c.m_date ? fmtD(c.m_date + 'T12:00') : '—'}</span>`;
        return `<a class="hb-it" href="plazma-scrim.html#${encodeURIComponent(c.id)}">${r ? `<span class="hb-res ${r}">${esc(c.s_plazma)}–${esc(c.s_adv)}</span>` : dot(O)}vs ${esc(c.m_adv || '?')}${mine}</a>`; }).join('') || empty('Aucun compte rendu.') };
    } },
    hist: { t: 'Historique récent', async r() {
      const S = await stats() || {}, L = [];
      Object.entries(S).forEach(([pid, s]) => { if (isPlayer() && pid !== me()) return;
        (s.matches || []).slice(0, 5).forEach(m => L.push({ ts: m.ts, w: m.win, t: pname(pid) + ' · SoloQ', s: m.k + '/' + m.d + '/' + m.a })); });
      const seen = new Set(); Object.values(S).forEach(s => (s.flex || []).slice(0, 5).forEach(f => { if (seen.has(f.gameId)) return; seen.add(f.gameId); L.push({ ts: f.ts, w: f.win, t: 'Flex à 5', s: '' }); }));
      L.sort((a, b) => (b.ts || 0) - (a.ts || 0));
      return { h: L.slice(0, 5).map(x => `<a class="hb-it" href="plazma-historique.html"><span class="hb-res ${x.w ? 'W' : 'L'}">${x.w ? 'V' : 'D'}</span>${esc(x.t)}<span class="hb-tag">${esc(x.s || fmtD(x.ts))}</span></a>`).join('') || empty('Rien pour l\'instant : ARCHI Link envoie les parties.') };
    } },
    objs: { t: () => isPlayer() ? 'Mes objectifs' : 'Objectifs de l\'équipe', async r() {
      const D = await dossiers(); if (!D) return { h: empty('Pas d\'accès aux dossiers.') };
      const L = []; Object.entries(D).forEach(([pid, d]) => (d.objectives || []).filter(o => (o.pct || 0) < 100).forEach(o => L.push({ pid, o })));
      return { h: L.slice(0, 5).map(({ pid, o }) => `<a class="hb-it" href="${isPlayer() ? 'plazma-moi.html' : 'plazma-dossier.html?id=' + encodeURIComponent(pid)}">${dot(o.dl && Date.parse(o.dl + 'T23:59') < Date.now() ? O : B)}${isPlayer() ? '' : '<b>' + esc(pname(pid)) + '</b>&nbsp;'}${esc(o.name)}<span class="hb-tag">${o.pct || 0} %</span></a>`).join('') || empty('Aucun objectif en cours.') };
    } },
    soloq: { t: 'SoloQ de l\'équipe', async r() {
      const S = await stats() || {}, L = PZ.ladder;
      const rows = ROSTER().map(p => ({ p, s: (S[p.id] || {}).solo })).filter(x => x.s && x.s.tier).sort((a, b) => (L.fromSolo(b.s) || 0) - (L.fromSolo(a.s) || 0));
      return { h: rows.map(x => `<a class="hb-it" href="plazma-dossier.html?id=${encodeURIComponent(x.p.id)}"><b>${esc(x.p.name)}</b><span class="hb-tag">${esc(L.label(L.fromSolo(x.s)))}</span></a>`).join('') || empty('Aucun rang synchronisé.') };
    } },
    ideas: { t: 'Idées reçues', staffOnly: true, async r() {
      if (!(A.isAdmin && A.isAdmin())) return { h: empty('Réservé aux admins.') };
      const s = await db.collection('plazma-ideas').orderBy('ts', 'desc').limit(4).get().catch(() => db.collection('plazma-ideas').limit(4).get());
      const L = []; s.forEach(d => L.push(d.data()));
      return { h: L.map(i => `<a class="hb-it" href="plazma-site-admin.html">${dot(B)}${esc(String(i.text || i.idea || '').slice(0, 60))}</a>`).join('') || empty('Aucune idée.') };
    } },
    season: { t: 'Saison', staffOnly: true, async r() {
      if (!A.can('dashboard')) return { h: empty('Pas d\'accès à la Saison.') };
      const d = await db.collection(PZ.COLLECTION).doc('dashboard').get(); const S = (d.exists && d.data()) || {};
      const off = (S.officials || []).filter(o => o.result), w = off.filter(o => o.result === 'W').length, l = off.filter(o => o.result === 'L').length;
      const order = { high: 0, medium: 1, low: 2 };
      const objs = (S.objectives || []).filter(o => o.status !== 'done').sort((a, b) => (order[a.priority || 'medium']) - (order[b.priority || 'medium'])).slice(0, 3);
      const days = S.nextEventDate ? Math.ceil((Date.parse(S.nextEventDate + 'T12:00') - Date.now()) / DAY) : null;
      let h = S.nextEvent ? `<div class="hb-it" style="display:block"><b>${esc(S.nextEvent)}</b>${days != null && days >= 0 ? ` <span class="hb-tag">J-${days}</span>` : ''}<div class="hb-sub">${S.nextEventDate ? fmtD(S.nextEventDate + 'T12:00') : ''}${S.goal ? ' · objectif ' + esc(S.goal) : ''}</div></div>` : '';
      h += `<div class="hb-it">Matchs officiels<span class="hb-tag">${off.length ? w + ' V – ' + l + ' D' : 'aucun'}</span></div>`;
      h += objs.map(o => `<a class="hb-it" href="plazma-dashboard.html">${dot(o.priority === 'high' ? R : o.priority === 'low' ? G : O)}${esc(o.name)}<span class="hb-tag">${o.pct || 0} %</span></a>`).join('');
      return { h: h + '<a class="hb-it" href="plazma-dashboard.html" style="color:var(--accent);border:0">Gérer la saison (objectifs, officiels, stats) →</a>' };
    } },
    tactics: { t: 'Tactiques récentes', async r() {
      const L = await tactics(); if (!L) return { h: empty('Pas d\'accès aux tactiques.') };
      return { h: L.map(t => `<a class="hb-it" href="plazma-tactique.html?id=${encodeURIComponent(t.id)}">${t.locked ? '🔒 ' : ''}${esc(t.name || 'Sans nom')}<span class="hb-tag">${esc((t.tags || []).slice(0, 2).join(' · ') || ((t.steps || []).length + ' étape(s)'))}</span></a>`).join('') || empty('Aucune tactique.') };
    } },
  };
  const DEF_STAFF = ['todo', 'events', 'form', 'season'];
  const DEF_PLAYER = ['next', 'todo', 'lastcr'];
  const title = k => { const t = BLOCKS[k].t; return typeof t === 'function' ? t() : t; };

  // ---- Disposition (par compte) ----
  let LAYOUT = null, EDIT = false;
  const LKEY = () => 'pz-home-' + ((A.user && A.user.uid) || 'anon');
  const valid = arr => (Array.isArray(arr) ? arr : []).filter(k => BLOCKS[k] && !(BLOCKS[k].staffOnly && isPlayer()));
  async function loadLayout() {
    let l = null; try { l = JSON.parse(localStorage.getItem(LKEY()) || 'null'); } catch (e) {}
    try { if (A.user) { const d = await db.collection('plazma-prefs').doc(A.user.uid).get(); if (d.exists && Array.isArray(d.data().home)) l = d.data().home; } } catch (e) {}
    LAYOUT = l ? valid(l) : (isPlayer() ? DEF_PLAYER : DEF_STAFF).slice();
  }
  function saveLayout() {
    try { localStorage.setItem(LKEY(), JSON.stringify(LAYOUT)); } catch (e) {}
    if (A.user) db.collection('plazma-prefs').doc(A.user.uid).set({ home: LAYOUT }, { merge: true }).catch(() => {});
  }

  // ---- Rendu ----
  function render() {
    const g = $('blocks'); g.classList.toggle('hb-edit', EDIT);
    g.innerHTML = LAYOUT.map((k, i) => `<div class="hb" data-k="${k}" draggable="${EDIT}"><h3><span>${esc(title(k))} <small data-n></small>${BLOCKS[k].sub ? ` <small>${BLOCKS[k].sub}</small>` : ''}</span>
      <span class="hb-ctl"><button type="button" data-mv="-1" title="Monter">↑</button><button type="button" data-mv="1" title="Descendre">↓</button><button type="button" data-rm title="Retirer">✕</button></span></h3>
      <div class="hb-body"><div class="hb-empty">Chargement…</div></div></div>`).join('') || '<div class="hb-empty">Aucun bloc : clique sur « Personnaliser » pour en ajouter.</div>';
    g.querySelectorAll('.hb').forEach(el => {
      const k = el.dataset.k;
      BLOCKS[k].r().then(o => { el.querySelector('.hb-body').innerHTML = o.h; if (o.n) el.querySelector('[data-n]').textContent = '· ' + o.n; })
        .catch(() => { el.querySelector('.hb-body').innerHTML = '<div class="hb-empty">Impossible de charger ce bloc.</div>'; });
      el.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { const i = LAYOUT.indexOf(k), j = i + +b.dataset.mv; if (j < 0 || j >= LAYOUT.length) return; [LAYOUT[i], LAYOUT[j]] = [LAYOUT[j], LAYOUT[i]]; saveLayout(); render(); });
      el.querySelector('[data-rm]').onclick = () => { LAYOUT = LAYOUT.filter(x => x !== k); saveLayout(); render(); };
      el.addEventListener('dragstart', e => { if (!EDIT) return; el.classList.add('dragging'); e.dataTransfer.setData('text/plain', k); });
      el.addEventListener('dragend', () => el.classList.remove('dragging'));
      el.addEventListener('dragover', e => { if (EDIT) e.preventDefault(); });
      el.addEventListener('drop', e => { e.preventDefault(); const from = e.dataTransfer.getData('text/plain'); if (!from || from === k) return;
        LAYOUT = LAYOUT.filter(x => x !== from); LAYOUT.splice(LAYOUT.indexOf(k), 0, from); saveLayout(); render(); });
    });
    const cat = $('blockCat'); cat.hidden = !EDIT;
    const avail = valid(Object.keys(BLOCKS)).filter(k => !LAYOUT.includes(k));
    cat.innerHTML = EDIT ? '<b style="margin-right:4px">Ajouter :</b>' + (avail.map(k => `<button type="button" data-add="${k}">+ ${esc(title(k))}</button>`).join('') || '<span class="hb-sub">Tous les blocs sont affichés.</span>') +
      ' <button type="button" data-reset style="border-style:solid">Disposition par défaut</button>' : '';
    cat.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { LAYOUT.push(b.dataset.add); saveLayout(); render(); });
    const rs = cat.querySelector('[data-reset]'); if (rs) rs.onclick = () => { LAYOUT = (isPlayer() ? DEF_PLAYER : DEF_STAFF).slice(); saveLayout(); render(); };
    $('homeEdit').textContent = EDIT ? '✓ Terminé' : '✎ Personnaliser';
    $('homeEdit').classList.toggle('btn-primary', EDIT);
  }
  $('blocks').addEventListener('click', e => { const b = e.target.closest('[data-prep]'); if (!b || EDIT) return; e.preventDefault(); e.stopPropagation(); PZ.prepScrim(b.dataset.prep); });
  $('homeEdit').onclick = () => { EDIT = !EDIT; render(); };
  A.ready.then(async () => {
    if (!A.user) { $('sec-home').hidden = true; return; }
    $('homeTitle').textContent = isPlayer() ? 'Mon accueil' : 'Tableau de bord';
    await loadLayout(); render();
    PZ.onRoster(() => { if (!EDIT) render(); });
  });
})();
