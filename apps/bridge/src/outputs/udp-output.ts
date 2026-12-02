import dgram from 'node:dgram';
import type { PacketSink } from '../bridge.ts';

/** Fire-and-forget datagrams to the plugin. A missing listener is not an error. */
export class UdpOutput implements PacketSink {
  private readonly socket = dgram.createSocket('udp4');
  private readonly host: string;
  private readonly port: number;

  constructor(host: string, port: number) {
    this.host = host;
    this.port = port;
    this.socket.on('error', () => undefined);
  }

  send(bytes: Uint8Array): void {
    this.socket.send(bytes, this.port, this.host, () => undefined);
  }

  close(): void {
    this.socket.close();
  }
}
