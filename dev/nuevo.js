// Prueba con el cliente nuevo de Showdown (cookie preactalpha): ¿sale y se queda la pestaña M?
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, 'salida'); fs.mkdirSync(OUT, { recursive: true });
const script = fs.readFileSync(path.join(__dirname, '..', 'dist', 'macar-showdown.user.js'), 'utf8');
app.setPath('userData', path.join(OUT, 'perfil-nuevo'));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 390, height: 844, useContentSize: true, show: false, webPreferences: { partition: 'msm-nuevo', backgroundThrottling: false, offscreen: true } });
  const wc = win.webContents;
  wc.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  wc.on('console-message', (e, level, msg) => { if (level >= 3) console.log('consola:', msg.slice(0, 200)); });
  await wc.session.cookies.set({ url: 'https://play.pokemonshowdown.com', name: 'preactalpha', value: '1' });
  // Como Userscripts: el script entra al empezar la página (document-start).
  wc.on('dom-ready', () => {});
  wc.on('did-start-navigation', () => {});
  await wc.session.setPreloads([]);
  wc.on('did-navigate', () => { wc.executeJavaScript(script, true).catch(e => console.log('script', e.message)); });
  await wc.loadURL('https://play.pokemonshowdown.com/');
  const js = s => wc.executeJavaScript(s, true);
  for (const s of [1, 4, 10]) {
    await new Promise(r => setTimeout(r, s === 1 ? 1000 : 3000 * (s === 4 ? 1 : 2)));
    console.log(`${s}s`, JSON.stringify(await js(`({ ps: !!window.PS, app: !!(window.app && window.app.rooms), root: !!document.getElementById('msmRoot'), cargado: !!window.__macarMovil, cookie: document.cookie.includes('preactalpha') })`)));
  }
  const img = await wc.capturePage(); fs.writeFileSync(path.join(OUT, 'nuevo.png'), img.toPNG());
  app.quit();
});
