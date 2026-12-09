// ARCHI Link — parties d'équipe lues dans l'historique du client League (LCU)
// ---------------------------------------------------------------------------
// Plus besoin de télécharger le replay .rofl : après chaque partie, le client
// League garde le détail des 10 joueurs (/lol-match-history/v1/games/{id}).
// On le convertit au même format que le parseur .rofl, pour que tout le reste
// (import des scrims, CR, stats) fonctionne à l'identique.
//   - parties personnalisées (scrims) -> import auto dans le CR (créneau du Planning)
//   - Flex à 5 (file 440) avec au moins 4 joueurs du roster -> historique ARCHI
// Lu uniquement APRÈS la partie, jamais en sélection ni en jeu.
'use strict';
const https = require('https');
const Timeline = require('./timeline');

const FLEX_QUEUE = 440;

// ---- Noms des champions (championId -> « KSante », format identique au .rofl) ----
function getJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'ARCHI-Link' }, timeout: 15000 }, res => {
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode)); }
      let b = ''; res.setEncoding('utf8'); res.on('data', d => b += d);
      res.on('end', () => { try { resolve(JSON.parse(b)); } catch (e) { reject(e); } });
    }).on('error', reject).on('timeout', function () { this.destroy(new Error('timeout')); });
  });
}
// cache = { at, map } (persisté par l'appelant) ; rafraîchi une fois par semaine.
async function champMap(cache) {
  if (cache && cache.map && Date.now() - (cache.at || 0) < 7 * 864e5) return cache;
  try {
    const v = (await getJson('https://ddragon.leagueoflegends.com/api/versions.json'))[0];
    const d = await getJson('https://ddragon.leagueoflegends.com/cdn/' + v + '/data/en_US/champion.json');
    const map = {}; Object.values(d.data || {}).forEach(c => { map[c.key] = c.id; });
    return { at: Date.now(), map };
  } catch (e) { return cache && cache.map ? cache : { at: 0, map: {} }; }
}

// ---- Conversion partie LCU -> format « parsed » du .rofl ----
function toParsed(game, champs) {
  const idents = {};
  (game.participantIdentities || []).forEach(x => { idents[x.participantId] = x.player || {}; });
  const players = (game.participants || []).map(p => {
    const id = idents[p.participantId] || {}, s = p.stats || {};
    const o = {
      name: (id.gameName || id.summonerName || '').trim(), tag: (id.tagLine || '').trim(), puuid: id.puuid || '',
      champ: (champs && champs[String(p.championId)]) || String(p.championId || '—'), champId: p.championId,
      team: Number(p.teamId) === 200 ? 'red' : 'blue', win: !!s.win, guess: Timeline.guessPos(p),
      k: s.kills || 0, d: s.deaths || 0, a: s.assists || 0,
      cs: (s.totalMinionsKilled || 0) + (s.neutralMinionsKilled || 0),
      gold: s.goldEarned || 0, dmg: s.totalDamageDealtToChampions || 0, vision: s.visionScore || 0,
      level: s.champLevel || 0, csLane: s.totalMinionsKilled || 0, csJgl: s.neutralMinionsKilled || 0,
      dmgTaken: s.totalDamageTaken || 0, dmgMitigated: s.damageSelfMitigated || 0,
      dmgTurrets: s.damageDealtToTurrets || 0, dmgObjectives: s.damageDealtToObjectives || 0,
      wards: s.wardsPlaced || 0, wardsKilled: s.wardsKilled || 0, pinks: s.visionWardsBoughtInGame || 0,
      turrets: s.turretKills || 0, inhibs: s.inhibitorKills || 0, ccTime: s.timeCCingOthers || 0,
      deadTime: s.totalTimeSpentDead || 0, multiKill: s.largestMultiKill || 0,
      doubles: s.doubleKills || 0, triples: s.tripleKills || 0, quadras: s.quadraKills || 0, pentas: s.pentaKills || 0,
      items: [0, 1, 2, 3, 4, 5, 6].map(i => s['item' + i] || 0),
      spells: [p.spell1Id || 0, p.spell2Id || 0],
      runePrimary: s.perkPrimaryStyle || 0, runeSub: s.perkSubStyle || 0, keystone: s.perk0 || 0,
    };
    return o;
  });
  Timeline.assignPositions(players);
  players.forEach(p => { delete p.guess; });
  return { durationSec: game.gameDuration || 0, patch: game.gameVersion || '', players,
    queueId: game.queueId, gameType: game.gameType || '', gameCreation: game.gameCreation || 0 };
}

const norm = s => String(s || '').toLowerCase().replace(/\s/g, '');
// Camp qui compte le plus de joueurs du roster (handles = Set de pseudos normalisés).
function rosterSide(players, handles) {
  const hits = { blue: 0, red: 0 };
  players.forEach(p => { if (handles.has(norm(p.name + '-' + p.tag)) || handles.has(norm(p.name))) hits[p.team]++; });
  const side = hits.blue >= hits.red ? 'blue' : 'red';
  return { side, count: hits[side] };
}

// Résumé compact d'une Flex pour ARCHI (les 10 joueurs, champs utiles seulement).
function flexSummary(gameId, parsed, side) {
  const keep = ['name', 'tag', 'champ', 'pos', 'team', 'k', 'd', 'a', 'cs', 'gold', 'dmg', 'vision', 'level'];
  return { gameId: String(gameId), ts: parsed.gameCreation, durationSec: parsed.durationSec, patch: parsed.patch,
    side, win: !!(parsed.players.find(p => p.team === side) || {}).win,
    players: parsed.players.map(p => { const o = {}; keep.forEach(k => { o[k] = p[k]; }); return o; }) };
}

module.exports = { FLEX_QUEUE, champMap, toParsed, rosterSide, flexSummary };
