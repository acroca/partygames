# Party Games

Juegos de grupo para una tele y los móviles de toda la sala: https://acroca.com/partygames/

1. Se abre `acroca.com/partygames/tv` en el navegador de la tele, que crea una sala y enseña un QR.
2. Todo el mundo lo escanea y pone su nombre. La primera persona que entra dirige la partida: elige el juego en su móvil, o deja que dirija otra.
3. Si se recarga o se apaga la tele, esa misma dirección vuelve a la sala durante tres horas.
4. Quien dirige puede poner en la tele un vídeo de 30 segundos que explica cómo va el juego («Ver cómo se juega»), y pausarlo o quitarlo cuando quiera.
5. Al acabar, quien dirige puede repetir o cambiar de juego. La gente y los puntos se conservan.

Si se cambia de tele a media partida, el móvil de quien dirige enseña la dirección que hay que abrir en la nueva (`acroca.com/partygames/12345`).

Cada persona recibe un personaje distinto, que puede cambiar en la sala. Quien dirige tiene en su móvil un menú de opciones para pausar, quitar el sonido o dejar la partida a medias; si se queda sin conexión, otra persona puede coger el relevo. La tele pone música y efectos después de pulsar OK en el mando.

## Juegos

| Juego | Desde | Cómo va |
| --- | --- | --- |
| Minoría | 3 | Dos opciones por ronda. Quien vota lo que la mayoría pierde una de sus vidas (3, o 2 si sois más de 8). |
| Disimula | 4 | Todos actúan a la vez una escena secreta, menos los impostores, que no la conocen. |
| Hagan apuestas | 4 | Dos personas se baten en un duelo real y los demás apuestan. |
| Regata | 4 | Por equipos: la barca avanza si todos tocan a la vez. Gana quien llega primero dos veces. |
| Duelo de ingenio | 3 | Cada persona completa una frase en el móvil. La tele enfrenta las respuestas y se vota la más graciosa. |
| A ojo | 3 | La tele pregunta por un número y cada persona escribe el que le parece. Puntúa quien más se acerca. |

## Desarrollo

```
npm install
npm run dev        # http://localhost:8080/partygames/ con broker local
npm test           # reglas
npm run test:e2e   # los seis juegos con una tele y 6 móviles cada uno; capturas en test/shots
npm run build      # dist/
node scripts/videos.mjs carpeta   # exporta los vídeos explicativos a MP4 (necesita ffmpeg)
```

Cada push a `main` publica en GitHub Pages (Settings > Pages > Source: GitHub Actions).

## Red

GitHub Pages solo sirve archivos, así que la tele y los móviles se comunican por un broker MQTT público (EMQX, con Mosquitto de reserva). Son servicios de prueba, sin garantías, y cualquiera puede leer lo que pasa por ellos: solo viajan nombres y jugadas. Antes de abrir los juegos al público conviene un broker propio; se cambia en `src/net.js`.
