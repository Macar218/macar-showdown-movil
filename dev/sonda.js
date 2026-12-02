// Sonda: cómo coloca Showdown un combate con botones (petición falsa) en un tamaño dado. Sin el script.
// ..\macar-showdown\node_modules\.bin\electron dev\sonda.js 390 700
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const W = +process.argv[2] || 390, H = +process.argv[3] || 700;
const OUT = path.join(__dirname, 'salida'); fs.mkdirSync(OUT, { recursive: true });
const log = fs.readFileSync(path.join(__dirname, '..', 'test', 'partida.log'), 'utf8').split('\n');
app.setPath('userData', path.join(OUT, 'perfil'));
const REQ = require('./peticion.json');
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: W, height: H, useContentSize: true, show: false, webPreferences: { partition: 'msm-try', backgroundThrottling: false, offscreen: true } });
  const wc = win.webContents;
  wc.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  const js = s => wc.executeJavaScript(s, true);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await wc.loadURL('https://play.pokemonshowdown.com/');
  await js(`new Promise(r => { const i = setInterval(() => { if (window.app && window.Storage && Storage.teams) { clearInterval(i); r(true); } }, 300); })`);
  await js(`new Promise(r => { let n = 0; const i = setInterval(() => { const b = document.querySelector('.fc-cta-do-not-consent'); if (b || ++n > 20) { clearInterval(i); if (b) b.click(); r(!!b); } }, 300); })`);
  const room = 'battle-gen9championsvgc2026regmd-424242';
  const cut = log.findIndex(l => /^\|turn\|3/.test(l));
  await js(`app.receive(${JSON.stringify('>' + room + '\n|init|battle\n' + log.slice(0, cut + 1).join('\n'))})`);
  await wait(2500);
  await js(`app.receive(${JSON.stringify('>' + room + '\n|request|' + JSON.stringify(REQ))})`);
  await wait(2500);
  const r = await js(`(() => { const q = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height), getComputedStyle(e).position]; };
    const room = app.curRoom; return { vw: innerWidth, vh: innerHeight, mySide: room.battle.mySide && room.battle.mySide.sideid, header: q('#header'), room: q('.ps-room.battle') || q('.ps-room:not([style*="none"])'), battle: q('.battle'), controls: q('.battle-controls'), log: q('.battle-log'), moves: q('.movemenu'), cls: room.el && room.el.className }; })()`);
  console.log(JSON.stringify(r));
  const img = await wc.capturePage(); fs.writeFileSync(path.join(OUT, `sonda-${W}x${H}.png`), img.toPNG());
  app.quit();
});
