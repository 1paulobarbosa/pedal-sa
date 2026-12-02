import {
  CSC_MEASUREMENT,
  CSC_SERVICE,
  CadenceFromCsc,
  FTMS_INDOOR_BIKE_DATA,
  FTMS_SERVICE,
  parseCsc,
  parseIndoorBikeData,
} from '/ble-parse.js';

const POLL_MS = 250;
const FTMS_SILENCE_MS = 3000;

const $ = (id) => document.getElementById(id);

/** The Bluetooth link, when the bridge's source is the browser. */
const sensor = {
  kind: null, // 'csc' | 'ftms' | 'demo'
  name: '',
  rpm: 0,
  power: null,
  device: null,
  calc: null,
  lastFtms: 0,
  connected: false,
};

let lastState = null;

async function api(path, body) {
  const init =
    body === undefined
      ? {}
      : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
  const res = await fetch(path, init);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}

// ---- Bluetooth ------------------------------------------------------------

async function subscribe() {
  const server = await sensor.device.gatt.connect();
  try {
    const svc = await server.getPrimaryService(CSC_SERVICE);
    const ch = await svc.getCharacteristic(CSC_MEASUREMENT);
    sensor.kind = 'csc';
    sensor.calc = new CadenceFromCsc();
    ch.addEventListener('characteristicvaluechanged', (e) => {
      sensor.rpm = sensor.calc.push(parseCsc(e.target.value), performance.now());
    });
    await ch.startNotifications();
  } catch {
    const svc = await server.getPrimaryService(FTMS_SERVICE);
    const ch = await svc.getCharacteristic(FTMS_INDOOR_BIKE_DATA);
    sensor.kind = 'ftms';
    sensor.calc = null;
    ch.addEventListener('characteristicvaluechanged', (e) => {
      const d = parseIndoorBikeData(e.target.value);
      sensor.rpm = d.rpm ?? 0;
      sensor.power = d.power;
      sensor.lastFtms = performance.now();
    });
    await ch.startNotifications();
  }
  sensor.connected = true;
  sensor.name = sensor.device.name || 'Sensor';
  $('connect').textContent = `${sensor.name} conectado`;
  $('connect').disabled = true;
}

async function reconnect() {
  sensor.connected = false;
  sensor.rpm = 0;
  $('connect').textContent = 'Reconectando…';
  for (let i = 0; i < 20 && sensor.device && !sensor.device.gatt.connected; i++) {
    try {
      await subscribe();
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  $('connect').textContent = 'Conectar sensor';
  $('connect').disabled = false;
}

async function connect() {
  let device;
  try {
    device = await navigator.bluetooth.requestDevice({
      filters: [{ services: [CSC_SERVICE] }, { services: [FTMS_SERVICE] }],
    });
  } catch {
    return; // chooser closed
  }
  sensor.device = device;
  device.addEventListener('gattserverdisconnected', reconnect);
  $('connect').textContent = 'Conectando…';
  $('connect').disabled = true;
  try {
    await subscribe();
  } catch (err) {
    $('connect').textContent = 'Conectar sensor';
    $('connect').disabled = false;
    $('ble-hint').textContent = `Não conectou: ${err.message}`;
  }
}

// Cadence sensors go silent when the crank stops.
setInterval(() => {
  const now = performance.now();
  if (sensor.calc && now - sensor.calc.lastChange > sensor.calc.idleMs) sensor.rpm = 0;
  if (sensor.kind === 'ftms' && now - sensor.lastFtms > FTMS_SILENCE_MS) sensor.rpm = 0;
}, 500);

// ---- Rendering --------------------------------------------------------------

function formatDuration(totalSeconds) {
  const s = Math.floor(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

function setPill(id, state, text) {
  $(`${id}-pill`).dataset.state = state;
  $(`${id}-text`).textContent = text;
}

function gameText(state) {
  const parts = [];
  if (state.plugin.enabled) parts.push(`Plugin: UDP ${state.plugin.target}`);
  if (state.keys.enabled) {
    if (!state.keys.available) parts.push('Teclado: simulado (fora do Windows)');
    else parts.push(state.keys.armed ? 'Teclado: armado' : 'Teclado: desarmado');
  }
  return parts.join(' · ');
}

function render(state) {
  lastState = state;
  $('rpm').textContent = Math.round(state.rpm);
  $('kmh').textContent = Math.round(state.kmh);
  $('power-box').hidden = state.powerW === null;
  if (state.powerW !== null) $('power').textContent = Math.round(state.powerW);

  $('distance').textContent = `${state.ride.distanceKm.toFixed(2).replace('.', ',')} km`;
  $('moving').textContent = formatDuration(state.ride.movingSeconds);
  $('avg-rpm').textContent = `${Math.round(state.ride.avgRpm)} rpm`;
  $('max-kmh').textContent = `${Math.round(state.ride.maxKmh)} km/h`;

  setPill('sensor', state.sourceStatus.state, state.sourceStatus.message);
  const armedOrPlugin = state.plugin.enabled || state.keys.armed;
  setPill('game', armedOrPlugin ? 'ok' : 'waiting', gameText(state));

  $('sensor-card').hidden = state.source !== 'browser';
  $('keys-card').hidden = !state.keys.enabled;
  $('arm').setAttribute('aria-pressed', String(state.keys.armed));
  $('arm').textContent = state.keys.armed ? 'Teclado armado (clique para desarmar)' : 'Armar teclado';
}

// ---- Loop -------------------------------------------------------------------

async function poll() {
  try {
    const sending = lastState?.source === 'browser' && (sensor.connected || sensor.kind === 'demo');
    const state = sending
      ? await api('/api/sample', {
          rpm: Math.max(0, Math.min(250, sensor.rpm)),
          powerW: sensor.power,
          device: sensor.kind === 'demo' ? 'simulação no painel' : sensor.name,
        })
      : await api('/api/state');
    render(state);
  } catch {
    setPill('sensor', 'error', 'Sem contato com a ponte. Ela está rodando?');
  } finally {
    setTimeout(poll, POLL_MS);
  }
}

if (!('bluetooth' in navigator)) {
  $('connect').disabled = true;
  $('ble-hint').textContent =
    'Este navegador não tem Web Bluetooth. Abra este painel no Chrome ou no Edge, no Windows.';
}

$('connect').addEventListener('click', connect);
$('reset').addEventListener('click', () => api('/api/reset', {}).then(render));
$('arm').addEventListener('click', () => api('/api/keys', { armed: !lastState?.keys.armed }).then(render));
$('demo-rpm').addEventListener('input', (e) => {
  const rpm = Number(e.target.value);
  $('demo-value').textContent = `${rpm} rpm`;
  if (sensor.connected) return; // a real sensor wins
  sensor.kind = 'demo';
  sensor.rpm = rpm;
  sensor.power = null;
});

poll();
