/* ==========================================================
   ARCHI — Objectifs du joueur (PZ_SEASON)
   Une seule zone : l'objectif de saison (une phrase) et une
   checklist d'objectifs. Stocké dans plazma-dossiers/<pid>.season
   { goal, items: [{ k, t, done, by, ts, doneAt }] } ; éditable par
   le joueur et par le staff (droit « perf »).
   ========================================================== */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const MAX = 30;
  // Objectif champion : nombre de games jouées depuis la création, tous comptes (ARCHI Link).
  const champKey = id => { const c = window.Champions && (Champions.list || []).find(x => x.id === id); return c ? String(c.key) : null; };
  function champCount(i, games) {
    const key = champKey(i.champ); if (!key) return { n: 0, smurf: 0 };
    const g = (games || []).filter(x => x && String(x.c) === key && x.t >= (i.ts || 0));
    return { n: g.length, smurf: g.filter(x => x.s).length };
  }

  let css = false;
  function injectCss() {
    if (css) return; css = true;
    const st = document.createElement('style');
    st.textContent = `
.ob{display:flex;flex-direction:column;gap:14px}
.ob-goal{display:flex;align-items:center;gap:10px;padding:14px 16px;border-radius:10px;background:var(--accent-soft,rgba(34,211,238,.12));border:1px solid var(--border)}
.ob-goal b{flex:1;font-size:16px}.ob-goal small{display:block;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--accent)}
.ob-goal input{flex:1;font-size:15px}
.ob-list{display:flex;flex-direction:column}
.ob-it{display:flex;align-items:center;gap:12px;padding:10px 4px;border-bottom:1px solid var(--border)}
.ob-it:last-child{border-bottom:0}
.ob-it label{flex:1;display:flex;align-items:center;gap:12px;cursor:pointer;min-height:28px}
.ob-it input[type=checkbox]{width:20px;height:20px;accent-color:var(--accent);flex:none;cursor:pointer}
.ob-it.done span{text-decoration:line-through;color:var(--muted)}
.ob-it em{font-style:normal;font-size:11.5px;color:var(--muted)}
.ob-x{background:none;border:0;color:var(--muted);cursor:pointer;font-size:18px;padding:0 6px;line-height:1}.ob-x:hover{color:#ef4444}
.ob-add{display:flex;gap:8px}.ob-add input{flex:1}
.ob-head{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px;color:var(--muted)}
.ob-empty{color:var(--muted);font-size:13px;padding:8px 4px}
.ob-it img{width:30px;height:30px;border-radius:7px;flex:none}
.ob-bar{height:6px;border-radius:4px;background:var(--surface-2);margin-top:5px;overflow:hidden}.ob-bar i{display:block;height:6px;background:var(--accent)}
.ob-it .ob-t{flex:1;min-width:0}.ob-it .ob-t>span{font-weight:600;font-size:13px}.ob-add [data-act=pick]{white-space:nowrap}.ob-it .ob-t small{display:block;color:var(--muted);font-size:12px}
.ob-done summary{cursor:pointer;font-size:13px;color:var(--muted);padding:6px 4px}`;
    document.head.appendChild(st);
  }

  /**
   * opts : { get: () => season, save: season => Promise, canEdit: bool, author: string, exportCtx?: () => ctx }
   */
  function mount(el, opts) {
    injectCss();
    let editGoal = false, pickChamp = '';
    const S = () => { const s = Object.assign({}, opts.get() || {}); s.goal = s.goal || ''; s.items = (s.items || []).slice(); return s; };
    const put = s => { s.updatedAt = Date.now(); s.updatedBy = opts.author || ''; return opts.save(s); };
    const isDone = i => i.done || (i.type === 'champ' && champCount(i, opts.games && opts.games()).n >= i.target);
    const itemHtml = (i, ed) => i.type === 'champ' ? champHtml(i, ed) : `<div class="ob-it${i.done ? ' done' : ''}"><label><input type="checkbox" data-tg="${esc(i.k)}"${i.done ? ' checked' : ''}${ed ? '' : ' disabled'}><span>${esc(i.t)}</span></label>
      ${i.by ? `<em>${esc(i.by)}</em>` : ''}${ed ? `<button type="button" class="ob-x" data-del="${esc(i.k)}" aria-label="Supprimer l'objectif">×</button>` : ''}</div>`;

    function champHtml(i, ed) {
      const games = opts.games && opts.games(), c = champCount(i, games), pct = Math.min(100, Math.round(c.n / i.target * 100)), ok = c.n >= i.target;
      const name = (window.Champions && Champions.nameOf(i.champ)) || i.champ, ic = window.Champions ? Champions.iconUrl(i.champ) : '';
      return `<div class="ob-it${ok ? ' done' : ''}">${ic ? `<img src="${esc(ic)}" alt="">` : ''}<div class="ob-t"><span>Apprendre ${esc(name)} : ${Math.min(c.n, i.target)} / ${esc(i.target)} games</span>
        <div class="ob-bar"><i style="width:${pct}%"></i></div>
        <small>${games ? (ok ? 'Objectif atteint ✓' : 'Compté automatiquement par ARCHI Link (SoloQ, flex, normales)') + (c.smurf ? ` · dont ${c.smurf} sur smurf` : '') : 'Lance ARCHI Link pour compter tes games automatiquement'}</small></div>
        ${i.by ? `<em>${esc(i.by)}</em>` : ''}${ed ? `<button type="button" class="ob-x" data-del="${esc(i.k)}" aria-label="Supprimer l'objectif">×</button>` : ''}</div>`;
    }
    function render() {
      const s = S(), ed = !!opts.canEdit;
      const todo = s.items.filter(i => !isDone(i)), done = s.items.filter(isDone);
      const goal = editGoal && ed
        ? `<form class="ob-goal" data-f="goal"><input name="goal" maxlength="160" value="${esc(s.goal)}" placeholder="Ex : devenir le shotcaller early de l'équipe" aria-label="Objectif de la saison" required><button class="btn btn-primary btn-sm">OK</button></form>`
        : `<div class="ob-goal"><b><small>Objectif de la saison</small>${s.goal ? esc(s.goal) : '<span style="color:var(--muted);font-weight:400">Pas encore défini</span>'}</b>${ed ? `<button type="button" class="btn btn-ghost btn-sm" data-act="goal">${s.goal ? 'Modifier' : 'Définir'}</button>` : ''}</div>`;
      el.innerHTML = `<div class="ob">${goal}
        <div class="ob-head"><span>${todo.length} en cours · ${done.length} atteint${done.length > 1 ? 's' : ''}</span>${opts.exportCtx ? '<button type="button" class="btn btn-ghost btn-sm" data-act="export">Exporter en PDF</button>' : ''}</div>
        <div class="ob-list">${todo.map(i => itemHtml(i, ed)).join('') || '<div class="ob-empty">Aucun objectif en cours.</div>'}</div>
        ${ed ? `<form class="ob-add" data-f="add"><input name="t" maxlength="140" placeholder="Nouvel objectif (ex : 8 CS/min sur mes 10 prochains scrims)" aria-label="Nouvel objectif" required><button class="btn btn-primary">Ajouter</button></form>
          <form class="ob-add" data-f="champ"><button type="button" class="btn btn-sm" data-act="pick">${pickChamp ? 'Champion : ' + esc((window.Champions && Champions.nameOf(pickChamp)) || pickChamp) : '+ Objectif champion'}</button>${pickChamp ? `<input name="n" type="number" min="1" max="500" value="20" aria-label="Nombre de games" style="flex:0 0 90px"><span style="align-self:center;font-size:13px;color:var(--muted)">games à jouer</span><button class="btn btn-primary btn-sm">Ajouter</button>` : '<span style="align-self:center;font-size:12.5px;color:var(--muted)">Ex : 20 games sur Ahri pour l\'apprendre (SoloQ, flex et normales comptées par ARCHI Link, smurfs inclus)</span>'}</form>` : ''}
        ${done.length ? `<details class="ob-done"><summary>Objectifs atteints (${done.length})</summary><div class="ob-list">${done.map(i => itemHtml(i, ed)).join('')}</div></details>` : ''}
      </div>`;
      const q = sel => el.querySelector(sel), qa = sel => el.querySelectorAll(sel);
      const ex = q('[data-act=export]'); if (ex) ex.onclick = () => exportProgram(Object.assign({ season: S() }, opts.exportCtx()));
      if (!ed) return;
      const g = q('[data-act=goal]'); if (g) g.onclick = () => { editGoal = true; render(); const i = q('[name=goal]'); if (i) i.focus(); };
      const fg = q('[data-f=goal]'); if (fg) fg.onsubmit = e => { e.preventDefault(); editGoal = false; s.goal = fg.goal.value.trim(); put(s); };
      const fa = q('[data-f=add]'); if (fa) fa.onsubmit = e => { e.preventDefault(); const t = fa.t.value.trim(); if (!t) return;
        if (s.items.length >= MAX) { if (window.PZ && PZ.toast) PZ.toast(MAX + ' objectifs maximum : supprime les anciens.'); return; }
        s.items.push({ k: uid(), t, done: false, by: opts.author || '', ts: Date.now() }); put(s); };
      const pk = q('[data-act=pick]'); if (pk) pk.onclick = () => { if (window.Champions) Champions.open(id => { pickChamp = id; render(); }); };
      const fc = q('[data-f=champ]'); if (fc) fc.onsubmit = e => { e.preventDefault(); if (!pickChamp) return; const n = Math.max(1, Math.min(500, +fc.n.value || 20));
        if (s.items.length >= MAX) { if (window.PZ && PZ.toast) PZ.toast(MAX + ' objectifs maximum : supprime les anciens.'); return; }
        s.items.push({ k: uid(), type: 'champ', champ: pickChamp, target: n, t: n + ' games sur ' + ((window.Champions && Champions.nameOf(pickChamp)) || pickChamp), done: false, by: opts.author || '', ts: Date.now() });
        pickChamp = ''; put(s); };
      qa('[data-tg]').forEach(b => b.onchange = () => { const i = s.items.find(x => x.k === b.dataset.tg); i.done = b.checked; i.doneAt = b.checked ? Date.now() : null;
        if (b.checked && window.PZ && PZ.toast) PZ.toast('Objectif atteint, bravo !'); put(s); });
      qa('[data-del]').forEach(b => b.onclick = () => { if (confirm('Supprimer cet objectif ?')) { s.items = s.items.filter(x => x.k !== b.dataset.del); put(s); } });
    }
    render();
    return { render };
  }

  // ---- Export « Programme » : document A4 imprimable ----
  function exportProgram(ctx) {
    const s = Object.assign({ goal: '', items: [] }, ctx.season || {});
    const name = ctx.name || 'Joueur', base = location.href.replace(/[^/]*$/, '');
    const champs = ctx.champs || [];
    const champName = id => (window.Champions && Champions.nameOf(id)) || id;
    const splash = champs[0] ? `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${encodeURIComponent(champs[0])}_0.jpg` : '';
    const band = (title, color) => `<div class="band" style="background:${color}">${esc(title)}</div>`;
    const fmt = ts => new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    const games = ctx.games || [];
    const label = i => i.type === 'champ' ? `${esc(i.t)} <i style="color:#64748b">(${Math.min(champCount(i, games).n, i.target)} / ${esc(i.target)})</i>` : esc(i.t);
    const fin = i => i.done || (i.type === 'champ' && champCount(i, games).n >= i.target);
    const todo = s.items.filter(i => !fin(i)), done = s.items.filter(fin);
    const moods = (ctx.checkins || []).filter(c => c.mood).slice(-8);
    const MZ = (window.PZ_MOOD && PZ_MOOD.ZONES) || {};
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Programme ${esc(name)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Poppins:ital,wght@0,400;0,600;0,700;1,400&display=swap">
<style>
@page{size:A4;margin:12mm}*{box-sizing:border-box}
body{margin:0;font-family:Poppins,sans-serif;color:#111;font-size:12.5px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{max-width:186mm;margin:0 auto}
.hero{display:grid;grid-template-columns:46% minmax(0,1fr);overflow:hidden;min-height:62mm;background:#eef2f6;margin-bottom:8mm}
.hero .art{background:#0b0f14 center/cover no-repeat;position:relative;display:flex;align-items:center;justify-content:center}
.hero .art img{width:${splash ? 40 : 110}px;height:auto;${splash ? 'position:absolute;left:12px;top:12px' : ''}}
.hero h1{font-family:Anton,'Arial Narrow',Impact,sans-serif;font-weight:400;font-size:44px;line-height:.95;letter-spacing:.04em;margin:0;color:#0e7fa0;text-transform:uppercase;align-self:center;padding:10px 18px;word-break:break-word}
.hero h1 b{font-weight:400;white-space:nowrap}.hero h1 span{display:block;color:#111}
table.id{width:100%;border-collapse:collapse;margin-bottom:4mm}
table.id th{background:#0891b2;color:#fff;text-align:left;font-weight:600;letter-spacing:.06em;padding:12px 14px}
table.id td{padding:12px 14px;border-bottom:1px solid #67b8cc}
h3{font-size:13px;margin:12px 14px 4px}
.txt{margin:0 14px 6mm;line-height:1.6;font-size:15px}
.band{color:#fff;font-weight:700;letter-spacing:.08em;padding:12px 14px;margin-top:6mm;page-break-after:avoid}
.row{display:flex;align-items:center;gap:12px;padding:10px 14px;border-bottom:1px solid #eef2f6;page-break-inside:avoid;font-size:13.5px}
.box{width:16px;height:16px;border:2px solid #0891b2;border-radius:4px;flex:none;display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px}
.row.ok .box{background:#22c55e;border-color:#22c55e}.row.ok span{color:#64748b;text-decoration:line-through}
.champs{display:flex;flex-wrap:wrap;gap:8px;padding:10px 14px}.champs span{padding:5px 12px;border-radius:20px;background:#eef2ff;color:#3730a3;font-weight:600;font-size:12px}
.mood{display:flex;gap:6px;flex-wrap:wrap;padding:10px 14px}.mood span{font-size:11px;padding:4px 9px;border-radius:6px;font-weight:600}
.foot{margin-top:10mm;font-size:10.5px;color:#64748b;text-align:center}
@media screen{body{background:#cbd5e1}.page{background:#fff;padding:12mm;margin:20px auto;box-shadow:0 4px 30px #0003}.bar{position:sticky;top:0;text-align:center;padding:10px;background:#0b0f14}.bar button{font:600 14px Poppins,sans-serif;padding:10px 18px;border-radius:8px;border:0;background:#22d3ee;cursor:pointer}}
@media print{.bar{display:none}}
</style></head><body>
<div class="bar"><button onclick="print()">Imprimer / Enregistrer en PDF</button></div>
<div class="page">
<div class="hero"><div class="art" style="${splash ? `background-image:url('${splash}')` : ''}"><img src="${base}assets/logo-plazma.png" alt=""></div><h1><b>Programme</b><span>${esc(name)}</span></h1></div>
<table class="id"><tr><th>Joueur</th><th>Poste</th></tr><tr><td>${esc(name)}</td><td>${esc(ctx.role || '—')}</td></tr></table>
<h3>Objectif de la saison :</h3><p class="txt">${esc(s.goal || 'À définir avec le staff.')}</p>
${band('Mes objectifs', '#0891b2')}
${todo.map(i => `<div class="row"><span class="box"></span><span>${label(i)}</span></div>`).join('') || '<div class="row"><span>Aucun objectif en cours.</span></div>'}
${done.length ? band('Objectifs atteints', '#22c55e') + done.map(i => `<div class="row ok"><span class="box">✓</span><span>${label(i)}</span></div>`).join('') : ''}
${champs.length ? band('Mes champions', '#4f6bff') + '<div class="champs">' + champs.map(id => `<span>${esc(champName(id))}</span>`).join('') + '</div>' : ''}
${moods.length ? band('Humeur des dernières semaines', '#f97316') + '<div class="mood">' + moods.map(c => { const z = MZ[c.mood.z] || { bg: '#eee', c: '#999' };
  return `<span style="background:${z.bg};border-bottom:3px solid ${z.c}">S${esc(String(c.w).split('-W')[1])} · ${esc(c.mood.word)}</span>`; }).join('') + '</div>' : ''}
<div class="foot">PlaZma Esport · ARCHI · édité le ${fmt(Date.now())}</div>
</div></body></html>`;
    const w = window.open('', '_blank');
    if (!w) { if (window.PZ && PZ.toast) PZ.toast('Autorise les fenêtres pop-up pour exporter.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  }

  window.PZ_SEASON = { mount, exportProgram };
})();
