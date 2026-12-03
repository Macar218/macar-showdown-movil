// Macar Showdown (móvil) · lo que corre en la página de Showdown: tus equipos del PC, apuntes, calculadora,
// resumen del equipo y partidas que mandas al PC por Archivos (app OneDrive). Solo para jugar.
const VERSION = '__VERSION__';
const NS = 'msm.';
const LS = {
  get(k, d) { try { const v = localStorage.getItem(NS + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(NS + k); } catch (e) { /* nada */ } }
};
const CFG = Object.assign({ lang: 'en', capture: true, dock: true, names: '', main: '' }, LS.get('cfg', {}));
const saveCfg = () => LS.set('cfg', CFG);
const tt = (es, en) => (CFG.lang === 'es' ? es : en);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $q = (s, r = document) => r.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pct = x => `${(Math.round(x * 10) / 10).toFixed(1)}%`;

/* ---------------- Partidas en el móvil (IndexedDB) hasta mandarlas al PC ---------------- */
const idOf = m => String((m && m.summary && m.summary.id) || '');
const DB = {
  map: new Map(), db: null, err: '',
  async load() {
    try {
      DB.db = await new Promise((res, rej) => { const r = indexedDB.open('msm', 1); r.onupgradeneeded = () => r.result.createObjectStore('m', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const all = await new Promise((res, rej) => { const q = DB.db.transaction('m').objectStore('m').getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => rej(q.error); });
      for (const x of all) DB.map.set(x.id, x);
    } catch (e) { DB.err = String(e.message || e); }
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* nada */ }
  },
  /** Una partida ya mandada al PC no vuelve a quedar pendiente (Archivos no reemplaza: saldría otra copia «… 1.json» que el PC no lee). */
  put(m, dirty) {
    const old = DB.map.get(idOf(m)), sent = !!(old && (old.sent || !old.dirty));
    const x = { id: idOf(m), m, dirty: !!dirty && !sent, sent: sent || !dirty, t: (m.summary && m.summary.endedAt) || Date.now() };
    DB.map.set(x.id, x);
    if (DB.db) { try { DB.db.transaction('m', 'readwrite').objectStore('m').put(x); } catch (e) { UI.toast(tt('No se pudo guardar en el móvil', 'Could not save on the phone'), true); } }
    UI.dock();
    return x;
  },
  del(id) { DB.map.delete(id); if (DB.db) { try { DB.db.transaction('m', 'readwrite').objectStore('m').delete(id); } catch (e) { /* nada */ } } },
  get: id => DB.map.get(id),
  pending: () => [...DB.map.values()].filter(x => x.dirty),
  /** Mandadas hace más de 30 días: fuera del móvil (ya están en el PC). */
  prune() { const old = Date.now() - 30 * 864e5; for (const x of [...DB.map.values()]) if (!x.dirty && x.t < old) DB.del(x.id); },
  notes(mid, txt) {
    const x = DB.map.get(mid); if (!x) return;
    const m = Object.assign({}, x.m, { notes: txt || '' });
    if (hasLook(txt) && !m.mark) m.mark = { r: '', a: true };
    m.summary = Object.assign({}, m.summary, { notes: m.notes, mark: m.mark || null });
    DB.put(m, true);
  }
};

/* ---------------- Archivos del iPhone (app OneDrive dentro de Archivos) ---------------- */
const Files = {
  /** Abre Archivos para elegir .json. Tiene que llamarse en el mismo toque. */
  pick(multiple) {
    return new Promise(res => {
      document.querySelectorAll('input.msm-file').forEach(x => x.remove());
      const i = document.createElement('input');
      i.type = 'file'; i.className = 'msm-file'; i.accept = '.json,application/json'; i.multiple = !!multiple; i.hidden = true;
      i.addEventListener('change', () => { res([...(i.files || [])]); i.remove(); });
      document.body.appendChild(i);
      i.click();
    });
  },
  async json(f) { return JSON.parse(await f.text()); },
  /** Hoja de compartir (Guardar en Archivos → OneDrive). Sin ella, se descargan. */
  async send(list) {
    const files = list.map(x => new File([JSON.stringify(x.m)], matchFile(x.id), { type: 'application/json' }));
    if (navigator.canShare && navigator.share && navigator.canShare({ files })) { await navigator.share({ files }); return 'share'; }
    for (const f of files) {
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      await sleep(300);
    }
    return 'download';
  }
};

/* ---------------- Showdown: los dos clientes (como src/sdapp.js del PC) ---------------- */
function SD() {
  if (window.app && window.app.rooms) return window.app;
  const P = window.PS;
  if (!P || !P.rooms || !P.user) return null;
  return { ps: true, rooms: P.rooms, curRoom: P.room || null, user: { get: k => (k === 'name' ? P.user.name : k === 'named' ? !!P.user.named : null), trigger() {} }, send: (m, r) => P.send(m, r) };
}
const myName = () => { try { const a = SD(); return a && a.user && a.user.get('named') ? a.user.get('name') : ''; } catch (e) { return ''; } };
const myNames = () => [myName(), LS.get('lastName', '')].concat(String(CFG.names || '').split(',')).map(s => String(s || '').trim()).filter(Boolean);
function curBattle() {
  const a = SD();
  const r = a && a.curRoom;
  if (!r || !r.battle || !Array.isArray(r.battle.stepQueue)) return null;
  const id = r.id || r.roomid || '';
  if (/^(battle-)?game-bestof/.test(id)) return null;
  return { id, mid: matchId(id), turn: Math.max(0, r.battle.turn || 0), battle: r.battle, room: r };
}
const spriteUrl = n => { let id = ''; try { const s = window.Dex && Dex.species && Dex.species.get(n); id = (s && s.spriteid) || ''; } catch (e) { id = ''; } return `https://play.pokemonshowdown.com/sprites/gen5/${id || toId(n)}.png`; };
const sprite = (n, cls = '') => `<img class="msm-spr ${cls}" src="${esc(spriteUrl(n))}" alt="${esc(n)}" loading="lazy">`;

/** Showdown siempre en silencio (si lo activas, se vuelve a silenciar). */
function mute() {
  try { if (window.Storage && Storage.prefs && !Storage.prefs('mute')) Storage.prefs('mute', true); } catch (e) { /* nada */ }
  try { if (window.BattleSound && BattleSound.setMute && !BattleSound.muted) BattleSound.setMute(true); } catch (e) { /* nada */ }
  try { if (window.PS && PS.prefs && !PS.prefs.mute && PS.prefs.set) PS.prefs.set('mute', true); } catch (e) { /* nada */ }
}

/* ---------------- Lo que traes del PC: equipos.json, pc.json y ajustes.json ---------------- */
const REG_OLD = 'gen9championsvgc2026regmc';
const regOf = t => String((t && t.reg) || '').toLowerCase().replace(/[^a-z0-9]+/g, '').replace(/bo\d+$/, '') || REG_OLD;
const PCD = {
  teams: () => LS.get('teams', { at: 0, L: [] }),
  pc: () => LS.get('pc', { at: 0, L: [] }),
  set: () => LS.get('pcset', { at: 0 }),
  mu: () => LS.get('mu', { at: 0, T: {} }),
  /** Lee los archivos elegidos, sea cual sea el orden. Devuelve qué se cargó. */
  load(list) {
    const got = [];
    for (const { name, data } of list) {
      const n = String(name || '').toLowerCase();
      if (!Array.isArray(data)) {
        // matchups.json: { idDeEquipo: { rows: [{ name, arch, mons, a, b, notes, bn }] } }
        const vals = data && typeof data === 'object' ? Object.values(data) : [];
        if (/matchups/.test(n) || (vals.length && vals.every(v => v && Array.isArray(v.rows)))) {
          const T = {}; for (const k in data) T[k] = ((data[k] && data[k].rows) || []).map(r => ({ name: r.name || '', arch: r.arch || '', mons: (r.mons || []).filter(Boolean), a: r.a || [], b: r.b || [], notes: String(r.notes || '').slice(0, 2000), bn: String(r.bn || '').slice(0, 2000) }));
          LS.set('mu', { at: Date.now(), T }); got.push('matchups'); continue;
        }
        if (data && typeof data === 'object' && ('teamId' in data || 'showdownName' in data || /ajustes/.test(n))) { LS.set('pcset', { at: Date.now(), teamId: data.teamId || '', name: data.showdownName || '', reg: (data.reg && data.reg.id) || '' }); got.push('ajustes'); }
        continue;
      }
      const isPc = /(^|[^a-z])pc\.json$/.test(n) || data.some(x => x && (Array.isArray(x.calcs) || 'box' in x || 'abox' in x));
      if (isPc) { LS.set('pc', { at: Date.now(), L: data.filter(x => x && x.side !== 'foe' && x.text).map(x => ({ id: x.id, text: x.text, box: x.box || '', auto: x.auto || '', reg: regOf(x), calcs: (x.calcs || []).map(c => ({ t: c.t, k: c.k || '', n: c.n || '' })) })) }); got.push('pc'); }
      else if (data.some(x => x && typeof x.text === 'string')) { LS.set('teams', { at: Date.now(), L: data.filter(t => t && t.side !== 'foe' && t.text).map(t => ({ id: t.id, name: t.name || 'Team', notes: t.notes || '', text: t.text, reg: regOf(t), spd: t.spd || null, up: t.up || 0 })) }); got.push('equipos'); }
    }
    if (got.includes('ajustes') && CFG.main && CFG.main.startsWith('app:')) { CFG.main = ''; saveCfg(); }
    const s = PCD.set(); if (s.name && !String(CFG.names || '').split(',').map(x => x.trim()).includes(s.name)) { CFG.names = [CFG.names, s.name].filter(Boolean).join(', '); saveCfg(); }
    return got;
  }
};

/* ---------------- Equipos: los del PC y los de Showdown; principal y el del combate ---------------- */
const Teams = {
  /** Equipos de Showdown que no vienen del PC (los que creas en el móvil). */
  sd() {
    const out = [];
    try {
      const a = SD();
      if (a && a.ps && window.PS && PS.teams) {
        PS.teams.list.forEach(t => { if (t.folder !== 'Macar Showdown' && /champions/.test(t.format || '') && !t.isBox) { try { out.push({ key: `sd:${t.name}|${t.format}`, name: t.name, reg: t.format, text: window.Teams.export(window.Teams.unpack(t.packedTeam)), src: 'sd' }); } catch (e) { /* equipo raro */ } } });
      } else if (window.Storage && Storage.teams) {
        Storage.teams.forEach(t => { if (t.folder !== 'Macar Showdown' && /champions/.test(t.format || '')) { try { out.push({ key: `sd:${t.name}|${t.format}`, name: t.name, reg: t.format, text: Storage.exportTeam(Storage.unpackTeam(t.team)), src: 'sd' }); } catch (e) { /* equipo raro */ } } });
      }
    } catch (e) { /* Showdown aún no ha cargado */ }
    return out;
  },
  app: () => PCD.teams().L.map(t => Object.assign({ key: `app:${t.id}`, src: 'app' }, t)),
  all() { return Teams.app().concat(Teams.sd()); },
  /** El principal: el que elegiste aquí; si no, el que usas en el PC; si no, el primero. */
  main() {
    const A = Teams.all(), s = PCD.set();
    return (CFG.main && A.find(t => t.key === CFG.main)) || (s.teamId && A.find(t => t.key === `app:${s.teamId}`)) || A[0] || null;
  },
  /** El que llevas en el combate abierto (≥ 4 especies iguales); si no, el principal. */
  current(bt) {
    const prev = bt && bt.me && bt.me.team ? bt.me.team.map(x => x.species) : [];
    if (prev.length >= 4) {
      const A = Teams.all(), k = teamFor(prev, A.map(t => ({ id: t.key, text: t.text })));
      if (k) return A.find(t => t.key === k);
    }
    return Teams.main();
  },
  /** Mete (o actualiza) un equipo en la carpeta «Macar Showdown» del Teambuilder, como «Mandar mi equipo» del PC. */
  toShowdown(t) {
    const a = SD(), S = window.Storage, P = window.PS, T = window.Teams;
    const name = String(t.name || 'Macar Showdown').slice(0, 80), format = t.reg || REG_OLD, folder = 'Macar Showdown';
    if (a && a.ps) {
      if (!P.teams || !T || !T.import || !T.pack) throw new Error(tt('Showdown aún no ha cargado', 'Showdown has not loaded yet'));
      const team = T.import(t.text); if (!team || !team.length) throw new Error(tt('Equipo vacío', 'Empty team'));
      const packed = T.pack(team), old = P.teams.list.find(x => x.folder === folder && x.name === name && x.format === format);
      if (old) { old.packedTeam = packed; old.iconCache = null; } else P.teams.unshift({ name, format, packedTeam: packed, folder, iconCache: null, isBox: false });
      P.teams.save();
    } else {
      if (!S || !S.importTeam || !S.packTeam || !S.teams) throw new Error(tt('Showdown aún no ha cargado', 'Showdown has not loaded yet'));
      const team = S.importTeam(t.text); if (!team || !team.length) throw new Error(tt('Equipo vacío', 'Empty team'));
      const packed = S.packTeam(team), old = S.teams.find(x => x.folder === folder && x.name === name && x.format === format);
      if (old) { old.team = packed; old.iconCache = ''; } else S.teams.unshift({ name, format, team: packed, folder, iconCache: '' });
      S.saveTeams();
      try { a.user.trigger('saveteams'); } catch (e) { /* nada */ }
    }
  },
  /** Todos los del PC al Teambuilder. */
  allToShowdown() { let n = 0; for (const t of Teams.app().slice().reverse()) { try { Teams.toShowdown(t); n++; } catch (e) { return { n, err: e.message }; } } return { n }; },
  /** Tu matchup preparado en el PC contra estos 6 (≥ 4 iguales), con el equipo que llevas. */
  mu(bt) {
    const foe = bt && bt.foe ? bt.foe.team.map(x => cid(String(x.species).split('-')[0])) : [];
    if (foe.length < 4) return null;
    const cur = Teams.current(bt), T = PCD.mu().T, rows = cur && cur.src === 'app' ? T[cur.key.slice(4)] || [] : [];
    let best = null;
    for (const r of rows) { const n = r.mons.filter(x => foe.includes(cid(String(x).split('-')[0]))).length; if (n >= 4 && (!best || n > best.n)) best = { r, n }; }
    return best ? Object.assign({ team: cur }, best) : { none: true, team: cur, any: rows.length > 0 };
  },
  /** Cálculos de Mi PC de un Pokémon de un equipo (los de su caja; si no, los de esa especie en la regulación). */
  calcs(team, mon) {
    const L = PCD.pc().L, sp = cid(mon.species), base = cid(String(mon.species).split('-')[0]);
    const tid = team && team.src === 'app' ? team.key.slice(4) : '';
    const mine = tid ? L.filter(x => x.auto === `${tid}|${sp}` || x.auto === `${tid}|${base}`) : [];
    const found = mine.length ? mine : L.filter(x => { const s = cid(speciesOf(x.text)[0] || ''); return (s === sp || s === base) && (!team || x.reg === regOf(team)); });
    return found.flatMap(x => x.calcs || []);
  }
};

/* ---------------- Macar Dex: sets de los rivales (lo más usado), una vez al día ---------------- */
const MDex = {
  data: LS.get('dex', null),
  async refresh(force) {
    if (!force && MDex.data && Date.now() - MDex.data.t < 864e5) return;
    try {
      const get = f => fetch(`https://macar218.github.io/macar-dex/${f}`, { cache: 'no-store' }).then(r => (r.ok ? r.text() : ''));
      const [s, i] = await Promise.all([get('sets.js'), get('items.js')]);
      const sets = dexExtract(s, 'SETS'), csets = dexExtract(i, 'CSETS');
      if (sets || csets) { MDex.data = { t: Date.now(), sets: sets || (MDex.data && MDex.data.sets) || {}, csets: csets || (MDex.data && MDex.data.csets) || {} }; LS.set('dex', MDex.data); }
    } catch (e) { /* sin red: la copia de antes */ }
  }
};

/* ---------------- El combate abierto (como src/live.js del PC) ---------------- */
function readBattle(c) {
  if (!c) return null;
  const room = c.room, b = c.battle;
  const idOfP = x => String(x || '').replace(/^(p\d)[a-z]?: */, '$1: ');
  const fnt = new Set();
  const used = {}; // lo que cada uno ha enseñado de verdad en el combate (la hoja de equipo no cuenta)
  const use = (who, k, v) => { const u = used[idOfP(who)] = used[idOfP(who)] || { moves: [], item: '' }; if (k === 'item') u.item = v; else if (!u.moves.includes(v)) u.moves.push(v); };
  for (const l of b.stepQueue || []) {
    if (typeof l !== 'string') continue;
    const f = l.split('|');
    if (f[1] === 'faint') fnt.add(idOfP(f[2]));
    else if (f[1] === 'move' && !/\[from\]/.test(l)) use(f[2], 'move', f[3]);
    else if (f[1] === '-item' || f[1] === '-enditem') use(f[2], 'item', f[3]);
    else { const m = l.match(/\[from\] item: ([^|]+)/); if (m && f[2]) use(f[2], 'item', m[1]); }
  }
  const reqMons = (room.request && room.request.side && room.request.side.pokemon) || b.myPokemon || [];
  const mon = (p, req) => {
    const dead = fnt.has(idOfP(p.ident)) || (!!p.fainted && p.hp === 0);
    const o = { species: p.speciesForme || p.species || '', hp: dead ? 0 : p.maxhp && (p.hp > 0 || p.hpcolor) ? Math.round((p.hp / p.maxhp) * 1000) / 10 : 100, fainted: dead, status: p.status || '', boosts: Object.assign({}, p.boosts || {}), item: p.item || '', ability: p.ability || p.baseAbility || '', moves: (p.moveTrack || []).map(m => m[0]), ident: p.ident || '', used: used[idOfP(p.ident)] || { moves: [], item: '' } };
    if (req) {
      o.item = req.item || o.item; o.ability = req.ability || req.baseAbility || o.ability; o.moves = (req.moves || []).slice();
      const cnd = String(req.condition || ''), m = cnd.match(/^(\d+)\/(\d+)/);
      if (m) o.hp = Math.round((+m[1] / +m[2]) * 1000) / 10;
      if (cnd) o.fainted = / fnt$/.test(cnd) || cnd === '0 fnt';
      const st = cnd.split(' ')[1]; if (st && st !== 'fnt') o.status = st;
    }
    return o;
  };
  const findReq = p => reqMons.find(r => r.ident && p.ident && r.ident.replace(/^(p\d)[a-z]?:/, '$1:') === p.ident.replace(/^(p\d)[a-z]?:/, '$1:')) || reqMons.find(r => String(r.details || '').split(',')[0] === (p.speciesForme || ''));
  const side = (s, mine) => {
    if (!s) return null;
    const P = s.pokemon || [], act = new Set((s.active || []).filter(Boolean));
    const keep = [];
    for (const p of P) {
      const sp = String(p.speciesForme || p.species || '').replace(/-Mega(-[XYZ])?$/i, ''), j = keep.findIndex(q => String(q.speciesForme || q.species || '').replace(/-Mega(-[XYZ])?$/i, '') === sp);
      if (j < 0) keep.push(p); else if (act.has(p) || (!act.has(keep[j]) && (p.hp !== keep[j].hp || (p.moveTrack || []).length > (keep[j].moveTrack || []).length))) keep[j] = p;
    }
    const team = keep.map(p => mon(p, mine ? findReq(p) : null));
    if (mine) { const nid = x => String(x || '').replace(/^(p\d)[a-z]?:\s*/, '$1: '), base = x => String(x || '').replace(/-Mega(-[XYZ])?$/i, ''); for (const r of reqMons) { const sp = String(r.details || '').split(',')[0]; if (!team.some(t => (t.ident && nid(t.ident) === nid(r.ident)) || base(t.species) === base(sp))) team.push(mon({ speciesForme: sp, ident: r.ident }, r)); } }
    const active = (s.active || []).map(p => (p ? keep.indexOf(p) : -1)).filter(i => i >= 0);
    const cond = {}; for (const k in (s.sideConditions || {})) cond[k] = true;
    const pre = `|showteam|${s.sideid || ''}|`, sl = (b.stepQueue || []).find(l => typeof l === 'string' && l.startsWith(pre));
    return { name: s.name || '', team, active, cond, sheet: sl ? unpackSheet(sl.slice(pre.length)) : [] };
  };
  const meS = b.mySide || b.nearSide || (b.sides && b.sides[0]), foeS = (meS && meS.foe) || b.farSide || (b.sides && b.sides[1]);
  return { id: c.id, mid: c.mid, turn: b.turn || 0, ended: !!b.ended, weather: b.weather || '', pseudo: (b.pseudoWeather || []).map(x => x[0]), spectator: !reqMons.length, me: side(meS, true), foe: side(foeS, false) };
}

/* ---------------- Apuntes en directo y captura ---------------- */
const Live = {
  all: () => LS.get('live', {}),
  get: mid => Live.all()[mid] || '',
  set(mid, txt) {
    const L = Live.all();
    if (txt && txt.trim()) L[mid] = txt; else delete L[mid];
    const keys = Object.keys(L); if (keys.length > 30) for (const k of keys.slice(0, keys.length - 30)) delete L[k];
    LS.set('live', L);
    if (DB.get(mid)) DB.notes(mid, txt);
  },
  /** Marca o nota en el turno elegido (por defecto, el de ahora), en su sitio por turnos. */
  add(kind, text) {
    const b = curBattle(); if (!b) return null;
    const t = Live.pin != null ? Live.pin : b.turn;
    const w = LIVE.find(x => x.k === kind);
    const line = `[T${t}] ${w ? `${CFG.lang === 'es' ? w.es : w.en}: ` : ''}${text || ''}`;
    const cur = Live.get(b.mid).replace(/\n+$/, '');
    Live.set(b.mid, cur ? insertLine(cur, line, t) : line);
    Live.pin = null;
    return { mid: b.mid, t, w };
  },
  pin: null
};

const Cap = {
  seen: LS.get('seen', {}),
  tick() {
    if (!CFG.capture) return;
    const a = SD(); if (!a || !a.rooms) return;
    const me = myName(); if (me) LS.set('lastName', me);
    for (const id in a.rooms) {
      const r = a.rooms[id], b = r && r.battle;
      if (!b || !Array.isArray(b.stepQueue) || /^(battle-)?game-bestof/.test(id)) continue;
      const q = b.stepQueue;
      let fin = b.ended === true;
      for (let i = q.length - 1; !fin && i >= Math.max(0, q.length - 60); i--) if (/^\|(win|tie)\|/.test(q[i])) fin = true;
      const mid = matchId(id), notes = Live.get(mid), prev = Cap.seen[id] || { n: 0, h: '' };
      if (!fin || (q.length <= prev.n && notes === prev.h)) continue;
      const first = !prev.n;
      Cap.seen[id] = { n: q.length, h: notes };
      const ks = Object.keys(Cap.seen); if (ks.length > 50) delete Cap.seen[ks[0]];
      LS.set('seen', Cap.seen);
      try {
        const cur = Teams.current(readBattle({ id, mid, room: r, battle: b }));
        const m = buildMatch({ id, log: q.join('\n'), me: myNames(), notes, teams: cur && cur.src === 'app' ? [{ id: cur.key.slice(4), text: cur.text }] : [] });
        if (!m.summary.me || (!m.summary.turns && !m.summary.p1.name)) continue;
        const old = DB.get(m.summary.id);
        DB.put(old ? mergeMatch(old.m, m) : m, true);
        // Al acabar (también con /forfeit) sale su análisis, como en el PC: una vez por partida.
        if (first && m.summary.me && m.summary.result) { UI.endId = m.summary.id; LS.set('endId', UI.endId); UI.endT = null; UI.whyMore = ''; UI.open = true; UI.tab = 'end'; UI.paint(); UI.toast(tt('Partida guardada. Mándala al PC en ⚙.', 'Battle saved. Send it to the PC in ⚙.')); }
        else if (first) UI.toast(tt('Partida guardada. Mándala al PC en ⚙.', 'Battle saved. Send it to the PC in ⚙.'));
      } catch (e) { UI.toast(String(e.message || e), true); }
    }
  }
};

/* ---------------- Calculadora en el combate ---------------- */
const CS = { me: null, foe: null, field: null, fkey: '', picks: {} };
/** Tus Pokémon y los suyos con su set: tuyo = del equipo (SP exactos); suyo = hoja de equipo o lo más usado. PS, subidas y estado del combate. */
function calcSides(bt, team) {
  const mySets = team ? parseSets(team.text) : [];
  const D = MDex.data;
  const meL = [], foeL = [];
  const findSet = sp => mySets.find(s => cid(s.species) === cid(sp)) || mySets.find(s => cid(s.species) === cid(String(sp).split('-')[0]) || cid(megaOf(s)) === cid(sp));
  const myRaw = bt && bt.me ? bt.me.team : [];
  if (myRaw.length) {
    myRaw.forEach((x, i) => {
      const s = findSet(x.species);
      const m = s ? Object.assign({}, s) : foeSet(x.species, D, { item: x.item, ability: x.ability, moves: x.moves });
      meL.push(Object.assign(m, { hp: x.hp, boosts: x.boosts, status: x.status, fainted: x.fainted, active: bt.me.active.includes(i), slot: bt.me.active.indexOf(i) }));
    });
  } else for (const s of mySets) meL.push(Object.assign({}, s, { hp: 100, boosts: {}, status: '' }));
  const fRaw = bt && bt.foe ? bt.foe.team : [];
  fRaw.forEach((x, i) => {
    const sheet = (bt.foe.sheet || []).find(s => cid(s.species) === cid(x.species) || cid(s.species) === cid(String(x.species).split('-')[0]));
    const m = foeSet(x.species, D, { sheet, item: x.item, ability: x.ability, moves: x.moves }, CS.picks[cid(x.species)] || {});
    foeL.push(Object.assign(m, { hp: x.hp, boosts: x.boosts, status: x.status, fainted: x.fainted, active: bt.foe.active.includes(i), slot: bt.foe.active.indexOf(i) }));
  });
  return { me: meL, foe: foeL };
}
/** El elegido; si no, el de la izquierda en el campo (y si está KO, el otro). */
const pickI = (L, cur) => { const i = L.findIndex(m => cid(m.species) === cur); if (i >= 0) return i; const on = L.map((m, j) => [m, j]).filter(([m]) => m.active && !m.fainted).sort((a, b) => a[0].slot - b[0].slot); return on.length ? on[0][1] : 0; };

/* ---------------- Interfaz ---------------- */
const UI = {
  open: false, tab: 'notes', endId: LS.get('endId', ''), endT: null, whyMore: '', undo: null,
  mount() {
    if ($q('#msmRoot')) return;
    const st = document.createElement('style'); st.id = 'msmStyle'; st.textContent = CSS; document.head.appendChild(st);
    const root = document.createElement('div'); root.id = 'msmRoot'; root.className = 'msm';
    root.innerHTML = `<div id="msmSheet" hidden></div><div id="msmDock"></div><div id="msmToast"></div>`;
    document.body.appendChild(root);
    document.addEventListener('click', UI.click, true);
    document.addEventListener('input', UI.input, true);
    document.addEventListener('change', UI.input, true);
    window.addEventListener('resize', () => UI.place());
  },
  toast(msg, bad) {
    const el = $q('#msmToast'); if (!el) return;
    el.textContent = msg; el.className = 'show' + (bad ? ' bad' : '');
    clearTimeout(UI.tt); UI.tt = setTimeout(() => { el.className = ''; }, bad ? 4000 : 1800);
  },
  /** La barra de abajo: en combate, turno, marcas y los paneles; fuera, solo los paneles. */
  dock() {
    const el = $q('#msmDock'); if (!el) return;
    const b = curBattle(), pend = DB.pending().length, full = !!(b && CFG.dock);
    const t = b ? (Live.pin != null ? Live.pin : b.turn) : 0, n = b ? Live.get(b.mid).split('\n').filter(l => l.trim()).length : 0;
    const over = !!(b && DB.get(b.mid)), endTab = () => tab('end', '★', tt('Análisis de la partida', 'Battle analysis'), tt('Análisis', 'Analysis'));
    const key = `${b ? b.mid : ''}|${UI.muHit}|${t}|${n}|${Live.pin != null}|${UI.open}|${UI.tab}|${pend}|${CFG.lang}|${full}|${over}|${UI.endId || ''}`;
    document.body.classList.toggle('msm-on', full);
    if (key === UI.dockKey) return;
    UI.dockKey = key;
    const tab = (k, ic, l, s) => `<button class="msm-dk lab ${UI.open && UI.tab === k ? 'on' : ''}" data-tab="${k}" aria-label="${esc(l)}">${ic}<em>${esc(s)}</em>${k === 'pc' && pend ? `<small>${pend}</small>` : ''}</button>`;
    el.className = full ? 'full' : 'mini';
    el.innerHTML = full
      ? `${over ? endTab() : `<button class="msm-dk t ${Live.pin != null ? 'pin' : ''}" data-a="tcycle" title="${esc(tt('Turno (toca para el anterior)', 'Turn (tap for the previous one)'))}">T${t}</button>
        <button class="msm-dk look" data-mark="tolook" aria-label="${esc(tt('Por analizar', 'To analyse'))}">?</button><button class="msm-dk bad" data-mark="bplay" aria-label="${esc(tt('Mal hecho', 'Bad play'))}">✗</button><button class="msm-dk good" data-mark="gplay" aria-label="${esc(tt('Buena jugada', 'Good play'))}">✓</button>`}
        ${tab('notes', `✎${n ? `<small>${n}</small>` : ''}`, tt('Notas', 'Notes'), tt('Notas', 'Notes'))}${tab('calc', '±', tt('Calculadora', 'Calculator'), 'Calc')}${tab('team', '◉', tt('Tu equipo', 'Your team'), tt('Equipo', 'Team'))}${tab('rival', `◎${UI.muHit === b.mid ? '<small class="mu">MU</small>' : ''}`, tt('Su equipo', 'Their team'), tt('Rival', 'Rival'))}${tab('pc', '⚙', 'PC', 'PC')}`
      : `${UI.endId && DB.get(UI.endId) ? endTab() : ''}${tab('team', '◉', tt('Tu equipo', 'Your team'), tt('Equipo', 'Team'))}${tab('pc', '⚙', 'PC', 'PC')}`;
  },
  /** El panel va debajo del combate (para seguir viéndolo) y encima de la barra; en horizontal, a la derecha. */
  place() {
    const sh = $q('#msmSheet'); if (!sh || sh.hidden) return;
    const land = innerWidth > innerHeight;
    const rooms = [...document.querySelectorAll('.ps-room')].filter(x => x.offsetParent !== null && x.querySelector('.battle'));
    const bf = rooms.length ? rooms[rooms.length - 1].querySelector('.battle') : null;
    const r = bf && curBattle() ? bf.getBoundingClientRect() : null;
    const dk = $q('#msmDock'), dockH = dk && dk.classList.contains('full') ? dk.offsetHeight : 0;
    sh.classList.toggle('land', land);
    sh.classList.toggle('mini', !dockH);
    if (land) { sh.style.top = '0px'; sh.style.width = `${Math.max(300, Math.min(420, Math.round(innerWidth * 0.48)))}px`; }
    else { sh.style.width = ''; sh.style.top = `${Math.round(Math.max(0, Math.min(innerHeight * 0.5, r && r.bottom > 0 ? r.bottom : innerHeight * 0.15)))}px`; }
    sh.style.bottom = `${dockH}px`;
  },
  paint() {
    UI.dock();
    const sh = $q('#msmSheet'); if (!sh) return;
    sh.hidden = !UI.open;
    if (!UI.open) return;
    const b = curBattle(), bt = b ? readBattle(b) : null;
    let body = '';
    try {
      if (UI.tab === 'notes') body = UI.notesHTML(b);
      else if (UI.tab === 'calc') body = UI.calcHTML(bt);
      else if (UI.tab === 'team') body = UI.teamHTML(bt);
      else if (UI.tab === 'rival') body = UI.rivalHTML(bt);
      else if (UI.tab === 'end') body = UI.endHTML();
      else body = UI.pcHTML();
    } catch (e) { body = `<p class="msm-note bad">${esc(e.message || e)}</p>`; }
    const titles = { notes: tt('Notas', 'Notes'), calc: tt('Calculadora', 'Calculator'), team: tt('Tu equipo', 'Your team'), rival: tt('Su equipo', 'Their team'), end: tt('Análisis de la partida', 'Battle analysis'), pc: tt('PC y ajustes', 'PC & settings') };
    const keepTa = document.activeElement && document.activeElement.id === 'msmLive' ? { s: document.activeElement.selectionStart } : null;
        const sc = $q('#msmSheet .msm-sbody'), top = sc && UI.lastTab === UI.tab ? sc.scrollTop : 0;
    const open = [...document.querySelectorAll('#msmSheet details[data-k][open]')].map(x => x.dataset.k);
    sh.innerHTML = `<div class="msm-shead"><b>${titles[UI.tab]}</b><button class="msm-btn" data-a="close" aria-label="${esc(tt('Cerrar', 'Close'))}">✕</button></div><div class="msm-sbody">${body}</div>`;
    if (UI.lastTab === UI.tab) for (const k of open) { const d = sh.querySelector(`details[data-k="${k}"]`); if (d) d.open = true; }
    UI.lastTab = UI.tab;
    const sc2 = $q('#msmSheet .msm-sbody'); if (sc2) sc2.scrollTop = top;
    if (keepTa) { const ta = $q('#msmLive'); if (ta) { ta.focus(); ta.selectionStart = ta.selectionEnd = keepTa.s; } }
    UI.place();
  },

  notesHTML(b) {
    if (!b) return `<p class="msm-note">${tt('Abre un combate para apuntar.', 'Open a battle to take notes.')}</p>`;
    const t = Live.pin != null ? Live.pin : b.turn;
    const lines = Live.get(b.mid).split('\n').filter(l => l.trim());
    return `<div class="msm-row"><span class="msm-lbl">${tt('Turno', 'Turn')}</span><button class="msm-btn" data-a="tm">−</button><b class="msm-tn">T${t}</b><button class="msm-btn" data-a="tp">+</button>${Live.pin != null ? `<button class="msm-btn" data-a="tnow">${tt('Ahora', 'Now')} (T${b.turn})</button>` : ''}</div>
      <div class="msm-marks"><button class="msm-mk look" data-mark="tolook">? ${tt('Por analizar', 'To analyse')}</button><button class="msm-mk bad" data-mark="bplay">✗ ${tt('Mal hecho', 'Bad play')}</button><button class="msm-mk good" data-mark="gplay">✓ ${tt('Buena jugada', 'Good play')}</button></div>
      <div class="msm-row"><input id="msmNoteTxt" placeholder="${esc(tt('Nota en este turno', 'Note on this turn'))}" enterkeyhint="done" autocomplete="off"><button class="msm-btn primary" data-a="noteadd">+ T${t}</button></div>
      ${UI.linesHTML(b.mid, lines) || `<p class="msm-note">${tt('Un toque en ? ✗ ✓ de la barra marca el turno de ahora. Al acabar, la partida te pide el análisis.', 'A tap on ? ✗ ✓ in the bar marks the current turn. When it ends, the battle asks for your analysis.')}</p>`}
      <details class="msm-raw" data-k="raw"><summary>${tt('Editar todo el texto', 'Edit the whole text')}</summary><textarea id="msmLive" rows="6">${esc(Live.get(b.mid))}</textarea></details>`;
  },
  /** Las notas de una partida, una por línea con su × para borrarla (y «Deshacer» la última que borraste). */
  linesHTML(mid, lines) {
    const u = UI.undo && UI.undo.mid === mid;
    if (!lines.length && !u) return '';
    return `<div class="msm-lines">${u ? `<button class="msm-btn undo" data-a="nundo">↶ ${tt('Deshacer borrar', 'Undo delete')}</button>` : ''}${lines.map((l, i) => { const g = tagOf(l), n = turnOf(l); return `<div class="msm-line ${g ? (g.good ? 'good' : g.look ? 'look' : 'bad') : ''}"><span>${n != null ? `<b>T${n}</b> ` : ''}${esc(l.replace(/^\s*\[T\d+\]\s*/, ''))}</span><button class="msm-x" data-ndel="${esc(mid)}|${i}" aria-label="${esc(tt('Borrar', 'Delete'))}">×</button></div>`; }).join('')}</div>`;
  },
  /** Al acabar (también con /forfeit): como la ventana del PC. Por analizar, motivos, notas de lo que hiciste mal o bien y lo que te llevas. */
  endHTML() {
    const x = UI.endId && DB.get(UI.endId);
    if (!x) return `<p class="msm-note">${tt('Aquí sale el análisis de tu última partida al acabarla.', 'The analysis of your last battle shows up here when it ends.')}</p>`;
    const m = x.m, s = m.summary || {}, me = s.me || 'p1', op = me === 'p1' ? 'p2' : 'p1', mk = m.mark || {}, rv = m.review || {};
    const res = s.result === 'win' ? tt('Victoria', 'Win') : s.result === 'loss' ? tt('Derrota', 'Loss') : tt('Empate', 'Tie');
    const on = new Set(rv.why || []), first = s.result === 'win' ? GOOD : WHY, rest = s.result === 'win' ? WHY : GOOD;
    const more = UI.whyMore === x.id, shown = more ? first.concat(rest) : first.concat(rest.filter(w => on.has(w.k)));
    const lines = UI.notesOf(x.id).split('\n').filter(l => l.trim()), t = UI.endT != null ? UI.endT : (s.turns || 0);
    const aTxt = mk.a === 'done' ? `🎯 ${tt('Analizada', 'Analysed')}` : mk.a ? `🔍 ${tt('Por analizar', 'To analyse')}` : `+ ${tt('Para analizar', 'To analyse')}`;
    return `<div class="msm-endh ${s.result || ''}"><b>${res}</b><span>vs ${esc((s[op] && s[op].name) || '?')}</span><small>${s.turns || 0} ${tt('turnos', 'turns')}${x.sent ? ` · ${tt('ya mandada al PC', 'already sent to the PC')}` : ''}</small></div>
      <p class="msm-h">${tt('Análisis', 'Analysis')}</p>
      <button class="msm-mka ${mk.a === 'done' ? 'done' : mk.a ? 'pend' : ''}" data-a="enda">${aTxt}</button>
      <p class="msm-h">${s.result === 'loss' ? tt('¿Por qué has perdido?', 'Why did you lose?') : tt('¿Qué ha decidido la partida?', 'What decided the battle?')}</p>
      <div class="msm-why">${shown.map(w => `<button class="msm-chip ${GOOD_K.has(w.k) ? 'g' : 'b'} ${on.has(w.k) ? 'on' : ''}" data-why="${w.k}">${esc(tt(w.es, w.en))}</button>`).join('')}${more ? '' : `<button class="msm-chip more" data-a="whymore">+ ${tt('Más motivos', 'More reasons')}</button>`}</div>
      <p class="msm-h">${tt('Notas', 'Notes')}</p>
      <div class="msm-row"><span class="msm-lbl">${tt('Turno', 'Turn')}</span><button class="msm-btn" data-a="etm">−</button><b class="msm-tn">${t ? `T${t}` : tt('General', 'General')}</b><button class="msm-btn" data-a="etp">+</button></div>
      <div class="msm-row"><input id="msmEndTxt" placeholder="${esc(tt('Qué ha pasado y qué harías', 'What happened and what you would do'))}" autocomplete="off"></div>
      <div class="msm-marks"><button class="msm-mk bad" data-enote="bplay">✗ ${tt('Mal hecho', 'Bad play')}</button><button class="msm-mk good" data-enote="gplay">✓ ${tt('Buena jugada', 'Good play')}</button><button class="msm-mk" data-enote="note">✎ ${tt('Nota', 'Note')}</button></div>
      ${UI.linesHTML(x.id, lines)}
      <p class="msm-h">${tt('Lo que te llevas', 'Your takeaway')}</p>
      <textarea id="msmLesson" rows="3" placeholder="${esc(tt('Notas finales: qué aprendes de esta partida', 'Final notes: what you learn from this battle'))}">${esc(rv.lesson || '')}</textarea>
      <button class="msm-btn primary wide" data-a="close">${tt('Hecho', 'Done')}</button>`;
  },
  /** Cambia el análisis de la partida abierta en «Análisis» y la deja para mandar al PC. */
  endSave(f) {
    const x = UI.endId && DB.get(UI.endId); if (!x) return;
    DB.put(f(x.m), true);
  },
  /** Notas de una partida: las del combate (Live) y, si ya se guardó, las de la partida. */
  notesOf: mid => { const x = DB.get(mid); return Live.get(mid) || (x && x.m.notes) || ''; },

  calcHTML(bt) {
    const team = Teams.current(bt);
    const S = calcSides(bt, team);
    if (!bt || !S.me.length || !S.foe.length) return `<p class="msm-note">${tt('La calculadora sale en el combate: tus 6 y los suyos.', 'The calculator shows up in battle: your 6 and theirs.')}</p>`;
    let out = '';
    const mi = pickI(S.me, CS.me), fi = pickI(S.foe, CS.foe);
    const me = S.me[mi], foe = S.foe[fi];
    // Campo del combate: se rehace cada turno; lo que cambies a mano dura hasta el siguiente.
    const fkey = `${bt.id}|${bt.turn}`;
    if (!CS.field || CS.fkey !== fkey) { CS.field = fieldOf(bt); CS.fkey = fkey; }
    const chips = (L, side, sel) => L.map((m, i) => `<button class="msm-pk ${i === sel ? 'on' : ''} ${m.active ? 'act' : ''} ${m.fainted ? 'ko' : ''}" data-cp="${side}:${cid(m.species)}" aria-label="${esc(m.species)}">${sprite(m.species)}${!m.fainted && m.hp < 100 ? `<i style="width:${Math.max(0, m.hp)}%"></i>` : ''}</button>`).join('');
    out += `<div class="msm-pks"><span class="msm-lbl">${tt('Tú', 'You')}</span>${chips(S.me, 'me', mi)}</div>`;
    out += `<div class="msm-pks"><span class="msm-lbl">${tt('Rival', 'Foe')}</span>${chips(S.foe, 'foe', fi)}</div>`;
    out += UI.resultHTML(me, foe, CS.field);
    if (foe.guess && (foe.items.length > 1 || foe.spreads.length > 1)) {
      const p = foe.pick || {};
      out += `<div class="msm-alt"><small>${tt('Su set (lo más usado; toca para cambiar)', 'Their set (most used; tap to change)')}</small>${foe.items.map((it, i) => `<button class="msm-chip ${(p.item || 0) === i ? 'on' : ''}" data-fpick="${cid(foe.species)}:item:${i}">${esc(it)}</button>`).join('')}${foe.spreads.map((s, i) => `<button class="msm-chip ${(p.spread || 0) === i ? 'on' : ''}" data-fpick="${cid(foe.species)}:spread:${i}">${esc(s.nature)} ${s.sp.join('/')}</button>`).join('')}</div>`;
    } else if (!foe.guess) out += `<p class="msm-note">${tt('Su set: de su hoja de equipo (reparto, el más usado).', 'Their set: from their team sheet (spread, the most used).')}</p>`;
    else if (!MDex.data) out += `<p class="msm-note">${tt('Sin datos de la Macar Dex todavía (hace falta conexión).', 'No Macar Dex data yet (needs a connection).')}</p>`;
    return out + UI.fieldHTML(CS.field) + UI.myCalcsHTML(team, me, foe);
  },
  /** Velocidad, quién va antes y el daño en las dos direcciones (combate y libre). */
  resultHTML(me, foe, F) {
    const vMe = speed(me, F, 'me'), vFoe = speed(foe, F, 'foe');
    const first = vMe === vFoe ? 'tie' : (vMe > vFoe) !== !!F.tr ? 'me' : 'foe';
    const head = (m, v, who) => `<div class="msm-mon"><b>${esc(m.species)}</b><span class="msm-spe ${first === who ? 'fast' : first === 'tie' ? 'tie' : ''}">Spe ${v}</span><small class="msm-hp">${m.fainted ? 'KO' : pct(m.hp)}${m.status ? ` · ${esc(m.status)}` : ''}${Object.entries(m.boosts || {}).filter(([, x]) => x).map(([k, x]) => ` · ${x > 0 ? '+' : ''}${x} ${STAT_TXT[k] || k}`).join('')}</small><small>${esc([m.item, m.ability].filter(Boolean).join(' · ') || '—')}</small><small>${esc(m.nature)} · ${esc(spText(m) || '—')}</small></div>`;
    let out = `<div class="msm-vs">${head(me, vMe, 'me')}${head(foe, vFoe, 'foe')}</div>`;
    out += `<p class="msm-first ${first}">${first === 'tie' ? tt('Empate de velocidad', 'Speed tie') : first === 'me' ? tt('Te mueves antes', 'You move first') : tt('Se mueve antes', 'They move first')}${F.tr ? ' (Trick Room)' : ''}</p>`;
    const rows = (att, def, side, cls) => (att.moves || []).map(mv => damage(att, def, mv, F, side)).filter(Boolean).map(r => (r.err
      ? `<div class="msm-dmg"><b>${esc(r.move)}</b><span>—</span></div>`
      : `<div class="msm-dmg ${cls} ${r.kon === 1 ? (r.koc >= 0.999 ? 'k1' : 'k1r') : r.kon === 2 ? 'k2' : ''}"><b>${esc(r.move)}${r.spread ? ' <small>spread</small>' : ''}</b><span>${pct(r.pLo)} – ${pct(r.pHi)}</span><small>${esc(r.ko || '')}</small><i style="width:${Math.min(100, r.pHi)}%"></i></div>`)).join('');
    out += `<p class="msm-h">${esc(me.species)} → ${esc(foe.species)}</p>${rows(me, foe, 'me', 'off') || '<p class="msm-note">—</p>'}`;
    out += `<p class="msm-h">${esc(foe.species)} → ${esc(me.species)}</p>${rows(foe, me, 'foe', 'def') || '<p class="msm-note">—</p>'}`;
    return out;
  },
  fieldHTML(F) {
    const tg = (k, l, on) => `<button class="msm-chip ${on ? 'on' : ''}" data-fld="${k}">${l}</button>`;
    const sel = (k, L, v) => `<select data-fsel="${k}"><option value="">${k === 'weather' ? tt('Sin clima', 'No weather') : tt('Sin campo', 'No terrain')}</option>${L.map(x => `<option ${v === x ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
    const fsum = [F.weather, F.terrain && `${F.terrain} Terrain`, F.tr && 'Trick Room', F.me.tw && tt('tu Tailwind', 'your Tailwind'), F.foe.tw && tt('su Tailwind', 'their Tailwind'), (F.me.ref || F.me.ls || F.me.veil) && tt('tus pantallas', 'your screens'), (F.foe.ref || F.foe.ls || F.foe.veil) && tt('sus pantallas', 'their screens'), F.me.hh && 'Helping Hand', F.crit && 'Crit'].filter(Boolean).join(' · ') || tt('nada', 'nothing');
    return `<details class="msm-fld" data-k="fld"><summary>${tt('Campo', 'Field')}: ${esc(fsum)}</summary>
      <div class="msm-row">${sel('weather', ['Sun', 'Rain', 'Sand', 'Snow'], F.weather)}${sel('terrain', ['Electric', 'Grassy', 'Psychic', 'Misty'], F.terrain)}${tg('tr', 'Trick Room', F.tr)}${tg('crit', 'Crit', F.crit)}</div>
      <div class="msm-row"><span class="msm-lbl">${tt('Tú', 'You')}</span>${tg('me.tw', 'Tailwind', F.me.tw)}${tg('me.hh', 'Helping Hand', F.me.hh)}${tg('me.ref', 'Reflect', F.me.ref)}${tg('me.ls', 'Light Screen', F.me.ls)}${tg('me.veil', 'Aurora Veil', F.me.veil)}</div>
      <div class="msm-row"><span class="msm-lbl">${tt('Rival', 'Foe')}</span>${tg('foe.tw', 'Tailwind', F.foe.tw)}${tg('foe.hh', 'Helping Hand', F.foe.hh)}${tg('foe.ref', 'Reflect', F.foe.ref)}${tg('foe.ls', 'Light Screen', F.foe.ls)}${tg('foe.veil', 'Aurora Veil', F.foe.veil)}</div></details>`;
  },
  /** Tus cálculos de Mi PC de ese Pokémon (contra ese rival, si lo hay). */
  myCalcsHTML(team, me, foe) {
    let L = Teams.calcs(team, me);
    if (foe) { const f = cid(String(foe.species).split('-')[0]); L = L.filter(c => cid(c.t).includes(f)); }
    if (!L.length) return '';
    return `<p class="msm-h">${tt('Tus cálculos (Mi PC)', 'Your calcs (My PC)')}</p>${UI.calcList(L, me.species, true)}`;
  },
  /** Tus cálculos como en el PC: ofensivos y defensivos, por grupos de KO (bien → roll → mal), con el rival, el resultado y el texto en colores. */
  calcList(L, species, compact) {
    const en = CFG.lang !== 'es', row = (c, k) => {
      const b = calcBand(c.t, k), foe = calcFoe(c.t, k), ko = calcKO(c.t), p = calcParts(c.t, k);
      const txt = p ? `<span class="${p.aMe ? 'cme' : 'cfoe'}">${esc(p.a)}</span>${p.mv ? `<b class="cmv">${esc(p.mv)}</b>` : ''}${esc(p.vs)}<span class="${p.aMe ? 'cfoe' : 'cme'}">${esc(p.d)}</span>${p.res ? `<span class="cres">${esc(p.res)}</span>` : ''}` : esc(c.t);
      return `<div class="msm-crow b-${b || 'none'}"><span class="msm-cdeco">${foe ? sprite(foe) : '<i></i>'}${ko ? `<em class="msm-cko ${b || 'none'}">${esc(ko)}</em>` : ''}</span><span class="msm-ct">${c.n ? `<b>${esc(c.n)}</b>` : ''}${txt}</span></div>`;
    };
    const R = L.map(c => ({ t: c.t, n: c.n, k: calcRole(c, species) }));
    return ['off', 'def'].map(k => {
      const S = R.filter(c => c.k === k);
      if (!S.length) return '';
      return `<div class="msm-csec"><p class="msm-ck ${k}">${k === 'off' ? tt('Ofensivos', 'Offensive') : tt('Defensivos', 'Defensive')} <small>${S.length}</small></p>${calcBands(S, k).map(g => `${compact && g.L.length === S.length && !g.b ? '' : `<div class="msm-cband ${g.b || 'none'}">${esc(BAND_TXT[k][g.b][en ? 1 : 0])} <small>${g.L.length}</small></div>`}${g.L.map(c => row(c, k)).join('')}`).join('')}</div>`;
    }).join('');
  },

  teamHTML(bt) {
    const A = Teams.all(), cur = Teams.current(bt), main = Teams.main();
    if (!A.length) return `<p class="msm-note">${tt('Aún no hay equipos. En ⚙ → «Cargar del PC» elige equipos.json, pc.json y ajustes.json en OneDrive › Macar Showdown.', 'No teams yet. In ⚙ → «Load from PC» pick equipos.json, pc.json and ajustes.json in OneDrive › Macar Showdown.')}</p>`;
    const regTxt = r => String(r || '').replace(/^gen9championsvgc\d+/, '').toUpperCase().replace(/^REG(\w)(\w)$/, 'Reg $1-$2').replace(/^REG/, 'Reg ');
    const opts = A.map(t => `<option value="${esc(t.key)}" ${main && t.key === main.key ? 'selected' : ''}>${esc(t.name)} · ${esc(regTxt(t.reg))}${t.src === 'sd' ? ' (Showdown)' : ''}</option>`).join('');
    let out = `<label class="msm-f">${tt('Equipo principal', 'Main team')}<select id="msmMain">${opts}</select></label>`;
    if (cur && main && cur.key !== main.key) out += `<p class="msm-note">${tt('En este combate llevas', 'In this battle you have')} <b>${esc(cur.name)}</b>.</p>`;
    if (!cur) return out;
    out += `<div class="msm-thead"><b>${esc(cur.name)}</b><small>${esc(regTxt(cur.reg))}</small>${cur.src === 'app' ? `<button class="msm-btn" data-a="tsd">${tt('A Showdown', 'To Showdown')}</button>` : ''}</div>`;
    if (cur.notes) out += `<p class="msm-tnotes">${esc(cur.notes)}</p>`;
    out += parseSets(cur.text).map((m, i) => {
      const st = statsOf(m), spd = cur.spd && (cur.spd[cid(String(m.species).split('-')[0])] || cur.spd[cid(m.species)]);
      const calcs = Teams.calcs(cur, m), sp = (spd && spd.list) || [];
      return `<details class="msm-card" data-k="m${i}"><summary>${sprite(m.species)}<span><b>${esc(m.name || m.species)}</b><small>${esc([m.item, m.ability].filter(Boolean).join(' · '))}</small></span>${st ? `<em>Spe ${st.spe}</em>` : ''}</summary>
        <div class="msm-cbody"><p class="msm-set">${esc(m.nature)} · ${esc(spText(m) || '—')}</p>
        ${st ? `<div class="msm-stats">${STATS.map(k => `<span><small>${STAT_TXT[k]}</small>${st[k]}</span>`).join('')}</div>` : ''}
        <div class="msm-moves">${m.moves.map(x => `<span>${esc(x)}</span>`).join('')}</div>
        ${sp.length ? `<p class="msm-h">${tt('Velocidades', 'Speeds')}</p><ul class="msm-spd">${sp.map(e => { const r = spdCalc(m, e, MDex.data); return `<li class="${r ? r.res : ''}"><span>${esc(e.foe)}${e.lbl ? ` <small>${esc(e.lbl)}</small>` : ''}${e.cond && e.cond !== 'n' && SPD_COND[e.cond] ? ` <small>· ${esc(tt(SPD_COND[e.cond][0], SPD_COND[e.cond][1]))}</small>` : ''}</span>${r ? `<b>${r.a} vs ${r.b} · ${r.res === 'out' ? tt('Superas', 'Faster') : r.res === 'tie' ? tt('Empate', 'Tie') : tt('No superas', 'Slower')}</b>` : ''}</li>`; }).join('')}</ul>${spd.note ? `<p class="msm-note">${esc(spd.note)}</p>` : ''}` : ''}
        ${calcs.length ? `<p class="msm-h">${tt('Cálculos (Mi PC)', 'Calcs (My PC)')}</p>${UI.calcList(calcs, m.species)}` : ''}</div></details>`;
    }).join('');
    return out;
  },

  /** Su hoja de equipo, siempre a mano: lo que trae (de su hoja o lo más usado), lo que ya ha enseñado y cómo va cada uno. */
  rivalHTML(bt) {
    if (!bt || !bt.foe || !bt.foe.team.length) return `<p class="msm-note">${tt('Su equipo sale aquí al empezar el combate: su hoja de equipo si la enseña y, si no, lo más usado de la Macar Dex.', 'Their team shows up here when the battle starts: their team sheet if it is open and, if not, the most used sets from the Macar Dex.')}</p>`;
    const team = Teams.current(bt), S = calcSides(bt, team), sheet = (bt.foe.sheet || []).length > 0;
    // Tus 6 como están ahora (subidas, parálisis, Tailwind, clima; Scarf), para ver a quién supera cada uno de los suyos. Con Trick Room va antes el más lento.
    const F = fieldOf(bt), TR = !!F.tr, mineL = S.me.length ? S.me : (team ? parseSets(team.text) : []);
    const mine = mineL.map(x => ({ m: x, v: speed(x, F, 'me') }));
    const bst = m => { const b = (m.boosts && m.boosts.spe) || 0; return b ? ` (${b > 0 ? '+' : ''}${b})` : ''; };
    let out = UI.muHTML(bt) + `<div class="msm-thead"><b>${esc(bt.foe.name || tt('Rival', 'Foe'))}</b><small>${sheet ? tt('Hoja de equipo', 'Team sheet') : tt('Sin hoja: lo más usado', 'No sheet: most used')}</small><button class="msm-btn" data-a="rcopy">${tt('Copiar texto', 'Copy text')}</button></div>`;
    out += S.foe.map((m, i) => {
      const raw = bt.foe.team[i] || {}, u = raw.used || { moves: [], item: '' }, seen = new Set(u.moves.map(cid)), v = speed(m, F, 'foe');
      const grp = (L, cls, ic) => (L.length ? `<span class="${cls}"><b>${ic}</b>${L.map(x => `<span title="${esc(x.m.species)} ${x.v}">${sprite(x.m.species)}<small>${x.v}${bst(x.m)}</small></span>`).join('')}</span>` : '');
      const first = x => (TR ? v < x.v : v > x.v), after = x => (TR ? v > x.v : v < x.v);
      const spd = mine.length ? `<div class="msm-rvsp">${grp(mine.filter(first), 'up', TR ? tt('Antes (TR)', 'First (TR)') : tt('Supera', 'Outspeeds'))}${grp(mine.filter(x => v === x.v), 'eq', tt('Empata', 'Ties'))}${grp(mine.filter(after), 'dn', TR ? tt('Después (TR)', 'Later (TR)') : tt('Más lento', 'Slower'))}</div>` : '';
      const fast = Object.assign({}, m, { sp: m.sp.slice(0, 5).concat([32]), nature: /Timid|Jolly|Hasty|Naive/.test(m.nature) ? m.nature : 'Timid', boosts: {}, status: '' }), vmax = speed(fast, null, 'foe');
      const slow = Object.assign({}, m, { sp: m.sp.slice(0, 5).concat([0]), nature: /Brave|Quiet|Relaxed|Sassy/.test(m.nature) ? m.nature : 'Brave', boosts: {}, status: '' }), vmin = speed(slow, null, 'foe');
      const itemSeen = u.item && cid(u.item) === cid(m.item);
      return `<div class="msm-rv ${m.fainted ? 'ko' : ''} ${m.active ? 'act' : ''}">
        <div class="msm-rvh">${sprite(m.species)}<span><b>${esc(m.species)}</b><small><i class="${itemSeen ? 'seen' : ''}">${esc(m.item || '—')}</i> · ${esc(m.ability || '—')}</small></span><span class="msm-rvst"><em>${m.fainted ? 'KO' : pct(m.hp)}${m.status ? ` ${esc(m.status)}` : ''}</em><small>Spe ${v}${bst(m)}</small></span><button class="msm-btn" data-rcalc="${cid(m.species)}" aria-label="${esc(tt('Calcular', 'Calc'))}">±</button></div>
        <div class="msm-moves">${m.moves.filter(Boolean).map(x => `<span class="${seen.has(cid(x)) ? 'seen' : ''}">${esc(x)}</span>`).join('')}</div>
        <small class="msm-rvs">${esc(m.nature || '—')}${m.guess ? ` <i>(${tt('lo más usado', 'most used')})</i>` : ''} · ${esc(spText(m) || '—')} · Spe ${vmin}–${vmax}</small>${spd}</div>`;
    }).join('');
    out += `<p class="msm-note">${tt('Subrayado: lo que ya ha usado en el combate. El reparto (SP) es el más usado con su naturaleza; Spe con ese reparto y, al lado, de la mínima a la máxima posible. Supera / Más lento: contra tus 6 como están ahora (subidas, parálisis, Tailwind, clima y Scarf); con Trick Room, quién va antes. La mínima–máxima, sin subidas.', 'Underlined: what they have already used in the battle. The spread (SP) is the most used with that nature; Spe with that spread and, next to it, from the slowest to the fastest possible. Outspeeds / Slower: against your 6 as they are now (boosts, paralysis, Tailwind, weather and Scarf); under Trick Room, who moves first. The min–max is without boosts.')}</p>`;
    return out;
  },
  /** Tu matchup del PC: Plan A / Plan B (2 leads + 2 atrás), a tener en cuenta y cómo usar el Plan B. */
  muHTML(bt) {
    const h = Teams.mu(bt);
    if (!h) return '';
    if (h.none) return h.team && h.team.src === 'app' ? `<p class="msm-note">${h.any ? tt('Sin matchup preparado contra estos 6.', 'No matchup prepared against these 6.') : PCD.mu().at ? tt('Sin matchups para este equipo.', 'No matchups for this team.') : tt('Tus matchups: en ⚙ → «Cargar del PC» añade matchups.json.', 'Your matchups: in ⚙ → «Load from PC» add matchups.json.')}</p>` : '';
    const r = h.r;
    const plan = (l, t) => (l || []).some(Boolean) ? `<div class="msm-plan"><b>${t}</b><span>${l.slice(0, 2).filter(Boolean).map(n => sprite(n)).join('')}</span><i>+</i><span>${l.slice(2, 4).filter(Boolean).map(n => sprite(n)).join('')}</span></div>` : '';
    const txt = (t, v) => (String(v || '').trim() ? `<p class="msm-mutxt"><b>${t}</b> ${esc(String(v).trim())}</p>` : '');
    const body = plan(r.a, 'Plan A') + plan(r.b, 'Plan B') + txt(tt('A tener en cuenta', 'Keep in mind'), r.notes) + txt(tt('Cómo usar el Plan B', 'How to use Plan B'), r.bn);
    return `<div class="msm-mu"><div class="msm-muh"><span>${tt('Tu matchup', 'Your matchup')}</span><b>${esc(r.name || tt('Sin nombre', 'No name'))}</b><small>${h.n}/6</small></div>${r.arch ? `<small class="msm-muarch">${esc(r.arch)}</small>` : ''}${body || `<p class="msm-note">${tt('Guardado sin plan: complétalo en Matchups del PC.', 'Saved without a plan: fill it in Matchups on the PC.')}</p>`}</div>`;
  },
  /** Su equipo en texto de Showdown, al portapapeles (para pegarlo en el Teambuilder o en tus notas). */
  async rcopy() {
    const b = curBattle(), bt = b && readBattle(b);
    if (!bt || !bt.foe) return;
    const txt = calcSides(bt, Teams.current(bt)).foe.map(setText).join('\n\n');
    try { await navigator.clipboard.writeText(txt); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (er) { /* nada */ } ta.remove(); }
    UI.toast(tt('Copiado', 'Copied'));
  },

  pcHTML() {
    const T = PCD.teams(), P = PCD.pc(), S = PCD.set(), pend = DB.pending().length;
    const when = x => (x.at ? new Date(x.at).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : tt('nunca', 'never'));
    return `<p class="msm-h">${tt('Traer del PC', 'From the PC')}</p>
      <button class="msm-btn primary wide" data-a="load">📂 ${tt('Cargar del PC', 'Load from PC')}</button>
      <p class="msm-note">${tt('En OneDrive › Macar Showdown elige equipos.json, pc.json, ajustes.json y matchups.json (todos a la vez). Tus equipos van solos al Teambuilder, en la carpeta «Macar Showdown».', 'In OneDrive › Macar Showdown pick equipos.json, pc.json, ajustes.json and matchups.json (all at once). Your teams go to the Teambuilder on their own, in the «Macar Showdown» folder.')}</p>
      <div class="msm-kv"><span>${tt('Equipos', 'Teams')}</span><b>${T.L.length} · ${when(T)}</b><span>${tt('Cálculos', 'Calcs')}</span><b>${P.L.reduce((a, x) => a + x.calcs.length, 0)} · ${when(P)}</b><span>${tt('Ajustes', 'Settings')}</span><b>${when(S)}</b><span>Matchups</span><b>${Object.values(PCD.mu().T).reduce((a, x) => a + x.length, 0)} · ${when(PCD.mu())}</b></div>
      <p class="msm-h">${tt('Mandar al PC', 'To the PC')}</p>
      <button class="msm-btn ${pend ? 'primary' : ''} wide" data-a="send" ${pend ? '' : 'disabled'}>⇪ ${pend ? tt(`Mandar ${pend} partida${pend > 1 ? 's' : ''} al PC`, `Send ${pend} battle${pend > 1 ? 's' : ''} to the PC`) : tt('Todo mandado', 'All sent')}</button>
      ${pend ? `<button class="msm-btn wide" data-a="sentok">✓ ${tt('Ya están en el PC: darlas por mandadas', 'Already on the PC: mark them as sent')}</button>` : ''}
      <p class="msm-note">${tt('Cada partida se manda una vez: lo que apuntes después se queda en el móvil. Guárdalas en OneDrive › Macar Showdown › partidas. Cierra la app del PC mientras juegas aquí: si no, también captura la partida y salen dos.', 'Each battle is sent once: what you note afterwards stays on the phone. Save them in OneDrive › Macar Showdown › partidas. Close the PC app while you play here: otherwise it captures the battle too and you get two.')}</p>
      <p class="msm-h">${tt('Ajustes', 'Settings')}</p>
      <label class="msm-check"><input type="checkbox" id="msmCap" ${CFG.capture ? 'checked' : ''}> ${tt('Guardar mis combates al terminar', 'Save my battles when they end')}</label>
      <label class="msm-check"><input type="checkbox" id="msmDockOn" ${CFG.dock ? 'checked' : ''}> ${tt('Barra de abajo en el combate', 'Bottom bar in battle')}</label>
      <label class="msm-f">${tt('Tus nombres de Showdown (comas)', 'Your Showdown names (commas)')}<input id="msmNames" value="${esc(CFG.names || '')}" autocapitalize="off" autocomplete="off"></label>
      <div class="msm-seg"><button data-lang="en" class="${CFG.lang === 'en' ? 'on' : ''}">English</button><button data-lang="es" class="${CFG.lang === 'es' ? 'on' : ''}">Español</button></div>
      <p class="msm-note">${tt('Showdown va siempre en silencio. Juega con el móvil en vertical.', 'Showdown is always muted. Play with the phone upright.')} · Macar Showdown ${VERSION}</p>`;
  },

  click(e) {
    const el = e.target.closest && e.target.closest('#msmRoot [data-a], #msmRoot [data-tab], #msmRoot [data-mark], #msmRoot [data-lang], #msmRoot [data-cp], #msmRoot [data-fld], #msmRoot [data-fpick], #msmRoot [data-rcalc], #msmRoot [data-ndel], #msmRoot [data-why], #msmRoot [data-enote]');
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    const d = el.dataset, a = d.a;
    if (d.tab) {
      if (d.tab === 'end') { const b = curBattle(); if (b && DB.get(b.mid) && UI.endId !== b.mid) { UI.endId = b.mid; LS.set('endId', b.mid); UI.endT = null; } }
      if (UI.open && UI.tab === d.tab) UI.open = false; else { UI.open = true; UI.tab = d.tab; } UI.paint(); return;
    }
    if (d.ndel) {
      const i = d.ndel.lastIndexOf('|'), mid = d.ndel.slice(0, i), n = +d.ndel.slice(i + 1);
      const txt = UI.notesOf(mid), L = txt.split('\n').filter(l => l.trim());
      if (!L[n]) return;
      UI.undo = { mid, txt };
      L.splice(n, 1); Live.set(mid, L.join('\n'));
      UI.toast(tt('Nota borrada', 'Note deleted')); UI.paint(); return;
    }
    if (d.why) {
      UI.endSave(m => { const w = new Set((m.review && m.review.why) || []); if (w.has(d.why)) w.delete(d.why); else w.add(d.why); return applyReview(m, { why: REVIEW_KEYS.filter(k => w.has(k)) }); });
      UI.paint(); return;
    }
    if (d.enote) {
      const x = UI.endId && DB.get(UI.endId); if (!x) return;
      const i = $q('#msmEndTxt'), v = i ? i.value.trim() : '';
      if (d.enote === 'note' && !v) { UI.toast(tt('Escribe la nota', 'Write the note'), true); return; }
      const w = LIVE.find(z => z.k === d.enote), t = UI.endT != null ? UI.endT : ((x.m.summary && x.m.summary.turns) || 0);
      const line = `${t ? `[T${t}] ` : ''}${w ? `${tt(w.es, w.en)}: ` : ''}${v}`;
      const cur = UI.notesOf(x.id).replace(/\n+$/, '');
      Live.set(x.id, cur ? (t ? insertLine(cur, line, t) : `${line}\n${cur}`) : line);
      UI.toast(t ? `T${t} ✎` : '✎'); UI.paint(); return;
    }
    if (d.mark) { const r = Live.add(d.mark); if (r) UI.toast(`T${r.t} · ${tt(r.w.es, r.w.en)}`); UI.paint(); return; }
    if (d.lang) { CFG.lang = d.lang; saveCfg(); UI.paint(); return; }
    if (d.cp) { const [side, k] = d.cp.split(':'); CS[side] = k; UI.paint(); return; }
    if (d.fld) { const F = CS.field, [s, k] = d.fld.split('.'); if (k) F[s][k] = !F[s][k]; else F[s] = !F[s]; UI.paint(); return; }
    if (d.rcalc) { CS.foe = d.rcalc; UI.tab = 'calc'; UI.paint(); return; }
    if (a === 'close') { UI.open = false; UI.paint(); }
    else if (a === 'tcycle') { const b = curBattle(); if (!b) return; const cur = Live.pin != null ? Live.pin : b.turn; Live.pin = cur - 1 < Math.max(0, b.turn - 3) ? null : cur - 1; UI.paint(); }
    else if (a === 'tm' || a === 'tp') { const b = curBattle(); const cur = Live.pin != null ? Live.pin : b ? b.turn : 0; Live.pin = Math.max(0, cur + (a === 'tp' ? 1 : -1)); if (b && Live.pin === b.turn) Live.pin = null; UI.paint(); }
    else if (a === 'tnow') { Live.pin = null; UI.paint(); }
    else if (a === 'noteadd') { const i = $q('#msmNoteTxt'), v = i ? i.value.trim() : ''; if (!v) { UI.toast(tt('Escribe la nota', 'Write the note'), true); return; } const r = Live.add('', v); if (r) UI.toast(`T${r.t} ✎`); UI.paint(); }
    else if (a === 'tsd') { const b = curBattle(), t = Teams.current(b && readBattle(b)); try { Teams.toShowdown(t); UI.toast(tt('En el Teambuilder', 'In the Teambuilder')); } catch (er) { UI.toast(er.message, true); } }
    else if (a === 'rcopy') UI.rcopy();
    else if (a === 'nundo') { if (UI.undo) { Live.set(UI.undo.mid, UI.undo.txt); UI.undo = null; UI.toast(tt('Recuperada', 'Restored')); } UI.paint(); }
    else if (a === 'enda') { UI.endSave(m => { const r = (m.mark && m.mark.r) || '', cur = m.mark && m.mark.a; const na = cur === true ? 'done' : cur === 'done' ? false : true; const x = Object.assign({}, m, { mark: r || na ? { r, a: na } : null }); x.summary = Object.assign({}, m.summary, { mark: x.mark }); return x; }); UI.paint(); }
    else if (a === 'whymore') { UI.whyMore = UI.endId; UI.paint(); }
    else if (a === 'etm' || a === 'etp') { const x = DB.get(UI.endId), max = (x && x.m.summary && x.m.summary.turns) || 0, cur = UI.endT != null ? UI.endT : max; UI.endT = Math.max(0, Math.min(max, cur + (a === 'etp' ? 1 : -1))); UI.paint(); }
    else if (a === 'sentok') { for (const x of DB.pending()) DB.put(x.m, false); UI.toast(tt('Dadas por mandadas', 'Marked as sent')); UI.paint(); }
    else if (a === 'load') UI.load();
    else if (a === 'send') UI.send();
  },
  async load() {
    const L = await Files.pick(true);
    if (!L.length) return;
    const data = [];
    for (const f of L) { try { data.push({ name: f.name, data: await Files.json(f) }); } catch (er) { /* no es JSON */ } }
    const got = PCD.load(data);
    if (!got.length) { UI.toast(tt('No eran archivos de Macar Showdown', 'Those were not Macar Showdown files'), true); return; }
    const lbl = { equipos: tt('equipos', 'teams'), pc: tt('cálculos', 'calcs'), ajustes: tt('ajustes', 'settings'), matchups: 'matchups' };
    let msg = `${tt('Cargado', 'Loaded')}: ${got.map(x => lbl[x]).join(', ')}`;
    if (got.includes('equipos')) { const r = Teams.allToShowdown(); msg += r.err ? ` · ${r.err}` : ` · ${tt(`${r.n} en el Teambuilder`, `${r.n} in the Teambuilder`)}`; }
    UI.toast(`✓ ${msg}`, false);
    UI.paint();
  },
  async send() {
    const list = DB.pending();
    if (!list.length) return;
    try {
      const how = await Files.send(list);
      for (const x of list) { const y = DB.get(x.id); if (y && y.m === x.m) DB.put(y.m, false); }
      UI.toast(how === 'share' ? tt(`${list.length} mandadas`, `${list.length} sent`) : tt('Descargadas: muévelas a OneDrive › Macar Showdown › partidas', 'Downloaded: move them to OneDrive › Macar Showdown › partidas'));
    } catch (e) { UI.toast(e && e.name === 'AbortError' ? tt('Cancelado', 'Cancelled') : String((e && e.message) || e), true); }
    UI.paint();
  },
  input(e) {
    const t = e.target, id = t && t.id;
    if (t && t.dataset && t.dataset.fsel && t.closest && t.closest('#msmRoot')) { e.stopPropagation(); if (e.type === 'change') { CS.field[t.dataset.fsel] = t.value; UI.paint(); } return; }
    if (!id || !/^msm/.test(id)) return;
    e.stopPropagation();
    if (id === 'msmLive') { const b = curBattle(); if (b) Live.set(b.mid, t.value); }
    else if (id === 'msmLesson') UI.endSave(m => applyReview(m, { lesson: t.value }));
    else if (id === 'msmMain' && e.type === 'change') { CFG.main = t.value; saveCfg(); UI.paint(); }
    else if (id === 'msmNames' && e.type === 'change') { CFG.names = t.value; saveCfg(); }
    else if (id === 'msmCap') { CFG.capture = t.checked; saveCfg(); }
    else if (id === 'msmDockOn') { CFG.dock = t.checked; saveCfg(); UI.paint(); }
  }
};

/* ---------------- Arranque ---------------- */
function start() {
  const go = async () => {
    UI.mount();
    await DB.load();
    DB.prune();
    UI.paint();
    MDex.refresh();
    let last = '';
    setInterval(() => {
      mute();
      Cap.tick();
      // Repinta el panel abierto cuando cambia el combate (turno, PS, quién está en el campo), salvo si estás escribiendo.
      const b = curBattle();
      const k = b ? `${b.mid}|${b.battle.stepQueue.length}|${b.room.request ? b.room.request.rqid : ''}` : '';
      const ae = document.activeElement, typing = !!(ae && ae.closest && ae.closest('#msmSheet') && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName));
      // Vista previa con un matchup preparado: aviso una vez por combate y el botón Rival marcado (abrir el panel taparía la elección de tus 4).
      if (b) { const h = Teams.mu(readBattle(b)); UI.muHit = h && h.r ? b.mid : ''; if (UI.muHit && UI.muSeen !== b.mid) { UI.muSeen = b.mid; if (b.turn === 0) UI.toast(tt(`Tienes matchup: ${h.r.name || 'sin nombre'} · ◎ Rival`, `You have a matchup: ${h.r.name || 'no name'} · ◎ Rival`)); } } else UI.muHit = '';
      if (k !== last && !typing) { last = k; if (UI.open && UI.tab !== 'pc') UI.paint(); else UI.dock(); }
      else UI.dock();
    }, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { Cap.tick(); mute(); } });
    // Si cierras el combate justo al acabar (p. ej. tras /forfeit), se guarda antes de quitarlo.
    const guard = (o, f) => { if (o && typeof o[f] === 'function' && !o[f].__msm) { const fn = o[f]; o[f] = function () { try { Cap.tick(); } catch (e) { /* nada */ } return fn.apply(this, arguments); }; o[f].__msm = true; } };
    const hook = () => { guard(window.app, 'removeRoom'); guard(window.app, 'leaveRoom'); guard(window.PS, 'leave'); guard(window.PS, 'removeRoom'); };
    hook(); setTimeout(hook, 3000); setTimeout(hook, 10000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
}
if (window.__msmDev) window.__msm = { DB, UI, Live, Cap, Teams, PCD, Files, MDex, CS, LS, CFG, readBattle, curBattle, calcSides, buildMatch, matchFile };
start();
