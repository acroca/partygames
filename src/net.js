// Mensajería entre pantallas. GitHub Pages solo sirve archivos, así que la tele y los
// móviles se hablan por MQTT sobre WebSocket a través de un broker público.
import Paho from 'paho-mqtt';

const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// La primera cifra del código de sala indica el broker, para que todos usen el mismo.
export const BROKERS = LOCAL
  ? { 1: 'ws://' + location.hostname + ':1884/mqtt' }
  : { 1: 'wss://broker.emqx.io:8084/mqtt', 2: 'wss://test.mosquitto.org:8081/mqtt' };

const PREFIX = 'acroca-partygames/1/';
const ROOM_TTL = 12 * 3600 * 1000;

export const uid = () => Math.random().toString(36).slice(2, 10);
export const validRoom = (r) => /^\d{5}$/.test(r) && !!BROKERS[r[0]];

export function connect(broker, opts) {
  const { will, onUp, onDown, onMessage } = opts;
  let client, closed = false, up = false, timer = null, delay = 500;

  function retry() {
    if (closed || timer) return;
    timer = setTimeout(() => { timer = null; open(); }, delay);
    delay = Math.min(delay * 2, 8000);
  }
  function open() {
    if (closed) return;
    client = new Paho.Client(BROKERS[broker], 'pg-' + uid() + uid());
    const mine = client;
    mine.onConnectionLost = () => { if (mine !== client) return; up = false; if (onDown) onDown(); retry(); };
    mine.onMessageArrived = (m) => {
      let data = null;
      try { data = m.payloadString ? JSON.parse(m.payloadString) : null; } catch (e) { return; }
      onMessage(m.destinationName.slice(PREFIX.length), data);
    };
    const o = {
      timeout: 8, keepAliveInterval: 15, cleanSession: true,
      onSuccess: () => { if (closed) return; up = true; delay = 500; onUp(api); },
      onFailure: () => { if (onDown) onDown(); retry(); },
    };
    if (will) { o.willMessage = msg(will.topic, will.data, will.retain); }
    try { mine.connect(o); } catch (e) { retry(); }
  }
  function msg(topic, data, retain) {
    const m = new Paho.Message(data === null ? '' : JSON.stringify(data));
    m.destinationName = PREFIX + topic; m.qos = 0; m.retained = !!retain;
    return m;
  }
  const api = {
    pub(topic, data, retain) { if (up) try { client.send(msg(topic, data, retain)); } catch (e) { /* se reintenta */ } },
    sub(topic) { client.subscribe(PREFIX + topic); },
    isUp: () => up,
    // Al volver de segundo plano el socket suele estar muerto aunque el navegador no lo sepa.
    nudge() { if (!up && timer) { clearTimeout(timer); timer = null; delay = 500; open(); } },
    close() { closed = true; clearTimeout(timer); try { client.disconnect(); } catch (e) { /* ya cerrado */ } },
  };
  open();
  return api;
}

// Busca un broker que responda y un código libre, y reserva la sala.
export function createRoom(hostId, game) {
  const ids = Object.keys(BROKERS);
  const attempt = (i) => new Promise((resolve, reject) => {
    if (i >= ids.length) return reject(new Error('sin conexión'));
    let done = false, room = null, check = null, conn = null;
    const finish = (fn) => { if (done) return; done = true; clearTimeout(limit); clearTimeout(check); if (conn) conn.close(); fn(); };
    const limit = setTimeout(() => finish(() => attempt(i + 1).then(resolve, reject)), 9000);
    const tryCode = (api) => {
      room = ids[i] + ('000' + Math.floor(Math.random() * 10000)).slice(-4);
      api.sub(room + '/host');
      check = setTimeout(() => {
        api.pub(room + '/host', { id: hostId, game, ts: Date.now() }, true);
        setTimeout(() => finish(() => resolve(room)), 250);
      }, 800);
    };
    conn = connect(ids[i], {
      onUp: tryCode,
      onMessage: (topic, data) => {
        if (topic === room + '/host' && data && data.id !== hostId && Date.now() - data.ts < ROOM_TTL) {
          clearTimeout(check); tryCode(conn);
        }
      },
    });
  });
  return attempt(0);
}
