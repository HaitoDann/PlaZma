// ARCHI Link — alertes staff sur Discord
// ---------------------------------------
// Après chaque synchro, l'analyse automatique (metrics.js, identique à
// assets/metrics.js du site) est recalculée sur l'historique SoloQ du joueur.
// Les alertes nouvelles partent dans le salon Discord « alertes » du staff
// (webhook configuré sur ARCHI : plazma/config → discordWebhooks.alertes).
//   - alerte « tendance » : indicateur en nette baisse vs les 20 parties précédentes
//   - alerte « série »    : 3 dernières parties nettement sous la moyenne du joueur
//   - point hebdo (lundi) : axes de travail de la semaine + forme du moment
// Une même alerte (joueur × indicateur × type) n'est envoyée qu'une fois par semaine.
// Rien n'est affiché au joueur.
'use strict';
const https = require('https');
const Metrics = require('./metrics');

const POS_FR = { top: 'Top', jungle: 'Jungle', mid: 'Mid', adc: 'ADC', support: 'Support' };
const isWebhook = u => /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(String(u || '').trim());

function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return t.getUTCFullYear() + '-W' + String(Math.ceil(((t - y0) / 864e5 + 1) / 7)).padStart(2, '0');
}
const fmt = (k, v) => v == null ? '—' : ((k === 'csd15' || k === 'gd15') && v > 0 ? '+' : '') + String(v).replace('.', ',');

// Construit les messages à envoyer. sent = { clé: timestamp } déjà envoyés.
function buildAlerts(matches, opts) {
  const a = Metrics.analyse(matches || [], { pos: opts.pos });
  const week = isoWeek(opts.now || new Date()), who = opts.name || opts.playerId;
  const out = [];
  if (!a.used || a.used < 8) return { analysis: a, messages: out };
  const link = opts.siteUrl ? opts.siteUrl + 'plazma-dossier.html?id=' + encodeURIComponent(opts.playerId) : '';
  a.alerts.forEach(al => {
    const key = [opts.playerId, al.key, al.kind, week].join('|');
    if (opts.sent[key]) return;
    const r = a.rows.find(x => x.key === al.key) || {};
    out.push({ key, embed: {
      title: '⚠ ' + who + ' · ' + r.label, url: link || undefined, color: 0xf97316,
      description: al.kind === 'trend'
        ? `En baisse sur les 20 dernières parties : **${fmt(r.key, r.before)} → ${fmt(r.key, r.value)}** (référence du poste : ${fmt(r.key, r.ref)}).`
        : `Les **3 dernières parties** sont nettement sous sa moyenne (${fmt(r.key, r.value)}).`,
      footer: { text: 'ARCHI · analyse automatique SoloQ · ' + (POS_FR[a.pos] || a.pos) } } });
  });
  // Point hebdo : à partir du lundi, une fois par semaine.
  const dkey = [opts.playerId, 'digest', week].join('|');
  if (!opts.sent[dkey] && opts.digest !== false) {
    const best = a.rows.filter(r => r.enough && r.trendZ != null && r.trendZ > 0.4).sort((x, y) => y.trendZ - x.trendZ)[0];
    out.push({ key: dkey, embed: {
      title: '📊 Point hebdo · ' + who, url: link || undefined, color: 0x22d3ee,
      description: `${a.used} dernières parties SoloQ en ${POS_FR[a.pos] || a.pos} · **${a.wr} % de victoires**`,
      fields: [
        { name: '🎯 Axes de travail', value: a.focus.length ? a.focus.map(f => `**${f.label}** : ${fmt(f.key, f.value)} → cible ${fmt(f.key, f.target)}`).join('\n') : 'Rien de prioritaire sous la référence.' },
        best ? { name: '📈 En progrès', value: `${best.label} : ${fmt(best.key, best.before)} → ${fmt(best.key, best.value)}` } : null,
        a.alerts.length ? { name: '⚠ À surveiller', value: a.alerts.map(x => x.text).join('\n').slice(0, 1000) } : null,
      ].filter(Boolean),
      footer: { text: 'ARCHI · analyse automatique SoloQ' } } });
  }
  return { analysis: a, messages: out };
}

function postJson(url, payload) {
  return new Promise((resolve, reject) => {
    const u = new URL(url), data = Buffer.from(JSON.stringify(payload));
    const req = https.request({ hostname: u.hostname, path: u.pathname + u.search, method: 'POST', timeout: 10000,
      headers: { 'Content-Type': 'application/json', 'Content-Length': data.length } }, res => {
      let b = ''; res.on('data', d => b += d);
      res.on('end', () => resolve({ status: res.statusCode, body: b }));
    });
    req.on('error', reject); req.on('timeout', () => req.destroy(new Error('timeout')));
    req.end(data);
  });
}
async function send(url, embeds) {
  for (let i = 0; i < 5; i++) {
    const r = await postJson(url, { username: 'ARCHI', embeds });
    if (r.status === 429) { let w = 1000; try { w = Math.ceil(JSON.parse(r.body).retry_after * 1000) + 250; } catch (e) {} await new Promise(ok => setTimeout(ok, Math.min(w, 8000))); continue; }
    if (r.status >= 300) throw new Error('Discord ' + r.status);
    return;
  }
  throw new Error('Discord : rate-limit persistant');
}

// Envoie les nouvelles alertes ; renvoie la liste des clés envoyées.
async function run(opts) {
  if (!isWebhook(opts.webhook)) return [];
  const { messages } = buildAlerts(opts.matches, opts);
  const done = [];
  for (let i = 0; i < messages.length; i += 10) {              // 10 embeds max par message Discord
    const chunk = messages.slice(i, i + 10);
    await send(opts.webhook, chunk.map(m => m.embed));
    chunk.forEach(m => done.push(m.key));
  }
  return done;
}

module.exports = { buildAlerts, run, isoWeek, isWebhook };
