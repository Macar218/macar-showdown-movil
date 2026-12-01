// Prueba en Showdown con tamaño de iPhone, usando el Electron de la app de escritorio (al lado).
// ..\macar-showdown\node_modules\.bin\electron dev\try.js [ancho alto]
// Sin datos reales: Archivos (elegir) y la hoja de compartir se simulan. Capturas en dev/salida.
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const W = +process.argv[2] || 390, H = +process.argv[3] || 844;
const OUT = path.join(__dirname, 'salida'); fs.mkdirSync(OUT, { recursive: true });
const script = fs.readFileSync(path.join(__dirname, '..', 'dist', 'macar-showdown.user.js'), 'utf8');
const log = fs.readFileSync(path.join(__dirname, '..', 'test', 'partida.log'), 'utf8');
const errors = [];
app.setPath('userData', path.join(OUT, 'perfil'));

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: W, height: H, useContentSize: true, show: false, webPreferences: { partition: 'msm-try', backgroundThrottling: false, offscreen: true } });
  const wc = win.webContents;
  wc.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  wc.on('console-message', (e, level, msg) => { if (level >= 3 || /msm|Uncaught/i.test(msg)) errors.push(msg); });
  const js = s => wc.executeJavaScript(s, true);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shot = async name => { await wait(700); const img = await wc.capturePage(); fs.writeFileSync(path.join(OUT, `${W}x${H}-${name}.png`), img.toPNG()); };
  const step = async (name, code) => { try { const r = await js(code); console.log(name, r === undefined ? '' : JSON.stringify(r)); } catch (e) { errors.push(`${name}: ${e.message}`); console.log(name, 'ERROR', e.message); } };

  await wc.loadURL('https://play.pokemonshowdown.com/');
  await step('esperar', `new Promise(r => { const i = setInterval(() => { if (window.app && window.Storage && Storage.teams) { clearInterval(i); r(true); } }, 300); })`);
  await step('consentimiento', `new Promise(r => { let n = 0; const i = setInterval(() => { const b = document.querySelector('.fc-cta-do-not-consent'); if (b || ++n > 20) { clearInterval(i); if (b) b.click(); r(!!b); } }, 300); })`);
  await step('preparar', `localStorage.setItem('msm.cfg', JSON.stringify({ lang: 'en', names: 'Macar Test', })); window.__msmDev = true; true`);
  await js(script);
  // Archivos y hoja de compartir simulados: __pick = lo que «eliges», __sent = lo que «guardas».
  await step('archivos falsos', `(() => { const M = window.__msm; window.__sent = [];
    const teams = [{ id: 't1', name: 'Zard Sun', side: 'me', reg: 'gen9championsvgc2026regmc', text: ('Charizard @ Charizardite Y|Ability: Blaze|Level: 50|EVs: 32 SpA / 32 Spe|Timid Nature|- Heat Wave|- Solar Beam|- Protect|- Overheat||Incineroar @ Sitrus Berry|Ability: Intimidate|- Fake Out|- Parting Shot|- Knock Off|- Flare Blitz||Sylveon|- Hyper Voice||Garchomp|- Earthquake||Kingambit|- Kowtow Cleave||Farigiraf|- Trick Room').split('|').join(String.fromCharCode(10)), notes: 'Lead Zard + Incin' }, { id: 't2', name: 'Rival', side: 'foe', text: 'Pikachu' }];
    window.__pick = [new File([JSON.stringify(teams)], 'equipos.json', { type: 'application/json' })];
    M.Files.pick = async () => window.__pick;
    navigator.canShare = () => true;
    navigator.share = async ({ files }) => { for (const f of files) window.__sent.push({ name: f.name, data: JSON.parse(await f.text()) }); };
    return true; })()`);
  await shot('1-inicio');
  await step('equipos', `(async () => { const M = window.__msm; M.UI.open = true; M.UI.tab = 'teams'; M.UI.paint(); document.querySelector('[data-a="tload"]').click(); await new Promise(r => setTimeout(r, 300)); document.querySelector('[data-topen="t1"]').click(); return M.Teams.list().L.length; })()`);
  await shot('2-equipos');
  await step('a showdown', `(() => { document.querySelector('[data-a="tall"]').click(); return Storage.teams.filter(t => t.folder === 'Macar Showdown').map(t => t.name + ' ' + t.format); })()`);
  // Un combate «de mentira» con el registro de prueba: sala abierta, marcas y captura al terminar.
  const room = 'battle-gen9championsvgc2026regmc-424242';
  const half = log.split('\n'); const cut = half.findIndex(l => /^\|turn\|3/.test(l));
  await step('combate abierto', `(() => { app.receive(${JSON.stringify('>' + room + '\n|init|battle\n' + half.slice(0, cut + 1).join('\n'))}); return !!app.rooms[${JSON.stringify(room)}]; })()`);
  await wait(2500);
  await step('turno', `app.rooms[${JSON.stringify(room)}].battle.turn`);
  await step('marcas', `(() => { const M = window.__msm; M.UI.open = false; M.UI.paint(); M.UI.bar(); document.querySelector('#msmBar [data-mark="tolook"]').click(); document.querySelector('#msmBar [data-mark="gplay"]').click(); return M.Live.get('gen9championsvgc2026regmc-424242'); })()`);
  await shot('3-combate-barra');
  await step('hoja combate', `(() => { document.querySelector('#msmBar [data-a="note"]').click(); const ta = document.querySelector('#msmLive'); ta.value += 'Fake Out al Garchomp'; ta.dispatchEvent(new Event('input', { bubbles: true })); return { foco: document.activeElement && document.activeElement.id, notas: window.__msm.Live.get('gen9championsvgc2026regmc-424242') }; })()`);
  await shot('4-combate-hoja');
  await step('fin combate', `(() => { app.receive(${JSON.stringify('>' + room + '\n' + half.slice(cut + 1).join('\n'))}); return true; })()`);
  await wait(6000);
  await step('lista', `(() => { const M = window.__msm; M.UI.open = true; M.UI.tab = 'games'; M.UI.paint(); return M.Games.rows().map(r => r.op + ' ' + r.res + ' ' + r.look + ' ' + r.queued); })()`);
  await shot('5-partidas');
  await step('visor', `(async () => { const M = window.__msm; M.V.open('gen9championsvgc2026regmc-424242'); await new Promise(r => setTimeout(r, 800)); M.V.seek(2); return { turno: M.V.B.turn, sala: !!document.querySelector('#msmViewer .battle') }; })()`);
  await shot('6-visor');
  await step('apunte', `(() => { const M = window.__msm; document.querySelector('[data-vk="bad"]').click(); const s = document.querySelector('#msmVK'); s.value = 'macro'; s.dispatchEvent(new Event('change', { bubbles: true })); const i = document.querySelector('#msmVTxt'); i.value = 'Tenía que proteger'; i.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-v="add"]').click(); return M.V.notes; })()`);
  await shot('7-visor-apunte');
  await step('analisis', `(async () => { const M = window.__msm; document.querySelector('[data-vt="review"]').click(); document.querySelector('[data-vw="play"]').click(); const l = document.querySelector('#msmVLesson'); l.value = 'Proteger turno 2'; l.dispatchEvent(new Event('input', { bubbles: true })); const d = document.querySelector('#msmVDone'); d.click(); M.V.save(); const f = M.DB.get('gen9championsvgc2026regmc-424242').m; return { review: f.review, mark: f.mark, notas: f.notes }; })()`);
  await shot('8-visor-analisis');
  await step('cerrar', `(() => { document.querySelector('[data-v="close"]').click(); return !document.querySelector('#msmViewer'); })()`);
  await step('mandar', `(async () => { const M = window.__msm; M.UI.paint(); document.querySelector('[data-a="gsend"]').click(); await new Promise(r => setTimeout(r, 500)); return { mandadas: window.__sent.map(x => x.name), pendientes: M.DB.pending().length, equipo: window.__sent[0] && window.__sent[0].data.team, mark: window.__sent[0] && window.__sent[0].data.mark }; })()`);
  await shot('9-mandado');
  // Una partida «del PC» que eliges en Archivos.
  await step('abrir del pc', `(async () => { const M = window.__msm; const pc = JSON.parse(JSON.stringify(window.__sent[0].data)); pc.summary.id = 'gen9championsvgc2026regmc-111'; pc.notes = '[T1] Del PC'; pc.source = 'pc';
    window.__pick = [new File([JSON.stringify(pc)], 'gen9championsvgc2026regmc-111.json')]; document.querySelector('[data-a="gopen"]').click(); await new Promise(r => setTimeout(r, 500)); return { filas: M.Games.rows().length, pendientes: M.DB.pending().length }; })()`);
  await step('recargar', `(async () => { location.reload(); return true; })()`);
  await wait(6000);
  await step('esperar 2', `new Promise(r => { const i = setInterval(() => { if (window.app && window.Storage && Storage.teams) { clearInterval(i); r(true); } }, 300); })`);
  await step('preparar 2', `window.__msmDev = true`);
  await js(script);
  await wait(1500);
  await step('tras recargar', `(() => { const M = window.__msm; return { guardadas: [...M.DB.map.keys()], pendientes: M.DB.pending().length, equipos: M.Teams.list().L.length }; })()`);
  fs.writeFileSync(path.join(OUT, `${W}x${H}-partida.json`), JSON.stringify(await js(`window.__msm.DB.get('gen9championsvgc2026regmc-424242').m`)));
  console.log(errors.length ? `ERRORES:\n${errors.join('\n')}` : 'sin errores');
  app.quit();
});
