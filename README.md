# Macar Showdown (móvil)

Script para jugar en Pokémon Showdown desde el iPhone (Safari, con la app gratuita **Userscripts**). Sin cuentas ni registros: los archivos van y vienen con la app **OneDrive** del iPhone, a través de **Archivos**.

1. **Equipos**: «Load equipos.json» → eliges `equipos.json` en Archivos › OneDrive › Macar Showdown. Tus equipos (no los de rivales) se quedan en el móvil y van al Teambuilder, en la carpeta «Macar Showdown». Vuelve a cargarlo cuando cambies equipos en el PC.
2. **Apuntes en el combate**: barra a la derecha con el turno y 4 botones: `?` Por analizar · `✗` Mal hecho · `✓` Buena jugada · `✎` Nota. Se escriben igual que en la app del PC (`[T5] To analyse: …`).
3. **Partidas**: cada combate tuyo se guarda en el móvil al terminar (registro completo y apuntes). Cuando acabes de jugar: Battles › «Send N to PC» → *Guardar en Archivos* → OneDrive › Macar Showdown › **partidas**. El PC las lee sin cambios.
4. **Visor**: tus partidas del móvil y las del PC que abras con «Open from PC» (eliges los .json en la carpeta `partidas`). Repetición con el reproductor de Showdown, apuntes por turno, motivos, lo que te llevas y «Analizada». Lo que cambies queda «por mandar» y va al PC con el siguiente «Send».

## Instalar (una vez)
1. Ten instalada la app **OneDrive** en el iPhone (para que salga en Archivos).
2. Instala **Userscripts** desde la App Store y actívala en *Ajustes → Apps → Safari → Extensiones* (permitir en `play.pokemonshowdown.com`).
3. Abre en Safari este enlace y toca el botón de Userscripts → *Install*:
   https://raw.githubusercontent.com/Macar218/macar-showdown-movil/main/dist/macar-showdown.user.js
4. Abre https://play.pokemonshowdown.com → pestaña **M** a la derecha → Teams → «Load equipos.json».

## Cosas a saber
- La primera vez que mandes partidas, elige la carpeta `partidas`; el iPhone se acuerda de la última.
- Si una partida ya existe en el PC, el iPhone puede preguntar si la reemplazas: di que sí (lleva lo último).
- Si cambias la misma partida en el móvil y en el PC antes de mandarla, gana la que se guarde la última.
- Safari borra los datos de una web tras 7 días sin abrirla: manda tus partidas antes.

## Desarrollo
```
npm test            # pruebas (y la de compatibilidad con la app del PC si está en ..\macar-showdown)
npm run build       # dist/macar-showdown.user.js
..\macar-showdown\node_modules\.bin\electron dev\try.js 390 844   # prueba en Showdown con tamaño de iPhone (capturas en dev/salida)
```
`src/parser.js` es una copia del de la app del PC: si cambia allí, copiarlo.
