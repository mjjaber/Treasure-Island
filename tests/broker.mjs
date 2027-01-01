/** A minimal MQTT broker for testing the relay path without leaving the machine. */
import { WebSocketServer } from 'ws';
export function broker(port = 0) {
  const wss = new WebSocketServer({ port, handleProtocols: () => 'mqtt' }), subs = new Map(); const seen = [];
  wss.on('connection', (w) => { w.binaryType = 'nodebuffer'; w.on('close', () => { for (const s of subs.values()) s.delete(w); }); w.on('message', (d) => { const t = d[0] >> 4; let i = 1, n = 0, m = 1, b; do { b = d[i++]; n += (b & 127) * m; m *= 128; } while (b & 128); const p = d.subarray(i, i + n); if (t === 1) w.send(Buffer.from([0x20, 2, 0, 0])); else if (t === 8) { const l = p.readUInt16BE(2), k = p.subarray(4, 4 + l).toString(); if (!subs.has(k)) subs.set(k, new Set()); subs.get(k).add(w); w.send(Buffer.from([0x90, 3, p[0], p[1], 0])); } else if (t === 3) { const l = p.readUInt16BE(0), k = p.subarray(2, 2 + l).toString(); seen.push(p.subarray(2 + l)); if (seen.length > 4000) seen.shift(); for (const q of subs.get(k) ?? []) if (q.readyState === 1) q.send(d); } else if (t === 12) w.send(Buffer.from([0xd0, 0])); }); });
  return new Promise((r) => wss.on('listening', () => r({ url: `ws://127.0.0.1:${wss.address().port}/mqtt`, seen, close: () => { for (const c of wss.clients) c.terminate(); wss.close(); } })));
}
