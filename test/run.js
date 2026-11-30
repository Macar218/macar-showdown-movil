// Pruebas: node test/run.js
const fs = require('fs');
const path = require('path');
const os = require('os');
const vm = require('vm');
const assert = require('assert');

const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
const ctx = { module: { exports: {} }, console };
vm.createContext(ctx);
vm.runInContext(src('parser.js') + '\n' + src('lib.js'), ctx);
const L = ctx.module.exports;
const log = fs.readFileSync(path.join(__dirname, 'partida.log'), 'utf8');

let n = 0;
const t = (name, fn) => { try { fn(); n++; console.log('ok', name); } catch (e) { console.error('FALLO', name, '\n', e); process.exitCode = 1; } };

t('id y archivo como el PC', () => {
  assert.strictEqual(L.matchId('battle-gen9championsvgc2026regmc-2345678-abcdefpw'), 'gen9championsvgc2026regmc-2345678');
  assert.strictEqual(L.matchFile('gen9championsvgc2026regmc-2345678'), 'gen9championsvgc2026regmc-2345678.json');
});

t('notas: marcas y orden por turno', () => {
  assert.strictEqual(L.tagOf('[T5] To analyse: x').k, 'tolook');
  assert.strictEqual(L.tagOf('[T2] Por analizar:').look, true);
  assert.strictEqual(L.tagOf('Macro: algo').turn, null);
  let s = '[T1] a\n[T4] b';
  s = L.insertLine(s, '[T3] Bad play: c', 3);
  assert.strictEqual(s, '[T1] a\n[T3] Bad play: c\n[T4] b');
  s = L.insertLine(s, 'Macro: general', null);
  assert.strictEqual(s.split('\n')[0], 'Macro: general');
  assert.strictEqual(L.mergeNotes('[T1] a\n[T4] b', '[T1] a\n[T2] nuevo'), '[T1] a\n[T2] nuevo\n[T4] b');
});

t('especies de un equipo y equipo de la partida', () => {
  const txt = 'Zard (Charizard) @ Charizardite Y\nAbility: Blaze\n- Heat Wave\n\nIncineroar (M) @ Sitrus Berry\n- Fake Out\n\nSylveon\n\nGarchomp\n\nKingambit\n\nFarigiraf';
  assert.deepStrictEqual(Array.from(L.speciesOf(txt)), ['Charizard', 'Incineroar', 'Sylveon', 'Garchomp', 'Kingambit', 'Farigiraf']);
  assert.strictEqual(L.teamFor(['Charizard', 'Incineroar', 'Sylveon', 'Garchomp', 'Kingambit', 'Farigiraf'], [{ id: 'x', side: 'me', text: 'Pikachu' }, { id: 't1', side: 'me', text: txt }]), 't1');
});

const m = L.buildMatch({ id: 'battle-gen9championsvgc2026regmc-999', log, me: ['Macar Test'], notes: '[T2] To analyse: lead', teams: [] });
t('partida capturada', () => {
  assert.strictEqual(m.summary.id, 'gen9championsvgc2026regmc-999');
  assert.strictEqual(m.summary.me, 'p2');
  assert.strictEqual(m.summary.tv, 0);
  assert.strictEqual(m.source, 'movil');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(m.mark)), { r: '', a: true });
});

t('juntar con la de OneDrive y análisis', () => {
  const remote = JSON.parse(JSON.stringify(m)); remote.notes = '[T1] PC: algo'; remote.review = { why: ['macro'], lesson: 'x' };
  const x = L.mergeMatch(remote, m);
  assert.ok(x.notes.includes('[T1] PC: algo') && x.notes.includes('[T2] To analyse: lead'));
  assert.deepStrictEqual(Array.from(x.review.why), ['macro']);
  const y = L.applyReview(x, { why: ['play', 'gplay', 'nope'], lesson: 'Proteger antes', done: true });
  assert.deepStrictEqual(Array.from(y.review.why), ['play', 'gplay']);
  assert.strictEqual(y.mark.a, 'done');
  assert.strictEqual(y.summary.mark.a, 'done');
  const z = L.applyReview(y, { done: false });
  assert.strictEqual(z.mark.a, true); // sigue con «To analyse» en las notas
  const b = L.brief(y, ['Macar Test']);
  assert.strictEqual(b.op, 'Rival Test'); assert.strictEqual(b.done, true); assert.ok(b.opP.length === 6);
});

// La app del PC (si está al lado) lee la partida del móvil y rehace su resumen sin cambiar nada en ella.
const desk = path.join(__dirname, '..', '..', 'macar-showdown', 'src', 'store.js');
if (fs.existsSync(desk)) t('la app del PC la lee', () => {
  const { Store } = require(desk);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'msm-'));
  try {
    const st = new Store(dir);
    st.setSettings({ showdownName: 'Macar Test' });
    fs.writeFileSync(path.join(dir, 'partidas', L.matchFile(m.summary.id)), JSON.stringify(m));
    st.refresh(); // el PC relee la carpeta al volver a la ventana
    const s = st.list().find(x => x.id === m.summary.id);
    assert.ok(s, 'sale en la lista');
    assert.strictEqual(s.tv, 1);
    assert.strictEqual(s.me, 'p2');
    assert.ok(s.result === 'win' || s.result === 'loss');
    assert.ok(s.notes.includes('To analyse'));
    assert.strictEqual(s.mark.a, true);
    assert.strictEqual(s.source, 'movil');
    assert.ok(st.setNotes(s.id, s.notes + '\n[T3] Desde el PC'), 'el PC puede editarla');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
else console.log('(sin la app del PC al lado: se salta la prueba de compatibilidad)');

console.log(`${n} pruebas`);
