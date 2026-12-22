/* ==========================================================
   ARCHI — Fiche de saison individuelle (PZ_SEASON)
   Objectif de saison, champions à bosser, aspects du jeu
   (niveau actuel → cible, plan de travail) et points d'étape.
   Stockée dans plazma-dossiers/<pid>.season ; éditable par le
   joueur lui-même et par le staff (droit « perf »).
   ========================================================== */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const ASPECTS = [
    ['lane', 'Phase de lane / trading'], ['cs', 'Farm & CS'], ['wave', 'Gestion des vagues'],
    ['vision', 'Vision & contrôle'], ['macro', 'Macro & rotations'], ['obj', 'Setup des objectifs'],
    ['tf', 'Teamfight & placement'], ['com', 'Communication'], ['mental', 'Mental & tilt'], ['champ', 'Mécaniques champion']
  ];
  const CH_STATUS = { learn: ['À apprendre', '#60a5fa'], improve: ['À perfectionner', '#fbbf24'], master: ['Maîtrisé', '#22c55e'] };
  const LVL = ['', 'Faible', 'Moyen', 'Correct', 'Bon', 'Excellent'];

  let css = false;
  function injectCss() {
    if (css) return; css = true;
    const st = document.createElement('style');
    st.textContent = `
.ss{display:flex;flex-direction:column;gap:18px}
.ss h3{margin:0 0 8px;font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
.ss-goal{padding:14px 16px;border:1px solid var(--border);border-left:3px solid var(--accent);border-radius:10px;background:var(--surface-2)}
.ss-goal b{display:block;font-size:16px;margin-bottom:4px}.ss-goal small{color:var(--muted)}
.ss-prog{display:flex;gap:10px;flex-wrap:wrap}.ss-prog div{flex:1;min-width:110px;padding:10px 12px;border:1px solid var(--border);border-radius:10px}
.ss-prog b{display:block;font-size:20px}.ss-prog small{color:var(--muted)}
.ss-ch{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px}
.ss-c{display:flex;gap:10px;align-items:flex-start;padding:10px;border:1px solid var(--border);border-radius:10px}
.ss-c img{width:40px;height:40px;border-radius:8px}.ss-c .t{flex:1;min-width:0}
.ss-c .t b{display:block}.ss-c .t small{color:var(--muted);display:block;word-break:break-word}
.ss-tag{display:inline-block;font-size:11px;font-weight:600;padding:2px 8px;border-radius:20px;margin-top:3px;cursor:default}
.ss-a{padding:10px 12px;border:1px solid var(--border);border-radius:10px;display:flex;flex-direction:column;gap:6px}
.ss-a .hd{display:flex;justify-content:space-between;gap:8px;align-items:center}
.ss-bar{position:relative;height:8px;border-radius:6px;background:var(--surface-2)}
.ss-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:6px;background:var(--accent)}
.ss-bar u{position:absolute;top:-3px;width:3px;height:14px;background:var(--text);border-radius:2px}
.ss-a small{color:var(--muted)}
.ss-dots{display:inline-flex;gap:3px}.ss-dots button{width:22px;height:22px;border-radius:6px;border:1px solid var(--border);background:none;color:var(--muted);font-size:11px;cursor:pointer;padding:0}
.ss-dots button.on{background:var(--accent);color:#fff;border-color:var(--accent)}.ss-dots button.tg{outline:2px solid var(--text);outline-offset:1px}
.ss-rv{border-left:2px solid var(--border);padding:2px 0 2px 12px;margin:0 0 10px}.ss-rv small{color:var(--muted)}
.ss-f{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.ss-f input,.ss-f select,.ss-f textarea{flex:1;min-width:140px}
.ss-x{background:none;border:0;color:var(--muted);cursor:pointer;font-size:15px;padding:0 2px}.ss-x:hover{color:#ef4444}
.ss-empty{color:var(--muted);font-size:13px;padding:6px 0}`;
    document.head.appendChild(st);
  }

  /**
   * Monte la fiche dans `el`.
   * opts : { get: () => season, save: patch(season) => Promise, canEdit: bool, author: string }
   * Renvoie { render } à rappeler quand les données changent.
   */
  function mount(el, opts) {
    injectCss();
    let editGoal = false;
    const S = () => Object.assign({ goal: '', why: '', rank: '', champs: [], aspects: [], reviews: [] }, opts.get() || {});
    const put = s => { s.updatedAt = Date.now(); s.updatedBy = opts.author || ''; return opts.save(s); };
    const champImg = id => window.Champions ? `<img src="${esc(Champions.iconUrl(id))}" alt="" onerror="Champions.imgFallback&&Champions.imgFallback(this,'${esc(id)}')">` : '';
    const champName = id => (window.Champions && Champions.nameOf(id)) || id;

    function render() {
      const s = S(), ed = !!opts.canEdit;
      const aDone = s.aspects.filter(a => a.now >= a.target).length;
      const cDone = s.champs.filter(c => c.status === 'master').length;
      const goal = editGoal && ed
        ? `<form class="ss-f" data-f="goal" style="flex-direction:column">
            <input name="goal" maxlength="160" placeholder="Objectif de la saison (ex : devenir le shotcaller early de l'équipe)" value="${esc(s.goal)}" required>
            <input name="rank" maxlength="40" placeholder="Objectif SoloQ (ex : Master 200 LP)" value="${esc(s.rank)}">
            <textarea name="why" rows="2" maxlength="500" placeholder="Pourquoi / comment on le mesure">${esc(s.why)}</textarea>
            <div style="display:flex;gap:8px"><button class="btn btn-primary btn-sm">Enregistrer</button><button type="button" class="btn btn-ghost btn-sm" data-act="cancel">Annuler</button></div></form>`
        : s.goal
          ? `<div class="ss-goal"><b>🎯 ${esc(s.goal)}</b>${s.rank ? `<div>SoloQ visé : <b style="display:inline;font-size:inherit">${esc(s.rank)}</b></div>` : ''}${s.why ? `<small>${esc(s.why)}</small>` : ''}
              ${ed ? `<div style="margin-top:6px"><button class="btn btn-ghost btn-sm" data-act="goal">Modifier</button></div>` : ''}</div>`
          : `<div class="ss-empty">Aucun objectif de saison défini.${ed ? ' <button class="btn btn-primary btn-sm" data-act="goal">Définir l\'objectif</button>' : ''}</div>`;

      const champs = s.champs.map(c => {
        const st = CH_STATUS[c.status] || CH_STATUS.learn;
        return `<div class="ss-c">${champImg(c.id)}<div class="t"><b>${esc(champName(c.id))}</b>
          <span class="ss-tag" style="background:${st[1]}22;color:${st[1]}"${ed ? ` data-cst="${esc(c.k)}" style="cursor:pointer" title="Changer le statut"` : ''}>${st[0]}</span>
          ${c.note ? `<small>${esc(c.note)}</small>` : ''}</div>${ed ? `<button class="ss-x" data-cdel="${esc(c.k)}" title="Retirer">×</button>` : ''}</div>`;
      }).join('') || '<div class="ss-empty">Aucun champion ciblé.</div>';

      const dots = (a, field) => `<span class="ss-dots">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-lv="${esc(a.k)}" data-fd="${field}" data-n="${n}" class="${n <= a[field] ? 'on' : ''}${field === 'now' && n === a.target ? ' tg' : ''}" title="${LVL[n]}">${n}</button>`).join('')}</span>`;
      const aspects = s.aspects.map(a => `<div class="ss-a"><div class="hd"><b>${esc(a.label)}</b>
          <span style="display:flex;gap:6px;align-items:center"><small>${LVL[a.now] || '—'} → ${LVL[a.target] || '—'}</small>${a.now >= a.target ? '✅' : ''}${ed ? `<button class="ss-x" data-adel="${esc(a.k)}" title="Retirer">×</button>` : ''}</span></div>
          <div class="ss-bar"><i style="width:${(a.now / 5) * 100}%"></i><u style="left:calc(${(a.target / 5) * 100}% - 2px)"></u></div>
          ${ed ? `<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center"><small>Actuel</small>${dots(a, 'now')}<small>Cible</small>${dots(a, 'target')}</div>` : ''}
          ${a.plan ? `<small>📋 ${esc(a.plan)}</small>` : ''}</div>`).join('') || '<div class="ss-empty">Aucun aspect de jeu ciblé.</div>';

      const used = s.aspects.map(a => a.key);
      const reviews = s.reviews.slice().sort((a, b) => b.ts - a.ts).map(r => `<div class="ss-rv"><small>${new Date(r.ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })} · ${esc(r.author || '')}</small>
          <div>${esc(r.text)}</div>${ed ? `<button class="ss-x" data-rdel="${esc(r.k)}" title="Supprimer" style="font-size:12px">Supprimer</button>` : ''}</div>`).join('') || '<div class="ss-empty">Aucun point d\'étape pour l\'instant.</div>';

      el.innerHTML = `<div class="ss">
        ${opts.exportCtx ? '<div style="display:flex;justify-content:flex-end;margin-bottom:-8px"><button type="button" class="btn btn-sm" data-act="export">Exporter le programme (PDF)</button></div>' : ''}
        <div><h3>Objectif de saison</h3>${goal}</div>
        <div class="ss-prog"><div><b>${aDone} / ${s.aspects.length}</b><small>aspects à la cible</small></div><div><b>${cDone} / ${s.champs.length}</b><small>champions maîtrisés</small></div><div><b>${s.reviews.length}</b><small>points d'étape</small></div></div>
        <div><h3>Champions à bosser</h3><div class="ss-ch">${champs}</div>
          ${ed ? `<form class="ss-f" data-f="champ"><button type="button" class="btn btn-sm" data-act="pick">+ Choisir un champion</button><input name="note" maxlength="140" placeholder="Pourquoi / quoi travailler dessus (facultatif)"><select name="status">${Object.entries(CH_STATUS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></form>` : ''}</div>
        <div><h3>Aspects du jeu</h3><div style="display:flex;flex-direction:column;gap:8px">${aspects}</div>
          ${ed ? `<form class="ss-f" data-f="aspect"><select name="key">${ASPECTS.filter(([k]) => used.indexOf(k) === -1).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}<option value="custom">Autre…</option></select>
            <input name="custom" maxlength="60" placeholder="Intitulé (si « Autre »)"><input name="plan" maxlength="200" placeholder="Plan de travail (ex : 2 VOD review / semaine sur les resets)"><button class="btn btn-primary btn-sm">Ajouter</button></form>` : ''}</div>
        <div><h3>Points d'étape</h3>${reviews}
          ${ed ? `<form class="ss-f" data-f="review"><textarea name="text" rows="2" maxlength="1000" placeholder="Bilan joueur / staff : ce qui a progressé, ce qui reste à faire…" required></textarea><button class="btn btn-primary btn-sm">Ajouter un point</button></form>` : ''}</div>
      </div>`;
      const ex = el.querySelector('[data-act=export]'); if (ex) ex.onclick = () => exportProgram(Object.assign({ season: S() }, opts.exportCtx()));
      if (ed) bind(s);
    }

    function bind(s) {
      const q = sel => el.querySelector(sel), qa = sel => el.querySelectorAll(sel);
      qa('[data-act=goal]').forEach(b => b.onclick = () => { editGoal = true; render(); });
      const cancel = q('[data-act=cancel]'); if (cancel) cancel.onclick = () => { editGoal = false; render(); };
      const fg = q('[data-f=goal]'); if (fg) fg.onsubmit = e => { e.preventDefault(); const f = new FormData(fg);
        editGoal = false; put(Object.assign(s, { goal: f.get('goal').trim(), rank: f.get('rank').trim(), why: f.get('why').trim() })); };
      const pick = q('[data-act=pick]'); if (pick) pick.onclick = () => {
        if (!window.Champions) return;
        Champions.open(id => { const f = new FormData(q('[data-f=champ]'));
          if (s.champs.some(c => c.id === id)) { if (window.PZ) PZ.toast('Déjà dans la liste'); return; }
          if (s.champs.length >= 12) { if (window.PZ) PZ.toast('12 champions maximum'); return; }
          s.champs.push({ k: uid(), id, status: f.get('status'), note: f.get('note').trim() }); put(s); });
      };
      qa('[data-cst]').forEach(b => b.onclick = () => { const c = s.champs.find(x => x.k === b.dataset.cst); const ks = Object.keys(CH_STATUS);
        c.status = ks[(ks.indexOf(c.status) + 1) % ks.length]; put(s); });
      qa('[data-cdel]').forEach(b => b.onclick = () => { s.champs = s.champs.filter(x => x.k !== b.dataset.cdel); put(s); });
      const fa = q('[data-f=aspect]'); if (fa) fa.onsubmit = e => { e.preventDefault(); const f = new FormData(fa); const key = f.get('key');
        const label = key === 'custom' ? f.get('custom').trim() : (ASPECTS.find(a => a[0] === key) || [])[1];
        if (!label) { if (window.PZ) PZ.toast('Donne un intitulé'); return; }
        if (s.aspects.length >= 12) { if (window.PZ) PZ.toast('12 aspects maximum'); return; }
        s.aspects.push({ k: uid(), key, label, now: 2, target: 4, plan: f.get('plan').trim() }); put(s); };
      qa('[data-lv]').forEach(b => b.onclick = () => { const a = s.aspects.find(x => x.k === b.dataset.lv); a[b.dataset.fd] = +b.dataset.n; put(s); });
      qa('[data-adel]').forEach(b => b.onclick = () => { if (confirm('Retirer cet aspect ?')) { s.aspects = s.aspects.filter(x => x.k !== b.dataset.adel); put(s); } });
      const fr = q('[data-f=review]'); if (fr) fr.onsubmit = e => { e.preventDefault(); const t = new FormData(fr).get('text').trim(); if (!t) return;
        s.reviews.push({ k: uid(), ts: Date.now(), author: opts.author || '', text: t }); if (s.reviews.length > 50) s.reviews.shift(); put(s); };
      qa('[data-rdel]').forEach(b => b.onclick = () => { if (confirm('Supprimer ce point d\'étape ?')) { s.reviews = s.reviews.filter(x => x.k !== b.dataset.rdel); put(s); } });
    }

    render();
    return { render };
  }


  // ---- Export « Programme » : document imprimable façon fiche de programme ----
  function exportProgram(ctx) {
    const s = Object.assign({ goal: '', why: '', rank: '', champs: [], aspects: [], reviews: [] }, ctx.season || {});
    const name = ctx.name || 'Joueur', base = location.href.replace(/[^/]*$/, '');
    const champName = id => (window.Champions && Champions.nameOf(id)) || id;
    const main = (s.champs.find(c => c.status === 'master') || s.champs[0] || {}).id;
    const splash = main ? `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${encodeURIComponent(main)}_0.jpg` : '';
    const dots = (n, t) => [1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'f' : ''}${i === t ? ' t' : ''}"></i>`).join('');
    const band = (title, color) => `<div class="band" style="background:${color}">${esc(title)}</div>`;
    const notes = (ctx.notes || []).slice().sort((a, b) => b.ts - a.ts).slice(0, 2);
    const reviews = s.reviews.slice().sort((a, b) => b.ts - a.ts).slice(0, 3);
    const fmt = ts => new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    const moods = (ctx.checkins || []).filter(c => c.mood).slice(-8);
    const MZ = (window.PZ_MOOD && PZ_MOOD.ZONES) || {};
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Programme ${esc(name)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Poppins:ital,wght@0,400;0,600;0,700;1,400&display=swap">
<style>
@page{size:A4;margin:12mm}*{box-sizing:border-box}
body{margin:0;font-family:Poppins,sans-serif;color:#111;font-size:12.5px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{max-width:186mm;margin:0 auto}
.hero{display:grid;grid-template-columns:46% minmax(0,1fr);overflow:hidden;min-height:62mm;background:#eef2f6;margin-bottom:8mm}
.hero .art{background:#0b0f14 center/cover no-repeat;position:relative}
.hero .art{display:flex;align-items:center;justify-content:center}.hero .art img{width:${splash ? 40 : 110}px;height:auto;${splash ? 'position:absolute;left:12px;top:12px' : ''}}
.hero h1{font-family:Anton,'Arial Narrow',Impact,sans-serif;font-weight:400;font-size:44px;line-height:.95;letter-spacing:.04em;margin:0;color:#0e7fa0;text-transform:uppercase;align-self:center;padding:10px 18px;word-break:break-word}
.hero h1 b{font-weight:400;white-space:nowrap}.hero h1 span{display:block;color:#111}
table.id{width:100%;border-collapse:collapse;margin-bottom:4mm}
table.id th{background:#0891b2;color:#fff;text-align:left;font-weight:600;letter-spacing:.06em;padding:12px 14px}
table.id td{padding:12px 14px;border-bottom:1px solid #67b8cc}
h3{font-size:13px;margin:12px 14px 4px}
.txt{margin:0 14px 6mm;line-height:1.6}
.band{color:#fff;font-weight:700;letter-spacing:.08em;padding:12px 14px;margin-top:6mm;page-break-after:avoid}
.sub{font-weight:700;padding:10px 14px;border-bottom:1px solid #cbd5e1}
.row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:9px 14px;border-bottom:1px solid #eef2f6;page-break-inside:avoid}
.row small{display:block;color:#475569;font-style:italic;margin-top:2px}
.dots{display:flex;gap:3px;flex:none}.dots i{width:14px;height:14px;border-radius:50%;border:2px solid #0891b2}
.dots i.f{background:#0891b2}.dots i.t{outline:2px solid #f97316;outline-offset:1px}
.tag{font-size:11px;font-weight:700;padding:3px 10px;border-radius:20px;flex:none}
.q{margin:8px 14px;padding:10px 14px;border-left:3px solid #0891b2;background:#f1f5f9;page-break-inside:avoid}
.q small{color:#475569}
.mood{display:flex;gap:6px;flex-wrap:wrap;padding:10px 14px}.mood span{font-size:11px;padding:4px 9px;border-radius:6px;font-weight:600}
.foot{margin-top:10mm;font-size:10.5px;color:#64748b;text-align:center}
.legend{font-size:11px;color:#475569;padding:6px 14px}
@media screen{body{background:#cbd5e1}.page{background:#fff;padding:12mm;margin:20px auto;box-shadow:0 4px 30px #0003}.bar{position:sticky;top:0;text-align:center;padding:10px;background:#0b0f14}.bar button{font:600 14px Poppins,sans-serif;padding:10px 18px;border-radius:8px;border:0;background:#22d3ee;cursor:pointer}}
@media print{.bar{display:none}}
</style></head><body>
<div class="bar"><button onclick="print()">Imprimer / Enregistrer en PDF</button></div>
<div class="page">
<div class="hero"><div class="art" style="${splash ? `background-image:url('${splash}')` : ''}"><img src="${base}assets/logo-plazma.png" alt=""></div><h1><b>Programme</b><span>${esc(name)}</span></h1></div>
<table class="id"><tr><th>Joueur</th><th>${s.rank ? 'Objectif SoloQ' : 'Poste'}</th></tr><tr><td>${esc(name)}${ctx.role ? ' · ' + esc(ctx.role) : ''}</td><td>${esc(s.rank || ctx.role || '—')}</td></tr></table>
<h3>Objectif de la saison :</h3><p class="txt">${esc(s.goal || 'À définir avec le staff.')}${s.why ? '<br><i>' + esc(s.why) + '</i>' : ''}</p>
${s.aspects.length ? band('Axes de travail', '#0891b2') + `<div class="legend">● niveau actuel · cercle orange = niveau visé (sur 5)</div>` + s.aspects.map(a => `<div class="row"><div><b>${esc(a.label)}</b>${a.plan ? `<small>${esc(a.plan)}</small>` : ''}</div><div class="dots">${dots(a.now, a.target)}</div></div>`).join('') : ''}
${s.champs.length ? band('Champions à bosser', '#4f6bff') + s.champs.map(c => { const st = CH_STATUS[c.status] || CH_STATUS.learn;
  return `<div class="row"><div><b>${esc(champName(c.id))}</b>${c.note ? `<small>${esc(c.note)}</small>` : ''}</div><span class="tag" style="background:${st[1]}22;color:${st[1]}">${st[0]}</span></div>`; }).join('') : ''}
${notes.length || reviews.length || moods.length ? band('Mot du coach & bilan', '#f97316') : ''}
${notes.map(n => `<div class="q"><small>${esc(n.author || 'Staff')} · ${fmt(n.ts)}</small><div>${esc(n.text)}</div></div>`).join('')}
${reviews.length ? '<div class="sub">Points d\'étape</div>' + reviews.map(r => `<div class="q"><small>${esc(r.author || '')} · ${fmt(r.ts)}</small><div>${esc(r.text)}</div></div>`).join('') : ''}
${moods.length ? '<div class="sub">Humeur des dernières semaines</div><div class="mood">' + moods.map(c => { const z = MZ[c.mood.z] || { bg: '#eee', c: '#999' };
  return `<span style="background:${z.bg};border-bottom:3px solid ${z.c}">S${esc(String(c.w).split('-W')[1])} · ${esc(c.mood.word)}</span>`; }).join('') + '</div>' : ''}
<div class="foot">PlaZma Esport · ARCHI · édité le ${fmt(Date.now())}</div>
</div></body></html>`;
    const w = window.open('', '_blank');
    if (!w) { if (window.PZ && PZ.toast) PZ.toast('Autorise les fenêtres pop-up pour exporter.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  }

  window.PZ_SEASON = { mount, ASPECTS, exportProgram };
})();
