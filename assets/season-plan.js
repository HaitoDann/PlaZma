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
.ob-tools{display:inline-flex;gap:2px;flex:none}.ob-tools button{background:none;border:0;color:var(--muted);cursor:pointer;font-size:14px;min-width:28px;min-height:28px;border-radius:6px;padding:0}.ob-tools button:hover{color:var(--text);background:var(--surface-2)}
.ob-edit input{font-size:13px}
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
    let editGoal = false, pickChamp = '', editK = '';
    const S = () => { const s = Object.assign({}, opts.get() || {}); s.goal = s.goal || ''; s.items = (s.items || []).slice(); return s; };
    const put = s => { s.updatedAt = Date.now(); s.updatedBy = opts.author || ''; return opts.save(s); };
    const isDone = i => i.done || (i.type === 'champ' && champCount(i, opts.games && opts.games()).n >= i.target);
    const tools = i => `<span class="ob-tools"><button type="button" data-mv="${esc(i.k)}" data-d="-1" aria-label="Monter l'objectif" title="Monter">↑</button><button type="button" data-mv="${esc(i.k)}" data-d="1" aria-label="Descendre l'objectif" title="Descendre">↓</button><button type="button" data-ed="${esc(i.k)}" aria-label="Modifier l'objectif" title="Modifier">✎</button><button type="button" class="ob-x" data-del="${esc(i.k)}" aria-label="Supprimer l'objectif" title="Supprimer">×</button></span>`;
    const editHtml = i => `<form class="ob-it ob-edit" data-fe="${esc(i.k)}">${i.type === 'champ'
      ? `<span style="flex:1;font-size:13px">${esc((window.Champions && Champions.nameOf(i.champ)) || i.champ)} : <input name="n" type="number" min="1" max="500" value="${esc(i.target)}" aria-label="Nombre de games" style="width:80px"> games</span>`
      : `<input name="t" maxlength="140" value="${esc(i.t)}" aria-label="Texte de l'objectif" required style="flex:1">`}<button class="btn btn-primary btn-sm">OK</button><button type="button" class="btn btn-ghost btn-sm" data-ecancel>Annuler</button></form>`;
    const itemHtml = (i, ed) => ed && editK === i.k ? editHtml(i) : i.type === 'champ' ? champHtml(i, ed) : `<div class="ob-it${i.done ? ' done' : ''}"><label><input type="checkbox" data-tg="${esc(i.k)}"${i.done ? ' checked' : ''}${ed ? '' : ' disabled'}><span>${esc(i.t)}</span></label>
      ${i.by ? `<em>${esc(i.by)}</em>` : ''}${ed ? tools(i) : ''}</div>`;

    function champHtml(i, ed) {
      const games = opts.games && opts.games(), c = champCount(i, games), pct = Math.min(100, Math.round(c.n / i.target * 100)), ok = c.n >= i.target;
      const name = (window.Champions && Champions.nameOf(i.champ)) || i.champ, ic = window.Champions ? Champions.iconUrl(i.champ) : '';
      return `<div class="ob-it${ok ? ' done' : ''}">${ic ? `<img src="${esc(ic)}" alt="">` : ''}<div class="ob-t"><span>Apprendre ${esc(name)} : ${Math.min(c.n, i.target)} / ${esc(i.target)} games</span>
        <div class="ob-bar"><i style="width:${pct}%"></i></div>
        <small>${games ? (ok ? 'Objectif atteint ✓' : 'Compté automatiquement par ARCHI Link (SoloQ, flex, normales)') + (c.smurf ? ` · dont ${c.smurf} sur smurf` : '') : 'Lance ARCHI Link pour compter tes games automatiquement'}</small></div>
        ${i.by ? `<em>${esc(i.by)}</em>` : ''}${ed ? tools(i) : ''}</div>`;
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
      qa('[data-ed]').forEach(b => b.onclick = () => { editK = b.dataset.ed; render(); const f = el.querySelector('[data-fe] input'); if (f) { f.focus(); f.select && f.select(); } });
      qa('[data-ecancel]').forEach(b => b.onclick = () => { editK = ''; render(); });
      qa('[data-fe]').forEach(f => f.onsubmit = e => { e.preventDefault(); const i = s.items.find(x => x.k === f.dataset.fe); if (!i) return;
        if (i.type === 'champ') { i.target = Math.max(1, Math.min(500, +f.n.value || i.target)); i.t = i.target + ' games sur ' + ((window.Champions && Champions.nameOf(i.champ)) || i.champ); }
        else { const t = f.t.value.trim(); if (!t) return; i.t = t; }
        editK = ''; put(s); });
      // Monter / descendre : échange avec le voisin de la même liste (en cours ou atteints).
      qa('[data-mv]').forEach(b => b.onclick = () => { const list = s.items, idx = list.findIndex(x => x.k === b.dataset.mv); if (idx < 0) return;
        const grp = isDone(list[idx]), d = +b.dataset.d; let j = idx + d;
        while (j >= 0 && j < list.length && isDone(list[j]) !== grp) j += d;
        if (j < 0 || j >= list.length) return;
        const t = list[idx]; list[idx] = list[j]; list[j] = t; put(s); });
      qa('[data-del]').forEach(b => b.onclick = () => { if (confirm('Supprimer cet objectif ?')) { s.items = s.items.filter(x => x.k !== b.dataset.del); put(s); } });
    }
    render();
    return { render };
  }

  // ---- Export « Programme » : document A4 imprimable ----
  function exportProgram(ctx) {
    const s = Object.assign({ goal: '', items: [] }, ctx.season || {});
    const name = ctx.name || 'Joueur', base = location.href.replace(/[^/]*$/, '');
    const champs = ctx.champs || [], games = ctx.games || [];
    const train = (ctx.train || []).filter((x, i, a) => a.indexOf(x) === i);
    const C = window.Champions;
    const champName = id => (C && C.nameOf(id)) || id, champIc = id => (C && C.iconUrl(id)) || '';
    const fmt = ts => new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    const fin = i => i.done || (i.type === 'champ' && champCount(i, games).n >= i.target);
    const todo = s.items.filter(i => !fin(i)), done = s.items.filter(fin);
    // Splash art du champion principal : Data Dragon, puis Community Dragon en secours.
    const mainId = champs[0], mainC = mainId && C && (C.list || []).find(x => x.id === mainId);
    const splashes = mainId ? [`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${encodeURIComponent(mainId)}_0.jpg`]
      .concat(mainC && mainC.key ? [`https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/characters/${String(mainId).toLowerCase()}/skins/base/images/${String(mainId).toLowerCase()}_splash_centered_0.jpg`,
        `https://cdn.communitydragon.org/latest/champion/${mainC.key}/splash-art/centered`] : []) : [];
    // <img> avec liste d'URL de secours (la suivante est essayée si une image ne charge pas).
    const FB = "var a=(this.dataset.alt||'').split('|').filter(Boolean);if(a.length){this.dataset.alt=a.slice(1).join('|');this.src=a[0];}else{this.style.visibility='hidden';}";
    const imgOf = urls => urls.length ? `<img src="${esc(urls[0])}" alt="" data-alt="${esc(urls.slice(1).join('|'))}" onerror="${FB}">` : '';
    const icons = id => { const c = C && (C.list || []).find(x => x.id === id); const u = [];
      if (C && C.version) u.push(`https://ddragon.leagueoflegends.com/cdn/${C.version}/img/champion/${encodeURIComponent(id)}.png`);
      if (c && c.key) u.push(`https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/${c.key}.png`);
      const first = champIc(id); return first && u.indexOf(first) === -1 ? [first].concat(u) : u; };
    const row = (i, ok) => {
      if (i.type === 'champ') { const n = Math.min(champCount(i, games).n, i.target), pct = Math.round(n / i.target * 100), ic = icons(i.champ);
        return `<li class="it${ok ? ' ok' : ''}">${ic.length ? imgOf(ic) : '<span class="ck"></span>'}<div class="tx"><b>Apprendre ${esc(champName(i.champ))}</b><div class="bar"><i style="width:${pct}%"></i></div></div><span class="n">${n} / ${esc(i.target)} games</span></li>`; }
      return `<li class="it${ok ? ' ok' : ''}"><span class="ck">${ok ? '✓' : ''}</span><div class="tx">${esc(i.t)}</div></li>`;
    };
    const sec = (title, body, extra) => `<section><h2>${esc(title)}${extra ? `<span>${extra}</span>` : ''}</h2>${body}</section>`;
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Programme · ${esc(name)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap">
<style>
@page{size:A4;margin:16mm 16mm 14mm}*{box-sizing:border-box}
body{margin:0;font-family:Inter,system-ui,sans-serif;color:#0f172a;font-size:12.5px;line-height:1.5;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{max-width:178mm;margin:0 auto}
header{display:flex;justify-content:space-between;align-items:center;padding-bottom:14px;border-bottom:1px solid #e2e8f0}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;letter-spacing:.02em}.brand img{height:28px;width:auto;object-fit:contain}.brand small{display:block;font-weight:500;color:#64748b;font-size:11px;letter-spacing:0}
header .d{font-size:11px;color:#64748b;text-align:right}
.hero{padding:30px 0 24px}
.hero.sp{position:relative;margin:22px 0 24px;padding:0;height:62mm;border-radius:14px;overflow:hidden;background:#0b0f14}
.hero.sp img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 20%}
.hero.sp::after{content:'';position:absolute;inset:0;background:linear-gradient(0deg,rgba(11,15,20,.88) 0%,rgba(11,15,20,.35) 55%,rgba(11,15,20,0) 100%)}
.hero.sp .in{position:absolute;left:22px;right:22px;bottom:18px;z-index:1;color:#fff}
.hero.sp .k{color:#67e8f9}.hero.sp .r{color:#cbd5e1}.hero.sp .cn{position:absolute;right:22px;bottom:20px;z-index:1;font-size:11px;color:#cbd5e1}
.hero .k{font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#0891b2}
.hero h1{margin:6px 0 4px;font-size:38px;font-weight:800;letter-spacing:-.02em;line-height:1.05}
.hero .r{color:#64748b;font-size:13px}
.goal{border-radius:12px;background:#ecfeff;padding:16px 18px;margin-bottom:26px}
.goal small{display:block;font-size:10.5px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#0e7490;margin-bottom:4px}
.goal p{margin:0;font-size:16px;font-weight:600}
section{margin-bottom:24px;page-break-inside:avoid}
h2{display:flex;justify-content:space-between;align-items:baseline;margin:0 0 6px;padding-bottom:8px;border-bottom:1px solid #e2e8f0;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#475569}
h2 span{font-weight:500;letter-spacing:0;text-transform:none;color:#94a3b8}
ul{list-style:none;margin:0;padding:0}
.it{display:flex;align-items:center;gap:12px;padding:10px 2px;border-bottom:1px solid #f1f5f9;font-size:13px}
.ck{width:18px;height:18px;border:1.5px solid #94a3b8;border-radius:5px;flex:none;display:flex;align-items:center;justify-content:center;font-size:11px;color:#fff}
.it.ok .ck{background:#0891b2;border-color:#0891b2}.it.ok .tx{color:#94a3b8}
.it img{width:28px;height:28px;border-radius:7px;flex:none}
.tx{flex:1;min-width:0}.n{font-size:12px;color:#64748b;font-variant-numeric:tabular-nums}
.bar{height:5px;border-radius:3px;background:#e2e8f0;margin-top:6px;overflow:hidden}.bar i{display:block;height:5px;background:#0891b2}
.empty{color:#94a3b8;padding:10px 2px}
.champs{display:flex;flex-wrap:wrap;gap:12px;padding-top:8px}
.ch{display:flex;flex-direction:column;align-items:center;gap:5px;width:58px;font-size:10.5px;color:#475569;text-align:center}
.ch img{width:44px;height:44px;border-radius:10px}
.mood{display:flex;gap:6px;flex-wrap:wrap;padding-top:8px}
.mood span{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:58px;font-size:10px;color:#94a3b8}
.mood b{display:block;width:100%;text-align:center;padding:4px 6px;border-radius:6px;font-size:11px;font-weight:600;color:#0f172a}
footer{margin-top:30px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:10.5px;color:#94a3b8;display:flex;justify-content:space-between}
@media screen{body{background:#f1f5f9}.page{background:#fff;padding:16mm;margin:24px auto;border-radius:6px;box-shadow:0 10px 40px rgba(15,23,42,.08)}.bar-top{position:sticky;top:0;display:flex;justify-content:center;padding:12px;background:#0b0f14}.bar-top button{font:600 14px Inter,sans-serif;padding:10px 18px;border-radius:8px;border:0;background:#22d3ee;color:#0b0f14;cursor:pointer}}
@media print{.bar-top{display:none}}
</style></head><body>
<div class="bar-top"><button onclick="print()">Imprimer / Enregistrer en PDF</button></div>
<div class="page">
<header><div class="brand"><img src="${base}assets/logo-plazma.png" alt=""><div>ARCHI<small>PlaZma Esport</small></div></div><div class="d">Programme individuel<br>${fmt(Date.now())}</div></header>
${splashes.length
  ? `<div class="hero sp">${imgOf(splashes)}<div class="in"><div class="k">Programme</div><h1>${esc(name)}</h1><div class="r">${esc(ctx.role || '')}</div></div><div class="cn">${esc(champName(mainId))}</div></div>`
  : `<div class="hero"><div class="k">Programme</div><h1>${esc(name)}</h1><div class="r">${esc(ctx.role || '')}</div></div>`}
<div class="goal"><small>Objectif de la saison</small><p>${esc(s.goal || 'À définir avec le staff')}</p></div>
${sec('Mes objectifs', `<ul>${todo.map(i => row(i, false)).join('') || '<li class="empty">Aucun objectif en cours.</li>'}</ul>`, todo.length ? todo.length + ' en cours' : '')}
${done.length ? sec('Objectifs atteints', `<ul>${done.map(i => row(i, true)).join('')}</ul>`, String(done.length)) : ''}
${train.length ? sec('Champions à travailler', `<div class="champs">${train.map(id => `<div class="ch">${imgOf(icons(id))}${esc(champName(id))}</div>`).join('')}</div>`) : ''}
<footer><span>ARCHI · PlaZma Esport</span><span>${esc(name)}</span></footer>
</div></body></html>`;
    const w = window.open('', '_blank');
    if (!w) { if (window.PZ && PZ.toast) PZ.toast('Autorise les fenêtres pop-up pour exporter.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  }

  window.PZ_SEASON = { mount, exportProgram };
})();
