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
// El análisis que pones al acabar en el móvil (analizada, motivos, lo que te llevas, notas de mal hecho) es el del PC.
if (fs.existsSync(desk)) t('el análisis del móvil llega al PC', () => {
  const { Store } = require(desk);
  const Stats = require(path.join(desk, '..', '..', 'renderer', 'stats.js'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'msm-'));
  try {
    const st = new Store(dir);
    st.setSettings({ showdownName: 'Macar Test' });
    const notes = L.insertLine(m.notes, '[T1] Bad play: Protect tarde', 1);
    const x = L.applyReview(Object.assign({}, m, { team: 't1' }), { notes, why: ['play', 'macro'], lesson: 'Guardar Fake Out', done: true });
    fs.writeFileSync(path.join(dir, 'partidas', L.matchFile(x.summary.id)), JSON.stringify(x));
    st.refresh();
    const s = st.list().find(y => y.id === x.summary.id);
    assert.ok(s, 'sale en la lista');
    assert.strictEqual(s.mark.a, 'done');
    assert.deepStrictEqual(Array.from(s.review.why), ['play', 'macro']);
    assert.strictEqual(s.review.lesson, 'Guardar Fake Out');
    assert.strictEqual(s.team, 't1');
    assert.ok(Stats.tagsOf(s.notes).some(g => g.k === 'bplay' && g.turn === 1), 'la marca Mal hecho en su turno');
    assert.ok(Stats.whyOf(s).has('play') && Stats.whyOf(s).has('macro'), 'cuenta en «Por qué pierdes»');
    for (const k of L.REVIEW_KEYS) assert.ok(Store.WHY.includes(k), `motivo ${k} igual que en el PC`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
else console.log('(sin la app del PC al lado: se salta la prueba de compatibilidad)');

// Calculadora: el mismo motor que el PC, cargado como en el script.
const cw = {};
const cctx = { window: cw, console };
vm.createContext(cctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'vendor', 'calc-data.min.js'), 'utf8'), cctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'vendor', 'calc.min.js'), 'utf8'), cctx);
const kctx = { calc: cw.calc, module: { exports: {} }, console };
vm.createContext(kctx);
vm.runInContext(src('calc.js'), kctx);
const K = kctx.module.exports;
const TEAM = 'Zard (Charizard) @ Charizardite Y\nAbility: Blaze\nLevel: 50\nEVs: 2 HP / 32 SpA / 32 Spe\nTimid Nature\n- Heat Wave\n- Solar Beam\n- Protect\n- Overheat\n\nIncineroar (M) @ Sitrus Berry\nAbility: Intimidate\nEVs: 32 HP / 20 Def / 14 SpD\nCareful Nature\n- Fake Out\n- Knock Off\n- Flare Blitz\n- Parting Shot';

t('sets del equipo', () => {
  const S = K.parseSets(TEAM);
  assert.strictEqual(S.length, 2);
  assert.strictEqual(S[0].species, 'Charizard'); assert.strictEqual(S[0].name, 'Zard'); assert.strictEqual(S[0].item, 'Charizardite Y');
  assert.deepStrictEqual(Array.from(S[0].sp), [2, 0, 0, 32, 0, 32]);
  assert.strictEqual(S[0].nature, 'Timid'); assert.strictEqual(S[0].moves.length, 4);
  assert.strictEqual(K.megaOf(S[0]), 'Charizard-Mega-Y');
  const st = K.statsOf(S[1]);
  assert.strictEqual(st.hp, 95 + 75 + 32); // PS = base + 75 + SP
});

t('daño como el motor (Mega, spread y Sitrus Berry)', () => {
  const [zard, inci] = K.parseSets(TEAM);
  const f = K.blankField();
  const r = K.damage(zard, inci, 'Heat Wave', f, 'me');
  assert.ok(!r.err, r.err); assert.ok(r.spread); assert.ok(r.hi > 0 && r.lo <= r.hi);
  const G = cw.calc.Generations.get(0);
  const A = new cw.calc.Pokemon(G, 'Charizard-Mega-Y', { level: 50, nature: 'Timid', ability: 'Drought', item: 'Charizardite Y', evs: { hp: 2, spa: 32, spe: 32 } });
  const D = new cw.calc.Pokemon(G, 'Incineroar', { level: 50, nature: 'Careful', ability: 'Intimidate', item: 'Sitrus Berry', evs: { hp: 32, def: 20, spd: 14 } });
  const ref = cw.calc.calculate(G, A, D, new cw.calc.Move(G, 'Heat Wave', { isSpread: true }), new cw.calc.Field({ gameType: 'Doubles' }));
  assert.strictEqual(r.hi, Math.max(...ref.damage)); assert.strictEqual(r.lo, Math.min(...ref.damage));
  assert.strictEqual(K.damage(zard, inci, 'Protect', f, 'me'), null); // de estado: nada
  const rain = Object.assign(K.blankField(), { weather: 'Rain' });
  assert.ok(K.damage(zard, inci, 'Heat Wave', rain, 'me').hi < r.hi);
});

t('Reg M-D: los nuevos en el motor (Heatran, Tatsugiri, Latias, Latios y sus megas)', () => {
  const [ht, tg, dz] = K.parseSets(`Heatran @ Heatranite
Ability: Flash Fire
Level: 50
EVs: 32 SpA / 32 Spe
Modest Nature
- Flash Cannon
- Heat Wave

Tatsugiri-Droopy @ Life Orb
Ability: Commander
Level: 50
EVs: 32 SpA / 32 Spe
Timid Nature
- Draco Meteor
- Muddy Water

Dondozo @ Leftovers
Ability: Unaware
Level: 50
EVs: 32 HP / 32 Def
Impish Nature
- Wave Crash`);
  assert.strictEqual(K.megaOf(ht), 'Heatran-Mega');
  const f = K.blankField();
  for (const [a, d, mv] of [[ht, dz, 'Flash Cannon'], [tg, ht, 'Muddy Water'], [dz, ht, 'Wave Crash']]) { const r = K.damage(a, d, mv, f, 'me'); assert.ok(r && !r.err && r.hi > 0, `${a.species} ${mv}: ${r && r.err}`); }
  assert.strictEqual(K.statsOf(dz).hp, 150 + 75 + 32);
  const G = cw.calc.Generations.get(0);
  for (const s of ['Latias-Mega', 'Latios-Mega', 'Tatsugiri-Curly-Mega', 'Regieleki', 'Greninja-Bond']) assert.ok(G.species.get(s.toLowerCase().replace(/[^a-z0-9]/g, '')), s);
  for (const i of ['heatranite', 'latiasite', 'latiosite', 'tatsugirinite']) assert.ok(G.items.get(i), i);
});

t('rival: lo más usado y lo que se ha visto', () => {
  const D = { sets: { garchomp: { a: [['Rough Skin', 90]], m: [['Earthquake', 99], ['Dragon Claw', 80], ['Protect', 70], ['Rock Slide', 60], ['Swords Dance', 10]] } }, csets: { garchomp: { i: [['Choice Scarf', 40], ['Life Orb', 30]], s: [['Jolly', [0, 32, 0, 0, 2, 32], 50], ['Adamant', [2, 32, 0, 0, 0, 32], 20]] } } };
  let g = K.foeSet('Garchomp', D);
  assert.strictEqual(g.item, 'Choice Scarf'); assert.strictEqual(g.nature, 'Jolly'); assert.strictEqual(g.moves.length, 4); assert.ok(g.guess);
  g = K.foeSet('Garchomp', D, { item: 'lifeorb', moves: ['Stomping Tantrum'] });
  assert.strictEqual(g.item, 'Life Orb'); assert.strictEqual(g.moves[0], 'Stomping Tantrum'); assert.strictEqual(g.moves.length, 4);
  g = K.foeSet('Garchomp', D, {}, { item: 1, spread: 1 });
  assert.strictEqual(g.item, 'Life Orb'); assert.strictEqual(g.nature, 'Adamant');
  assert.ok(K.speed(K.foeSet('Garchomp', D), null, 'foe') > K.speed(K.foeSet('Garchomp', D, {}, { item: 1 }), null, 'foe'), 'Scarf cuenta');
  const s = 'window.ITEMS=[{"n":"a"}];\nwindow.CSETS={"x":{"i":[["B;\\"}",1]]}};';
  assert.strictEqual(K.dexExtract(s, 'CSETS').x.i[0][0], 'B;"}');
});

t('velocidades del PC y campo del combate', () => {
  const [, inci] = K.parseSets(TEAM);
  const r = K.spdCalc(inci, { foe: 'Sneasler', inv: 'cus', v: 162, cond: 'n' }, null);
  assert.strictEqual(r.b, 162); assert.strictEqual(r.res, 'under');
  assert.strictEqual(K.spdCalc(inci, { foe: 'Sneasler', inv: 'cus', v: 162, cond: 'tr' }, null).res, 'out');
  const f = K.fieldOf({ weather: 'RainDance', pseudo: ['Trick Room', 'Electric Terrain'], me: { cond: { tailwind: true } }, foe: { cond: { reflect: true } } });
  assert.strictEqual(f.weather, 'Rain'); assert.ok(f.tr); assert.strictEqual(f.terrain, 'Electric'); assert.ok(f.me.tw); assert.ok(f.foe.ref);
});

t('su set en texto de Showdown', () => {
  const [zard] = K.parseSets(TEAM);
  const s = K.setText(zard).split('\n');
  assert.deepStrictEqual(s.slice(0, 5), ['Charizard @ Charizardite Y', 'Ability: Blaze', 'Level: 50', 'EVs: 2 HP / 32 SpA / 32 Spe', 'Timid Nature']);
  assert.strictEqual(s.length, 9);
  assert.strictEqual(K.parseSets(K.setText(zard))[0].sp.join(), zard.sp.join()); // se puede volver a leer
});

console.log(`${n} pruebas`);
