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

  window.PZ_SEASON = { mount, ASPECTS };
})();
