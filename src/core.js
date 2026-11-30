// Macar Showdown (móvil) · lo que corre en la página de Showdown: OneDrive, equipos, apuntes, captura y visor.
const VERSION = '__VERSION__';
const NS = 'msm.';
const LS = {
  get(k, d) { try { const v = localStorage.getItem(NS + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(NS + k); } catch (e) { /* nada */ } }
};
const CFG = Object.assign({ clientId: '', folder: 'Macar Showdown', lang: 'en', capture: true, bar: true }, LS.get('cfg', {}));
const saveCfg = () => LS.set('cfg', CFG);
const tt = (es, en) => (CFG.lang === 'es' ? es : en);
const lbl = w => (CFG.lang === 'es' ? w.es : w.en);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $q = (s, r = document) => r.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------------- OneDrive (Microsoft Graph, inicio de sesión PKCE para páginas web) ---------------- */
const AUTH = 'https://login.microsoftonline.com/consumers/oauth2/v2.0';
const SCOPE = 'Files.ReadWrite offline_access';
const REDIRECT = location.origin + '/';
const GRAPH = 'https://graph.microsoft.com/v1.0/me/drive/root:';
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rand = n => b64url(crypto.getRandomValues(new Uint8Array(n)));
const qs = o => Object.keys(o).map(k => `${encodeURIComponent(k)}=${encodeURIComponent(o[k])}`).join('&');

const OD = {
  err: '',
  linked: () => !!LS.get('tok', null),
  async login(silent) {
    if (!CFG.clientId) { OD.err = tt('Falta el Client ID (Ajustes).', 'Client ID missing (Settings).'); UI.paint(); return; }
    const verifier = rand(32), state = rand(16);
    const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    LS.set('pkce', { verifier, state, silent: !!silent, back: location.pathname + location.hash });
    LS.set('lastSilent', Date.now());
    location.href = `${AUTH}/authorize?${qs({ client_id: CFG.clientId, response_type: 'code', redirect_uri: REDIRECT, scope: SCOPE, code_challenge: challenge, code_challenge_method: 'S256', state, response_mode: 'query', prompt: silent ? 'none' : 'select_account' })}`;
  },
  /** Vuelta de Microsoft (?code=…&state=…): se canjea el código y se limpia la dirección. */
  async back() {
    const p = new URLSearchParams(location.search);
    if (!p.has('state')) return;
    const pk = LS.get('pkce', null);
    if (!pk || p.get('state') !== pk.state) return;
    LS.del('pkce');
    history.replaceState(null, '', pk.back || '/');
    if (p.get('error')) { OD.err = pk.silent ? tt('Vuelve a iniciar sesión en OneDrive.', 'Sign in to OneDrive again.') : (p.get('error_description') || p.get('error')).slice(0, 200); LS.set('needLogin', true); return; }
    try {
      await OD.tokenReq({ grant_type: 'authorization_code', code: p.get('code'), redirect_uri: REDIRECT, code_verifier: pk.verifier });
      LS.del('needLogin'); OD.err = '';
    } catch (e) { OD.err = String(e.message || e); }
  },
  async tokenReq(body) {
    const r = await fetch(`${AUTH}/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: qs(Object.assign({ client_id: CFG.clientId, scope: SCOPE }, body)) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) { const e = new Error(j.error_description ? j.error_description.split('\r\n')[0] : `HTTP ${r.status}`); e.code = j.error; throw e; }
    LS.set('tok', { at: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000, rt: j.refresh_token || (LS.get('tok', {}) || {}).rt || '' });
    return j.access_token;
  },
  async token() {
    const t = LS.get('tok', null);
    if (!t) throw Object.assign(new Error(tt('Inicia sesión en OneDrive (Ajustes).', 'Sign in to OneDrive (Settings).')), { code: 'login' });
    if (t.at && t.exp > Date.now() + 60000) return t.at;
    try { return await OD.tokenReq({ grant_type: 'refresh_token', refresh_token: t.rt }); }
    catch (e) {
      if (e.code === 'invalid_grant' || e.code === 'interaction_required') { LS.set('needLogin', true); throw Object.assign(new Error(tt('La sesión de OneDrive caducó: vuelve a entrar.', 'OneDrive session expired: sign in again.')), { code: 'login' }); }
      throw e;
    }
  },
  logout() { LS.del('tok'); LS.del('needLogin'); },
  path: p => GRAPH + '/' + [CFG.folder].concat(p.split('/')).filter(Boolean).map(encodeURIComponent).join('/'),
  async req(url, opt = {}, again = true) {
    const at = await OD.token();
    const r = await fetch(url, Object.assign({}, opt, { headers: Object.assign({}, opt.headers || {}, { Authorization: `Bearer ${at}` }) }));
    if (r.status === 401 && again) { const t = LS.get('tok', {}); t.exp = 0; LS.set('tok', t); return OD.req(url, opt, false); }
    return r;
  },
  /** Un JSON de la carpeta: { data, etag } o null si no existe. */
  async get(p) {
    const r = await OD.req(OD.path(p));
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`OneDrive ${r.status}`);
    const j = await r.json();
    const d = await fetch(j['@microsoft.graph.downloadUrl']);
    if (!d.ok) throw new Error(`OneDrive ${d.status}`);
    return { data: JSON.parse(await d.text()), etag: j.eTag };
  },
  /** Escribe un JSON; con etag, solo si nadie lo ha cambiado (si no, error 412). */
  async put(p, obj, etag) {
    const h = { 'Content-Type': 'application/json' };
    if (etag) h['If-Match'] = etag;
    const r = await OD.req(OD.path(p) + ':/content', { method: 'PUT', headers: h, body: JSON.stringify(obj) });
    if (r.status === 412) throw Object.assign(new Error(tt('Alguien lo cambió a la vez', 'Changed elsewhere at the same time')), { code: 412 });
    if (!r.ok) throw new Error(`OneDrive ${r.status}`);
    return (await r.json()).eTag;
  },
  async list(folder) {
    let url = OD.path(folder) + ':/children?$select=name,lastModifiedDateTime,size&$top=1000';
    const out = [];
    while (url) {
      const r = await OD.req(url);
      if (r.status === 404) return out;
      if (!r.ok) throw new Error(`OneDrive ${r.status}`);
      const j = await r.json();
      for (const x of j.value || []) out.push({ name: x.name, t: Date.parse(x.lastModifiedDateTime) || 0, size: x.size || 0 });
      url = j['@odata.nextLink'] || null;
    }
    return out;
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

/* ---------------- Equipos: de OneDrive al Teambuilder de Showdown ---------------- */
const REG_OLD = 'gen9championsvgc2026regmc';
const regOf = t => String((t && t.reg) || '').toLowerCase().replace(/[^a-z0-9]+/g, '').replace(/bo\d+$/, '') || REG_OLD;
const Teams = {
  list: () => LS.get('teams', { at: 0, L: [] }),
  async refresh() {
    const r = await OD.get('equipos.json');
    const L = (r && Array.isArray(r.data) ? r.data : []).filter(t => t && t.side !== 'foe').map(t => ({ id: t.id, name: t.name, notes: t.notes || '', text: t.text || '', reg: regOf(t), up: t.up || 0 }));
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
    if (Q.has(mid)) Q.notes(mid, txt);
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

/** Cola de partidas por subir a OneDrive (se queda en el móvil hasta que haya red y sesión). */
const Q = {
  all: () => LS.get('queue', {}),
  has: mid => !!Q.all()[mid],
  put(m) { const A = Q.all(); A[m.summary.id] = m; if (!LS.set('queue', A)) { UI.toast(tt('Sin sitio en el móvil para la cola', 'No space left for the queue'), true); } UI.paint(); Q.soon(); },
  notes(mid, txt) { const A = Q.all(); if (!A[mid]) return; A[mid].notes = txt || ''; A[mid].summary.notes = A[mid].notes; if (hasLook(txt) && !A[mid].mark) A[mid].mark = A[mid].summary.mark = { r: '', a: true }; LS.set('queue', A); Q.soon(); },
  timer: null, busy: false, err: '',
  soon(ms = 1500) { clearTimeout(Q.timer); Q.timer = setTimeout(() => Q.run(), ms); },
  async run() {
    if (Q.busy || !navigator.onLine || !OD.linked()) return;
    const ids = Object.keys(Q.all());
    if (!ids.length) return;
    Q.busy = true;
    try {
      for (const id of ids) {
        const m = Q.all()[id]; if (!m) continue;
        const f = `partidas/${matchFile(id)}`;
        let r = await OD.get(f);
        try { await OD.put(f, mergeMatch(r && r.data, m), r && r.etag); }
        catch (e) { if (e.code !== 412) throw e; r = await OD.get(f); await OD.put(f, mergeMatch(r && r.data, m), r && r.etag); }
        const A = Q.all(); if (A[id] && A[id].notes === m.notes && A[id].log === m.log) delete A[id]; LS.set('queue', A);
        Games.dirty = true;
      }
      Q.err = '';
    } catch (e) { Q.err = String(e.message || e); }
    Q.busy = false;
    UI.paint();
  }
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
        Q.put(m);
        if (first) UI.toast(tt('Partida guardada', 'Battle saved') + (OD.linked() ? '' : tt(' (se subirá al entrar en OneDrive)', ' (uploads once you sign in to OneDrive)')));
      } catch (e) { UI.toast(String(e.message || e), true); }
    }
  }
};

/* ---------------- Partidas guardadas (lista) ---------------- */
const Games = {
  dirty: true, loading: false, err: '', shown: 40,
  cache: () => LS.get('games', {}), // nombre → { t, b } (b = brief)
  async refresh(more) {
    if (Games.loading) return;
    Games.loading = true; Games.err = ''; UI.paint();
    try {
      const files = (await OD.list('partidas')).filter(f => /\.json$/.test(f.name)).sort((a, b) => b.t - a.t);
      if (more) Games.shown += 40;
      const C = Games.cache(), keep = {};
      const want = files.slice(0, Games.shown);
      const todo = want.filter(f => !(C[f.name] && C[f.name].t === f.t));
      let i = 0;
      const worker = async () => {
        while (i < todo.length) {
          const f = todo[i++];
          try { const r = await OD.get(`partidas/${f.name}`); if (r && r.data && r.data.log) C[f.name] = { t: f.t, b: brief(r.data, myNames()) }; } catch (e) { /* se reintenta la próxima vez */ }
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      for (const f of want) if (C[f.name]) keep[f.name] = C[f.name];
      LS.set('games', keep);
      Games.total = files.length;
      Games.dirty = false;
    } catch (e) { Games.err = String(e.message || e); }
    Games.loading = false;
    UI.paint();
  },
  rows() {
    const C = Games.cache(), F = UI.f;
    const qd = Q.all();
    const L = Object.keys(C).map(n => Object.assign({ file: n }, C[n].b));
    for (const id in qd) if (!C[matchFile(id)]) L.push(Object.assign({ file: matchFile(id), queued: true }, brief(qd[id], myNames())));
    return L.filter(x => x.mine !== false || F.k === 'all')
      .filter(x => F.k === 'look' ? x.look : F.k === 'done' ? x.done : F.k === 'win' ? x.res === 'win' : F.k === 'loss' ? x.res === 'loss' : true)
      .filter(x => !F.q || toId(x.op).includes(toId(F.q)) || (x.opP || []).some(s => toId(s).includes(toId(F.q))))
      .sort((a, b) => b.t - a.t);
  }
};

/* ---------------- Visor de partidas y análisis básico ---------------- */
const V = {
  m: null, etag: null, file: '', B: null, dirty: false, tab: 'notes', add: { kind: 'bad', k: '', text: '' },
  async open(file) {
    UI.toast(tt('Abriendo…', 'Opening…'));
    let m = null, etag = null;
    const id = file.replace(/\.json$/, '');
    const qd = Object.values(Q.all()).find(x => matchFile(x.summary.id) === file);
    try { const r = await OD.get(`partidas/${file}`); if (r) { m = r.data; etag = r.etag; } } catch (e) { if (!qd) { UI.toast(String(e.message || e), true); return; } }
    if (!m && qd) m = qd;
    if (!m || !m.log) { UI.toast(tt('No se encontró la partida', 'Battle not found'), true); return; }
    V.m = m; V.etag = etag; V.file = file; V.id = id; V.dirty = false;
    V.notes = m.notes || ''; V.why = new Set((m.review && m.review.why) || []); V.lesson = (m.review && m.review.lesson) || ''; V.done = !!(m.mark && m.mark.a === 'done');
    V.b = brief(m, myNames());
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
  async save() {
    const btn = $q('#msmViewer [data-v="save"]'); if (btn) btn.disabled = true;
    const patch = { notes: V.notes, why: [...V.why], lesson: V.lesson, done: V.done };
    try {
      const f = `partidas/${V.file}`;
      let r = await OD.get(f);
      const base = (r && r.data) || V.m;
      const x = applyReview(base, patch);
      try { V.etag = await OD.put(f, x, r && r.etag); }
      catch (e) { if (e.code !== 412) throw e; r = await OD.get(f); V.etag = await OD.put(f, applyReview(r.data, patch), r.etag); }
      V.m = x; V.dirty = false;
      const C = Games.cache(); if (C[V.file]) { C[V.file].b = brief(x, myNames()); C[V.file].t = 0; LS.set('games', C); }
      UI.toast(tt('Guardado en OneDrive', 'Saved to OneDrive'));
    } catch (e) { UI.toast(String(e.message || e), true); if (btn) btn.disabled = false; }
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
    const pend = Object.keys(Q.all()).length;
    tab.innerHTML = `M${pend ? `<small>${pend}</small>` : ''}`;
    tab.classList.toggle('warn', !!(LS.get('needLogin', false) || (!OD.linked() && pend)));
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
    if (!OD.linked()) return `<p class="msm-note">${tt('Inicia sesión en OneDrive (Ajustes) para ver tus partidas.', 'Sign in to OneDrive (Settings) to see your battles.')}</p>`;
    if (Games.dirty && !Games.loading) setTimeout(() => Games.refresh(), 0);
    const F = UI.f, rows = Games.rows();
    const ks = [['mine', tt('Todas', 'All')], ['look', tt('Por analizar', 'To analyse')], ['done', tt('Analizadas', 'Analysed')], ['win', 'W'], ['loss', 'L']];
    return `<div class="msm-seg">${ks.map(([k, l]) => `<button data-fk="${k}" class="${F.k === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="msm-row"><input id="msmQ" placeholder="${esc(tt('Rival o Pokémon', 'Rival or Pokémon'))}" value="${esc(F.q)}"><button class="msm-btn" data-a="greload">${Games.loading ? '…' : '↻'}</button></div>
      ${Games.err ? `<p class="msm-note bad">${esc(Games.err)}</p>` : ''}
      <div class="msm-games">${rows.map(x => `<button class="msm-game" data-open="${esc(x.file)}"><span class="msm-res ${x.res || ''}">${x.res === 'win' ? 'W' : x.res === 'loss' ? 'L' : '–'}</span>
        <span class="msm-gm"><b>${esc(x.op || '?')}</b><small>${new Date(x.t).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · T${x.turns}${x.notes ? ` · ✎${x.notes}` : ''}${x.queued ? ` · ${tt('por subir', 'to upload')}` : ''}</small></span>
        ${monsHTML(x.opP)}${x.look ? '<i class="msm-flag look">?</i>' : x.done ? '<i class="msm-flag done">✓</i>' : ''}</button>`).join('') || `<p class="msm-note">${Games.loading ? tt('Cargando…', 'Loading…') : tt('Ninguna partida.', 'No battles.')}</p>`}</div>
      ${Games.total > Games.shown ? `<button class="msm-btn" data-a="gmore">${tt('Cargar más', 'Load more')} (${Games.total - Games.shown})</button>` : ''}`;
  },
  teamsHTML() {
    if (!OD.linked()) return `<p class="msm-note">${tt('Inicia sesión en OneDrive (Ajustes) para traer tus equipos.', 'Sign in to OneDrive (Settings) to bring your teams.')}</p>`;
    const T = Teams.list();
    if (!T.at && !UI.tloading) { UI.tloading = true; Teams.refresh().catch(e => UI.toast(String(e.message || e), true)).finally(() => { UI.tloading = false; UI.paint(); }); }
    return `<div class="msm-row"><button class="msm-btn primary" data-a="tall">${tt('Todos a Showdown', 'All to Showdown')}</button><button class="msm-btn" data-a="treload">${UI.tloading ? '…' : '↻'}</button></div>
      <p class="msm-note">${tt('Van a la carpeta «Macar Showdown» del Teambuilder; tus otros equipos no se tocan.', 'They go to the «Macar Showdown» folder of the Teambuilder; your other teams are not touched.')}</p>
      <div class="msm-teams">${T.L.map(t => `<div class="msm-team"><button class="msm-tname" data-topen="${esc(t.id)}"><b>${esc(t.name)}</b>${monsHTML(speciesOf(t.text))}</button>
        ${UI.openTeam === t.id ? `<div class="msm-tbody"><pre>${esc(t.text)}</pre>${t.notes ? `<p class="msm-note">${esc(t.notes)}</p>` : ''}<button class="msm-btn primary" data-tsd="${esc(t.id)}">${tt('A Showdown', 'To Showdown')}</button></div>` : ''}</div>`).join('') || `<p class="msm-note">${UI.tloading ? tt('Cargando…', 'Loading…') : tt('No hay equipos tuyos en OneDrive.', 'No teams of yours in OneDrive.')}</p>`}</div>`;
  },
  setHTML(pend) {
    const linked = OD.linked(), need = LS.get('needLogin', false);
    return `<p class="msm-h">OneDrive</p>
      <p class="msm-note ${need || OD.err ? 'bad' : ''}">${OD.err ? esc(OD.err) : need ? tt('Vuelve a iniciar sesión.', 'Sign in again.') : linked ? tt('Conectado.', 'Connected.') : tt('Sin conectar.', 'Not connected.')}</p>
      <div class="msm-row">${linked && !need ? `<button class="msm-btn" data-a="logout">${tt('Cerrar sesión', 'Sign out')}</button>` : `<button class="msm-btn primary" data-a="login">${tt('Iniciar sesión', 'Sign in')}</button>`}</div>
      <label class="msm-f">Client ID<input id="msmCid" value="${esc(CFG.clientId)}" placeholder="00000000-0000-0000-0000-000000000000" autocomplete="off" autocapitalize="off"></label>
      <label class="msm-f">${tt('Carpeta en OneDrive', 'OneDrive folder')}<input id="msmFolder" value="${esc(CFG.folder)}"></label>
      <p class="msm-h">${tt('Partidas', 'Battles')}</p>
      <p class="msm-note">${pend ? tt(`${pend} por subir.`, `${pend} waiting to upload.`) : tt('Todo subido.', 'All uploaded.')}${Q.err ? ` <span class="bad">${esc(Q.err)}</span>` : ''}</p>
      <div class="msm-row"><button class="msm-btn" data-a="sync">${tt('Subir ahora', 'Upload now')}</button></div>
      <label class="msm-check"><input type="checkbox" id="msmCap" ${CFG.capture ? 'checked' : ''}> ${tt('Guardar mis combates al terminar', 'Save my battles when they end')}</label>
      <label class="msm-check"><input type="checkbox" id="msmBarOn" ${CFG.bar ? 'checked' : ''}> ${tt('Barra de marcas en el combate', 'Marks bar in battle')}</label>
      <label class="msm-f">${tt('Otros nombres tuyos de Showdown (comas)', 'Your other Showdown names (commas)')}<input id="msmNames" value="${esc(CFG.names || '')}" autocapitalize="off"></label>
      <p class="msm-h">${tt('Idioma', 'Language')}</p>
      <div class="msm-seg"><button data-lang="en" class="${CFG.lang === 'en' ? 'on' : ''}">English</button><button data-lang="es" class="${CFG.lang === 'es' ? 'on' : ''}">Español</button></div>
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
    else if (a === 'greload') { Games.dirty = true; Games.refresh(); }
    else if (a === 'gmore') Games.refresh(true);
    else if (a === 'treload') { UI.tloading = true; UI.paint(); Teams.refresh().then(() => UI.toast(tt('Equipos al día', 'Teams up to date'))).catch(er => UI.toast(String(er.message || er), true)).finally(() => { UI.tloading = false; UI.paint(); }); }
    else if (a === 'tall') { let n = 0; for (const t of Teams.list().L.slice().reverse()) { try { Teams.toShowdown(t); n++; } catch (er) { UI.toast(er.message, true); return; } } UI.toast(tt(`${n} equipos en el Teambuilder`, `${n} teams in the Teambuilder`)); }
    else if (a === 'login') OD.login(false);
    else if (a === 'logout') { OD.logout(); UI.paint(); }
    else if (a === 'sync') { Q.run(); UI.toast(tt('Subiendo…', 'Uploading…')); }
  },
  input(e) {
    const t = e.target, id = t && t.id;
    if (!id || !/^msm/.test(id)) return;
    e.stopPropagation();
    if (id === 'msmLive') { const b = curBattle(); if (b) Live.set(b.mid, t.value); }
    else if (id === 'msmQ') { UI.f.q = t.value; clearTimeout(UI.qt); UI.qt = setTimeout(() => { UI.paint(); const q = $q('#msmQ'); if (q) { q.focus(); q.selectionStart = q.selectionEnd = q.value.length; } }, 350); }
    else if (id === 'msmCid' && e.type === 'change') { CFG.clientId = t.value.trim(); saveCfg(); }
    else if (id === 'msmFolder' && e.type === 'change') { CFG.folder = t.value.trim() || 'Macar Showdown'; saveCfg(); LS.del('games'); LS.del('teams'); Games.dirty = true; }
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
  await OD.back();
  const go = () => {
    UI.mount();
    setInterval(() => { Cap.tick(); UI.bar(); const t2 = $q('#msmVT2'); if (t2 && V.B) t2.textContent = Math.max(0, V.B.turn); }, 1000);
    setInterval(() => Q.run(), 60000);
    window.addEventListener('online', () => Q.soon(500));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { Cap.tick(); Q.soon(500); } });
    Q.soon(3000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  // Sesión de OneDrive caducada (pasa cada día): se renueva sola con una ida y vuelta a Microsoft, como mucho una vez cada hora y nunca en mitad de un combate.
  setTimeout(async () => {
    if (!CFG.clientId || !LS.get('tok', null)) return;
    try { await OD.token(); } catch (e) {
      if (e.code === 'login' && Date.now() - LS.get('lastSilent', 0) > 3600000 && !curBattle() && !$q('#msmViewer') && navigator.onLine) OD.login(true);
      else UI.paint();
    }
  }, 4000);
}
// Solo en las pruebas (dev/try.js): acceso a las piezas.
if (window.__msmDev) window.__msm = { V, Q, UI, Live, Cap, Games, Teams, OD, LS, CFG, buildMatch, matchFile };
start();
