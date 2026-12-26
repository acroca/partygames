# Party Games

Juegos web en español para una tele y muchos móviles. Ver README.md para los juegos y los comandos.

## Principios
- El móvil se mira lo mínimo: como mucho un toque por paso (Regata es un botón que no hace falta mirar; en Duelo de ingenio y en A ojo se escribe una respuesta por ronda). Todo lo demás pasa en la tele o en la sala.
- La opción A es siempre coral con círculo y la B celeste con cuadrado, en la tele y en el móvil.
- Los móviles no muestran un resultado antes que la tele.
- Todos los juegos son aptos desde 8 años: palabras y frases que un niño de esa edad lea y entienda deprisa, sin temas de adultos (alcohol, parejas, dinero, insultos…), sin retos peligrosos y con opciones de ganar contra una persona adulta.
- Contenido de sobra para jugar mucho sin repetir: al menos 25 partidas por juego. Se elige siempre con `pick`, y la tele recuerda lo que ya ha salido aunque se abra otra sala otro día.
- En el móvil todo cabe en una pantalla, sin scroll: `fit` en `src/phone.js` reduce lo que no quepa y la prueba e2e lo comprueba en seis tamaños.

## Estructura
- `src/room.js`: la sala (jugadores, puntos, juego en marcha, pausa y relevo). `owner` es el primer móvil que entró; `hostId`, quien la dirige ahora; `blank`, que aún no hay juego elegido. `src/tv.js` la ejecuta: la tele tiene el estado y el reloj, y publica a los móviles.
- `src/phone.js`: pinta lo que dice la tele y reenvía lo que aún no se refleja.
- `src/net.js`: MQTT. La primera cifra del código de sala elige el broker. Sin mensajes retenidos: EMQX los descarta en silencio, así que quien llega pregunta en `ask` y contestan la tele, el `owner` y quien dirige.
- En Regata cada toque lleva la hora a la que se hizo, en el reloj de la tele: el móvil la calcula con mensajes `ping`/`pong`. Así no importa que unos móviles tarden más que otros (`timed` en la vista, `tap` en las reglas).
- `src/sound.js`: música y efectos generados, sin archivos. Solo suenan en la tele.
- `src/games/<juego>.js`: reglas, sin DOM ni red. `<juego>.data.js`: contenido; cada elemento es un texto o una lista, sin repetidos.
- `src/views/<juego>.js`: qué pintan la tele (`tv[paso]`) y el móvil (`phone`), y qué suena (`music`, `cue`). `face.js` dibuja los personajes.
- `scripts/build.mjs`: un solo HTML, copiado como `404.html` para que `/partygames/12345` funcione en Pages, y como `tv.html` para `/partygames/tv`, donde la tele abre la sala sin escribir códigos.
- En Duelo de ingenio y en A ojo el móvil manda lo que se va escribiendo (`draft`): si se acaba el tiempo, vale lo que haya. Las reglas lo guardan sin publicar nada.
- Las preguntas de A ojo son datos reales: enteros, comprobados y que no caduquen. Si las fuentes no coinciden, la pregunta dice «más o menos».

## Añadir un juego
1. Reglas en `src/games/`: `id, name, min, short, rule, start, act, acted, early, next, pub` (y `joined` si alguien puede entrar a media partida). `acted` solo es cierto durante el paso en el que se toca.
2. Vistas en `src/views/`: `tv`, `phone`, `music`, `cue` y, si hacen falta, `voted` (`[votos, total, quién falta]` y, si no es votar, el participio: `'contestado'`) y `live` (se llama 10 veces por segundo y puede devolver un efecto de sonido).
3. Vídeo explicativo en `src/views/films.js`: 30 segundos de personajes jugando, con frases cortas y cómo se puntúa. Si cambian las reglas o los puntos, se cambia también aquí. `film.js` es el motor: cada fotograma depende solo del segundo.
4. Registrarlo en `src/room.js` y `src/views/index.js`, y darle color en `style.css`.
5. Tests en `test/games.test.mjs` y una partida en `test/e2e.mjs`.

## Límites
- Hay teles con Chromium 53: en CSS nada de grid, gap, clamp ni inset; en JS nada que esbuild no transpile (`padStart`, `Object.values`, `Array.flat`).
- Sin servidor propio: tiene que funcionar servido como archivos estáticos.

Antes de subir cambios: `npm test` y `npm run test:e2e`.
