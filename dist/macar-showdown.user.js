// ==UserScript==
// @name         Macar Showdown (móvil)
// @namespace    https://github.com/Macar218
// @version      0.1.0
// @description  Juega en Showdown con tus equipos, apuntes por turno, partidas guardadas en OneDrive y visor para analizarlas.
// @match        https://play.pokemonshowdown.com/*
// @run-at       document-start
// @inject-into  page
// @grant        none
// @noframes
// @updateURL    https://raw.githubusercontent.com/Macar218/macar-showdown-movil/main/dist/macar-showdown.user.js
// @downloadURL  https://raw.githubusercontent.com/Macar218/macar-showdown-movil/main/dist/macar-showdown.user.js
// ==/UserScript==

(function () {
'use strict';
if (window.__macarMovil) return;
window.__macarMovil = true;
const CSS = ".msm{--bg:#080b15;--shell:#10142a;--surface:#121830;--surface2:#1a2142;--ink:#eaf0ff;--muted:#8d99bb;--line:#27315a;--accent:#2ee6ff;--accent-ink:#00141a;--good:#3ddc84;--good-soft:rgba(61,220,132,.15);--bad:#ff6b6b;--bad-soft:rgba(255,107,107,.15);--warn:#ffc24b;--warn-soft:rgba(255,194,75,.15);font:14px/1.4 system-ui,-apple-system,\"Segoe UI\",sans-serif;color:var(--ink);-webkit-text-size-adjust:100%}\n.msm *{box-sizing:border-box}\n.msm button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}\n#msmTab{position:fixed;right:0;top:42%;z-index:10001;width:30px;height:44px;border:1px solid var(--line);border-right:0;border-radius:10px 0 0 10px;background:var(--shell);color:var(--accent);font:700 16px system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.4);padding:0}\n#msmTab small{position:absolute;top:-6px;left:-6px;min-width:16px;height:16px;border-radius:8px;background:var(--warn);color:#000;font-size:10px;line-height:16px}\n#msmTab.warn{color:var(--warn)}\n#msmBar{position:fixed;right:0;top:calc(42% + 50px);z-index:10000;display:flex;flex-direction:column;gap:4px}\n#msmBar[hidden]{display:none}\n.msm-bt{position:relative;width:40px;height:38px;border:1px solid var(--line);border-right:0;border-radius:10px 0 0 10px;background:rgba(16,20,42,.92);font-weight:700;font-size:16px;padding:0}\n.msm-bt.t{font-size:12px;color:var(--accent)}\n.msm-bt.t.pin{color:var(--warn)}\n.msm-bt.look{color:var(--warn)}.msm-bt.bad{color:var(--bad)}.msm-bt.good{color:var(--good)}\n.msm-bt small{position:absolute;top:1px;left:3px;font-size:9px;color:var(--muted)}\n.msm-bt:active,.msm-mk:active{transform:scale(.94)}\n#msmSheet{position:fixed;left:0;right:0;bottom:0;z-index:10002;max-height:62vh;display:flex;flex-direction:column;background:var(--shell);border-top:2px solid var(--accent);border-radius:14px 14px 0 0;box-shadow:0 -6px 24px rgba(0,0,0,.5);padding-bottom:env(safe-area-inset-bottom)}\n#msmSheet[hidden]{display:none}\n@media (orientation:landscape) and (max-height:500px){#msmSheet{left:auto;width:min(420px,60vw);top:0;max-height:none;border-radius:14px 0 0 14px;border-top:0;border-left:2px solid var(--accent)}}\n.msm-shead{display:flex;align-items:center;gap:6px;padding:8px 8px 6px;border-bottom:1px solid var(--line)}\n.msm-sbody{overflow:auto;padding:10px 12px 14px;-webkit-overflow-scrolling:touch}\n.msm-tabs{display:flex;gap:4px;flex:1;overflow-x:auto}\n.msm-tabs button{flex:1;white-space:nowrap;border:1px solid var(--line);background:var(--surface);border-radius:8px;padding:7px 8px;color:var(--muted);font-weight:600}\n.msm-tabs button.on{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}\n.msm-btn{border:1px solid var(--line);background:var(--surface2);border-radius:8px;padding:7px 11px;min-height:36px;font-weight:600}\n.msm-btn.primary{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}\n.msm-btn:disabled{opacity:.45}\n.msm-row{display:flex;gap:6px;align-items:center;margin:8px 0;flex-wrap:wrap}\n.msm-row input{flex:1;min-width:120px}\n.msm input,.msm textarea,.msm select{font:16px/1.35 system-ui,sans-serif;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:8px 10px;width:100%}\n.msm textarea{resize:vertical;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:14px}\n.msm-note{color:var(--muted);font-size:13px;margin:6px 0}\n.msm .bad,.msm-note.bad{color:var(--bad)}\n.msm-h{font-weight:700;margin:14px 0 4px;text-transform:uppercase;letter-spacing:.06em;font-size:12px;color:var(--muted)}\n.msm-f{display:block;margin:8px 0;color:var(--muted);font-size:13px}\n.msm-f input{margin-top:4px}\n.msm-check{display:flex;gap:8px;align-items:center;margin:10px 0}\n.msm-check input{width:20px;height:20px}\n.msm-turn{color:var(--muted)}\n.msm-tn{font-size:18px;color:var(--accent);min-width:36px;text-align:center}\n.msm-marks{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0}\n.msm-mk{border:1px solid var(--line);background:var(--surface);border-radius:10px;padding:11px 8px;font-weight:700}\n.msm-mk.look{color:var(--warn);background:var(--warn-soft)}.msm-mk.bad{color:var(--bad);background:var(--bad-soft)}.msm-mk.good{color:var(--good);background:var(--good-soft)}\n.msm-seg{display:flex;gap:4px;margin:4px 0 8px;flex-wrap:wrap}\n.msm-seg button{flex:1;border:1px solid var(--line);background:var(--surface);border-radius:8px;padding:7px 6px;color:var(--muted);font-weight:600;white-space:nowrap}\n.msm-seg button.on{background:var(--surface2);color:var(--ink);border-color:var(--accent)}\n.msm-seg button.on.bad{color:var(--bad);border-color:var(--bad)}.msm-seg button.on.good{color:var(--good);border-color:var(--good)}\n.msm-games{display:flex;flex-direction:column;gap:4px}\n.msm-game{display:flex;align-items:center;gap:8px;text-align:left;border:1px solid var(--line);background:var(--surface);border-radius:10px;padding:6px 8px;position:relative}\n.msm-gm{flex:1;min-width:0;display:flex;flex-direction:column}\n.msm-gm b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.msm-gm small{color:var(--muted)}\n.msm-res{display:inline-block;width:24px;height:24px;line-height:24px;text-align:center;border-radius:6px;font-weight:800;background:var(--surface2);color:var(--muted);flex:none}\n.msm-res.win{background:var(--good-soft);color:var(--good)}.msm-res.loss{background:var(--bad-soft);color:var(--bad)}\n.msm-mons{display:inline-flex;flex:none}\n.msm-mons img{width:28px;height:28px;object-fit:contain;image-rendering:pixelated;margin:-2px -3px}\n.msm-flag{position:absolute;top:3px;right:6px;font-style:normal;font-weight:800;font-size:11px}\n.msm-flag.look{color:var(--warn)}.msm-flag.done{color:var(--good)}\n.msm-team{border:1px solid var(--line);background:var(--surface);border-radius:10px;margin:0 0 6px}\n.msm-tname{display:flex;width:100%;align-items:center;justify-content:space-between;gap:8px;border:0;background:none;padding:8px 10px;text-align:left}\n.msm-tbody{padding:0 10px 10px}\n.msm-tbody pre{white-space:pre-wrap;font:12px/1.35 ui-monospace,Menlo,Consolas,monospace;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:8px;max-height:40vh;overflow:auto;margin:0 0 8px}\n#msmToast{position:fixed;left:50%;top:10px;transform:translate(-50%,-80px);z-index:10010;background:var(--surface2);border:1px solid var(--accent);border-radius:10px;padding:8px 14px;transition:transform .2s;pointer-events:none;max-width:90vw}\n#msmToast.show{transform:translate(-50%,env(safe-area-inset-top))}\n#msmToast.bad{border-color:var(--bad);color:var(--bad)}\n#msmViewer{position:fixed;inset:0;z-index:10005;background:var(--bg);display:flex;flex-direction:column;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}\n.msm-vtop{display:flex;align-items:center;gap:8px;padding:6px 8px;border-bottom:1px solid var(--line);background:var(--shell)}\n.msm-vtitle{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.msm-vtitle small{color:var(--muted)}\n.msm-vbody{flex:1;min-height:0;display:flex;flex-direction:column;overflow:auto}\n.msm-vleft{flex:none}\n.msm-vright{flex:1;padding:8px 10px}\n@media (orientation:landscape){.msm-vbody{flex-direction:row;overflow:hidden}.msm-vleft{width:58%;overflow:auto}.msm-vright{overflow:auto}}\n.msm-stage{position:relative;width:100%;overflow:hidden;background:#000}\n.msm-scale{position:absolute;left:0;top:0;width:640px;height:360px;transform-origin:0 0}\n.msm-scale .battle{position:relative!important;left:0!important;top:0!important;width:640px!important;height:360px!important;margin:0!important}\n.msm-hidelog{display:none!important}\n.msm-ctl{display:flex;gap:6px;justify-content:center;align-items:center;padding:8px}\n.msm-ctl .msm-turn b{color:var(--accent);font-size:16px}\n.msm-add{border:1px solid var(--line);border-radius:10px;padding:8px;background:var(--surface);margin:8px 0}\n.msm-lines{display:flex;flex-direction:column;gap:3px}\n.msm-line{border-left:3px solid var(--line);padding:5px 8px;background:var(--surface);border-radius:0 8px 8px 0;font-size:14px}\n.msm-line[data-vgo]{cursor:pointer}\n.msm-line b{color:var(--accent)}\n.msm-line.bad{border-left-color:var(--bad)}.msm-line.good{border-left-color:var(--good)}.msm-line.look{border-left-color:var(--warn)}\n.msm-raw{margin-top:10px;color:var(--muted)}\n.msm-raw textarea{margin-top:6px}\n.msm-chips{display:flex;flex-wrap:wrap;gap:5px}\n.msm-chip{border:1px solid var(--line);background:var(--surface);border-radius:16px;padding:6px 11px;color:var(--muted)}\n.msm-chip.on{background:var(--bad-soft);color:var(--bad);border-color:var(--bad)}\n.msm-chip.good.on{background:var(--good-soft);color:var(--good);border-color:var(--good)}\n";
// Copia de src/parser.js de macar-showdown (no editar aquí: copiar de allí si cambia).

/*
 * Macar Showdown · lector de partidas.
 * Convierte el registro de protocolo de Pokémon Showdown (las líneas "|switch|...", "|move|..." etc.)
 * en un resumen de la partida. Funciona igual con el registro capturado en directo, con un replay
 * descargado (.html) y con el JSON de replay.pokemonshowdown.com.
 */

const toID = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
const stripMega = n => n.replace(/-Mega(-[XYZ])?$/i, '');
// Movimientos de protección (para «Protect dos turnos seguidos»).
const PROTECT = new Set(['Protect', 'Detect', 'Spiky Shield', "King's Shield", 'Baneful Bunker', 'Silk Trap', 'Burning Bulwark', 'Obstruct', 'Max Guard']);
// Sube cuando el resumen gana datos nuevos: las partidas guardadas con otra versión se vuelven a leer de su registro.
const TV = 1;
const nameOf = details => String(details || '').split(',')[0].trim();

/** Saca el texto del registro de cualquiera de los formatos admitidos. */
function extractLog(text) {
  const s = String(text || '');
  const t = s.trimStart();
  if (t.startsWith('{')) {
    try {
      const j = JSON.parse(t);
      if (j && typeof j.log === 'string') return { log: j.log, id: j.id || null, uploadtime: j.uploadtime || null };
    } catch (e) { /* no es JSON */ }
  }
  const m = s.match(/<script[^>]*class="battle-log-data"[^>]*>([\s\S]*?)<\/script>/i);
  if (m) {
    const dec = m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&');
    return { log: dec, id: null, uploadtime: null };
  }
  if (s.includes('\n|')) return { log: s, id: null, uploadtime: null };
  return null;
}

/** Equipo empaquetado de Showdown (nombre|especie|objeto|habilidad|movimientos|naturaleza|…]…) a sets sencillos. */
function unpackTeam(buf) {
  return String(buf || '').split(']').filter(Boolean).map(x => {
    const f = x.split('|');
    const misc = (f[11] || '').split(',');
    return { species: f[1] || f[0] || '', item: f[2] || '', ability: f[3] || '', moves: (f[4] || '').split(',').filter(Boolean), nature: f[5] || '', tera: misc[5] || '' };
  }).filter(s => s.species);
}

function parseLog(log, opts = {}) {
  const lines = String(log).split('\n').map(l => l.replace(/\r$/, '')).filter(l => l.startsWith('|'));
  // act: qué hace cada uno en los turnos 1 y 2 ({t, sp, mv, tg}: mv = movimiento, 'switch' o '' si no pudo; tg = especie rival,
  // 'spread', 'ally' o ''); sw = cambios hechos a mano; pr2 = Protect dos turnos seguidos; megaT = turno de la mega.
  const side = () => ({ name: '', rating: null, ratingAfter: null, preview: [], leads: [], brought: [], megas: [], moves: {}, fainted: [], minTime: null, sheet: null, act: [], sw: 0, pr2: 0, megaT: null });
  const S = { p1: side(), p2: side() };
  let cur = 0, upkeep = false, did = {}, moved = {};
  const slotSp = {}, lastProt = {}, gone = {};
  const slotOf = x => String(x || '').slice(0, 3);
  const actOn = turn => turn >= 1 && turn <= 2;
  const megaAt = sd => { if (started && S[sd].megaT == null) S[sd].megaT = cur; };
  let format = '', gametype = '', rated = false, turns = 0, winner = null, tie = false, forfeit = null, timeout = null, started = false, lastT = null;

  // Nombre canónico: el de la vista previa del equipo ("Charizard" aunque luego sea "Charizard-Mega-Y").
  const canon = (sd, name) => {
    const P = S[sd].preview;
    if (P.includes(name)) return name;
    let best = '';
    for (const p of P) if (name.startsWith(p + '-') && p.length > best.length) best = p;
    return best || stripMega(name);
  };
  const add = (arr, v) => { if (v && !arr.includes(v)) arr.push(v); };
  const sideOf = slot => (slot || '').slice(0, 2);
  const nick = {}; // "p1a: Mote" -> especie canónica

  for (const line of lines) {
    const p = line.split('|');
    const cmd = p[1];
    switch (cmd) {
      case 'player': {
        const sd = p[2]; if (!S[sd]) break;
        if (p[3]) S[sd].name = p[3];
        if (p[5] && /^\d+$/.test(p[5])) S[sd].rating = +p[5];
        break;
      }
      case 'tier': format = p[2] || ''; break;
      case 'gametype': gametype = p[2] || ''; break;
      case 'rated': rated = true; break;
      case 'poke': { const sd = p[2]; if (S[sd]) add(S[sd].preview, nameOf(p[3])); break; }
      case 'switch': case 'drag': case 'replace': {
        const sd = sideOf(p[2]); if (!S[sd]) break;
        const sp = canon(sd, nameOf(p[3]));
        const slot = slotOf(p[2]);
        // Cambio a mano: durante el turno, antes del final (los de después son para sustituir a uno debilitado) y sin
        // que ese hueco haya movido ya (U-turn, Parting Shot…). Los forzados (Roar, drag) no cuentan.
        if (cmd === 'switch' && started && !upkeep && !moved[slot] && !gone[slot] && slotSp[slot]) {
          S[sd].sw++;
          if (actOn(cur) && !did[slot]) S[sd].act.push({ t: cur, sp: slotSp[slot], mv: 'switch', tg: sp });
          did[slot] = true;
        }
        slotSp[slot] = sp; gone[slot] = false;
        nick[p[2].replace(/^(p\d)[a-z]:/, '$1:')] = sp;
        add(S[sd].brought, sp);
        if (!started) add(S[sd].leads, sp);
        if (/-Mega/i.test(nameOf(p[3]))) { add(S[sd].megas, nameOf(p[3])); megaAt(sd); }
        break;
      }
      case 'detailschange': case '-formechange': {
        const sd = sideOf(p[2]); if (!S[sd]) break;
        const n = nameOf(p[3]);
        if (/-Mega/i.test(n)) { add(S[sd].megas, n); megaAt(sd); }
        break;
      }
      case 't:': if (/^\d{9,}$/.test(p[2])) lastT = +p[2] * 1000; break;
      case 'turn': started = true; turns = Math.max(turns, +p[2] || 0); cur = +p[2] || cur + 1; upkeep = false; did = {}; moved = {}; break;
      case 'upkeep': upkeep = true; break;
      case 'cant': {
        const sd = sideOf(p[2]), slot = slotOf(p[2]); if (!S[sd]) break;
        if (actOn(cur) && !did[slot]) S[sd].act.push({ t: cur, sp: slotSp[slot] || canon(sd, p[2].split(': ')[1] || ''), mv: '', tg: '' });
        did[slot] = true;
        break;
      }
      case 'move': {
        const sd = sideOf(p[2]); if (!S[sd]) break;
        if (p.slice(4).some(x => /^\[from\]/.test(x) && !/lockedmove/.test(x))) break; // movimientos llamados por otro efecto
        const sp = nick[p[2].replace(/^(p\d)[a-z]:/, '$1:')] || canon(sd, p[2].split(': ')[1] || '');
        (S[sd].moves[sp] = S[sd].moves[sp] || []);
        add(S[sd].moves[sp], p[3]);
        const slot = slotOf(p[2]);
        if (started && actOn(cur) && !did[slot]) {
          const tgt = p[4] || '', ts = sideOf(tgt);
          const tg = p.slice(5).some(x => /^\[spread\]/.test(x)) ? 'spread'
            : /^p\d[a-z]:/.test(tgt) && ts !== sd ? (nick[tgt.replace(/^(p\d)[a-z]:/, '$1:')] || canon(ts, tgt.split(': ')[1] || ''))
              : /^p\d[a-z]:/.test(tgt) && slotOf(tgt) !== slot ? 'ally' : '';
          S[sd].act.push({ t: cur, sp, mv: p[3], tg });
        }
        if (started) { did[slot] = true; moved[slot] = true; }
        if (started && PROTECT.has(p[3])) { const k = `${sd}|${sp}`; if (lastProt[k] === cur - 1) S[sd].pr2++; lastProt[k] = cur; }
        break;
      }
      case 'faint': {
        const sd = sideOf(p[2]); if (!S[sd]) break;
        gone[slotOf(p[2])] = true;
        add(S[sd].fainted, nick[p[2].replace(/^(p\d)[a-z]:/, '$1:')] || p[2].split(': ')[1]);
        break;
      }
      // Hoja de equipo abierta (Bo3 / torneos): el equipo completo, en formato empaquetado de Showdown.
      case 'showteam': { const sd = p[2]; if (S[sd]) S[sd].sheet = unpackTeam(p.slice(3).join('|')); break; }
      case 'win': winner = p[2] || null; break;
      case 'tie': tie = true; break;
      case 'inactive': case 'inactiveoff': {
        const m = (p[2] || '').match(/^(.+) has (\d+) seconds? left/);
        if (m) for (const sd of ['p1', 'p2']) if (toID(S[sd].name) === toID(m[1])) S[sd].minTime = Math.min(S[sd].minTime ?? Infinity, +m[2]);
        break;
      }
      case '-message': case 'raw': case 'html': {
        const txt = p.slice(2).join('|');
        let m = txt.match(/^(.+?) forfeited\.?$/); if (m) forfeit = m[1];
        m = txt.match(/^(.+?) lost due to inactivity/); if (m) timeout = m[1];
        m = txt.match(/^(.+?)'s rating: (\d+) &rarr; <strong>(\d+)<\/strong>/);
        if (m) for (const sd of ['p1', 'p2']) if (toID(S[sd].name) === toID(m[1])) { S[sd].rating = S[sd].rating ?? +m[2]; S[sd].ratingAfter = +m[3]; }
        break;
      }
    }
  }

  // Quién soy: por el nombre que me pasen (usuario de Showdown de los ajustes o el del cliente).
  let me = null;
  const names = [].concat(opts.me || []).map(toID).filter(Boolean);
  for (const sd of ['p1', 'p2']) if (names.includes(toID(S[sd].name))) me = sd;
  const opp = me ? (me === 'p1' ? 'p2' : 'p1') : null;
  let result = null;
  if (me) result = tie ? 'tie' : winner ? (toID(winner) === toID(S[me].name) ? 'win' : 'loss') : null;
  for (const sd of ['p1', 'p2']) if (S[sd].minTime === Infinity) S[sd].minTime = null;

  return {
    id: opts.id || null,
    endedAt: lastT || opts.endedAt || Date.now(), // la hora que trae el propio registro manda
    format, formatId: toID(format), gametype, rated,
    turns, winner, tie, forfeit, timeout,
    finished: !!(winner || tie),
    me, opp, result, tv: TV,
    p1: S.p1, p2: S.p2
  };
}

/** Lee un archivo (html, json o registro) y devuelve el resumen, o null si no es una partida. */
function parseFile(text, opts = {}) {
  const x = extractLog(text);
  if (!x) return null;
  const r = parseLog(x.log, { ...opts, id: opts.id || x.id, endedAt: opts.endedAt || (x.uploadtime ? x.uploadtime * 1000 : undefined) });
  if (!r.p1.name && !r.p2.name) return null;
  return { summary: r, log: x.log };
}



// Macar Showdown (móvil) · funciones sin página: formato de partidas y notas igual que la app de escritorio.
// También se cargan en Node para las pruebas (test/run.js).

/** Identificador de una partida, como en la app de escritorio: "formato-número" (sin "battle-" ni la contraseña). */
const matchId = raw => String(raw || '').replace(/^battle-/, '').split('-').slice(0, 2).join('-');
/** Nombre del archivo de una partida en la carpeta partidas (igual que Store.file del PC). */
const matchFile = id => `${String(id).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120)}.json`;

// Motivos del método de análisis (renderer/stats.js del PC): mal hecho, bien hecho y marcas en directo.
const WHY = [
  { k: 'play', es: 'Error de juego', en: 'Playing mistake' },
  { k: 'team', es: 'Equipo', en: 'Team' },
  { k: 'preview', es: 'Team Preview', en: 'Team Preview' },
  { k: 'mechanic', es: 'Mecánica', en: 'Mechanic' },
  { k: 'expect', es: 'Expectativa', en: 'Expectation' },
  { k: 'predict', es: 'Predicción', en: 'Prediction' },
  { k: 'macro', es: 'Macro', en: 'Macro' },
  { k: 'detail', es: 'Detalle', en: 'Detail' },
  { k: 'luck', es: 'Mala suerte', en: 'Bad luck' },
  { k: 'other', es: 'Otra cosa', en: 'Something else' }
];
const GOOD = [
  { k: 'gplay', es: 'Buena jugada', en: 'Good play' },
  { k: 'gpredict', es: 'Buena lectura', en: 'Good read' },
  { k: 'gplan', es: 'Buen plan', en: 'Good plan' },
  { k: 'gteam', es: 'Buen equipo', en: 'Good team' }
];
const LIVE = [
  { k: 'tolook', es: 'Por analizar', en: 'To analyse' },
  { k: 'bplay', es: 'Mal hecho', en: 'Bad play' },
  { k: 'gplay', es: 'Buena jugada', en: 'Good play' }
];
const REVIEW_KEYS = WHY.concat(GOOD).map(w => w.k);
const WHY_TAG = new Map(WHY.concat(GOOD, LIVE).flatMap(w => [[w.es.toLowerCase(), w.k], [w.en.toLowerCase(), w.k]]));
const GOOD_K = new Set(GOOD.map(w => w.k));
const TAG_RX = /^\s*(?:\[T(\d+)\]\s*)?([^:\n[\]]{2,30}):(.*)$/;
/** Una línea de notas: «[T5] Macro: …» o «Macro: …». Devuelve su motivo o null (como Stats.tagOf). */
function tagOf(line) {
  const m = String(line || '').match(TAG_RX);
  const k = m && WHY_TAG.get(m[2].trim().toLowerCase());
  return k ? { k, good: GOOD_K.has(k), look: k === 'tolook', turn: m[1] != null ? +m[1] : null, label: m[2].trim(), text: m[3].trim() } : null;
}
const turnOf = line => { const m = String(line || '').match(/^\s*\[T(\d+)\]/); return m ? +m[1] : null; };

/** Mete una línea en las notas en su sitio: las generales arriba y las de turno por orden (como addTag del visor). */
function insertLine(notes, line, turn) {
  const L = notes ? String(notes).split('\n') : [];
  let at;
  if (turn == null) { at = 0; while (at < L.length && tagOf(L[at]) && tagOf(L[at]).turn == null) at++; }
  else {
    at = L.length;
    for (let i = L.length - 1; i >= 0; i--) { const t = turnOf(L[i]); if (t != null && t > turn) at = i; else if (t != null) break; }
  }
  L.splice(at, 0, line);
  return L.join('\n').replace(/\n+$/, '');
}

/** Junta dos notas: las líneas de b que no están en a se meten en su sitio. Nada se pierde. */
function mergeNotes(a, b) {
  let out = String(a || '').replace(/\n+$/, '');
  const have = new Set(out.split('\n').map(x => x.trim()));
  for (const l of String(b || '').split('\n')) {
    if (!l.trim() || have.has(l.trim())) continue;
    out = out ? insertLine(out, l, turnOf(l)) : l;
    have.add(l.trim());
  }
  return out;
}

const hasLook = notes => String(notes || '').split('\n').some(l => { const t = tagOf(l); return t && t.look; });

/** Especies de un equipo en texto de Showdown. */
function speciesOf(text) {
  const out = [];
  for (const block of String(text || '').replace(/\r/g, '').split(/\n\s*\n/)) {
    const first = block.replace(/^===.*$/gm, '').trim().split('\n')[0];
    if (!first) continue;
    let s = first.split(' @ ')[0].replace(/\s*\((M|F)\)\s*$/, '').trim();
    const p = s.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
    if (p) s = p[2].trim();
    if (s) out.push(s);
  }
  return out.slice(0, 6);
}

const toId = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
const baseId = s => toId(String(s || '').replace(/-Mega(-[XYZ])?$/i, ''));

/** El equipo tuyo que llevaste: el de la lista con más especies en común con tu vista previa (≥ 4). */
function teamFor(preview, teams) {
  const P = new Set((preview || []).map(baseId));
  let best = null, n = 3;
  for (const t of teams || []) {
    if (!t || t.side === 'foe') continue;
    const k = speciesOf(t.text).filter(s => P.has(baseId(s))).length;
    if (k > n) { n = k; best = t; }
  }
  return best ? best.id : null;
}

/**
 * Partida nueva desde su registro, con la forma de las del PC. El resumen va con tv = 0: la app del PC lo rehace
 * desde el registro al leerla (Store.upgrade), con tus nombres de sus ajustes.
 */
function buildMatch({ id, log, me, notes = '', teams = [] }) {
  const mid = matchId(id);
  const s = parseLog(log, { id: mid, me: [].concat(me || []) });
  const mine = s.me ? s[s.me] : null;
  const m = {
    log, clientName: [].concat(me || [])[0] || null, source: 'movil', notes: notes || '', replay: null,
    mark: hasLook(notes) ? { r: '', a: true } : null, session: null,
    team: mine ? teamFor(mine.preview, teams) : null, review: null
  };
  m.summary = Object.assign(s, { source: m.source, notes: m.notes, replay: null, session: null, team: m.team, rounds: null, mark: m.mark, review: null, tv: 0 });
  return m;
}

/** Junta la partida capturada con la que ya hay en OneDrive (si la hay): registro más largo, notas unidas, el resto se queda. */
function mergeMatch(remote, local) {
  if (!remote || !remote.summary) return local;
  const m = Object.assign({}, remote);
  if (String(local.log || '').length > String(remote.log || '').length) { m.log = local.log; m.summary = Object.assign({}, remote.summary, { tv: 0 }); }
  m.notes = mergeNotes(remote.notes, local.notes);
  if (!m.mark && local.mark) m.mark = local.mark;
  if (!m.team && local.team) m.team = local.team;
  m.summary = Object.assign({}, m.summary, { notes: m.notes, mark: m.mark || null, team: m.team || null });
  return m;
}

/** Cambia el análisis de una partida (notas, motivos, lo que te llevas, analizada) como lo guarda el PC. */
function applyReview(m, { notes, why, lesson, done }) {
  const x = Object.assign({}, m);
  if (notes != null) x.notes = String(notes).slice(0, 5000);
  if (why != null || lesson != null) {
    const w = [...new Set((why || (m.review && m.review.why) || []).filter(k => REVIEW_KEYS.includes(k)))];
    const l = String(lesson != null ? lesson : (m.review && m.review.lesson) || '').slice(0, 1000);
    x.review = w.length || l.trim() ? { why: w, lesson: l } : null;
  }
  if (done != null) {
    const r = (m.mark && m.mark.r) || '';
    const a = done ? 'done' : hasLook(x.notes) ? true : false;
    x.mark = r || a ? { r, a } : null;
  }
  x.summary = Object.assign({}, m.summary, { notes: x.notes || '', review: x.review || null, mark: x.mark || null });
  return x;
}

/** Lo que enseña la lista de partidas (pequeño, para guardarlo en el móvil). */
function brief(m, names) {
  const s = parseLog(m.log || '', { id: m.summary && m.summary.id, me: [].concat(names || [], m.clientName || []) });
  const me = s.me || 'p1', op = me === 'p1' ? 'p2' : 'p1';
  const mk = m.mark || {};
  return {
    id: (m.summary && m.summary.id) || s.id, t: (m.summary && m.summary.endedAt) || s.endedAt, format: s.format, turns: s.turns,
    res: s.result, mine: !!s.me, side: s.me || '', me: s[me].name, op: s[op].name, myP: s[me].preview, opP: s[op].preview, opLeads: s[op].leads.slice(0, 2),
    look: mk.a === true, done: mk.a === 'done', notes: String(m.notes || '').split('\n').filter(l => l.trim()).length, src: m.source || ''
  };
}



// Macar Showdown (móvil) · lo que corre en la página de Showdown: OneDrive, equipos, apuntes, captura y visor.
const VERSION = '0.1.0';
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

})();
