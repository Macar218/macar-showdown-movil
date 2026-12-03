// Prueba en Showdown con tamaño de iPhone 13 (Safari: 390×664 en vertical), con el Electron de la app del PC.
// ..\macar-showdown\node_modules\.bin\electron dev\try.js [ancho alto]
// Sin datos reales: archivos del PC de prueba, combate simulado (registro de test/ y una petición con botones).
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const W = +process.argv[2] || 390, H = +process.argv[3] || 664;
const OUT = path.join(__dirname, 'salida'); fs.mkdirSync(OUT, { recursive: true });
const script = fs.readFileSync(path.join(__dirname, '..', 'dist', 'macar-showdown.user.js'), 'utf8');
const log = fs.readFileSync(path.join(__dirname, '..', 'test', 'partida.log'), 'utf8').split('\n');
// Hoja de equipo abierta del rival (como en los combates con hoja de equipo).
log.splice(log.findIndex(l => l.startsWith('|poke|p2|')), 0, '|showteam|p1|Garchomp||choicescarf|roughskin|earthquake,dragonclaw,rockslide,stompingtantrum|Jolly||M|||50|]Mimikyu||lifeorb|disguise|playrough,shadowclaw,trickroom,protect|Adamant||F|||50|]Sneasler||whiteherb|unburden|closecombat,direclaw,fakeout,protect|Jolly||M|||50|]Rillaboom||assaultvest|grassysurge|grassyglide,woodhammer,fakeout,uturn|Adamant||M|||50|]Amoonguss||sitrusberry|regenerator|spore,ragepowder,pollenpuff,protect|Relaxed||F|||50|]Kingambit||blackglasses|defiant|kowtowcleave,suckerpunch,ironhead,protect|Adamant||M|||50|');
const REQ = require('./peticion.json');
const TEAM = 'Charizard @ Charizardite Y\nAbility: Blaze\nLevel: 50\nEVs: 2 HP / 32 SpA / 32 Spe\nTimid Nature\n- Heat Wave\n- Solar Beam\n- Protect\n- Overheat\n\nIncineroar @ Sitrus Berry\nAbility: Intimidate\nLevel: 50\nEVs: 32 HP / 20 Def / 14 SpD\nCareful Nature\n- Fake Out\n- Knock Off\n- Flare Blitz\n- Parting Shot\n\nSylveon @ Leftovers\nAbility: Pixilate\nEVs: 32 HP / 32 SpA / 2 SpD\nModest Nature\n- Hyper Voice\n- Protect\n- Moonblast\n- Quick Attack\n\nGarchomp @ Choice Scarf\nAbility: Rough Skin\nEVs: 2 HP / 32 Atk / 32 Spe\nJolly Nature\n- Earthquake\n- Dragon Claw\n- Rock Slide\n- Stomping Tantrum\n\nKingambit @ Black Glasses\nAbility: Defiant\nEVs: 32 HP / 32 Atk / 2 Spe\nAdamant Nature\n- Kowtow Cleave\n- Sucker Punch\n- Iron Head\n- Protect\n\nFarigiraf @ Electric Seed\nAbility: Armor Tail\nEVs: 32 HP / 2 Def / 32 SpD\nRelaxed Nature\n- Trick Room\n- Psychic\n- Helping Hand\n- Protect';
const FILES = {
  'equipos.json': [{ id: 't1', name: 'Zard Sun', side: 'me', reg: 'gen9championsvgc2026regmd', notes: 'Lead Zard + Incin. TR atrás.', text: TEAM, spd: { garchomp: { note: '', list: [{ foe: 'Sneasler', inv: 'cus', cond: 'n', v: 162, lbl: 'Adamant' }, { foe: 'Charizard-Mega-Y', inv: 'max', cond: 'n' }, { foe: 'Kingambit', inv: 'max', cond: 'tr' }] } } }, { id: 't2', name: 'Rival', side: 'foe', text: 'Pikachu' }],
  'pc.json': [{ id: 's1', side: 'me', box: 'Zard Sun', abox: 'Zard Sun', auto: 't1|incineroar', reg: 'gen9championsvgc2026regmd', text: 'Incineroar @ Sitrus Berry', calcs: [{ t: '32 Atk Garchomp Earthquake vs. 32 HP / 20 Def Incineroar: 70-84 (34.6 - 41.5%) -- guaranteed 3HKO', k: 'def' }, { t: '0 Atk Incineroar Flare Blitz vs. 2 HP / 0 Def Mimikyu: 50-60 (30 - 36%)', k: 'off', n: 'Mimi' }] }],
  'matchups.json': { t1: { paste: '', code: '', rows: [{ id: 'mu1', name: 'Garchomp Gambit', arch: 'Goodstuffs', mons: ['Garchomp', 'Mimikyu', 'Sneasler', 'Rillaboom', 'Amoonguss', 'Hatterene'], a: ['Charizard', 'Incineroar', 'Garchomp', 'Kingambit'], b: ['Sylveon', 'Farigiraf', 'Charizard', 'Incineroar'], notes: 'Ojo al Trick Room de Mimikyu. Fake Out al Sneasler.', bn: 'Si traen Amoonguss delante, Plan B.' }] } },
  'ajustes.json': { showdownName: 'Macar Test', teamId: 't1', reg: { id: 'gen9championsvgc2026regmd' } }
};
const errors = [];
app.setPath('userData', path.join(OUT, 'perfil'));

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: W, height: H, useContentSize: true, show: false, webPreferences: { partition: 'msm-try', backgroundThrottling: false, offscreen: true } });
  const wc = win.webContents;
  wc.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  wc.on('console-message', (e) => { const m = e.message || ''; if (e.level === 'error' || /msm|Uncaught/i.test(m)) errors.push(m.slice(0, 300)); });
  const js = s => wc.executeJavaScript(s, true);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shot = async name => { await wait(700); const img = await wc.capturePage(); fs.writeFileSync(path.join(OUT, `${W}x${H}-${name}.png`), img.toPNG()); };
  const step = async (name, code) => { try { const r = await js(code); console.log(name, r === undefined ? '' : JSON.stringify(r)); return r; } catch (e) { errors.push(`${name}: ${e.message}`); console.log(name, 'ERROR', e.message); return null; } };

  await wc.loadURL('https://play.pokemonshowdown.com/');
  await step('esperar', `new Promise(r => { const i = setInterval(() => { if (window.app && window.Storage && Storage.teams) { clearInterval(i); r(true); } }, 300); })`);
  await step('consentimiento', `new Promise(r => { let n = 0; const i = setInterval(() => { const b = document.querySelector('.fc-cta-do-not-consent'); if (b || ++n > 20) { clearInterval(i); if (b) b.click(); r(!!b); } }, 300); })`);
  await step('preparar', `localStorage.setItem('msm.cfg', JSON.stringify({ lang: 'en' })); window.__msmDev = true; true`);
  await js(script);
  await wait(1500);
  // Archivos «elegidos» y hoja de compartir simulados.
  await step('archivos falsos', `(() => { const M = window.__msm; window.__sent = []; const F = ${JSON.stringify(FILES)};
    M.Files.pick = async () => Object.keys(F).map(n => new File([JSON.stringify(F[n])], n, { type: 'application/json' }));
    navigator.canShare = () => true;
    navigator.share = async ({ files }) => { for (const f of files) window.__sent.push({ name: f.name, data: JSON.parse(await f.text()) }); };
    return true; })()`);
  await shot('1-inicio');
  await step('cargar del pc', `(async () => { document.querySelector('#msmDock [data-tab="pc"]').click(); await new Promise(r => setTimeout(r, 200)); document.querySelector('[data-a="load"]').click(); await new Promise(r => setTimeout(r, 600)); const M = window.__msm;
    return { equipos: M.Teams.app().length, pc: M.PCD.pc().L.length, principal: M.Teams.main() && M.Teams.main().name, nombres: M.CFG.names, teambuilder: Storage.teams.filter(t => t.folder === 'Macar Showdown').map(t => t.name + ' ' + t.format), mute: Storage.prefs('mute') }; })()`);
  await shot('2-pc');
  await step('equipo fuera del combate', `(async () => { document.querySelector('#msmDock [data-tab="team"]').click(); await new Promise(r => setTimeout(r, 200)); document.querySelector('.msm-card summary').click(); document.querySelectorAll('.msm-card summary')[3].click(); return document.querySelectorAll('.msm-card').length; })()`);
  await shot('3-equipo');
  await step('cerrar', `(() => { document.querySelector('[data-a="close"]').click(); return true; })()`);
  // Combate simulado hasta el turno 3, con la petición del servidor (botones de movimientos).
  const room = 'battle-gen9championsvgc2026regmd-424242';
  const cut = log.findIndex(l => /^\|turn\|3/.test(l));
  await step('combate', `(() => { app.receive(${JSON.stringify('>' + room + '\n|init|battle\n' + log.slice(0, cut + 1).join('\n'))}); return true; })()`);
  await wait(2500);
  await step('peticion', `(() => { app.receive(${JSON.stringify('>' + room + '\n|request|' + JSON.stringify(REQ))}); return true; })()`);
  await wait(2500);
  await step('mute y barra', `(() => ({ mute: Storage.prefs('mute'), barra: document.querySelector('#msmDock').className, movimientos: !!document.querySelector('.movemenu') }))()`);
  await step('lados', `(() => { const M = window.__msm, b = M.curBattle(), bt = M.readBattle(b); return { me: bt.me.team.map(x => x.species + ':' + x.ident), raw: b.battle.mySide.pokemon.map(p => p.speciesForme + ':' + p.ident), act: bt.me.active }; })()`);
  await shot('4-combate');
  await step('marcas', `(() => { document.querySelector('#msmDock [data-mark="tolook"]').click(); document.querySelector('#msmDock [data-a="tcycle"]').click(); document.querySelector('#msmDock [data-mark="bplay"]').click(); return window.__msm.Live.get('gen9championsvgc2026regmd-424242'); })()`);
  await step('calculadora', `(async () => { document.querySelector('#msmDock [data-tab="calc"]').click(); await new Promise(r => setTimeout(r, 400)); return { filas: document.querySelectorAll('.msm-dmg').length, vs: [...document.querySelectorAll('.msm-mon b')].map(x => x.textContent), dex: !!window.__msm.MDex.data, mios: document.querySelectorAll('.msm-calcs li').length }; })()`);
  await shot('5-calc');
  await step('calc otro', `(async () => { document.querySelectorAll('.msm-pks')[1].querySelectorAll('.msm-pk')[0].click(); await new Promise(r => setTimeout(r, 200)); document.querySelector('.msm-fld summary').click(); await new Promise(r => setTimeout(r, 200)); document.querySelector('[data-fld="me.tw"]').click(); await new Promise(r => setTimeout(r, 200)); return { vs: [...document.querySelectorAll('.msm-mon b')].map(x => x.textContent), campo: document.querySelector('.msm-fld summary').textContent, abierto: document.querySelector('.msm-fld').open }; })()`);
  await shot('6-calc-campo');
  await step('rival', `(async () => { document.querySelector('#msmDock [data-tab="rival"]').click(); await new Promise(r => setTimeout(r, 300)); return { n: document.querySelectorAll('.msm-rv').length, hoja: document.querySelector('.msm-thead small').textContent, uno: document.querySelector('.msm-rv').innerText.replace(/\\s+/g, ' '), vistos: document.querySelectorAll('.msm-moves span.seen').length }; })()`);
  await shot('6b-rival');
  await step('matchup', `(() => ({ mu: document.querySelector('.msm-mu') && document.querySelector('.msm-mu').innerText.replace(/\\s+/g, ' '), boton: document.querySelector('#msmDock [data-tab="rival"]').innerText }))()`);
  await step('bajar', `(() => { document.querySelectorAll('.msm-rv')[1].scrollIntoView(); return true; })()`);
  await shot('6b2-rival-vel');
  await step('rival copiar', `(async () => { let got = ''; navigator.clipboard.writeText = async t => { got = t; }; document.querySelector('[data-a="rcopy"]').click(); await new Promise(r => setTimeout(r, 200)); return got.split(String.fromCharCode(10)).slice(0, 7); })()`);
  await step('rival subidas', `(async () => { const b = (window.app && app.curRoom && app.curRoom.battle) || null; if (!b) return 'sin combate'; const p = b.farSide.pokemon[0]; const antes = document.querySelector('.msm-rv .msm-rvst small').textContent; p.boosts = { spe: 1 }; document.querySelector('#msmDock [data-tab="calc"]').click(); await new Promise(r => setTimeout(r, 200)); document.querySelector('#msmDock [data-tab="rival"]').click(); await new Promise(r => setTimeout(r, 1300)); const r = [...document.querySelectorAll('.msm-rv')].find(x => x.querySelector('b').textContent === p.speciesForme) || document.querySelector('.msm-rv'); const out = { quien: p.speciesForme, antes, ahora: r.querySelector('.msm-rvst small').textContent, vel: r.querySelector('.msm-rvsp') && r.querySelector('.msm-rvsp').innerText.replace(/\s+/g, ' ') }; p.boosts = {}; return out; })()`);
  await step('rival a calc', `(async () => { document.querySelectorAll('[data-rcalc]')[4].click(); await new Promise(r => setTimeout(r, 300)); return [...document.querySelectorAll('.msm-mon b')].map(x => x.textContent); })()`);
  await step('equipo en combate', `(async () => { document.querySelector('#msmDock [data-tab="team"]').click(); await new Promise(r => setTimeout(r, 300)); return document.querySelector('.msm-thead b').textContent; })()`);
  await shot('7-equipo-combate');
  await step('calculos como el pc', `(async () => { const d = [...document.querySelectorAll('.msm-card')].find(x => /Incineroar/.test(x.querySelector('b').textContent)); d.open = true; await new Promise(r => setTimeout(r, 100)); d.scrollIntoView(); const c = d.querySelector('.msm-csec'); return { secs: [...d.querySelectorAll('.msm-ck')].map(x => x.textContent), grupos: [...d.querySelectorAll('.msm-cband')].map(x => x.textContent), ko: [...d.querySelectorAll('.msm-cko')].map(x => x.textContent), rival: [...d.querySelectorAll('.msm-cdeco img')].map(x => x.alt) }; })()`);
  await shot('7b-calculos');
  await step('notas', `(async () => { document.querySelector('#msmDock [data-tab="notes"]').click(); await new Promise(r => setTimeout(r, 200)); const i = document.querySelector('#msmNoteTxt'); i.value = 'Fake Out al Garchomp'; document.querySelector('[data-a="noteadd"]').click(); await new Promise(r => setTimeout(r, 200)); return window.__msm.Live.get('gen9championsvgc2026regmd-424242'); })()`);
  await shot('8-notas');
  await step('borrar nota', `(async () => { const M = window.__msm, id = 'gen9championsvgc2026regmd-424242', n0 = M.Live.get(id).split(String.fromCharCode(10)).length; document.querySelector('[data-ndel]').click(); await new Promise(r => setTimeout(r, 200)); const n1 = M.Live.get(id) ? M.Live.get(id).split(String.fromCharCode(10)).length : 0; document.querySelector('[data-a="nundo"]').click(); await new Promise(r => setTimeout(r, 200)); return { antes: n0, borrada: n1, deshacer: M.Live.get(id).split(String.fromCharCode(10)).length }; })()`);

  await step('fin', `(() => { app.receive(${JSON.stringify('>' + room + '\n' + log.slice(cut + 1).join('\n'))}); return true; })()`);
  await wait(3500);
  await step('analisis al acabar', `(() => ({ abierto: window.__msm.UI.open, tab: window.__msm.UI.tab, cab: document.querySelector('.msm-endh') && document.querySelector('.msm-endh').innerText.replace(/\s+/g, ' '), barra: [...document.querySelectorAll('#msmDock .msm-dk')].map(x => x.dataset.tab || x.dataset.a || x.dataset.mark) }))()`);
  await shot('8b-analisis');
  await step('analisis rellenar', `(async () => { const q = s => document.querySelector(s), w = ms => new Promise(r => setTimeout(r, ms)); q('[data-a="enda"]').click(); await w(150); q('[data-why]').click(); await w(150); q('[data-a="etm"]').click(); await w(150); q('#msmEndTxt').value = 'Protect tarde'; q('[data-enote="bplay"]').click(); await w(150); const l = q('#msmLesson'); l.value = 'Guardar Fake Out para el Garchomp'; l.dispatchEvent(new Event('input', { bubbles: true })); await w(150); const x = window.__msm.DB.get('gen9championsvgc2026regmd-424242').m; return { mark: x.mark, review: x.review, notas: x.notes }; })()`);
  await shot('8c-analisis-relleno');
  await step('guardada', `(() => { const M = window.__msm; return M.DB.pending().map(x => ({ id: x.id, team: x.m.team, notas: x.m.notes, mark: x.m.mark })); })()`);
  await step('mandar', `(async () => { document.querySelector('#msmDock [data-tab="pc"]').click(); await new Promise(r => setTimeout(r, 200)); document.querySelector('[data-a="send"]').click(); await new Promise(r => setTimeout(r, 600)); return { mandadas: window.__sent.map(x => x.name), pendientes: window.__msm.DB.pending().length }; })()`);
  await shot('9-mandado');
  await step('nota despues', `(() => { const M = window.__msm; M.Live.set('gen9championsvgc2026regmd-424242', M.Live.get('gen9championsvgc2026regmd-424242') + String.fromCharCode(10) + '[T4] Luego'); return { pendientes: M.DB.pending().length, notas: M.DB.get('gen9championsvgc2026regmd-424242').m.notes.split(String.fromCharCode(10)).length }; })()`);
  fs.writeFileSync(path.join(OUT, `${W}x${H}-partida.json`), JSON.stringify((await js('window.__sent'))[0] || null));
  console.log(errors.length ? `ERRORES:\n${errors.join('\n')}` : 'sin errores');
  app.quit();
});
