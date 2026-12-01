// Junta los trozos en un solo script para la app Userscripts (Safari): node build.js
const fs = require('fs');
const path = require('path');
const pkg = require('./package.json');
const rd = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');

const meta = `// ==UserScript==
// @name         Macar Showdown (móvil)
// @namespace    https://github.com/Macar218
// @version      ${pkg.version}
// @description  Juega en Showdown con tus equipos, apuntes por turno, partidas que mandas a OneDrive desde Archivos y visor para analizarlas.
// @match        https://play.pokemonshowdown.com/*
// @run-at       document-start
// @inject-into  page
// @grant        none
// @noframes
// @updateURL    https://raw.githubusercontent.com/Macar218/macar-showdown-movil/main/dist/macar-showdown.user.js
// @downloadURL  https://raw.githubusercontent.com/Macar218/macar-showdown-movil/main/dist/macar-showdown.user.js
// ==/UserScript==
`;

const body = [
  `const CSS = ${JSON.stringify(rd('style.css'))};`,
  rd('parser.js'),
  rd('lib.js').replace(/^if \(typeof module.*$/m, ''),
  rd('core.js').replace('__VERSION__', pkg.version)
].join('\n');

const out = `${meta}\n(function () {\n'use strict';\nif (window.__macarMovil) return;\nwindow.__macarMovil = true;\n${body}\n})();\n`;
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist', 'macar-showdown.user.js'), out);
console.log(`dist/macar-showdown.user.js · ${pkg.version} · ${Math.round(out.length / 1024)} KB`);
