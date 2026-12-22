/* ==========================================================
   ARCHI — Mood meter (PZ_MOOD)
   Check-in hebdo en 2 taps : une grille énergie × humeur
   (4 zones de couleur, 16 mots). Stocké dans checkins[] :
   { w, ts, mood: { word, en, pl, z }, nrg, note }
   en = énergie 1-5, pl = humeur (agréable) 1-5, z = zone.
   `nrg` est recopié pour les anciens signaux (« fatigue »).
   ========================================================== */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EN = [5, 4, 2, 1], PL = [1, 2, 4, 5];
  const WORDS = [
    ['Stressé', 'Tendu', 'Enthousiaste', 'Surmotivé'],
    ['Frustré', 'Agacé', 'Motivé', 'Confiant'],
    ['Abattu', 'Fatigué', 'Serein', 'Bien'],
    ['Épuisé', 'Blasé', 'Calme', 'Reposé']
  ];
  const ZONES = {
    red:    { c: '#ef4444', bg: '#fee2e2', l: 'Énergie haute · désagréable' },
    yellow: { c: '#eab308', bg: '#fef9c3', l: 'Énergie haute · agréable' },
    blue:   { c: '#3b82f6', bg: '#dbeafe', l: 'Énergie basse · désagréable' },
    green:  { c: '#22c55e', bg: '#dcfce7', l: 'Énergie basse · agréable' }
  };
  const zoneOf = (r, c) => (r < 2 ? (c < 2 ? 'red' : 'yellow') : (c < 2 ? 'blue' : 'green'));
  const CELLS = [];
  WORDS.forEach((row, r) => row.forEach((word, c) => CELLS.push({ word, r, c, en: EN[r], pl: PL[c], z: zoneOf(r, c) })));
  const find = w => CELLS.find(x => x.word === w);

  let css = false;
  function injectCss() {
    if (css) return; css = true;
    const st = document.createElement('style');
    st.textContent = `
.mm{display:flex;flex-direction:column;gap:10px}
.mm-wrap{display:grid;grid-template-columns:22px 1fr;gap:6px}
.mm-axis{writing-mode:vertical-rl;transform:rotate(180deg);font-size:11px;color:var(--muted);text-align:center;letter-spacing:.06em}
.mm-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
.mm-g button{min-height:44px;border-radius:9px;border:2px solid transparent;font:600 13px/1.15 inherit;font-family:inherit;cursor:pointer;color:#111827;padding:4px}
.mm-g button.on{border-color:var(--text);box-shadow:0 0 0 2px var(--bg,#000) inset;transform:scale(1.04)}
.mm-x{display:flex;justify-content:space-between;font-size:11px;color:var(--muted);padding-left:28px;letter-spacing:.06em}
.mm-chip{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:20px;font-size:13px;font-weight:600;color:#111827}
.mm-hist{display:flex;gap:5px;flex-wrap:wrap}
.mm-hist span{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:10.5px;color:var(--muted);min-width:52px}
.mm-hist i{display:block;font-style:normal;font-size:11.5px;font-weight:600;color:#111827;padding:3px 6px;border-radius:6px;width:100%;text-align:center;box-sizing:border-box}`;
    document.head.appendChild(st);
  }

  /** Puce colorée d'un check-in (nouveau format) ; '' pour un ancien check-in. */
  function chip(ci) {
    injectCss();
    const m = ci && ci.mood; if (!m) return '';
    const z = ZONES[m.z] || ZONES.green;
    return `<span class="mm-chip" style="background:${z.bg}" title="${esc(z.l)}"><span style="width:8px;height:8px;border-radius:50%;background:${z.c}"></span>${esc(m.word)}</span>`;
  }
  /** Frise des dernières semaines. */
  function history(list, n) {
    injectCss();
    const last = (list || []).filter(c => c.mood).slice(-(n || 8));
    if (!last.length) return '';
    return `<div class="mm-hist">${last.map(c => { const z = ZONES[c.mood.z] || ZONES.green;
      return `<span><i style="background:${z.bg};border-bottom:3px solid ${z.c}">${esc(c.mood.word)}</i>S${esc(String(c.w).split('-W')[1])}</span>`; }).join('')}</div>`;
  }
  /** Indice de forme /5 (nouveau : humeur et énergie ; ancien : 5 questions). */
  function index(c) {
    if (!c) return null;
    if (c.mood) return (c.mood.pl * 2 + c.mood.en) / 3;
    if (c.mot != null) return (c.mot + c.nrg + c.conf + c.coh + (6 - c.load)) / 5;
    return null;
  }
  /** Construit l'objet check-in à enregistrer. */
  function build(week, word, note) {
    const x = find(word); if (!x) return null;
    const c = { w: week, ts: Date.now(), mood: { word: x.word, en: x.en, pl: x.pl, z: x.z }, nrg: x.en };
    if (note && note.trim()) c.note = note.trim().slice(0, 200);
    return c;
  }

  /**
   * Formulaire : host, { value: {word, note}, onSubmit(word, note), onCancel?, submitLabel }
   */
  function picker(host, opts) {
    injectCss();
    let word = (opts.value && opts.value.word) || '', note = (opts.value && opts.value.note) || '';
    function draw() {
      const sel = find(word);
      host.innerHTML = `<div class="mm">
        <div style="font-size:14px">Comment tu te sens cette semaine ? <span style="color:var(--muted);font-size:12.5px">Choisis le mot le plus juste.</span></div>
        <div class="mm-wrap"><div class="mm-axis">ÉNERGIE ↑</div><div class="mm-g" role="radiogroup" aria-label="Humeur de la semaine">
          ${CELLS.map(x => `<button type="button" role="radio" aria-checked="${x.word === word}" data-w="${esc(x.word)}" class="${x.word === word ? 'on' : ''}" style="background:${ZONES[x.z].bg};border-bottom:3px solid ${ZONES[x.z].c}">${esc(x.word)}</button>`).join('')}
        </div></div>
        <div class="mm-x"><span>← désagréable</span><span>agréable →</span></div>
        ${sel ? `<div style="font-size:13px;color:var(--muted)">${chip({ mood: sel })} ${esc(ZONES[sel.z].l)}</div>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap"><input class="mm-note" maxlength="200" placeholder="Un mot pour le staff ? (facultatif)" value="${esc(note)}" style="flex:1;min-width:180px">
          <button class="btn btn-primary" data-send>${esc(opts.submitLabel || 'Envoyer')}</button>${opts.onCancel ? '<button class="btn btn-ghost" data-cancel>Annuler</button>' : ''}</div>
      </div>`;
      host.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { word = b.dataset.w; draw(); });
      host.querySelector('.mm-note').oninput = e => { note = e.target.value; };
      host.querySelector('[data-send]').onclick = () => { if (!word) { if (window.PZ && PZ.toast) PZ.toast('Choisis un mot dans la grille.'); return; } opts.onSubmit(word, note); };
      const c = host.querySelector('[data-cancel]'); if (c) c.onclick = opts.onCancel;
    }
    draw();
  }

  window.PZ_MOOD = { picker, chip, history, index, build, ZONES, CELLS };
})();
