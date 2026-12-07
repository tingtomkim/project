/** 게임 서버와의 WebSocket 연결. 끊기면 자동으로 다시 잇고 하던 게임으로 돌아간다. */
import { ONLINE_SERVER } from '../../shared/balance.ts';
import type { ClientMsg, ServerMsg } from '../../shared/types.ts';
import { save } from '../characters/progress';
import { set } from '../store';

const KEY = 'poop-dash-room';
export interface Seat { code: string; token: string; at: number }
export function lastSeat(): Seat | null { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return s && Date.now() - s.at < 30 * 60e3 ? s : null; } catch { return null; } }
const keep = (s: Seat | null) => { try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* 저장 불가 */ } };
/** 서버 주소: 설정 > 빌드값 > 이 페이지를 준 서버 */
export function serverUrl() {
  const s = (save.server || ONLINE_SERVER).trim();
  if (s) return s.replace(/^http/, 'ws').replace(/^(?!wss?:)/, location.protocol === 'https:' ? 'wss://' : 'ws://');
  if (!location.protocol.startsWith('http') || location.hostname.endsWith('github.io')) return '';
  return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host.replace(/:5173$/, ':8787');
}
export class Online {
  id = ''; private ws: WebSocket | null = null; private seat: Seat | null = null; private closed = false; private tries = 0; private beat = 0; private timer = 0;
  constructor(private onMsg: (m: ServerMsg) => void) {}
  connect(first: ClientMsg) {
    const url = serverUrl(); if (!url) { set({ error: '아직 게임 서버가 연결되지 않았어요. 아래 "서버 주소"를 입력해 주세요.', net: 'off' }); return; }
    clearTimeout(this.timer); set({ net: this.seat ? 'lost' : 'connecting', error: null });
    let ws: WebSocket; try { ws = this.ws = new WebSocket(url); } catch { set({ net: 'off', error: '서버 주소가 올바르지 않아요.' }); return; }
    ws.onopen = () => { ws.send(JSON.stringify(first)); clearInterval(this.beat); this.beat = window.setInterval(() => this.send({ t: 'ping' }), 20000); };
    ws.onmessage = e => {
      const m = JSON.parse(e.data) as ServerMsg;
      if (m.t === 'welcome') { this.id = m.id; this.tries = 0; keep(this.seat = { code: m.room.code, token: m.token, at: Date.now() }); set({ net: 'on', error: null, me: m.id }); }
      if (m.t === 'error' && m.code === 'gone') { keep(this.seat = null); this.close(); }
      if (m.t === 'error' && !this.seat && m.code !== 'gone') this.close();
      this.onMsg(m);
    };
    ws.onclose = () => {
      clearInterval(this.beat); if (this.closed || ws !== this.ws) return;
      if (!this.seat) { set({ net: 'off', error: '게임 서버에 연결하지 못했어요. 서버가 켜져 있는지 확인해 주세요. (무료 서버는 깨어나는 데 1분쯤 걸려요)' }); return; }
      set({ net: 'lost' }); this.retry();
    };
  }
  private retry() { const s = this.seat; if (!s) return; this.timer = window.setTimeout(() => this.connect({ t: 'resume', code: s.code, token: s.token }), Math.min(8000, 600 * 2 ** this.tries++)); }
  send(m: ClientMsg) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
  close() { this.closed = true; clearInterval(this.beat); clearTimeout(this.timer); this.ws?.close(); set({ net: 'off' }); }
  leave() { this.send({ t: 'leave' }); keep(this.seat = null); this.close(); }
}
