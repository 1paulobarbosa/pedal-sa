import { Bridge } from './bridge.ts';
import { ConfigError, loadConfig, type Config } from './config.ts';
import { cadenceToKmh } from './domain/speed.ts';
import { createDashboardServer } from './http/server.ts';
import { startDryRunAgent, startPowerShellAgent } from './outputs/key-agent.ts';
import { KeyboardOutput } from './outputs/keyboard-output.ts';
import { UdpOutput } from './outputs/udp-output.ts';
import { AntSource } from './sources/ant-source.ts';
import { SimSource } from './sources/sim-source.ts';
import type { SensorSource, SourceListener } from './sources/source.ts';

const BROWSER_SILENCE_MS = 3000;

function readConfig(): Config {
  try {
    return loadConfig();
  } catch (err) {
    if (err instanceof ConfigError) {
      console.error(err.message);
      process.exit(2);
    }
    throw err;
  }
}

const config = readConfig();
const drivetrain = { gearRatio: config.gearRatio, wheelCircumferenceM: config.wheelCircumferenceM };
const usesPlugin = config.output !== 'keys';
const usesKeys = config.output !== 'plugin';

const udp = usesPlugin ? new UdpOutput(config.udpHost, config.udpPort) : undefined;
const keys = usesKeys
  ? new KeyboardOutput(
      process.platform === 'win32'
        ? startPowerShellAgent(config.keyScanCode, config.toggleVk)
        : startDryRunAgent((line) => console.log(line)),
    )
  : undefined;

const bridge = new Bridge({
  source: config.source,
  output: config.output,
  drivetrain,
  pluginTarget: `${config.udpHost}:${config.udpPort}`,
  ...(udp ? { packets: udp } : {}),
  ...(keys ? { keys } : {}),
});

const listener: SourceListener = {
  sample: (rpm, powerW) => bridge.ingest(rpm, powerW),
  status: (status) => bridge.setSourceStatus(status),
};

let lastBrowserSampleAt = 0;
const source: SensorSource | null =
  config.source === 'sim'
    ? new SimSource(listener)
    : config.source === 'ant'
      ? new AntSource(listener, config.antDevice === undefined ? {} : { deviceId: config.antDevice })
      : null;
if (config.source === 'browser') {
  bridge.setSourceStatus({ state: 'waiting', message: 'Conecte o sensor Bluetooth no painel' });
}

const server = createDashboardServer({
  bridge,
  acceptSamples: config.source === 'browser',
  onSampleDevice: (device) => {
    lastBrowserSampleAt = performance.now();
    bridge.setSourceStatus({ state: 'ok', message: `Bluetooth: ${device ?? 'sensor'}` });
  },
});

server.on('error', (err: NodeJS.ErrnoException) => {
  console.error(
    err.code === 'EADDRINUSE'
      ? `A porta ${config.httpPort} já está em uso. A ponte já está aberta em outra janela? Ou use --port.`
      : `Servidor do painel falhou: ${err.message}`,
  );
  process.exit(1);
});

server.listen(config.httpPort, '127.0.0.1', () => {
  const example = Math.round(cadenceToKmh(90, drivetrain));
  console.log('Pedal SA: ponte ligada');
  console.log(`  Painel:  http://localhost:${config.httpPort}  (abra no Chrome ou no Edge)`);
  console.log(`  Fonte:   ${config.source}`);
  if (usesPlugin) console.log(`  Plugin:  UDP ${config.udpHost}:${config.udpPort}`);
  if (usesKeys) {
    console.log(
      process.platform === 'win32'
        ? '  Teclado: desarmado. Arme no painel ou com F8 (com o jogo em foco).'
        : '  Teclado: simulado (fora do Windows as teclas só aparecem aqui no log).',
    );
  }
  console.log(
    `  Marcha:  ${config.gearRatio} · roda ${config.wheelCircumferenceM} m (90 rpm = ${example} km/h)`,
  );
  console.log('Ctrl+C para sair.');
});

await source?.start();

const tickMs = usesKeys ? 20 : Math.round(1000 / config.sendHz);
const loop = setInterval(() => {
  if (config.source === 'browser' && lastBrowserSampleAt > 0) {
    if (performance.now() - lastBrowserSampleAt > BROWSER_SILENCE_MS) {
      lastBrowserSampleAt = 0;
      bridge.setSourceStatus({ state: 'waiting', message: 'O painel parou de enviar: ele está aberto?' });
    }
  }
  bridge.tick();
}, tickMs);

let shuttingDown = false;
async function shutdown(): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  clearInterval(loop);
  keys?.close();
  await source?.stop();
  udp?.close();
  server.close();
  console.log('\nPonte desligada.');
  process.exit(0);
}
process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
