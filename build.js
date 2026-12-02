// Junta los trozos en un solo script para la app Userscripts (Safari): node build.js
const fs = require('fs');
const path = require('path');
const pkg = require('./package.json');
const rd = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');

const meta = `// ==UserScript==
// @name         Macar Showdown (móvil)
// @namespace    https://github.com/Macar218
// @version      ${pkg.version}
// @description  Juega en Showdown con tus equipos del PC: calculadora, resumen del equipo y notas por turno; tus partidas van al PC por Archivos (OneDrive).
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
  `const calc = (function () { const window = {};
${fs.readFileSync(path.join(__dirname, 'vendor', 'calc-data.min.js'), 'utf8')}
${fs.readFileSync(path.join(__dirname, 'vendor', 'calc.min.js'), 'utf8')}
return window.calc; })();`,
  rd('parser.js'),
  rd('lib.js').replace(/^if \(typeof module.*$/m, ''),
  rd('calc.js').replace(/^if \(typeof module.*$/m, ''),
  rd('core.js').replace('__VERSION__', pkg.version)
].join('\n');

const out = `${meta}\n(function () {\n'use strict';\nif (window.__macarMovil) return;\nwindow.__macarMovil = true;\n${body}\n})();\n`;
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist', 'macar-showdown.user.js'), out);
console.log(`dist/macar-showdown.user.js · ${pkg.version} · ${Math.round(out.length / 1024)} KB`);
