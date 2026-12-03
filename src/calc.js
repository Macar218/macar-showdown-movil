// Macar Showdown (móvil) · calculadora: el mismo motor que la app del PC (@smogon/calc con la Reg M-D, generación 0 = Champions, nivel 50).
// Sets: los tuyos salen de tus equipos; los del rival, de su hoja de equipo si la enseña o de lo más usado en la Macar Dex.
// También se carga en Node para las pruebas (test/run.js), con `calc` ya puesto.

const G = calc.Generations.get(0);
const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const STAT_TXT = { hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' };
const SP_MAX = 32;
const cid = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
const dexName = (kind, x) => { if (!x) return ''; try { const o = G[kind].get(cid(x)); return (o && o.name) || String(x); } catch (e) { return String(x); } };
const speciesOk = s => { try { return !!(s && G.species.get(cid(s))); } catch (e) { return false; } };
const speciesName = s => { try { const o = G.species.get(cid(s)); return o ? o.name : ''; } catch (e) { return ''; } };
const blankMon = species => ({ species, item: '', ability: '', nature: 'Hardy', sp: [0, 0, 0, 0, 0, 0], moves: [], hp: 100, boosts: {}, status: '' });

/** Equipo en texto de Showdown → sets (los SP van en la línea «EVs:»). */
function parseSets(text) {
  const out = [];
  for (const block of String(text || '').replace(/\r/g, '').split(/\n\s*\n/)) {
    const L = block.split('\n').map(x => x.trim()).filter(x => x && !/^===/.test(x));
    if (!L.length) continue;
    const [head, item] = L[0].split(' @ ');
    let s = head.replace(/\s*\((M|F)\)\s*$/, '').trim(), name = '';
    const p = s.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
    if (p) { name = p[1].trim(); s = p[2].trim(); }
    const m = blankMon(speciesName(s) || s);
    m.name = name; m.item = (item || '').trim();
    for (const l of L.slice(1)) {
      let r;
      if ((r = l.match(/^Ability:\s*(.+)$/i))) m.ability = r[1].trim();
      else if ((r = l.match(/^EVs:\s*(.+)$/i))) for (const part of r[1].split('/')) { const q = part.trim().match(/^(\d+)\s+(\w+)/); if (q) { const k = Object.keys(STAT_TXT).find(x => STAT_TXT[x].toLowerCase() === q[2].toLowerCase()); if (k) m.sp[STATS.indexOf(k)] = Math.min(SP_MAX, +q[1]); } }
      else if ((r = l.match(/^(\w+)\s+Nature$/i))) m.nature = r[1];
      else if ((r = l.match(/^[-~]\s*(.+)$/))) m.moves.push(r[1].replace(/\s*\[.*\]$/, '').trim());
    }
    m.moves = m.moves.slice(0, 4);
    out.push(m);
  }
  return out.slice(0, 6);
}

/** Saca «window.NOMBRE = {...}» de un archivo de datos de la Macar Dex sin ejecutarlo. */
function dexExtract(src, name) {
  const s = String(src || ''), i = s.indexOf(`window.${name}=`) >= 0 ? s.indexOf(`window.${name}=`) + name.length + 8 : s.indexOf(`window.${name} =`) >= 0 ? s.indexOf(`window.${name} =`) + name.length + 10 : -1;
  if (i < 0) return null;
  let j = i; while (j < s.length && /\s/.test(s[j])) j++;
  const open = s[j], close = open === '{' ? '}' : open === '[' ? ']' : '';
  if (!close) return null;
  let depth = 0, str = false;
  for (let k = j; k < s.length; k++) {
    const c = s[k];
    if (str) { if (c === '\\') k++; else if (c === '"') str = false; continue; }
    if (c === '"') str = true;
    else if (c === open) depth++;
    else if (c === close && --depth === 0) { try { return JSON.parse(s.slice(j, k + 1)); } catch (e) { return null; } }
  }
  return null;
}

/** Lo más usado de un Pokémon en la Macar Dex: SETS = habilidades y movimientos; CSETS = objetos y repartos. */
function dexOf(D, species) {
  if (!D) return {};
  const keys = [cid(species), cid(String(species).replace(/-Mega(-[XYZ])?$/i, '')), cid(String(species).split('-')[0])];
  const pick = T => { for (const k of keys) if (T && T[k]) return T[k]; return null; };
  return { s: pick(D.sets), c: pick(D.csets) };
}

/** Set del rival: lo que se ha visto en el combate manda; lo que falta, lo más usado. sheet = su hoja de equipo (OTS). */
function foeSet(species, D, seen = {}, pick = {}) {
  const m = blankMon(speciesName(species) || species);
  const { s, c } = dexOf(D, species);
  const items = ((c && c.i) || []).map(x => x[0]), spreads = ((c && c.s) || []).map(x => ({ nature: x[0], sp: (x[1] || []).map(v => Math.min(SP_MAX, +v || 0)), pc: x[2] }));
  m.ability = (s && s.a && s.a[0] && s.a[0][0]) || '';
  m.moves = ((s && s.m) || []).slice(0, 4).map(x => x[0]);
  m.item = items[pick.item || 0] || '';
  const sp = spreads[pick.spread || 0];
  if (sp) { m.nature = sp.nature; m.sp = sp.sp; }
  if (seen.sheet) {
    if (seen.sheet.item) m.item = dexName('items', seen.sheet.item);
    if (seen.sheet.ability && !/^[01H]$/.test(seen.sheet.ability)) m.ability = dexName('abilities', seen.sheet.ability);
    if (seen.sheet.moves && seen.sheet.moves.length) m.moves = seen.sheet.moves.map(x => dexName('moves', x));
    if (seen.sheet.nature) { m.nature = seen.sheet.nature; const hit = spreads.find(x => x.nature === seen.sheet.nature); if (hit) m.sp = hit.sp; }
  }
  if (seen.item) m.item = dexName('items', seen.item);
  if (seen.ability) m.ability = dexName('abilities', seen.ability);
  for (const mv of seen.moves || []) { const n = dexName('moves', mv); if (n && !m.moves.includes(n)) { m.moves.unshift(n); } }
  if ((seen.moves || []).length) { const known = (seen.moves || []).map(x => dexName('moves', x)); m.moves = known.concat(m.moves.filter(x => !known.includes(x))).slice(0, 4); }
  m.items = items.slice(0, 4); m.spreads = spreads.slice(0, 3); m.pick = pick; m.guess = !seen.sheet;
  return m;
}

/* ---------------- motor de daño (como poke.js del PC) ---------------- */
const blankSide = () => ({ ref: false, ls: false, veil: false, tw: false, hh: false, fg: false });
const blankField = () => ({ weather: '', terrain: '', tr: false, grav: false, crit: false, me: blankSide(), foe: blankSide() });
function megaOf(m) {
  const st = calc.MEGA_STONES && m.item ? calc.MEGA_STONES[m.item] : null;
  if (!st) return m.species;
  const base = String(m.species).split('-')[0];
  return st[m.species] || st[base] || m.species;
}
function mkPoke(m) {
  const evs = {}, boosts = {};
  STATS.forEach((s, i) => { evs[s] = (m.sp && m.sp[i]) || 0; if (i) boosts[s] = (m.boosts && m.boosts[s]) || 0; });
  const sp = megaOf(m);
  let megaAb;
  if (sp !== m.species) { try { const o = G.species.get(cid(sp)); megaAb = o && o.abilities ? o.abilities[0] : undefined; } catch (e) { megaAb = undefined; } }
  const pk = new calc.Pokemon(G, sp, { level: 50, nature: m.nature || 'Hardy', ability: megaAb || m.ability || undefined, item: m.item || undefined, evs, boosts, status: m.status || '' });
  const hp = m.hp == null ? 100 : m.hp;
  if (hp < 100) pk.originalCurHP = Math.max(1, Math.floor((pk.maxHP() * hp) / 100));
  return pk;
}
const sideObj = x => new calc.Side({ isReflect: !!x.ref, isLightScreen: !!x.ls, isAuroraVeil: !!x.veil, isTailwind: !!x.tw, isHelpingHand: !!x.hh, isFriendGuard: !!x.fg });
function mkField(f, attSide) {
  f = f || blankField();
  return new calc.Field({ gameType: 'Doubles', weather: f.weather || undefined, terrain: f.terrain || undefined, isGravity: !!f.grav, attackerSide: sideObj(f[attSide] || {}), defenderSide: sideObj(f[attSide === 'me' ? 'foe' : 'me'] || {}) });
}
/** El motor no cuenta la Sitrus Berry en los KO: se rehace golpe a golpe con sus 16 tiradas. */
function sitrusKO(rolls, cur, max) {
  const heal = Math.floor(max / 4), p = 1 / rolls.length;
  let states = new Map([[`${cur}|0`, 1]]), koSoFar = 0;
  for (let n = 1; n <= 8; n++) {
    const next = new Map(); let ko = 0;
    for (const [k, pr] of states) {
      const [hp, used] = k.split('|').map(Number);
      for (const d of rolls) {
        let h = hp - d;
        if (h <= 0) { ko += pr * p; continue; }
        let u = used;
        if (!u && h <= max / 2) { h = Math.min(max, h + heal); u = 1; }
        const key = `${h}|${u}`; next.set(key, (next.get(key) || 0) + pr * p);
      }
    }
    koSoFar += ko;
    if (koSoFar > 0.0001) { const pct = Math.round(koSoFar * 1000) / 10, nh = n === 1 ? 'OHKO' : `${n}HKO`; return { n, chance: koSoFar, text: `${koSoFar >= 0.9999 ? `guaranteed ${nh}` : `${pct}% chance to ${nh}`}${n > 1 ? ' after Sitrus Berry recovery' : ''}` }; }
    states = next;
  }
  return null;
}
function damage(att, def, moveName, f, attSide = 'me') {
  if (!moveName) return null;
  try {
    const md = G.moves.get(cid(moveName));
    if (!md || md.category === 'Status') return null;
    const spread = md.target === 'allAdjacentFoes' || md.target === 'allAdjacent';
    const A = mkPoke(att), D = mkPoke(def);
    const mv = new calc.Move(G, md.name, { isCrit: !!(f && f.crit), isSpread: spread });
    const r = calc.calculate(G, A, D, mv, mkField(f, attSide));
    const dmg = r.damage;
    const flat = Array.isArray(dmg) ? (Array.isArray(dmg[0]) ? dmg[0].map((_, i) => dmg.reduce((a, d) => a + d[i], 0)) : dmg) : [dmg];
    const max = D.maxHP(), cur = D.originalCurHP != null ? D.originalCurHP : max;
    const lo = Math.min(...flat), hi = Math.max(...flat);
    let ko = '', kon = 0, koc = 0;
    try { if (hi > 0) { const k = r.kochance(); ko = k.text || ''; kon = k.n || 0; koc = k.chance || 0; } } catch (e) { ko = ''; }
    if (def.item === 'Sitrus Berry' && hi > 0 && def.ability !== 'Klutz' && att.ability !== 'Unnerve') {
      const sk = sitrusKO(flat, cur, max);
      if (sk) { ko = sk.text; kon = sk.n; koc = sk.chance; } else { ko = ''; kon = 0; koc = 0; }
    }
    return { move: md.name, type: mv.type, lo, hi, max, pLo: (lo / max) * 100, pHi: (hi / max) * 100, ko, kon, koc, spread };
  } catch (e) { return { move: String(moveName), err: e.message }; }
}
function speed(m, f, side) {
  try {
    const pk = mkPoke(m);
    let v = pk.rawStats.spe;
    const b = (m.boosts && m.boosts.spe) || 0;
    v = Math.floor(v * (b >= 0 ? (2 + b) / 2 : 2 / (2 - b)));
    const w = f ? f.weather : '', ab = pk.ability, it = m.item;
    if (it === 'Choice Scarf') v = Math.floor(v * 1.5);
    if (it === 'Iron Ball') v = Math.floor(v / 2);
    if ((ab === 'Swift Swim' && /Rain/.test(w)) || (ab === 'Chlorophyll' && /Sun/.test(w)) || (ab === 'Sand Rush' && w === 'Sand') || (ab === 'Slush Rush' && w === 'Snow')) v *= 2;
    if (m.status === 'par' && ab !== 'Quick Feet') v = Math.floor(v / 2);
    if (f && f[side] && f[side].tw) v *= 2;
    return v;
  } catch (e) { return 0; }
}
function statsOf(m) { try { return mkPoke(Object.assign({}, m, { boosts: {}, hp: 100 })).rawStats; } catch (e) { return null; } }
const spText = m => STATS.map((s, i) => (m.sp[i] ? `${m.sp[i]} ${STAT_TXT[s]}` : '')).filter(Boolean).join(' / ');

/* ---------------- del combate al estado de la calculadora ---------------- */
const WEATHER = { sunnyday: 'Sun', raindance: 'Rain', sandstorm: 'Sand', snowscape: 'Snow', snow: 'Snow', hail: 'Snow', desolateland: 'Harsh Sunshine', primordialsea: 'Heavy Rain' };
const TERRAIN = { electricterrain: 'Electric', grassyterrain: 'Grassy', psychicterrain: 'Psychic', mistyterrain: 'Misty' };
/** Campo desde el combate: clima, campo, Trick Room, Gravity y pantallas / Tailwind de cada lado. */
function fieldOf(bt) {
  const f = blankField();
  if (!bt) return f;
  f.weather = WEATHER[cid(bt.weather)] || '';
  for (const p of bt.pseudo || []) { const k = cid(p); if (TERRAIN[k]) f.terrain = TERRAIN[k]; if (k === 'trickroom') f.tr = true; if (k === 'gravity') f.grav = true; }
  for (const [side, s] of [['me', bt.me], ['foe', bt.foe]]) {
    const c = (s && s.cond) || {};
    f[side].ref = !!c.reflect; f[side].ls = !!c.lightscreen; f[side].veil = !!c.auroraveil; f[side].tw = !!c.tailwind;
  }
  return f;
}
/** Velocidades apuntadas en el PC (Construir equipo): tu velocidad contra la suya con la condición. Como spdCalc del PC. */
function spdFoe(foe, inv, D) {
  const sp = speciesName(foe); if (!sp) return null;
  if (inv === 'use') { const s = foeSet(sp, D); if (s.spreads && s.spreads.length) return s; }
  const m = blankMon(sp), i = STATS.indexOf('spe');
  m.sp[i] = inv === 'zero' || inv === 'min' ? 0 : 32;
  m.nature = inv === 'max' || inv === 'use' ? 'Timid' : inv === 'min' ? 'Brave' : 'Hardy';
  return m;
}
function spdCalc(me, e, D) {
  const v = Math.round(+e.v || 0), r = v > 0 ? {} : spdFoe(e.foe, e.inv, D);
  if (!me || !r) return null;
  let a = speed(me, null, 'me'), b = v > 0 ? v : speed(r, null, 'foe');
  if (e.cond === 'tw') a *= 2;
  if (e.cond === 'ftw') b *= 2;
  if (e.cond === 'sc') b = Math.floor(b * 1.5);
  if (e.cond === 'me1') a = Math.floor(a * 1.5);
  if (e.cond === 'foe1') b = Math.floor(b * 2 / 3);
  const tr = e.cond === 'tr';
  return { a, b, res: a === b ? 'tie' : (a > b) !== tr ? 'out' : 'under' };
}
const SPD_COND = { tw: ['Tu Tailwind', 'Your Tailwind'], ftw: ['Su Tailwind', 'Their Tailwind'], tr: ['Trick Room', 'Trick Room'], sc: ['él con Scarf', 'they Scarf'], me1: ['tú +1', 'you +1'], foe1: ['él −1', 'they −1'] };

const unpackSheet =buf => String(buf || '').split(']').filter(Boolean).map(x => { const f = x.split('|'); return { species: f[1] || f[0] || '', item: f[2] || '', ability: f[3] || '', moves: (f[4] || '').split(',').filter(Boolean), nature: f[5] || '' }; }).filter(s => s.species);

/** Set en texto de Showdown (para copiarlo o pegarlo en el Teambuilder). */
const setText = m => [`${m.species}${m.item ? ` @ ${m.item}` : ''}`, m.ability && `Ability: ${m.ability}`, 'Level: 50', spText(m) && `EVs: ${spText(m)}`, m.nature && `${m.nature} Nature`].concat((m.moves || []).filter(Boolean).map(x => `- ${x}`)).filter(Boolean).join('\n');

/* ---------------- Cálculos de Mi PC, como los enseña el PC (renderer/poke.js: koChance, calcBand, calcFoe…) ---------------- */
/** ¿Sale este Pokémon (en cualquier forma) en el texto? */
function nameRe(species) {
  const e = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const base = String(species || '').split('-')[0];
  const names = [...new Set([species, base].map(x => String(x || '').trim().toLowerCase()).filter(x => x.length >= 3))];
  return names.length ? new RegExp(`(^|[^a-z0-9])(${names.map(e).join('|')})(?![a-z0-9])`, 'i') : null;
}
/** Ofensivo (tu Pokémon ataca) o defensivo (lo recibe), según dónde sale en el texto; si sale en los dos, lo guardado. */
function calcRole(c, species) {
  const k = c && (c.k === 'off' || c.k === 'def') ? c.k : 'off';
  const m = String((c && c.t) || '').match(/^(.*?)\svs\.?\s(.*?)(?::\s|$)/i), re = nameRe(species);
  if (!m || !re) return k;
  const at = re.test(m[1]), df = re.test(m[2]);
  return at !== df ? (at ? 'off' : 'def') : k;
}
/** Probabilidad de KO de un golpe (0–100) leída del cálculo; null si no se sabe. */
function koChance(t) {
  t = String(t || '');
  if (/guaranteed\s+OHKO/i.test(t)) return 100;
  let m = t.match(/([\d.]+)%\s+chance\s+to\s+OHKO/i);
  if (m) return +m[1];
  if (/\d\s*HKO/i.test(t)) return 0;
  m = t.match(/\(?\s*([\d.]+)\s*-\s*([\d.]+)\s*%\s*\)?/g);
  if (!m) return null;
  const r = m[m.length - 1].match(/([\d.]+)\s*-\s*([\d.]+)/), lo = +r[1], hi = +r[2];
  if (!(hi >= lo)) return null;
  if (lo >= 100) return 100;
  if (hi < 100) return 0;
  return Math.round((hi - 100) / (hi - lo || 1) * 100);
}
/** Grupo para ti: good2/good = bien (KO tuyo o sobrevives), mid = roll, bad/bad2 = mal, '' = sin daño. */
function calcBand(t, k) {
  const p = koChance(t);
  if (p == null) return '';
  const lv = p >= 100 ? 'ko2' : p >= 75 ? 'ko' : p > 25 ? 'mid' : p > 0 ? 'no' : 'no2';
  if (lv === 'mid') return 'mid';
  const ko = lv === 'ko' || lv === 'ko2';
  return (ko === (k === 'off') ? 'good' : 'bad') + (lv.endsWith('2') ? '2' : '');
}
const BAND_TXT = {
  off: { good2: ['100 % debilita', '100% KO'], good: ['75 % debilita', '75% KO'], mid: ['Roll', 'Roll'], bad: ['75 % no debilita', '75% no KO'], bad2: ['100 % no debilita', '100% no KO'], '': ['Otros', 'Other'] },
  def: { good2: ['100 % sobrevive', '100% survives'], good: ['75 % sobrevive', '75% survives'], mid: ['Roll', 'Roll'], bad: ['75 % debilitado', '75% KOed'], bad2: ['100 % debilitado', '100% KOed'], '': ['Otros', 'Other'] }
};
/** El daño máximo del cálculo, para ordenar. */
function calcDmg(t) {
  const m = String(t || '').match(/([\d.]+)\s*-\s*([\d.]+)\s*%/g);
  if (!m) return Infinity;
  const r = m[m.length - 1].match(/([\d.]+)\s*-\s*([\d.]+)/);
  return +r[2] * 1000 + +r[1];
}
/** Los grupos en orden (lo mejor para ti primero) y, dentro, por daño (ofensivos de mayor a menor, defensivos de menor a mayor). */
function calcBands(L, k) {
  const dir = k === 'off' ? -1 : 1, d = x => (Number.isFinite(x.d) ? x.d * dir : Infinity);
  return ['good2', 'good', 'mid', 'bad', 'bad2', ''].map(b => ({ b, L: L.filter(c => calcBand(c.t, k) === b).map((c, i) => ({ c, i, d: calcDmg(c.t) })).sort((x, y) => d(x) - d(y) || x.i - y.i).map(x => x.c) })).filter(g => g.L.length);
}
/** El rival del cálculo (el defensor si es ofensivo, el atacante si es defensivo); '' si no se reconoce. */
function calcFoe(t, k) {
  const m = String(t || '').match(/^(.*?)\svs\.?\s(.*?)(?::\s|$)/i);
  if (!m) return '';
  const w = (k === 'off' ? m[2] : m[1]).replace(/\([^)]*\)/g, ' ').replace(/\s(in|through|with|after|behind)\s.*$/i, '').trim().split(/\s+/);
  const sp = x => speciesName(x) || (x.includes('-') && speciesName(x.split('-')[0]) ? x : '');
  for (let i = 0; i < w.length; i++) {
    if (/^mega$/i.test(w[i]) && w[i + 1]) { const y = /^[XY]$/.test(w[i + 2] || '') ? `-${w[i + 2]}` : ''; const s = sp(`${w[i + 1]}-Mega${y}`); if (s) return s; }
    for (const n of [3, 2, 1]) { if (i + n > w.length || /^\d/.test(w[i])) continue; const s = sp(w.slice(i, i + n).join(' ')); if (s) return s; }
  }
  return '';
}
/** Lo que sale, corto: «OHKO», «6% OHKO», «2HKO» o el rango «45–54%». */
function calcKO(t) {
  t = String(t || '');
  let m = t.match(/guaranteed\s+(\d+|O)HKO/i);
  if (m) return `${m[1].toUpperCase() === 'O' ? 'O' : m[1]}HKO`;
  m = t.match(/([\d.]+)%\s+chance\s+to\s+(\d+|O)HKO/i);
  if (m) return `${Math.max(1, Math.min(99, Math.round(+m[1])))}% ${m[2].toUpperCase() === 'O' ? 'O' : m[2]}HKO`;
  m = t.match(/possible\s+(\d+|O)HKO/i);
  if (m) return `${m[1].toUpperCase() === 'O' ? 'O' : m[1]}HKO?`;
  m = t.match(/([\d.]+)\s*-\s*([\d.]+)\s*%/);
  return m ? `${m[1]}–${m[2]}%` : '';
}
/** El ataque del cálculo («… Aqua Jet vs. …» → «Aqua Jet»). */
function calcMove(t) {
  const m = String(t || '').match(/^(.*?)\svs\.?\s/i);
  if (!m) return '';
  const w = m[1].replace(/\([^)]*\)/g, ' ').trim().split(/\s+/);
  for (let n = Math.min(4, w.length); n >= 1; n--) { try { const d = G.moves.get(cid(w.slice(-n).join(' '))); if (d && d.name) return d.name; } catch (e) { /* nada */ } }
  return '';
}
/** Los trozos del cálculo para pintarlos en color: tus datos, el ataque, los del rival y el resultado. */
function calcParts(t, k) {
  t = String(t || '');
  const m = t.match(/^(.*?)(\svs\.?\s)(.*?)(:\s.*)?$/i);
  if (!m) return null;
  let pre = m[1], mv = '';
  const name = calcMove(t);
  if (name) { const i = pre.toLowerCase().lastIndexOf(name.toLowerCase()); if (i >= 0) { mv = pre.slice(i); pre = pre.slice(0, i); } }
  return { a: pre, mv, vs: m[2], d: m[3], res: m[4] || '', aMe: k === 'off' };
}

if (typeof module !== 'undefined') module.exports = { calcRole, koChance, calcBand, calcBands, calcFoe, calcKO, calcMove, calcParts, BAND_TXT, setText, blankMon, G, STATS, STAT_TXT, cid, parseSets, dexExtract, dexOf, foeSet, damage, speed, statsOf, spText, fieldOf, blankField, unpackSheet, dexName, speciesName, megaOf, spdCalc, SPD_COND };
