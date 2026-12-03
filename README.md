# Macar Showdown (móvil)

Script para **jugar** en Pokémon Showdown desde el iPhone (Safari, con la app gratuita **Userscripts**) con tus equipos de la app del PC. Nada de análisis aquí: eso va en el PC.

- **Barra de abajo en el combate**: turno, `?` Por analizar · `✗` Mal hecho · `✓` Buena jugada (un toque = una marca en el turno de ahora; el turno se toca para ir a uno anterior), Notas, Calc, Equipo, Rival y PC.
- **Calc**: el mismo motor que la calculadora del PC (`@smogon/calc` con la Reg M-D, Champions, nivel 50, Sitrus Berry incluida). Tus 6 con sus puntos exactos y los 6 del rival con su hoja de equipo o lo más usado de la Macar Dex (cambias objeto y reparto con un toque). Lee del combate PS, subidas, estado, clima, campo, Trick Room, Tailwind y pantallas. Debajo, tus cálculos de Mi PC contra ese rival.
- **Equipo**: el equipo con el que juegas (el principal o el que llevas en el combate): notas, cada Pokémon con stats a nivel 50, movimientos, velocidades y cálculos de Mi PC como en el PC (ofensivos y defensivos, por grupos de KO —100 %, 75 %, roll…—, con el rival, el resultado en color y el texto coloreado). Si creas un equipo en el Teambuilder de Showdown, lo puedes poner de principal.
- **Rival**: su hoja de equipo siempre a mano: objeto, habilidad, movimientos (subrayado lo que ya ha usado), naturaleza, reparto más usado, velocidad y cómo va cada uno. Sin hoja, lo más usado de la Macar Dex. «Copiar texto» lo copia en formato de Showdown; `±` lo lleva a la calculadora. En cada uno, a cuáles de tus 6 supera en velocidad y de cuáles es más lento. Arriba, tu matchup preparado en el PC contra esos 6 (Plan A, Plan B, a tener en cuenta); en la vista previa te avisa y el botón Rival lleva «MU».
- **Notas**: cada una con su × para borrarla (y «Deshacer borrar»); «Editar todo el texto» sigue ahí.
- **Análisis al acabar** (también si te rindes con /forfeit): como la ventana del PC. «Para analizar» (🔍 Por analizar → 🎯 Analizada), los motivos (en una derrota, lo mal hecho; en una victoria, lo bien hecho; «+ Más motivos»), notas de lo que hiciste mal o bien en un turno y «Lo que te llevas» (notas finales). Después, ★ Análisis en la barra.
- **PC**: «Cargar del PC» (equipos.json, pc.json y ajustes.json y matchups.json de OneDrive › Macar Showdown, todos a la vez; tus equipos van solos al Teambuilder) y «Mandar al PC» (tus partidas con sus notas, a OneDrive › Macar Showdown › partidas).
- Showdown va siempre en silencio.

## Instalar (una vez)
1. Ten la app **OneDrive** en el iPhone (para que salga en Archivos).
2. Instala **Userscripts** desde la App Store y actívala en *Ajustes → Apps → Safari → Extensiones* (permitir en `play.pokemonshowdown.com`, también fuera de la navegación privada).
3. Abre en Safari este enlace y toca el botón de Userscripts → *Install*:
   https://raw.githubusercontent.com/Macar218/macar-showdown-movil/main/dist/macar-showdown.user.js
4. En Showdown: ⚙ PC → «Cargar del PC».

## Cosas a saber
- Juega con el móvil en vertical: Showdown no cabe en horizontal.
- Cierra la app del PC mientras juegas en el móvil: si no, también captura la partida y salen dos.
- Safari borra los datos de una web tras 7 días sin abrirla: manda tus partidas antes.

## Desarrollo
```
npm test            # pruebas (motor de daño, sets, archivos y compatibilidad con la app del PC si está en ..\macar-showdown)
npm run build       # dist/macar-showdown.user.js
..\macar-showdown\node_modules\.bin\electron dev\try.js 390 664   # prueba en Showdown con tamaño de iPhone 13 (capturas en dev/salida)
```
`src/parser.js` es una copia del de la app del PC y `vendor/` el motor `@smogon/calc` con la Reg M-D (MIT, ver `vendor/LEEME.md`) de la app del PC: si cambian allí, copiarlos.
