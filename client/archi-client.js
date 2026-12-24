#!/usr/bin/env node
/*
 * ARCHI Link — client local d'ARCHI
 * ---------------------------------
 * En local, sans aucune clé Riot :
 *   1) lit le rang SoloQ (API locale du client League, « LCU ») ;
 *   2) parse les replays .rofl ; 3) tient l'historique SoloQ ;
 *   4) récupère la timeline minute par minute des parties (après la partie).
 *
 * Le joueur choisit ce qu'il partage via la fenêtre de configuration
 * (lancer avec --setup). Chaque option est optionnelle.
 *
 * Ne touche jamais au jeu : aucune injection, aucune lecture mémoire, aucun
 * overlay. Rien que Vanguard puisse considérer comme de la triche.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');
const Rofl = require('./rofl');
const Timeline = require('./timeline');
const Alerts = require('./alerts');
const { pushStats, fireGet, firePatch } = require('./push');
const autoScrim = require('./auto-scrim');
const LcuGames = require('./lcu-games');
const { startServer } = require('./ui');
const tray = require('./tray');
const { execFile } = require('child_process');
const APP_NAME = 'ARCHI Link';
let VERSION = '0.0.0';
try { VERSION = require('./package.json').version || VERSION; } catch (e) {}
const REPO = 'HaitoDann/PlaZma';                     // pour la vérif de mise à jour

// En .exe (pkg), les fichiers (config.json, archi-data) sont à côté de l'exécutable ;
// en Node classique, à côté du script.
const HERE = process.pkg ? path.dirname(process.execPath) : __dirname;
const OUT = path.join(HERE, 'archi-data');
const REPLAYS_OUT = path.join(OUT, 'replays');
const TIMELINES_OUT = path.join(OUT, 'timelines');
const TL_INDEX_FILE = path.join(OUT, 'timelines-index.json');
const RANK_FILE = path.join(OUT, 'rank.json');
const ALERTS_FILE = path.join(OUT, 'alerts-sent.json');            // alertes Discord déjà envoyées
const INDEX_FILE = path.join(OUT, 'replays-index.json');
const MATCHES_FILE = path.join(OUT, 'soloq-matches.json');   // historique SoloQ accumulé
const CHAMP_FILE = path.join(OUT, 'champ-games.json');        // parties par champion (SoloQ, flex, normales), tous comptes
const ACCOUNTS_FILE = path.join(OUT, 'accounts.json');        // comptes Riot vus sur ce PC (principal + smurfs)
const AUTOSCRIM_FILE = path.join(OUT, 'autoscrim-index.json'); // replays déjà traités par l'import auto
const LOG_FILE = path.join(OUT, 'log.txt');
const FLEX_OUT = path.join(OUT, 'flex');                       // Flex à 5 (détail des 10 joueurs)
const GAMES_INDEX_FILE = path.join(OUT, 'team-games-index.json');
const CHAMPS_FILE = path.join(OUT, 'champions.json');

// ---- Config (client/config.json, sinon valeurs par défaut Windows) ----
function loadConfig() {
  const defaults = {
    lockfile: 'C:\\Riot Games\\League of Legends\\lockfile',
    replaysDir: path.join(os.homedir(), 'Documents', 'League of Legends', 'Replays'),
    pollMinutes: 5,
    auth: { username: '', password: '' },
    playerId: '',
    mainRiotId: '',                                 // compte principal (pseudo#tag) ; vide = auto
    features: { rank: true, soloq: true, autoScrim: false, timeline: true, alerts: true },
  };
  const expand = s => typeof s === 'string'
    ? s.replace(/%([^%]+)%/g, (_, v) => process.env[v] || _)
    : s;
  const cfgPath = path.join(HERE, 'config.json');
  let raw;
  try { raw = fs.readFileSync(cfgPath, 'utf8'); }
  catch (e) { defaults._configFound = false; return defaults; }
  let c;
  try { c = JSON.parse(raw); }
  catch (e) { defaults._configFound = true; defaults._configError = e.message; return defaults; }
  const merged = Object.assign({}, defaults, c);
  // Migration de l'ancien bloc "push" vers auth/features.
  if (c.push && !c.auth) {
    merged.auth = { username: c.push.username || '', password: c.push.password || '' };
    merged.playerId = c.push.playerId || '';
    merged.features = { rank: !!c.push.enabled, soloq: !!c.push.enabled };
  }
  merged.auth = Object.assign({ username: '', password: '' }, merged.auth);
  merged.features = Object.assign({ rank: true, soloq: true, autoScrim: false, timeline: true, alerts: true }, merged.features);
  delete merged.push;
  merged._configFound = true;
  merged.lockfile = expand(merged.lockfile);
  merged.replaysDir = expand(merged.replaysDir);
  return merged;
}
let CFG = loadConfig();
function reloadConfig() { CFG = loadConfig(); log('⟳ configuration rechargée.'); logFeatures(); }

let _logWrites = 0;
const LOG = [];                                   // dernières lignes (page d'état)
function log(...a) {
  const line = new Date().toLocaleTimeString('fr-FR') + ' · ' + a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ');
  console.log(line);
  LOG.push(line); if (LOG.length > 80) LOG.shift();
  try {
    fs.appendFileSync(LOG_FILE, line + '\n');
    if (++_logWrites % 200 === 0 && fs.statSync(LOG_FILE).size > 1e6) fs.renameSync(LOG_FILE, LOG_FILE + '.1');   // journal plafonné (~2 Mo)
  } catch (e) {}
}

// État courant (exposé à la page d'état).
const STATE = { leagueOpen: false, riotId: '', rankLabel: '', lastPush: '', lastPushOk: false, lastPushMsg: '', autostart: null,
  updateAvailable: false, latestVersion: '' };
function getStatus() {
  const f = CFG.features || {}; const on = [];
  if (f.rank) on.push('rang'); if (f.soloq) on.push('SoloQ/.rofl'); if (f.autoScrim) on.push('scrims auto'); if (f.timeline) on.push('timelines');
  return { appName: APP_NAME, version: VERSION, leagueOpen: STATE.leagueOpen, riotId: STATE.riotId, rankLabel: STATE.rankLabel,
    lastPush: STATE.lastPush, lastPushOk: STATE.lastPushOk, lastPushMsg: STATE.lastPushMsg, features: on, playerId: CFG.playerId || '',
    autostart: STATE.autostart, updateAvailable: STATE.updateAvailable, latestVersion: STATE.latestVersion,
    log: LOG.slice(-40) };
}

// ---- Vérification de mise à jour (GitHub Releases, sans clé) ----
function cmpVer(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) > (pb[i] || 0)) return 1; if ((pa[i] || 0) < (pb[i] || 0)) return -1; }
  return 0;
}
function checkUpdate() {
  return new Promise(resolve => {
    const req = https.request({
      hostname: 'api.github.com', path: '/repos/' + REPO + '/releases/latest', method: 'GET',
      headers: { 'User-Agent': 'ARCHI-Link', 'Accept': 'application/vnd.github+json' }, timeout: 6000,
    }, res => {
      let b = ''; res.on('data', d => b += d);
      res.on('end', () => { try { const j = JSON.parse(b); resolve((j.tag_name || '').replace(/[^0-9.]/g, '') || null); } catch (e) { resolve(null); } });
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
    req.end();
  });
}

// ---- Mise à jour automatique de l'exe ----
// Seulement pour l'exe (pas en « node archi-client.js ») et jamais pendant une partie.
// Windows autorise à renommer un exe en cours d'exécution : on télécharge la nouvelle
// version à côté, on renomme l'actuelle en .old, on met la nouvelle à sa place, on la
// relance puis on quitte. Le .old est supprimé au démarrage suivant.
const EXE_URL = 'https://github.com/' + REPO + '/releases/latest/download/archi-client.exe';
function download(url, dest, hops) {
  return new Promise((resolve, reject) => {
    if ((hops || 0) > 5) return reject(new Error('trop de redirections'));
    https.get(url, { headers: { 'User-Agent': 'ARCHI-Link' }, timeout: 60000 }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { res.resume(); return download(res.headers.location, dest, (hops || 0) + 1).then(resolve, reject); }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode)); }
      const out = fs.createWriteStream(dest); res.pipe(out);
      out.on('finish', () => out.close(resolve)); out.on('error', reject);
    }).on('error', reject).on('timeout', function () { this.destroy(new Error('timeout')); });
  });
}
function cleanOldExe() { if (process.pkg) try { fs.unlinkSync(process.execPath + '.old'); } catch (e) {} }
let _updating = false;
async function autoUpdate(latest) {
  if (!process.pkg || _updating || CFG.autoUpdate === false) return;
  const lock = readLockfile();
  if (lock) { let ph = ''; try { ph = await lcuGet(lock, '/lol-gameflow/v1/gameflow-phase'); } catch (e) {}
    if (BUSY_PHASES.indexOf(ph) >= 0 || ph === 'ChampSelect') return; }       // on réessaiera au prochain contrôle
  _updating = true;
  const exe = process.execPath, tmp = exe + '.new';
  try {
    log('⬇ téléchargement de la v' + latest + '…');
    await download(EXE_URL, tmp);
    if (fs.statSync(tmp).size < 5e6) throw new Error('fichier incomplet');
    // Empreinte publiée avec la release : on n'installe que si le fichier correspond exactement.
    const shaFile = tmp + '.sha256';
    await download(EXE_URL + '.sha256', shaFile);
    const want = (fs.readFileSync(shaFile, 'utf8').match(/[a-f0-9]{64}/i) || [])[0]; try { fs.unlinkSync(shaFile); } catch (e) {}
    const got = require('crypto').createHash('sha256').update(fs.readFileSync(tmp)).digest('hex');
    if (!want || want.toLowerCase() !== got) throw new Error('empreinte invalide');
    try { fs.unlinkSync(exe + '.old'); } catch (e) {}
    fs.renameSync(exe, exe + '.old');
    fs.renameSync(tmp, exe);
    log('✅ mise à jour installée (v' + latest + '), redémarrage…');
    require('child_process').spawn(exe, [], { detached: true, stdio: 'ignore', cwd: path.dirname(exe) }).unref();
    quit();
  } catch (e) {
    _updating = false; try { fs.unlinkSync(tmp); } catch (x) {}
    log('⚠ mise à jour automatique impossible (' + e.message + ') — télécharge-la depuis la page d\'état.');
  }
}
function checkAndUpdate() {
  return checkUpdate().then(latest => {
    if (!latest) return;
    STATE.latestVersion = latest;
    if (cmpVer(latest, VERSION) > 0) { STATE.updateAvailable = true; log('⬆ Mise à jour disponible : v' + latest + ' (installée : v' + VERSION + ').'); return autoUpdate(latest); }
  }).catch(() => {});
}

// ---- Démarrage automatique avec Windows (clé de registre HKCU\...\Run) ----
const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const RUN_NAME = 'ARCHI Link';
function isAutostart() {
  if (process.platform !== 'win32') return Promise.resolve(null);
  return new Promise(resolve => execFile('reg', ['query', RUN_KEY, '/v', RUN_NAME], { windowsHide: true },
    (err, out) => resolve(!err && /ARCHI Link/i.test(out || ''))));
}
function setAutostart(on) {
  if (process.platform !== 'win32') { STATE.autostart = !!on; return Promise.resolve(); }
  const exe = process.execPath;   // en .exe : l'exécutable
  const args = on ? ['add', RUN_KEY, '/v', RUN_NAME, '/t', 'REG_SZ', '/d', '"' + exe + '"', '/f']
                  : ['delete', RUN_KEY, '/v', RUN_NAME, '/f'];
  return new Promise((resolve, reject) => execFile('reg', args, { windowsHide: true },
    err => { if (err && !/introuvable|unable to find|cannot find/i.test(String(err))) return reject(err); STATE.autostart = !!on; resolve(); }));
}
function ensureDirs() { for (const d of [OUT, REPLAYS_OUT, TIMELINES_OUT, FLEX_OUT]) fs.mkdirSync(d, { recursive: true }); }
function readJson(f, fallback) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return fallback; } }
function writeJson(f, v) { fs.writeFileSync(f, JSON.stringify(v, null, 2)); }

// ---- LCU : lecture du lockfile + requêtes locales ----
// Le lockfile n'existe que lorsque le client League tourne. On essaie le chemin
// configuré, puis les emplacements d'installation courants (toutes lettres de
// lecteur), pour marcher même si League est installé ailleurs que C:\Riot Games.
let _lockPath = null, _knownLock = null;
function lockCandidates() {
  const list = [];
  if (CFG.lockfile) list.push(CFG.lockfile);
  if (_knownLock) list.push(_knownLock);          // trouvé une fois via le processus : retenu
  const subs = ['Riot Games\\League of Legends', 'Program Files\\Riot Games\\League of Legends',
    'Program Files (x86)\\Riot Games\\League of Legends', 'Games\\Riot Games\\League of Legends'];
  for (const d of ['C', 'D', 'E', 'F', 'G']) for (const s of subs) list.push(d + ':\\' + s + '\\lockfile');
  return [...new Set(list)];
}
function findLockfile() {
  if (_lockPath) { try { fs.accessSync(_lockPath); return _lockPath; } catch (e) { _lockPath = null; } }
  for (const p of lockCandidates()) {
    try { fs.accessSync(p); _lockPath = p; if (p !== CFG.lockfile) log('📁 client League détecté :', p); return p; }
    catch (e) {}
  }
  return null;
}
// Détection automatique via le processus League en cours (marche quel que soit
// le disque / dossier d'installation). Lit la ligne de commande de LeagueClientUx.
function detectLockViaProcess() {
  if (process.platform !== 'win32') return Promise.resolve(null);
  return new Promise(resolve => {
    execFile('powershell', ['-NoProfile', '-Command',
      "(Get-CimInstance Win32_Process -Filter \"Name='LeagueClientUx.exe'\").CommandLine"],
      { windowsHide: true, timeout: 8000 }, (err, out) => {
        if (err || !out) return resolve(null);
        let dir = (String(out).match(/--install-directory=([^"]+?)(?:"|\s--|\s*$)/i) || [])[1];
        if (!dir) { const e = String(out).match(/"?([A-Za-z]:\\[^"]+?)\\LeagueClientUx\.exe/i); if (e) dir = e[1]; }
        if (!dir) return resolve(null);
        resolve(path.join(dir.trim(), 'lockfile'));
      });
  });
}
function readLockfile() {
  const file = findLockfile();
  if (!file) return null;                          // client League fermé
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); }
  catch (e) { return null; }
  const p = raw.trim().split(':');               // name:pid:port:password:protocol
  if (p.length < 5) return null;
  return { port: p[2], password: p[3] };
}

function lcuGet(lock, endpoint) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: '127.0.0.1', port: lock.port, path: endpoint, method: 'GET',
      headers: { Authorization: 'Basic ' + Buffer.from('riot:' + lock.password).toString('base64') },
      rejectUnauthorized: false,                  // le client utilise un certificat auto-signé local
      timeout: 8000,
    }, res => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try { resolve(JSON.parse(body)); } catch (e) { reject(new Error('réponse illisible ' + endpoint)); }
        } else reject(new Error('HTTP ' + res.statusCode + ' sur ' + endpoint));
      });
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('timeout ' + endpoint)));
    req.end();
  });
}

// ---- Rang SoloQ + identité ----
async function fetchRank(lock) {
  const me = await lcuGet(lock, '/lol-summoner/v1/current-summoner');
  const riotId = (me.gameName && me.tagLine) ? `${me.gameName}#${me.tagLine}` : (me.displayName || '?');
  let solo = null;
  try {
    const ranked = await lcuGet(lock, '/lol-ranked/v1/current-ranked-stats');
    const q = (ranked.queueMap && ranked.queueMap.RANKED_SOLO_5x5) || {};
    const wins = +q.wins || 0, losses = +q.losses || 0, tot = wins + losses;
    solo = {
      tier: q.tier || 'UNRANKED',
      division: q.division && q.division !== 'NA' ? q.division : '',
      lp: +q.leaguePoints || 0,
      wins, losses,
      wr: tot ? Math.round(wins / tot * 100) : null,
      provisional: !!q.isProvisional,
    };
  } catch (e) { log('⚠ rang indisponible :', e.message); }
  return { riotId, puuid: me.puuid || '', summonerId: me.summonerId || '', solo, updatedAt: new Date().toISOString() };
}

// ---- Comptes Riot (principal / smurfs) ----
// Chaque compte connecté sur ce PC a son propre rang et son propre historique :
// un smurf ne doit jamais remplacer l'elo du compte principal dans ARCHI.
const TIER_IDX = { IRON: 0, BRONZE: 1, SILVER: 2, GOLD: 3, PLATINUM: 4, EMERALD: 5, DIAMOND: 6, MASTER: 7, GRANDMASTER: 8, CHALLENGER: 9 };
const DIV_IDX = { IV: 0, III: 1, II: 2, I: 3 };
function ladderValue(s) {
  const t = s && TIER_IDX[s.tier]; if (t == null) return -1;
  return t * 400 + (t >= 7 ? 0 : (DIV_IDX[s.division] || 0) * 100) + (+s.lp || 0);
}
// Nettoie une courbe de rang : un même compte ne peut ni « perdre » des parties jouées
// (V + D ne baisse jamais), ni jouer plus de ~40 parties par jour, ni changer de rang plus
// vite que ses parties ne le permettent.
// Les points qui violent ces règles viennent d'un autre compte (ancien bug des smurfs) et
// sont écartés. resetAt (ms) : le staff a remis la courbe à zéro, on ignore ce qui précède.
function cleanRankHistory(hist, resetAt, valueOf) {
  const ms = t => (t && t.toMillis) ? t.toMillis() : typeof t === 'number' ? t : Date.parse(t) || 0;
  const pts = (hist || []).filter(h => h && ms(h.ts) >= (resetAt || 0) && valueOf(h) != null).sort((a, b) => ms(a.ts) - ms(b.ts));
  if (pts.length < 2) return pts;
  const games = h => (h.wins == null || h.losses == null) ? null : (+h.wins || 0) + (+h.losses || 0);
  const out = [pts[pts.length - 1]];
  for (let i = pts.length - 2; i >= 0; i--) {
    const p = pts[i], n = out[0], gp = games(p), gn = games(n), dv = Math.abs(valueOf(n) - valueOf(p));
    const days = Math.max(0, (ms(n.ts) - ms(p.ts)) / 864e5), dg = gn - gp;   // au plus ~40 parties par jour
    const ok = gp != null && gn != null ? (dg >= 0 && dg <= 40 * days + 20 && dv <= 60 * dg + 100) : dv <= 300;
    if (ok) out.unshift(p);
  }
  return out;
}
// « Pseudo#TAG » (ou « Pseudo-TAG » façon op.gg) -> forme comparable.
const normId = s => { s = String(s || '').toLowerCase().replace(/\s/g, ''); return s.indexOf('#') >= 0 ? s : s.replace(/-([^-]*)$/, '#$1'); };
function recordAccount(rank) {
  if (!rank.puuid) return;
  const accs = readJson(ACCOUNTS_FILE, {}) || {};
  const a = accs[rank.puuid] || (accs[rank.puuid] = { riotId: rank.riotId, history: [] });
  a.riotId = rank.riotId; a.updatedAt = rank.updatedAt;
  if (rank.solo) {
    a.solo = rank.solo;
    const last = a.history[a.history.length - 1], s = rank.solo;
    const changed = !last || last.tier !== s.tier || last.division !== s.division ||
      last.lp !== s.lp || last.wins !== s.wins || last.losses !== s.losses;
    if (changed) {
      a.history.push({ ts: rank.updatedAt, tier: s.tier, division: s.division, lp: s.lp, wins: s.wins, losses: s.losses });
      if (a.history.length > 400) a.history = a.history.slice(-400);
      log('↗ historique SoloQ (' + rank.riotId + ') : nouveau point', rankLabel(s));
    }
  }
  writeJson(ACCOUNTS_FILE, accs);
}
// Compte principal : 1) celui indiqué dans la configuration ; 2) celui choisi sur
// ARCHI (mainPuuid) ; 3) sinon le mieux classé des comptes vus sur ce PC.
function pickMain(accs, remoteMain) {
  const ids = Object.keys(accs);
  if (CFG.mainRiotId) { const id = ids.find(k => normId(accs[k].riotId) === normId(CFG.mainRiotId)); if (id) return id; }
  if (remoteMain && accs[remoteMain]) return remoteMain;
  return ids.filter(k => accs[k].solo).sort((x, y) => ladderValue(accs[y].solo) - ladderValue(accs[x].solo) ||
    (((accs[y].solo.wins || 0) + (accs[y].solo.losses || 0)) - ((accs[x].solo.wins || 0) + (accs[x].solo.losses || 0))))[0] || null;
}
function rankLabel(s) {
  if (!s || s.tier === 'UNRANKED') return 'Non classé';
  const fr = { IRON: 'Fer', BRONZE: 'Bronze', SILVER: 'Argent', GOLD: 'Or', PLATINUM: 'Platine', EMERALD: 'Émeraude', DIAMOND: 'Diamant', MASTER: 'Master', GRANDMASTER: 'Grand Maître', CHALLENGER: 'Challenger' };
  return `${fr[s.tier] || s.tier}${s.division ? ' ' + s.division : ''} · ${s.lp} LP` + (s.wr != null ? ` · ${s.wr}% WR` : '');
}

// ---- Historique de parties classées (SoloQ) : données brutes riches ----
// Lit jusqu'à 200 parties classées depuis le client, avec un maximum de stats
// par partie (CS, gold, vision, dégâts, multi-kills, rôle…) — la matière première.
async function fetchRankedMatches(lock) {
  // Historique complet (200 parties) au démarrage puis toutes les 6 h ; sinon les 20
  // dernières suffisent (l'historique est cumulé sur le disque).
  const full = Date.now() - _lastFullHistory > 6 * 3600e3;
  try {
    const mh = await lcuGet(lock, '/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=' + (full ? 199 : 19));
    if (full) _lastFullHistory = Date.now();
    const games = (mh && mh.games && mh.games.games) || [];
    // Objectifs « N games sur un champion » : SoloQ, flex et normales (draft, blind, partie rapide).
    _champFresh = games.filter(g => CHAMP_QUEUES.indexOf(g.queueId) !== -1).map(g => ({ gameId: g.gameId, ts: g.gameCreation, champ: ((g.participants && g.participants[0]) || {}).championId, q: g.queueId }));
    return games.filter(g => g.queueId === 420).map(g => {
      const me = (g.participants && g.participants[0]) || {};
      const st = me.stats || {}, tl = me.timeline || {};
      const dur = g.gameDuration || 0, min = (dur / 60) || 1;
      const cs = (st.totalMinionsKilled || 0) + (st.neutralMinionsKilled || 0);
      return {
        gameId: g.gameId, ts: g.gameCreation, durationSec: dur,
        champ: me.championId, win: !!st.win,
        k: st.kills || 0, d: st.deaths || 0, a: st.assists || 0,
        cs, csmin: Math.round(cs / min * 10) / 10,
        gold: st.goldEarned || 0, vision: st.visionScore || 0,
        dmg: st.totalDamageDealtToChampions || 0, dmgTaken: st.totalDamageTaken || 0,
        champLevel: st.champLevel || 0,
        doubleKills: st.doubleKills || 0, tripleKills: st.tripleKills || 0,
        quadraKills: st.quadraKills || 0, pentaKills: st.pentaKills || 0,
        role: tl.role || '', lane: tl.lane || '',
      };
    });
  } catch (e) { return null; }
}
const CHAMP_QUEUES = [420, 440, 400, 430, 490];   // SoloQ, flex, draft normale, blind, partie rapide
let _champFresh = null;
function mergeChampGames(fresh, puuid) {
  const byId = {};
  (readJson(CHAMP_FILE, []) || []).forEach(m => { if (m && m.gameId != null) byId[m.gameId] = m; });
  (fresh || []).forEach(m => { if (m && m.gameId != null && m.champ) byId[m.gameId] = Object.assign({ puuid }, m); });
  const all = Object.values(byId).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 800);
  writeJson(CHAMP_FILE, all);
  return all;
}
// Accumule l'historique SoloQ dans le temps (dédoublonnage par gameId), cap à 500.
function mergeMatches(fresh) {
  const byId = {};
  (readJson(MATCHES_FILE, []) || []).forEach(m => { if (m && m.gameId != null) byId[m.gameId] = m; });
  (fresh || []).forEach(m => { if (m && m.gameId != null) byId[m.gameId] = m; });
  const all = Object.values(byId).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 500);
  writeJson(MATCHES_FILE, all);
  return all;
}

// ---- Replays .rofl ----
function processReplay(file, index) {
  index = index || readJson(INDEX_FILE, {});
  if (index[file]) return;                        // déjà traité
  const full = path.join(CFG.replaysDir, file);
  let stat; try { stat = fs.statSync(full); } catch (e) { return; }
  if (stat.size < 1024) return;                   // fichier encore en cours d'écriture
  let parsed;
  try { parsed = Rofl.parse(fs.readFileSync(full), { raw: true }); }
  catch (e) { log('⚠ .rofl illisible', file, '—', e.message); index[file] = { error: e.message, at: Date.now() }; writeJson(INDEX_FILE, index); return; }
  // `raw` (statsJson complet, ~150 champs/joueur) reste en local pour l'analyse ;
  // seuls `players` (champs utiles) partent vers ARCHI.
  const out = { file, gameId: Rofl.gameIdFromFile(file), parsedAt: new Date().toISOString(), mtimeMs: stat.mtimeMs || Date.now(),
    durationSec: parsed.durationSec, patch: parsed.patch, players: parsed.players, raw: parsed.raw };
  writeJson(path.join(REPLAYS_OUT, file.replace(/\.rofl$/i, '') + '.json'), out);
  index[file] = { ok: true, at: Date.now(), players: parsed.players.length };
  writeJson(INDEX_FILE, index);
  const names = parsed.players.map(p => p.champ).join(', ');
  log('🎮 replay parsé :', file, '· durée', Math.round(parsed.durationSec / 60) + 'min ·', names);
}
function scanReplays() {
  let files; try { files = fs.readdirSync(CFG.replaysDir).filter(f => /\.rofl$/i.test(f)); }
  catch (e) { return; }
  const index = readJson(INDEX_FILE, {});
  files.forEach(f => { if (!index[f]) processReplay(f, index); });   // index lu une seule fois
}
let _watching = false;
function watchReplays() {
  if (_watching) return;
  try {
    const pending = {};   // fs.watch émet plusieurs événements par fichier : un seul traitement
    fs.watch(CFG.replaysDir, (ev, file) => { if (!file || !/\.rofl$/i.test(file)) return;
      clearTimeout(pending[file]); pending[file] = setTimeout(() => { delete pending[file]; processReplay(file); }, 4000); });
    _watching = true; log('👀 surveillance du dossier Replays :', CFG.replaysDir);
  } catch (e) { log('⚠ dossier Replays introuvable (', CFG.replaysDir, ') — réessai au prochain cycle'); }
}

// ---- Timelines (LCU, après la partie) ----
// Jamais pendant la sélection ou la partie : on attend que le joueur soit revenu
// au lobby / à l'écran de fin. Quelques parties par cycle au maximum.
const TL_PER_CYCLE = 4;
const TL_MAX_TRIES = 3;
const BUSY_PHASES = ['ChampSelect', 'GameStart', 'InProgress', 'Reconnect'];
function timelineSummary(gameId) { return gameId ? readJson(path.join(TIMELINES_OUT, gameId + '.json'), null) : null; }
function replayPosByName(gameId) {
  let files; try { files = fs.readdirSync(REPLAYS_OUT); } catch (e) { return null; }
  const f = files.find(x => x.indexOf(String(gameId)) >= 0 && /\.json$/i.test(x));
  const rp = f && readJson(path.join(REPLAYS_OUT, f), null);
  if (!rp || !rp.players) return null;
  const m = {}; rp.players.forEach(p => { if (p.pos) m[String(p.name || '').toLowerCase().replace(/\s/g, '')] = p.pos; });
  return m;
}
// Les timelines brutes (~1 Mo chacune) ne servent qu'au calcul du résumé : supprimées après 30 jours.
function pruneRawTimelines() {
  let files; try { files = fs.readdirSync(TIMELINES_OUT).filter(f => /\.raw\.json$/i.test(f)); } catch (e) { return; }
  const lim = Date.now() - 30 * 864e5; let n = 0;
  files.forEach(f => { const p = path.join(TIMELINES_OUT, f); try { if (fs.statSync(p).mtimeMs < lim) { fs.unlinkSync(p); n++; } } catch (e) {} });
  if (n) log('🧹 ' + n + ' timeline(s) brute(s) de plus de 30 jours supprimée(s).');
}
async function fetchTimelines(lock) {
  if (!(CFG.features && CFG.features.timeline)) return;
  let phase = '';
  try { phase = await lcuGet(lock, '/lol-gameflow/v1/gameflow-phase'); } catch (e) {}
  if (BUSY_PHASES.indexOf(phase) >= 0) return;                 // partie en cours : on ne fait rien
  const idx = readJson(TL_INDEX_FILE, {}) || {};
  const ids = [];
  // 1) les replays .rofl (scrims / customs compris) ; 2) les dernières parties du compte.
  let files = []; try { files = fs.readdirSync(REPLAYS_OUT).filter(f => /\.json$/i.test(f)); } catch (e) {}
  files.forEach(f => { const id = Rofl.gameIdFromFile(f.replace(/\.json$/i, '.rofl')); if (id) ids.push(id); });
  try {
    const mh = await lcuGet(lock, '/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=19');
    ((mh && mh.games && mh.games.games) || []).forEach(g => { if (g.gameId) ids.push(String(g.gameId)); });
  } catch (e) {}
  const todo = [...new Set(ids)].filter(id => { const r = idx[id]; return !r || (!r.ok && (r.tries || 0) < TL_MAX_TRIES); }).slice(0, TL_PER_CYCLE);
  for (const id of todo) {
    const rec = idx[id] || { tries: 0 };
    try {
      const game = await lcuGet(lock, '/lol-match-history/v1/games/' + id);
      rec.custom = game && game.gameType === 'CUSTOM_GAME';
      const tl = await lcuGet(lock, '/lol-match-history/v1/game-timelines/' + id);
      if (!tl || !Array.isArray(tl.frames) || !tl.frames.length) throw new Error('timeline vide');
      writeJson(path.join(TIMELINES_OUT, id + '.raw.json'), { game, timeline: tl });   // brut, local uniquement
      const sum = Timeline.summarize(game, tl, { posByName: replayPosByName(id) });
      writeJson(path.join(TIMELINES_OUT, id + '.json'), sum);
      Object.assign(rec, { ok: true, at: Date.now(), queueId: game.queueId, frames: tl.frames.length });
      log('🕒 timeline récupérée : partie ' + id + ' (file ' + game.queueId + (game.gameType === 'CUSTOM_GAME' ? ', personnalisée' : '') + ', ' + tl.frames.length + ' min).');
    } catch (e) {
      rec.tries = (rec.tries || 0) + 1; rec.error = e.message; rec.at = Date.now();
      log('⚠ timeline indisponible pour ' + id + ' : ' + e.message + (rec.tries >= TL_MAX_TRIES ? ' (abandon)' : ''));
    }
    idx[id] = rec;
  }
  if (todo.length) writeJson(TL_INDEX_FILE, idx);
}
// Résumés d'une ancienne version (sans contexte des morts, sans @25) : recalculés
// depuis la timeline brute tant qu'elle est encore sur le disque (30 jours).
function upgradeTimelineSummaries() {
  let files; try { files = fs.readdirSync(TIMELINES_OUT).filter(f => /^\d+\.json$/.test(f)); } catch (e) { return; }
  let n = 0;
  files.forEach(f => {
    const sum = readJson(path.join(TIMELINES_OUT, f), null);
    if (!sum || (sum.v || 1) >= 2) return;
    const raw = readJson(path.join(TIMELINES_OUT, f.replace(/\.json$/, '.raw.json')), null);
    if (!raw || !raw.game || !raw.timeline) return;
    try { writeJson(path.join(TIMELINES_OUT, f), Timeline.summarize(raw.game, raw.timeline, { posByName: replayPosByName(f.replace(/\.json$/, '')) })); n++; } catch (e) {}
  });
  if (n) log('🔁 ' + n + ' résumé(s) de timeline mis à jour (analyse des morts).');
}

// ---- Parties d'équipe depuis l'historique du client (sans .rofl) ----
// Personnalisées -> déposées comme un replay (archi-data/replays/LCU-<id>.json) pour l'import
// auto des scrims ; Flex à 5 -> archi-data/flex/<id>.json (envoyées à ARCHI si ≥ 4 du roster).
const TEAM_PER_CYCLE = 4;
async function syncTeamGames(lock) {
  let phase = ''; try { phase = await lcuGet(lock, '/lol-gameflow/v1/gameflow-phase'); } catch (e) {}
  if (BUSY_PHASES.indexOf(phase) >= 0) return;
  let list = [];
  try { const mh = await lcuGet(lock, '/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=19');
    list = ((mh && mh.games && mh.games.games) || []).filter(g => g.gameType === 'CUSTOM_GAME' || g.queueId === LcuGames.FLEX_QUEUE); }
  catch (e) { return; }
  const idx = readJson(GAMES_INDEX_FILE, {}) || {};
  const todo = list.filter(g => g.gameId && !idx[g.gameId]).slice(0, TEAM_PER_CYCLE);
  if (!todo.length) return;
  const cache = await LcuGames.champMap(readJson(CHAMPS_FILE, null));
  if (cache.at) writeJson(CHAMPS_FILE, cache);
  let replayFiles = []; try { replayFiles = fs.readdirSync(REPLAYS_OUT); } catch (e) {}
  for (const g of todo) {
    const id = String(g.gameId);
    try {
      const game = await lcuGet(lock, '/lol-match-history/v1/games/' + id);
      const parsed = LcuGames.toParsed(game, cache.map);
      if (parsed.players.length < 6) { idx[id] = { skip: 'joueurs' }; continue; }
      if (game.gameType === 'CUSTOM_GAME') {
        const hasRofl = replayFiles.some(f => f.indexOf(id) >= 0 && !/^LCU-/.test(f));
        if (!hasRofl) writeJson(path.join(REPLAYS_OUT, 'LCU-' + id + '.json'), { file: 'LCU-' + id + '.rofl', gameId: id, source: 'lcu',
          parsedAt: new Date().toISOString(), mtimeMs: parsed.gameCreation || Date.now(), durationSec: parsed.durationSec, patch: parsed.patch, players: parsed.players });
        idx[id] = { type: 'custom', at: Date.now() };
        log('🎮 partie personnalisée lue dans l\'historique : ' + id + ' (' + Math.round(parsed.durationSec / 60) + ' min).');
      } else {
        writeJson(path.join(FLEX_OUT, id + '.json'), parsed);
        idx[id] = { type: 'flex', at: Date.now() };
        log('🎮 Flex lue dans l\'historique : ' + id + '.');
      }
    } catch (e) { const r = idx[id] || {}; r.tries = (r.tries || 0) + 1; if (r.tries >= 3) r.skip = e.message; idx[id] = r; }
  }
  // Index plafonné : les 300 dernières parties suffisent.
  const keys = Object.keys(idx); if (keys.length > 300) keys.sort().slice(0, keys.length - 300).forEach(k => delete idx[k]);
  writeJson(GAMES_INDEX_FILE, idx);
}
// Flex à 5 de l'équipe (≥ 4 joueurs du roster dans le même camp), pour l'historique ARCHI.
let _handles = { at: 0, set: null };
async function teamFlex(auth, riotId) {
  let files = []; try { files = fs.readdirSync(FLEX_OUT).filter(f => /\.json$/.test(f)); } catch (e) {}
  if (!files.length) return [];
  if (!_handles.set || Date.now() - _handles.at > 3600e3) {
    try { _handles = { at: Date.now(), set: await autoScrim.loadHandles(auth, riotId ? [riotId] : []) }; } catch (e) { if (!_handles.set) return []; }
  }
  const out = [];
  files.forEach(f => { const p = readJson(path.join(FLEX_OUT, f), null); if (!p || !p.players) return;
    const det = LcuGames.rosterSide(p.players, _handles.set); if (det.count < 4) return;
    const id = f.replace(/\.json$/, ''), sum = LcuGames.flexSummary(id, p, det.side);
    const tl = timelineSummary(id); if (tl) sum.firsts = tl.firsts || null;
    out.push(sum); });
  return out.sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 40);
}

// ---- Import automatique des scrims ----
// Candidats : replays parsés récemment (≤ 3 jours) que l'import auto n'a pas
// encore classés définitivement (rattachés, ou reconnus « pas un scrim »).
const AUTOSCRIM_MAX_AGE = 3 * 864e5;         // 3 jours
const AUTOSCRIM_MAX_TRIES = 40;              // on abandonne un replay sans créneau après N tentatives
function gatherAutoCandidates() {
  const idx = readJson(AUTOSCRIM_FILE, {}) || {};
  const out = [];
  let files; try { files = fs.readdirSync(REPLAYS_OUT).filter(f => /\.json$/i.test(f)); } catch (e) { return out; }
  const now = Date.now();
  for (const jf of files) {
    // Fichier écrit il y a plus de 3 jours : forcément trop ancien, inutile de le lire.
    try { if (now - fs.statSync(path.join(REPLAYS_OUT, jf)).mtimeMs > AUTOSCRIM_MAX_AGE) continue; } catch (e) { continue; }
    const parsed = readJson(path.join(REPLAYS_OUT, jf), null);
    if (!parsed || !parsed.file) continue;
    const rec = idx[parsed.file];
    const tl = timelineSummary(parsed.gameId || Rofl.gameIdFromFile(parsed.file));
    if (rec && rec.done && !(rec.needTl && tl)) continue;           // déjà classé (et timeline déjà envoyée)
    if (rec && (rec.tries || 0) >= AUTOSCRIM_MAX_TRIES) continue;    // trop de tentatives sans créneau
    const mtimeMs = parsed.mtimeMs || Date.parse(parsed.parsedAt) || now;
    if (now - mtimeMs > AUTOSCRIM_MAX_AGE) continue;                 // trop ancien
    delete parsed.raw;                                               // le brut reste en local
    out.push({ file: parsed.file, mtimeMs, parsed, tl: tl || null });
  }
  return out;
}
let _autoScrimBusy = false;
async function runAutoScrim() {
  if (_autoScrimBusy) return;
  if (!(CFG.features && CFG.features.autoScrim)) return;
  if (!(CFG.auth && CFG.auth.username && CFG.auth.password)) return;
  const replays = gatherAutoCandidates();
  if (!replays.length) return;
  _autoScrimBusy = true;
  try {
    const results = await autoScrim.run({ cfg: CFG, replays, riotId: STATE.riotId, log });
    // Suivi : on marque « done » les issues définitives ; on compte les tentatives sinon.
    const idx = readJson(AUTOSCRIM_FILE, {}) || {};
    const byFile = {}; (results || []).forEach(r => { if (r && r.file) byFile[r.file] = r.outcome; });
    replays.forEach(r => {
      const oc = byFile[r.file];
      const rec = idx[r.file] || { tries: 0 };
      if (oc === 'attached' || oc === 'not-scrim' || oc === 'dup' || oc === 'full') {
        rec.done = true; rec.outcome = oc;
        rec.needTl = (oc === 'attached' || oc === 'dup') && !r.tl;      // à compléter quand la timeline arrivera
      }
      else { rec.tries = (rec.tries || 0) + 1; }      // no-slot ou non traité : on réessaiera
      rec.at = Date.now(); idx[r.file] = rec;
    });
    writeJson(AUTOSCRIM_FILE, idx);
  } catch (e) { log('⚠ import auto des scrims :', e.message); }
  finally { _autoScrimBusy = false; }
}

// ---- Boucle principale ----
let warnedClosed = false;
let _cycling = false;
async function cycle(forced) {
  if (_cycling) return;            // un cycle à la fois (minuterie + synchro forcée)
  _cycling = true;
  if (!_watching && fs.existsSync(CFG.replaysDir)) watchReplays();   // dossier créé après le démarrage
  try { await cycleOnce(forced); } finally { _cycling = false; }
}
let _lastProcScan = 0, _lastFullHistory = 0;
async function cycleOnce(forced) {
  let lock = readLockfile();
  if (!lock) {
    // Scan par chemins échoué : tente de localiser League via son processus.
    // PowerShell coûte ~1 s de CPU : au plus toutes les 30 min quand League est fermé.
    if (forced || Date.now() - _lastProcScan > 30 * 60000) try { _lastProcScan = Date.now(); const p = await detectLockViaProcess(); if (p) { fs.accessSync(p); _lockPath = _knownLock = p; log('📁 client League détecté (via processus) :', p); lock = readLockfile(); } } catch (e) {}
  }
  if (!lock) {
    STATE.leagueOpen = false;
    if (!warnedClosed || forced) { log('⏳ client League fermé (ou introuvable) — ouvre le client League ; s\'il est déjà ouvert, indique son dossier dans Configuration.'); warnedClosed = true; }
    scanReplays();                                // les .rofl se lisent même client fermé
    runAutoScrim();                               // rattachement des scrims (HTTPS, indépendant du client)
    pushLinkStatus();
    return;
  }
  STATE.leagueOpen = true;
  warnedClosed = false;
  // Chaque étape est isolée : si l'une échoue, les autres continuent
  // (p. ex. l'historique de parties peut manquer sans bloquer l'envoi).
  let rank = null, matches = null;
  try {
    rank = await fetchRank(lock);
    writeJson(RANK_FILE, rank);
    recordAccount(rank);
    STATE.riotId = rank.riotId; STATE.rankLabel = rankLabel(rank.solo);
    log('👤', rank.riotId, '—', rankLabel(rank.solo));
  } catch (e) { log('⚠ lecture du rang impossible :', e.message); }
  try {
    const fresh = await fetchRankedMatches(lock);
    if (fresh && rank && rank.puuid) fresh.forEach(m => { m.puuid = rank.puuid; });   // à quel compte appartient la partie
    if (_champFresh && rank && rank.puuid) { mergeChampGames(_champFresh, rank.puuid); _champFresh = null; }
    if (fresh) { matches = mergeMatches(fresh); if (matches.length) log('🗂 historique SoloQ : ' + matches.length + ' parties classées (cumul).'); }
    else matches = readJson(MATCHES_FILE, []);
  } catch (e) { log('⚠ historique SoloQ indisponible :', e.message); matches = readJson(MATCHES_FILE, []); }
  scanReplays();
  try { await syncTeamGames(lock); } catch (e) { log('⚠ parties d\'équipe :', e.message); }
  try { await fetchTimelines(lock); } catch (e) { log('⚠ timelines :', e.message); }
  if (rank) { try { await maybePush(rank, matches); } catch (e) { log('⚠ envoi ARCHI :', e.message); } }
  else await pushLinkStatus();
  await runAutoScrim();
}


// ---- État d'ARCHI Link visible par le staff (champ « link » de plazma-stats/<joueur>) ----
// Version, dernière synchro, options actives, et résultat du test « timeline en partie personnalisée ».
function linkStatus() {
  const f = CFG.features || {};
  const idx = readJson(TL_INDEX_FILE, {}) || {};
  let cOk = 0, cKo = 0, cLast = 0;
  Object.values(idx).forEach(r => { if (!r || !r.custom) return; if (r.ok) cOk++; else if ((r.tries || 0) >= TL_MAX_TRIES) cKo++; cLast = Math.max(cLast, r.at || 0); });
  return { v: VERSION, ts: Date.now(), leagueOpen: !!STATE.leagueOpen,
    feats: ['rank', 'soloq', 'autoScrim', 'timeline'].filter(k => f[k]),
    customTl: { ok: cOk, ko: cKo, at: cLast } };
}
let _lastLink = { at: 0, sig: '' };
async function pushLinkStatus() {
  const a = CFG.auth || {};
  if (!a.username || !a.password || !CFG.playerId) return;
  // Au plus toutes les 30 min, sauf si quelque chose a changé (version, options, résultat des timelines).
  const L = linkStatus(), sig = JSON.stringify(Object.assign({}, L, { ts: 0 }));
  if (sig === _lastLink.sig && Date.now() - _lastLink.at < 30 * 60000) return;
  _lastLink = { at: Date.now(), sig };
  try { await firePatch({ username: a.username, password: a.password }, 'plazma-stats/' + CFG.playerId, { link: linkStatus() }); }
  catch (e) { log('⚠ état ARCHI Link non envoyé :', e.message); }
}

let _lastPushSig = '';
// ---- Alertes staff (Discord) ----
// Clés d'alertes déjà envoyées : fichier local + copie dans plazma-stats (90 jours).
function alertsSent(remote) {
  const lim = Date.now() - 90 * 864e5, out = {};
  [readJson(ALERTS_FILE, {}) || {}, (remote && remote.alertsSent) || {}].forEach(o => Object.keys(o).forEach(k => { if (+o[k] > lim) out[k] = +o[k]; }));
  return out;
}
async function maybeAlert(auth, doc) {
  if (!(CFG.features && CFG.features.alerts) || !doc.matches || !doc.matches.length) return;
  try {
    const conf = await fireGet({ username: auth.username, password: auth.password }, 'plazma/config');
    const webhook = conf && conf.discordWebhooks && conf.discordWebhooks.alertes;
    if (!Alerts.isWebhook(webhook)) return;                         // salon non configuré : rien à faire
    let name = CFG.playerId, pos = '';
    try { const ro = await fireGet({ username: auth.username, password: auth.password }, 'plazma/roster');
      const pl = ro && (ro[CFG.playerId] || (ro._extras || []).find(x => x && x.id === CFG.playerId));
      if (pl && pl.name) name = String(pl.name).slice(0, 40); } catch (e) {}
    const sent = doc.alertsSent || {};
    const keys = await Alerts.run({ webhook, matches: doc.matches, playerId: CFG.playerId, name, pos, sent,
      siteUrl: 'https://haitodann.github.io/PlaZma/' });
    if (!keys.length) return;
    keys.forEach(k => { sent[k] = Date.now(); });
    writeJson(ALERTS_FILE, sent);
    doc.alertsSent = sent;
    await pushStats({ username: auth.username, password: auth.password, playerId: CFG.playerId }, doc);
    log('📣 ' + keys.length + ' alerte(s) envoyée(s) au staff sur Discord.');
  } catch (e) { log('⚠ alertes staff :', e.message); }
}
async function maybePush(rank, matches) {
  const f = CFG.features || {}, a = CFG.auth || {};
  if (!(f.rank || f.soloq)) return;                  // aucune option d'envoi SoloQ cochée
  if (!a.username || !a.password || !CFG.playerId) { log('⚠ envoi activé mais connexion non configurée — lance avec --setup.'); return; }
  const accs = readJson(ACCOUNTS_FILE, {}) || {};
  let remote = null;
  try { remote = await fireGet({ username: a.username, password: a.password }, 'plazma-stats/' + CFG.playerId); } catch (e) {}
  const mainId = pickMain(accs, remote && remote.mainPuuid);
  const main = mainId && accs[mainId];
  if (!main || !main.solo) { log('⚠ rang SoloQ indisponible (non classé, ou le client n\'a pas encore chargé le rang) — rien à envoyer pour l\'instant.'); return; }
  if (rank && rank.puuid && rank.puuid !== mainId) log('🎭 ' + rank.riotId + ' est un compte secondaire : l\'elo affiché reste celui de ' + main.riotId + '.');
  const doc = { riotId: main.riotId, puuid: mainId, updatedAt: main.updatedAt || rank.updatedAt, link: linkStatus() };
  if (remote && remote.mainPuuid) doc.mainPuuid = remote.mainPuuid;            // choix fait sur ARCHI : conservé
  doc.alertsSent = alertsSent(remote);                               // alertes déjà envoyées (survit à une réinstallation)
  // Tous les comptes vus (pour l'affichage « autres comptes » et le choix du principal).
  doc.accounts = Object.keys(accs).map(k => ({ puuid: k, riotId: accs[k].riotId, solo: accs[k].solo || null, updatedAt: accs[k].updatedAt || '' }));
  if (f.rank) doc.solo = main.solo;                                   // elo + winrate du compte principal
  if (f.soloq) {
    const mine = (matches || []).filter(m => m.puuid === mainId);   // parties non rattachées (anciennes versions) écartées
    // Points de rang (courbe LP), nettoyés des points d'autres comptes et de ce qui précède une remise à zéro.
    const resetAt = (remote && +remote.historyResetAt) || 0;
    if (resetAt) doc.historyResetAt = resetAt;
    doc.history = cleanRankHistory(main.history, resetAt, ladderValue).slice(-120);
    doc.matches = mine.slice(0, 300).map(m => {                     // historique SoloQ accumulé (riche)
      const sum = timelineSummary(String(m.gameId));
      const tl = sum && Timeline.forPlayer(sum, p => p.puuid === mainId);
      return tl ? Object.assign({}, m, { tl }) : m;
    });
    doc.recent = mine.slice(0, 10);                                 // compat ancienne page
    // Parties par champion, TOUS comptes confondus (principal + smurfs), SoloQ + flex + normales :
    // { t: date, c: championId, s: 1 si smurf, q: file }. Sert aux objectifs « N games sur un champion ».
    const cg = readJson(CHAMP_FILE, []) || [];
    doc.champGames = (cg.length ? cg : (matches || []).map(m => Object.assign({ q: 420 }, m))).filter(m => m.puuid && m.ts && m.champ).slice(0, 600).map(m => ({ t: m.ts, c: m.champ, s: m.puuid === mainId ? 0 : 1, q: m.q || 420 }));
    try { doc.flex = await teamFlex({ username: a.username, password: a.password }, main.riotId); } catch (e) {}
  }
  // Rien n'a changé depuis le dernier envoi : on ne renvoie que l'état (quelques octets).
  const sig = require('crypto').createHash('sha1').update(JSON.stringify(Object.assign({}, doc, { link: null }))).digest('hex');
  if (sig === _lastPushSig) { await pushLinkStatus(); return; }
  try {
    await pushStats({ username: a.username, password: a.password, playerId: CFG.playerId }, doc);
    _lastPushSig = sig;
    await maybeAlert(a, doc);
    STATE.lastPush = new Date().toLocaleTimeString('fr-FR'); STATE.lastPushOk = true; STATE.lastPushMsg = 'Envoyé (' + main.riotId + ' · ' + rankLabel(main.solo) + ')';
    log('☁ envoyé à ARCHI (plazma-stats/' + CFG.playerId + ') · ' + main.riotId + ' · ' + [f.rank && 'rang', f.soloq && 'SoloQ'].filter(Boolean).join('+'));
  } catch (e) {
    STATE.lastPush = new Date().toLocaleTimeString('fr-FR'); STATE.lastPushOk = false;
    STATE.lastPushMsg = /403|permission|PERMISSION/.test(String(e.message)) ? 'Refusé par ARCHI : ton compte n\'est pas lié à ce joueur (demande à un admin).' : e.message;
    log('⚠ envoi ARCHI impossible :', e.message);
  }
}

function logFeatures() {
  if (CFG._configError) { log('❌ config.json illisible :', CFG._configError, '— lance avec --setup pour le régénérer.'); return; }
  const f = CFG.features || {}, a = CFG.auth || {};
  const on = []; if (f.rank) on.push('rang & winrate'); if (f.soloq) on.push('SoloQ & replays'); if (f.autoScrim) on.push('scrims auto'); if (f.timeline) on.push('timelines');
  if (a.username && CFG.playerId && on.length) log('☁ Partage ARCHI : ' + on.join(', ') + ' (joueur ' + CFG.playerId + ').');
  else log('☁ Partage ARCHI : rien de configuré — lance avec --setup pour choisir.');
}
function openSetup() {
  try { require('./ui').startSetup({ configPath: path.join(HERE, 'config.json'), config: CFG, appName: APP_NAME, onSaved: () => reloadConfig() }); }
  catch (e) { log('⚠ fenêtre de configuration indisponible :', e.message); }
}
let _trayProc = null, _server = null;
function quit() {
  log('⏹ arrêt demandé.');
  try { if (_trayProc) _trayProc.kill(); } catch (e) {}
  try { if (_server && _server.server) _server.server.close(); } catch (e) {}
  setTimeout(() => process.exit(0), 200);
}
async function main() {
  ensureDirs();
  log('— ' + APP_NAME + ' v' + VERSION + ' démarre — sorties : ' + OUT);
  log('Lockfile : ' + CFG.lockfile);
  log('Replays  : ' + CFG.replaysDir);
  logFeatures();
  // Serveur local (page d'état + configuration), toujours actif.
  try {
    _server = await startServer({
      configPath: path.join(HERE, 'config.json'), appName: APP_NAME,
      getConfig: () => CFG, getStatus,
      onSaved: async () => {
        const firstSetup = !(CFG.auth && CFG.auth.username);   // non configuré avant cet enregistrement
        reloadConfig();
        // À la première configuration, on active le démarrage auto pour que
        // « ça tourne tout seul » (le joueur peut le retirer depuis la page d'état).
        if (firstSetup && STATE.autostart !== true) {
          try { await setAutostart(true); log('🔁 démarrage automatique activé.'); } catch (e) {}
        }
        cycle();
      },
      onRun: async () => { log('🔄 synchro forcée…'); await cycle(true); return getStatus(); },
      isAutostart, setAutostart, onQuit: quit,
    });
    try { fs.writeFileSync(path.join(OUT, 'port.txt'), String(_server.port)); } catch (e) {}
    log('🔌 interface locale : ' + _server.url);
    // Icône dans la barre des tâches (Windows).
    _trayProc = tray.start(_server.url, { dir: OUT, appName: APP_NAME });
    if (_trayProc) log('🔔 icône de barre des tâches active.');
    // Fenêtre au premier lancement ou avec --setup.
    if (process.argv.includes('--setup') || !CFG._configFound) {
      log('⚙ Ouverture de la fenêtre de configuration…');
      _server.open(_server.url + (CFG._configFound ? '' : '?setup=1'));
    }
  } catch (e) { log('⚠ interface locale indisponible :', e.message); }
  isAutostart().then(v => { STATE.autostart = v; }).catch(() => {});
  cleanOldExe();
  upgradeTimelineSummaries();
  pruneRawTimelines(); setInterval(pruneRawTimelines, 24 * 3600e3);
  checkAndUpdate();
  setInterval(checkAndUpdate, 6 * 3600 * 1000);
  watchReplays();
  cycle();
  setInterval(cycle, Math.max(1, +CFG.pollMinutes || 5) * 60 * 1000);
}
main();
