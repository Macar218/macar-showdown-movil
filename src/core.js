// Macar Showdown (móvil) · lo que corre en la página de Showdown: archivos (OneDrive por la app Archivos), equipos, apuntes, captura y visor.
const VERSION = '__VERSION__';
const NS = 'msm.';
const LS = {
  get(k, d) { try { const v = localStorage.getItem(NS + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(NS + k); } catch (e) { /* nada */ } }
};
const CFG = Object.assign({ lang: 'en', capture: true, bar: true }, LS.get('cfg', {}));
const saveCfg = () => LS.set('cfg', CFG);
const tt = (es, en) => (CFG.lang === 'es' ? es : en);
const lbl = w => (CFG.lang === 'es' ? w.es : w.en);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $q = (s, r = document) => r.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------------- Partidas en el móvil (IndexedDB: cabe mucho más que en localStorage) ---------------- */
// Cada partida: { id, m, dirty, b }. dirty = capturada o cambiada en el móvil y aún sin mandar al PC.
const idOf = m => String((m && m.summary && m.summary.id) || matchId(brief(m, []).id || ''));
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
  put(m, dirty) {
    const id = idOf(m), x = { id, m, dirty: !!dirty, b: brief(m, myNames()) };
    DB.map.set(id, x);
    if (DB.db) { try { DB.db.transaction('m', 'readwrite').objectStore('m').put(x); } catch (e) { UI.toast(tt('No se pudo guardar en el móvil', 'Could not save on the phone'), true); } }
    UI.paint();
    return x;
  },
  get: id => DB.map.get(id),
  pending: () => [...DB.map.values()].filter(x => x.dirty),
  /** Apuntas algo en un combate que ya está guardado: se cambia y queda por mandar. */
  notes(mid, txt) {
    const x = DB.map.get(mid); if (!x) return;
    const m = Object.assign({}, x.m, { notes: txt || '' });
    if (hasLook(txt) && !m.mark) m.mark = { r: '', a: true };
    m.summary = Object.assign({}, m.summary, { notes: m.notes, mark: m.mark || null });
    DB.put(m, true);
  }
};

/* ---------------- Archivos del iPhone (app OneDrive dentro de Archivos): elegir y mandar ---------------- */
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
  /** Manda las partidas con la hoja de compartir (Guardar en Archivos → OneDrive). Sin ella, se descargan. */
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
/** El combate que estás viendo (sala actual con battle). */
function curBattle() {
  const a = SD();
  const r = a && a.curRoom;
  if (!r || !r.battle || !Array.isArray(r.battle.stepQueue)) return null;
  const id = r.id || r.roomid || '';
  if (/^battle-game-bestof/.test(id) || /^game-bestof/.test(id)) return null;
  return { id, mid: matchId(id), turn: Math.max(0, r.battle.turn || 0), battle: r.battle };
}
const spriteUrl = n => { let id = ''; try { const s = window.Dex && Dex.species && Dex.species.get(n); id = (s && s.spriteid) || ''; } catch (e) { id = ''; } return `https://play.pokemonshowdown.com/sprites/gen5/${id || toId(n)}.png`; };
const monsHTML = (L, cls = '') => `<span class="msm-mons ${cls}">${(L || []).slice(0, 6).map(n => `<img src="${esc(spriteUrl(n))}" alt="${esc(n)}" title="${esc(n)}" loading="lazy">`).join('')}</span>`;

/* ---------------- Equipos: de equipos.json (el del PC) al Teambuilder de Showdown ---------------- */
const REG_OLD = 'gen9championsvgc2026regmc';
const regOf = t => String((t && t.reg) || '').toLowerCase().replace(/[^a-z0-9]+/g, '').replace(/bo\d+$/, '') || REG_OLD;
const Teams = {
  list: () => LS.get('teams', { at: 0, L: [] }),
  /** Lee equipos.json del PC (los rivales no). */
  fromData(data) {
    if (!Array.isArray(data)) throw new Error(tt('Ese archivo no es equipos.json', 'That file is not equipos.json'));
    const L = data.filter(t => t && t.side !== 'foe' && t.text).map(t => ({ id: t.id, name: t.name, notes: t.notes || '', text: t.text || '', reg: regOf(t), up: t.up || 0 }));
    LS.set('teams', { at: Date.now(), L });
    return L;
  },
  /** Mete (o actualiza) un equipo en la carpeta «Macar Showdown» del Teambuilder, como «Mandar mi equipo» del PC. */
  toShowdown(t) {
    const a = SD(), S = window.Storage, P = window.PS, T = window.Teams;
    const name = String(t.name || 'Macar Showdown').slice(0, 80), format = t.reg || REG_OLD, folder = 'Macar Showdown';
    if (a && a.ps) {
      if (!P.teams || !T || !T.import || !T.pack) throw new Error(tt('Showdown aún no ha cargado', 'Showdown has not loaded yet'));
      const team = T.import(t.text); if (!team || !team.length) throw new Error(tt('Equipo vacío', 'Empty team'));
      const packed = T.pack(team), old = P.teams.list.find(x => x.folder === folder && x.name === name);
      if (old) { old.packedTeam = packed; old.format = format; old.iconCache = null; } else P.teams.unshift({ name, format, packedTeam: packed, folder, iconCache: null, isBox: false });
      P.teams.save();
    } else {
      if (!S || !S.importTeam || !S.packTeam || !S.teams) throw new Error(tt('Showdown aún no ha cargado', 'Showdown has not loaded yet'));
      const team = S.importTeam(t.text); if (!team || !team.length) throw new Error(tt('Equipo vacío', 'Empty team'));
      const packed = S.packTeam(team), old = S.teams.find(x => x.folder === folder && x.name === name);
      if (old) { old.team = packed; old.format = format; old.iconCache = ''; } else S.teams.unshift({ name, format, team: packed, folder, iconCache: '' });
      S.saveTeams();
      try { a.user.trigger('saveteams'); } catch (e) { /* nada */ }
    }
  }
};

/* ---------------- Apuntes en directo y captura ---------------- */
const Live = {
  all: () => LS.get('live', {}),
  get: mid => Live.all()[mid] || '',
  set(mid, txt) {
    const L = Live.all();
    if (txt && txt.trim()) L[mid] = txt; else delete L[mid];
    // Solo las de los últimos combates: las viejas ya están en su partida.
    const keys = Object.keys(L); if (keys.length > 30) for (const k of keys.slice(0, keys.length - 30)) delete L[k];
    LS.set('live', L);
    if (DB.get(mid)) DB.notes(mid, txt);
  },
  add(kind) {
    const b = curBattle(); if (!b) return null;
    const t = Live.pin != null ? Live.pin : b.turn;
    const w = LIVE.find(x => x.k === kind);
    const line = `[T${t}] ${w ? `${lbl(w)}: ` : ''}`;
    const cur = Live.get(b.mid).replace(/\n+$/, '');
    Live.set(b.mid, (cur ? cur + '\n' : '') + line);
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
      // Se guarda al terminar y otra vez si el registro crece o apuntas algo después (con la sala aún abierta).
      if (!fin || (q.length <= prev.n && notes === prev.h)) continue;
      const first = !prev.n;
      Cap.seen[id] = { n: q.length, h: notes };
      const ks = Object.keys(Cap.seen); if (ks.length > 50) delete Cap.seen[ks[0]];
      LS.set('seen', Cap.seen);
      try {
        const log = q.join('\n');
        const m = buildMatch({ id, log, me: myNames(), notes, teams: Teams.list().L });
        // Solo tus combates (los que miras de otros no se guardan) y con algo dentro.
        if (!m.summary.me || (!m.summary.turns && !m.summary.p1.name)) continue;
        const old = DB.get(m.summary.id);
        DB.put(old ? mergeMatch(old.m, m) : m, true);
        if (first) UI.toast(tt('Partida guardada en el móvil', 'Battle saved on the phone'));
      } catch (e) { UI.toast(String(e.message || e), true); }
    }
  }
};

/* ---------------- Partidas guardadas (lista) ---------------- */
const Games = {
  /** Partidas del PC elegidas en Archivos: se quedan en el móvil para verlas. Si la tuya tiene cambios sin mandar, se juntan las notas. */
  importData(list) {
    let n = 0;
    for (const m of list) {
      if (!m || !m.log) continue;
      const old = DB.get(idOf(m));
      if (old && old.dirty) { const x = Object.assign({}, old.m, { notes: mergeNotes(old.m.notes, m.notes) }); x.summary = Object.assign({}, x.summary, { notes: x.notes }); DB.put(x, true); }
      else DB.put(m, false);
      n++;
    }
    return n;
  },
  async open() {
    const files = await Files.pick(true);
    if (!files.length) return;
    UI.toast(tt('Leyendo…', 'Reading…'));
    const L = [];
    for (const f of files) { try { L.push(await Files.json(f)); } catch (e) { /* no es una partida */ } }
    const n = Games.importData(L);
    UI.toast(n ? tt(`${n} partidas en el móvil`, `${n} battles on the phone`) : tt('Ninguna partida en esos archivos', 'No battles in those files'), !n);
  },
  async send() {
    const list = DB.pending();
    if (!list.length) { UI.toast(tt('Nada por mandar', 'Nothing to send')); return; }
    try {
      const how = await Files.send(list);
      // Solo se dan por mandadas las que no cambiaron mientras tanto.
      for (const x of list) { const y = DB.get(x.id); if (y && y.m === x.m) DB.put(y.m, false); }
      UI.toast(how === 'share' ? tt(`${list.length} mandadas`, `${list.length} sent`) : tt('Descargadas: muévelas a OneDrive › Macar Showdown › partidas', 'Downloaded: move them to OneDrive › Macar Showdown › partidas'));
    } catch (e) { UI.toast(e && e.name === 'AbortError' ? tt('Cancelado', 'Cancelled') : String((e && e.message) || e), true); }
  },
  rows() {
    const F = UI.f;
    return [...DB.map.values()].map(x => Object.assign({ file: x.id, queued: x.dirty }, x.b))
      .filter(x => x.mine !== false || F.k === 'all')
      .filter(x => F.k === 'look' ? x.look : F.k === 'done' ? x.done : F.k === 'win' ? x.res === 'win' : F.k === 'loss' ? x.res === 'loss' : true)
      .filter(x => !F.q || toId(x.op).includes(toId(F.q)) || (x.opP || []).some(s => toId(s).includes(toId(F.q))))
      .sort((a, b) => b.t - a.t);
  }
};

/* ---------------- Visor de partidas y análisis básico ---------------- */
const V = {
  m: null, id: '', B: null, dirty: false, tab: 'notes', add: { kind: 'bad', k: '', text: '' },
  open(id) {
    const x = DB.get(id), m = x && x.m;
    if (!m || !m.log) { UI.toast(tt('No se encontró la partida', 'Battle not found'), true); return; }
    V.m = m; V.id = id; V.dirty = false;
    V.notes = m.notes || ''; V.why = new Set((m.review && m.review.why) || []); V.lesson = (m.review && m.review.lesson) || ''; V.done = !!(m.mark && m.mark.a === 'done');
    V.b = x.b || brief(m, myNames());
    V.render();
  },
  render() {
    let el = $q('#msmViewer');
    if (!el) { el = document.createElement('div'); el.id = 'msmViewer'; el.className = 'msm'; document.body.appendChild(el); }
    const b = V.b;
    el.innerHTML = `<div class="msm-vtop"><button class="msm-btn" data-v="close">← ${tt('Atrás', 'Back')}</button>
      <div class="msm-vtitle"><b>vs ${esc(b.op || '?')}</b> <span class="msm-res ${b.res || ''}">${b.res === 'win' ? 'W' : b.res === 'loss' ? 'L' : '–'}</span> <small>${new Date(b.t).toLocaleDateString()}</small></div>
      <button class="msm-btn primary" data-v="save" ${V.dirty ? '' : 'disabled'}>${tt('Guardar', 'Save')}</button></div>
      <div class="msm-vbody"><div class="msm-vleft"><div class="msm-stage"><div class="msm-scale"></div></div>
      <div class="msm-ctl"><button class="msm-btn" data-v="first">⏮</button><button class="msm-btn" data-v="prev">‹</button><span class="msm-turn">T<b id="msmVT">0</b></span><button class="msm-btn" data-v="next">›</button><button class="msm-btn" data-v="play" id="msmVP">▶</button><button class="msm-btn" data-v="last">⏭</button></div></div>
      <div class="msm-vright"><div class="msm-tabs"><button data-vt="notes" class="${V.tab === 'notes' ? 'on' : ''}">${tt('Apuntes', 'Notes')}</button><button data-vt="review" class="${V.tab === 'review' ? 'on' : ''}">${tt('Análisis', 'Review')}</button></div>
      <div id="msmVPane"></div></div></div>`;
    V.mount();
    V.pane();
  },
  mount() {
    try { if (V.B) V.B.destroy(); } catch (e) { /* nada */ }
    const box = $q('#msmViewer .msm-scale');
    const $ = window.jQuery || window.$;
    if (!window.Battle || !$) { box.innerHTML = `<p class="msm-note">${tt('El reproductor de Showdown no está disponible.', 'Showdown replay player not available.')}</p>`; return; }
    const $f = $('<div class="battle"></div>'), $l = $('<div class="battle-log msm-hidelog"></div>');
    $(box).append($f, $l);
    V.B = new window.Battle({ id: `msm-${V.id}`, $frame: $f, $logFrame: $l, log: V.m.log.split('\n'), isReplay: true, paused: true, autoresize: false });
    try { V.B.setMute(true); } catch (e) { /* nada */ }
    try { V.B.seekTurn(0); if (V.b.side === 'p2') { V.B.setViewpoint('p2'); V.B.seekTurn(0, true); } } catch (e) { /* nada */ }
    V.fit();
    clearInterval(V.iv);
    V.iv = setInterval(() => { const t = $q('#msmVT'); if (!t || !V.B) { clearInterval(V.iv); return; } t.textContent = Math.max(0, V.B.turn); const p = $q('#msmVP'); if (p) p.textContent = V.B.paused ? '▶' : '❚❚'; }, 300);
  },
  fit() {
    const st = $q('#msmViewer .msm-stage'), sc = $q('#msmViewer .msm-scale');
    if (!st || !sc) return;
    const k = Math.min(1, st.clientWidth / 640);
    sc.style.transform = `scale(${k})`; st.style.height = `${Math.ceil(360 * k)}px`;
  },
  seek(t) { if (!V.B) return; try { V.B.seekTurn(Math.max(0, t), true); } catch (e) { /* nada */ } },
  pane() {
    const el = $q('#msmVPane'); if (!el) return;
    if (V.tab === 'notes') {
      const kinds = [['bad', tt('✗ Mal hecho', '✗ Done badly')], ['none', tt('💬 Comentario', '💬 Comment')], ['good', tt('✓ Bien hecho', '✓ Done well')]];
      const A = V.add, L = A.kind === 'good' ? GOOD : A.kind === 'bad' ? WHY : [];
      const lines = V.notes.split('\n').filter(l => l.trim());
      el.innerHTML = `<div class="msm-add"><div class="msm-seg">${kinds.map(([k, l]) => `<button data-vk="${k}" class="${A.kind === k ? 'on ' + k : ''}">${l}</button>`).join('')}</div>
        ${L.length ? `<select id="msmVK"><option value="">${A.kind === 'good' ? tt('¿Qué hiciste bien?', 'What did you do well?') : tt('¿Qué fallaste?', 'What did you get wrong?')}</option>${L.map(w => `<option value="${w.k}" ${A.k === w.k ? 'selected' : ''}>${esc(lbl(w))}</option>`).join('')}</select>` : ''}
        <div class="msm-row"><input id="msmVTxt" placeholder="${esc(tt('Qué pasó y qué harías', 'What happened and what you would do'))}" value="${esc(A.text)}"><button class="msm-btn primary" data-v="add">+ T<span id="msmVT2">${V.B ? Math.max(0, V.B.turn) : 0}</span></button><button class="msm-btn" data-v="addgen" title="${esc(tt('Nota general', 'General note'))}">+ ${tt('General', 'General')}</button></div></div>
        <div class="msm-lines">${lines.length ? lines.map(l => { const t = tagOf(l), n = turnOf(l); return `<div class="msm-line ${t ? (t.good ? 'good' : t.look ? 'look' : 'bad') : ''}" ${n != null ? `data-vgo="${n}"` : ''}>${n != null ? `<b>T${n}</b> ` : ''}${esc(l.replace(/^\s*\[T\d+\]\s*/, ''))}</div>`; }).join('') : `<p class="msm-note">${tt('Sin apuntes todavía.', 'No notes yet.')}</p>`}</div>
        <details class="msm-raw"><summary>${tt('Editar todo el texto', 'Edit the whole text')}</summary><textarea id="msmVNotes" rows="6">${esc(V.notes)}</textarea></details>`;
    } else {
      const chip = w => `<button class="msm-chip ${GOOD.includes(w) ? 'good' : ''} ${V.why.has(w.k) ? 'on' : ''}" data-vw="${w.k}">${esc(lbl(w))}</button>`;
      el.innerHTML = `<p class="msm-h">${tt('Mal hecho', 'Done badly')}</p><div class="msm-chips">${WHY.map(chip).join('')}</div>
        <p class="msm-h">${tt('Bien hecho', 'Done well')}</p><div class="msm-chips">${GOOD.map(chip).join('')}</div>
        <p class="msm-h">${tt('Lo que te llevas', 'What you take away')}</p><textarea id="msmVLesson" rows="3">${esc(V.lesson)}</textarea>
        <label class="msm-check"><input type="checkbox" id="msmVDone" ${V.done ? 'checked' : ''}> ${tt('Analizada', 'Analysed')}</label>`;
    }
  },
  touch() { V.dirty = true; const s = $q('#msmViewer [data-v="save"]'); if (s) s.disabled = false; },
  addNote(general) {
    const A = V.add, w = A.kind === 'none' ? null : WHY.concat(GOOD).find(x => x.k === A.k);
    const text = String(A.text || '').trim().replace(/\s*\n\s*/g, ' ');
    if (A.kind !== 'none' && !w) { UI.toast(A.kind === 'good' ? tt('Elige qué hiciste bien', 'Choose what you did well') : tt('Elige qué fallaste', 'Choose what you got wrong'), true); return; }
    if (A.kind === 'none' && !text) { UI.toast(tt('Escribe tu comentario', 'Write your comment'), true); return; }
    const turn = general ? null : (V.B ? Math.max(0, V.B.turn) : 0);
    const line = `${turn != null ? `[T${turn}] ` : ''}${w ? `${lbl(w)}: ` : ''}${text}`;
    V.notes = insertLine(V.notes, line, turn);
    A.text = '';
    V.touch(); V.pane();
  },
  save() {
    const x = applyReview(V.m, { notes: V.notes, why: [...V.why], lesson: V.lesson, done: V.done });
    DB.put(x, true);
    V.m = x; V.dirty = false;
    const s = $q('#msmViewer [data-v="save"]'); if (s) s.disabled = true;
    UI.toast(tt('Guardado. Mándalo al PC desde Partidas.', 'Saved. Send it to the PC from Battles.'));
  },
  close() {
    if (V.dirty && !confirm(tt('Hay cambios sin guardar. ¿Salir sin guardar?', 'Unsaved changes. Leave without saving?'))) return;
    try { if (V.B) V.B.destroy(); } catch (e) { /* nada */ }
    V.B = null; clearInterval(V.iv);
    const el = $q('#msmViewer'); if (el) el.remove();
    UI.paint();
  }
};

/* ---------------- Interfaz ---------------- */
const UI = {
  open: false, tab: 'battle', f: { k: 'mine', q: '' }, openTeam: null,
  mount() {
    if ($q('#msmRoot')) return;
    const st = document.createElement('style'); st.id = 'msmStyle'; st.textContent = CSS; document.head.appendChild(st);
    const root = document.createElement('div'); root.id = 'msmRoot'; root.className = 'msm';
    root.innerHTML = `<div id="msmBar"></div><button id="msmTab" title="Macar Showdown">M</button><div id="msmSheet" hidden></div><div id="msmToast"></div>`;
    document.body.appendChild(root);
    document.addEventListener('click', UI.click, true);
    document.addEventListener('input', UI.input, true);
    document.addEventListener('change', UI.input, true);
    window.addEventListener('resize', () => V.fit());
    UI.paint();
  },
  toast(msg, bad) {
    const el = $q('#msmToast'); if (!el) return;
    el.textContent = msg; el.className = 'show' + (bad ? ' bad' : '');
    clearTimeout(UI.tt); UI.tt = setTimeout(() => { el.className = ''; }, bad ? 4000 : 1800);
  },
  /** La barra de marcas a un lado del combate: un toque = una marca en el turno de ahora. */
  bar() {
    const el = $q('#msmBar'); if (!el) return;
    const b = CFG.bar && !UI.open && !$q('#msmViewer') ? curBattle() : null;
    if (!b) { el.hidden = true; UI.barKey = ''; return; }
    const t = Live.pin != null ? Live.pin : b.turn, n = Live.get(b.mid).split('\n').filter(l => l.trim()).length;
    const key = `${b.mid}|${t}|${n}|${Live.pin != null}|${CFG.lang}`;
    el.hidden = false;
    if (key === UI.barKey) return;
    UI.barKey = key;
    el.innerHTML = `<button class="msm-bt t ${Live.pin != null ? 'pin' : ''}" data-a="pin" title="${esc(tt('Turno (toca para cambiarlo)', 'Turn (tap to change)'))}">T${t}</button>
      <button class="msm-bt look" data-mark="tolook" title="${esc(tt('Por analizar', 'To analyse'))}">?</button>
      <button class="msm-bt bad" data-mark="bplay" title="${esc(tt('Mal hecho', 'Bad play'))}">✗</button>
      <button class="msm-bt good" data-mark="gplay" title="${esc(tt('Buena jugada', 'Good play'))}">✓</button>
      <button class="msm-bt" data-a="note" title="${esc(tt('Nota', 'Note'))}">✎${n ? `<small>${n}</small>` : ''}</button>`;
  },
  paint() {
    UI.bar();
    const tab = $q('#msmTab'), sh = $q('#msmSheet');
    if (!sh) return;
    const pend = DB.pending().length;
    tab.innerHTML = `M${pend ? `<small>${pend}</small>` : ''}`;
    tab.classList.toggle('warn', !!pend);
    sh.hidden = !UI.open;
    if (!UI.open) return;
    const b = curBattle();
    const tabs = [['battle', tt('Combate', 'Battle')], ['games', tt('Partidas', 'Battles')], ['teams', tt('Equipos', 'Teams')], ['set', tt('Ajustes', 'Settings')]];
    let body = '';
    if (UI.tab === 'battle') body = UI.battleHTML(b);
    else if (UI.tab === 'games') body = UI.gamesHTML();
    else if (UI.tab === 'teams') body = UI.teamsHTML();
    else body = UI.setHTML(pend);
    const keepTa = document.activeElement && document.activeElement.id === 'msmLive' ? { s: document.activeElement.selectionStart } : null;
    sh.innerHTML = `<div class="msm-shead"><div class="msm-tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${UI.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><button class="msm-btn" data-a="close">✕</button></div><div class="msm-sbody">${body}</div>`;
    if (keepTa) { const ta = $q('#msmLive'); if (ta) { ta.focus(); ta.selectionStart = ta.selectionEnd = keepTa.s; } }
  },
  battleHTML(b) {
    if (!b) return `<p class="msm-note">${tt('Abre un combate para apuntar. Las marcas van al turno de ahora.', 'Open a battle to take notes. Marks go to the current turn.')}</p>`;
    const t = Live.pin != null ? Live.pin : b.turn;
    return `<div class="msm-row"><span class="msm-turn">${tt('Turno', 'Turn')}</span><button class="msm-btn" data-a="tm">−</button><b class="msm-tn">T${t}</b><button class="msm-btn" data-a="tp">+</button>${Live.pin != null ? `<button class="msm-btn" data-a="tnow">${tt('Ahora', 'Now')}</button>` : ''}</div>
      <div class="msm-marks"><button class="msm-mk look" data-mark="tolook">? ${tt('Por analizar', 'To analyse')}</button><button class="msm-mk bad" data-mark="bplay">✗ ${tt('Mal hecho', 'Bad play')}</button><button class="msm-mk good" data-mark="gplay">✓ ${tt('Buena jugada', 'Good play')}</button><button class="msm-mk" data-a="note">✎ ${tt('Nota', 'Note')}</button></div>
      <textarea id="msmLive" rows="6" placeholder="[T3] ...">${esc(Live.get(b.mid))}</textarea>
      <p class="msm-note">${tt('Se guarda con la partida al terminar.', 'Saved with the battle when it ends.')}</p>`;
  },
  gamesHTML() {
    const F = UI.f, rows = Games.rows(), pend = DB.pending().length;
    const ks = [['mine', tt('Todas', 'All')], ['look', tt('Por analizar', 'To analyse')], ['done', tt('Analizadas', 'Analysed')], ['win', 'W'], ['loss', 'L']];
    return `<div class="msm-row"><button class="msm-btn primary" data-a="gsend" ${pend ? '' : 'disabled'}>⇪ ${pend ? tt(`Mandar ${pend} al PC`, `Send ${pend} to PC`) : tt('Todo mandado', 'All sent')}</button><button class="msm-btn" data-a="gopen">📂 ${tt('Abrir del PC', 'Open from PC')}</button></div>
      <p class="msm-note">${tt('Guárdalas en OneDrive › Macar Showdown › partidas.', 'Save them in OneDrive › Macar Showdown › partidas.')}</p>
      <div class="msm-seg">${ks.map(([k, l]) => `<button data-fk="${k}" class="${F.k === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="msm-row"><input id="msmQ" placeholder="${esc(tt('Rival o Pokémon', 'Rival or Pokémon'))}" value="${esc(F.q)}"></div>
      ${DB.err ? `<p class="msm-note bad">${esc(DB.err)}</p>` : ''}
      <div class="msm-games">${rows.map(x => `<button class="msm-game" data-open="${esc(x.file)}"><span class="msm-res ${x.res || ''}">${x.res === 'win' ? 'W' : x.res === 'loss' ? 'L' : '–'}</span>
        <span class="msm-gm"><b>${esc(x.op || '?')}</b><small>${new Date(x.t).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · T${x.turns}${x.notes ? ` · ✎${x.notes}` : ''}${x.queued ? ` · <span class="msm-warn">${tt('por mandar', 'to send')}</span>` : ''}</small></span>
        ${monsHTML(x.opP)}${x.look ? '<i class="msm-flag look">?</i>' : x.done ? '<i class="msm-flag done">✓</i>' : ''}</button>`).join('') || `<p class="msm-note">${tt('Aún no hay partidas. Las que juegues aquí salen solas; las del PC, con «Abrir del PC».', 'No battles yet. The ones you play here show up on their own; the PC ones, with «Open from PC».')}</p>`}</div>`;
  },
  teamsHTML() {
    const T = Teams.list();
    return `<div class="msm-row"><button class="msm-btn ${T.L.length ? '' : 'primary'}" data-a="tload">📂 ${tt('Cargar equipos.json', 'Load equipos.json')}</button>${T.L.length ? `<button class="msm-btn primary" data-a="tall">${tt('Todos a Showdown', 'All to Showdown')}</button>` : ''}</div>
      <p class="msm-note">${tt('Está en OneDrive › Macar Showdown. Vuelve a cargarlo cuando cambies equipos en el PC.', 'It is in OneDrive › Macar Showdown. Load it again when you change teams on the PC.')}${T.at ? ` ${tt('Cargado el', 'Loaded on')} ${new Date(T.at).toLocaleDateString()}.` : ''}</p>
      <div class="msm-teams">${T.L.map(t => `<div class="msm-team"><button class="msm-tname" data-topen="${esc(t.id)}"><b>${esc(t.name)}</b>${monsHTML(speciesOf(t.text))}</button>
        ${UI.openTeam === t.id ? `<div class="msm-tbody"><pre>${esc(t.text)}</pre>${t.notes ? `<p class="msm-note">${esc(t.notes)}</p>` : ''}<button class="msm-btn primary" data-tsd="${esc(t.id)}">${tt('A Showdown', 'To Showdown')}</button></div>` : ''}</div>`).join('')}</div>`;
  },
  setHTML(pend) {
    return `<p class="msm-h">${tt('Partidas', 'Battles')}</p>
      <p class="msm-note">${pend ? tt(`${pend} por mandar al PC (en Partidas).`, `${pend} to send to the PC (in Battles).`) : tt('Todo mandado al PC.', 'All sent to the PC.')}</p>
      <label class="msm-check"><input type="checkbox" id="msmCap" ${CFG.capture ? 'checked' : ''}> ${tt('Guardar mis combates al terminar', 'Save my battles when they end')}</label>
      <label class="msm-check"><input type="checkbox" id="msmBarOn" ${CFG.bar ? 'checked' : ''}> ${tt('Barra de marcas en el combate', 'Marks bar in battle')}</label>
      <label class="msm-f">${tt('Otros nombres tuyos de Showdown (comas)', 'Your other Showdown names (commas)')}<input id="msmNames" value="${esc(CFG.names || '')}" autocapitalize="off"></label>
      <p class="msm-h">${tt('Idioma', 'Language')}</p>
      <div class="msm-seg"><button data-lang="en" class="${CFG.lang === 'en' ? 'on' : ''}">English</button><button data-lang="es" class="${CFG.lang === 'es' ? 'on' : ''}">Español</button></div>
      <p class="msm-note">${tt('Safari borra los datos de una web tras 7 días sin abrirla: manda tus partidas al PC antes.', 'Safari deletes a site\'s data after 7 days without opening it: send your battles to the PC first.')}</p>
      <p class="msm-note">Macar Showdown ${VERSION}</p>`;
  },
  click(e) {
    const el = e.target.closest && e.target.closest('#msmRoot [data-a], #msmRoot [data-tab], #msmRoot [data-mark], #msmRoot [data-fk], #msmRoot [data-open], #msmRoot [data-topen], #msmRoot [data-tsd], #msmRoot [data-lang], #msmTab, #msmViewer [data-v], #msmViewer [data-vt], #msmViewer [data-vk], #msmViewer [data-vw], #msmViewer [data-vgo]');
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    const d = el.dataset;
    if (el.id === 'msmTab') { UI.open = !UI.open; if (UI.open) UI.tab = curBattle() ? 'battle' : UI.tab === 'battle' ? 'games' : UI.tab; UI.paint(); return; }
    if (d.tab) { UI.tab = d.tab; UI.paint(); return; }
    if (d.mark) { const r = Live.add(d.mark); if (r) UI.toast(`T${r.t} · ${lbl(r.w)}`); UI.paint(); return; }
    if (d.fk) { UI.f.k = d.fk; UI.paint(); return; }
    if (d.open) { V.open(d.open); return; }
    if (d.topen) { UI.openTeam = UI.openTeam === d.topen ? null : d.topen; UI.paint(); return; }
    if (d.tsd) { const t = Teams.list().L.find(x => x.id === d.tsd); try { Teams.toShowdown(t); UI.toast(tt('En el Teambuilder', 'In the Teambuilder')); } catch (er) { UI.toast(er.message, true); } return; }
    if (d.lang) { CFG.lang = d.lang; saveCfg(); UI.paint(); return; }
    if (d.v) {
      if (d.v === 'close') V.close(); else if (d.v === 'save') V.save();
      else if (d.v === 'first') V.seek(0); else if (d.v === 'last') { try { V.B.seekTurn(Infinity); } catch (er) { /* nada */ } }
      else if (d.v === 'prev') V.seek((V.B ? V.B.turn : 1) - 1); else if (d.v === 'next') V.seek((V.B ? V.B.turn : 0) + 1);
      else if (d.v === 'play') { if (V.B) { if (V.B.paused) V.B.play(); else V.B.pause(); } }
      else if (d.v === 'add') V.addNote(false); else if (d.v === 'addgen') V.addNote(true);
      return;
    }
    if (d.vt) { V.tab = d.vt; document.querySelectorAll('#msmViewer [data-vt]').forEach(b => b.classList.toggle('on', b.dataset.vt === d.vt)); V.pane(); return; }
    if (d.vk) { V.add.kind = d.vk; V.add.k = ''; V.pane(); return; }
    if (d.vw) { if (V.why.has(d.vw)) V.why.delete(d.vw); else V.why.add(d.vw); el.classList.toggle('on'); V.touch(); return; }
    if (d.vgo != null) { V.seek(+d.vgo); return; }
    const a = d.a;
    if (a === 'close') { UI.open = false; UI.paint(); }
    else if (a === 'pin') { UI.open = true; UI.tab = 'battle'; UI.paint(); }
    else if (a === 'tm' || a === 'tp') { const b = curBattle(); const cur = Live.pin != null ? Live.pin : b ? b.turn : 0; Live.pin = Math.max(0, cur + (a === 'tp' ? 1 : -1)); UI.paint(); }
    else if (a === 'tnow') { Live.pin = null; UI.paint(); }
    else if (a === 'note') {
      const b = curBattle(); if (!b) return;
      const t = Live.pin != null ? Live.pin : b.turn;
      const cur = Live.get(b.mid).replace(/\n+$/, '');
      Live.set(b.mid, (cur ? cur + '\n' : '') + `[T${t}] `); Live.pin = null;
      UI.open = true; UI.tab = 'battle'; UI.paint();
      const ta = $q('#msmLive'); if (ta) { ta.focus(); ta.selectionStart = ta.selectionEnd = ta.value.length; }
    }
    else if (a === 'gsend') Games.send();
    else if (a === 'gopen') Games.open();
    else if (a === 'tload') Files.pick(false).then(async L => { if (!L.length) return; try { const n = Teams.fromData(await Files.json(L[0])).length; UI.toast(tt(`${n} equipos cargados`, `${n} teams loaded`)); } catch (er) { UI.toast(String(er.message || er), true); } UI.paint(); });
    else if (a === 'tall') { let n = 0; for (const t of Teams.list().L.slice().reverse()) { try { Teams.toShowdown(t); n++; } catch (er) { UI.toast(er.message, true); return; } } UI.toast(tt(`${n} equipos en el Teambuilder`, `${n} teams in the Teambuilder`)); }
  },
  input(e) {
    const t = e.target, id = t && t.id;
    if (!id || !/^msm/.test(id)) return;
    e.stopPropagation();
    if (id === 'msmLive') { const b = curBattle(); if (b) Live.set(b.mid, t.value); }
    else if (id === 'msmQ') { UI.f.q = t.value; clearTimeout(UI.qt); UI.qt = setTimeout(() => { UI.paint(); const q = $q('#msmQ'); if (q) { q.focus(); q.selectionStart = q.selectionEnd = q.value.length; } }, 350); }
    else if (id === 'msmNames' && e.type === 'change') { CFG.names = t.value; saveCfg(); }
    else if (id === 'msmCap') { CFG.capture = t.checked; saveCfg(); }
    else if (id === 'msmBarOn') { CFG.bar = t.checked; saveCfg(); }
    else if (id === 'msmVTxt') V.add.text = t.value;
    else if (id === 'msmVK') V.add.k = t.value;
    else if (id === 'msmVNotes') { V.notes = t.value; V.touch(); }
    else if (id === 'msmVLesson') { V.lesson = t.value; V.touch(); }
    else if (id === 'msmVDone') { V.done = t.checked; V.touch(); }
  }
};

/* ---------------- Arranque ---------------- */
async function start() {
  const go = async () => {
    UI.mount();
    await DB.load();
    UI.paint();
    setInterval(() => { Cap.tick(); UI.bar(); const t2 = $q('#msmVT2'); if (t2 && V.B) t2.textContent = Math.max(0, V.B.turn); }, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) Cap.tick(); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
}
// Solo en las pruebas (dev/try.js): acceso a las piezas.
if (window.__msmDev) window.__msm = { V, DB, UI, Live, Cap, Games, Teams, Files, LS, CFG, buildMatch, matchFile };
start();
