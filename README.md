# Macar Showdown (móvil)

Script para jugar en Pokémon Showdown desde el iPhone (Safari, con la app gratuita **Userscripts**). Hace cuatro cosas:

1. **Equipos**: trae tus equipos de `equipos.json` (OneDrive) y los mete en el Teambuilder de Showdown, en la carpeta «Macar Showdown». Tus otros equipos no se tocan.
2. **Apuntes en el combate**: barra a la derecha con el turno y 4 botones: `?` Por analizar · `✗` Mal hecho · `✓` Buena jugada · `✎` Nota. Un toque es una marca en el turno de ahora; si tocas el turno, puedes cambiarlo. Se escriben igual que en la app del PC (`[T5] To analyse: …`).
3. **Captura**: al terminar un combate tuyo, la partida (registro completo y tus apuntes) se sube a `partidas/` de tu OneDrive. Sin red, se queda en el móvil y se sube después.
4. **Visor de partidas**: la lista de tus partidas (también las del PC), la repetición con el reproductor de Showdown, apuntes por turno (mal hecho, comentario, bien hecho), motivos, lo que te llevas y «Analizada». Se guarda en la misma partida.

La app del PC lee estas partidas sin cambios: rehace el resumen desde el registro al volver a la ventana.

## Instalar (una vez)

### 1. Registrar la app en Microsoft (para OneDrive)
1. Entra en https://entra.microsoft.com con tu cuenta Microsoft → *Applications* → *App registrations* → *New registration*.
2. Nombre: `Macar Showdown móvil`. Tipos de cuenta: **Personal Microsoft accounts only**.
3. Redirect URI: plataforma **Single-page application (SPA)**, dirección `https://play.pokemonshowdown.com/`.
4. Copia el **Application (client) ID**.
5. En *API permissions*, debe estar `Microsoft Graph · Files.ReadWrite` (y `offline_access`). Si no, añádelos (Delegated).

Si Microsoft pide un directorio o una suscripción para registrar apps con una cuenta personal, avisa: hay alternativas.

### 2. En el iPhone
1. Instala **Userscripts** desde la App Store y actívala en *Ajustes → Apps → Safari → Extensiones* (permitir en `play.pokemonshowdown.com`).
2. Abre en Safari el enlace del script (`dist/macar-showdown.user.js`) y toca el botón de Userscripts → *Install*.
3. Abre https://play.pokemonshowdown.com → pestaña **M** a la derecha → *Settings*: pega el Client ID → *Sign in*.

## Cosas a saber
- La sesión de OneDrive en una página web dura un día: al abrir Showdown, si caducó, el script da una vuelta rápida por Microsoft y vuelve (nunca en mitad de un combate).
- Solo se guardan tus combates (los que miras de otros, no).
- Si editas la misma partida a la vez en el móvil y en el PC, gana el último que guarde.
- Safari borra los datos de una web tras 7 días sin abrirla: lo que no se haya subido se perdería.

## Desarrollo
```
npm test            # pruebas (y la de compatibilidad con la app del PC si está en ..\macar-showdown)
npm run build       # dist/macar-showdown.user.js
..\macar-showdown\node_modules\.bin\electron dev\try.js 390 844   # prueba en Showdown con tamaño de iPhone (capturas en dev/salida)
```
`src/parser.js` es una copia del de la app del PC: si cambia allí, copiarlo.
