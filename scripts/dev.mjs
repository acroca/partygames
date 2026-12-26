// Servidor local: imita GitHub Pages en /partygames/ y levanta un broker MQTT en el puerto 1884.
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { Aedes } from 'aedes';
import { WebSocketServer, createWebSocketStream } from 'ws';
import { make } from './build.mjs';

export async function serve(port = 8080) {
  let html = await make();
  const web = http.createServer(async (req, res) => {
    if (!req.url.startsWith('/partygames/')) { res.writeHead(302, { location: '/partygames/' }); return res.end(); }
    const path = req.url.split('?')[0];
    if (/^\/partygames\/(tv)?$/.test(path)) html = await make().catch((e) => '<pre>' + e.message + '</pre>');
    res.writeHead(/^\/partygames\/(tv)?$/.test(path) ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  }).listen(port, '127.0.0.1');
  // Como el broker público: los mensajes retenidos no llegan a nadie.
  const aedes = await Aedes.createBroker({
    authorizePublish: (client, packet, done) => done(packet.retain ? new Error('sin mensajes retenidos') : null),
  });
  const mqtt = http.createServer().listen(1884, '127.0.0.1');
  new WebSocketServer({ server: mqtt, handleProtocols: () => 'mqtt' }).on('connection', (ws, req) => {
    const stream = createWebSocketStream(ws);
    stream.on('error', () => {});
    aedes.handle(stream, req);
  });
  return () => { web.close(); web.closeAllConnections(); mqtt.close(); mqtt.closeAllConnections(); aedes.close(); };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await serve();
  console.log('http://localhost:8080/partygames/');
}
