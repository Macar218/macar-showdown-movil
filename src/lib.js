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

if (typeof module !== 'undefined') module.exports = { matchId, matchFile, WHY, GOOD, LIVE, REVIEW_KEYS, tagOf, turnOf, insertLine, mergeNotes, hasLook, speciesOf, teamFor, buildMatch, mergeMatch, applyReview, brief, toId };
