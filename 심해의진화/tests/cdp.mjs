// 설치된 Chrome을 화면 없이 띄워 조종하는 작은 도구(추가 패키지 없음)
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export async function launch({ width = 1280, height = 720, mobile = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'abyss-')), p = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--mute-audio', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((ok, no) => { let s = ''; p.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); p.on('exit', () => no(new Error('chrome exit ' + s))); });
  const port = new URL(url).port, list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(), ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(), logs = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)(m); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type !== 'debug') logs.push(m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ')); };
  const send = (method, params = {}) => new Promise((ok, no) => { const n = ++id; wait.set(n, m => m.error ? no(new Error(method + ': ' + m.error.message)) : ok(m.result)); ws.send(JSON.stringify({ id: n, method, params })); });
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile }); if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const until = async (expr, ms = 20000) => { const t = Date.now(); for (;;) { if (await ev(expr)) return; if (Date.now() - t > ms) throw new Error('시간 초과: ' + expr + '\n' + logs.join('\n')); await new Promise(r => setTimeout(r, 60)); } };
  const key = (type, code, k = code) => send('Input.dispatchKeyEvent', { type, code, key: k });
  const click = async sel => { const b = await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return null; e.scrollIntoView({block:'nearest'}); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}})()`); if (!b?.hit) throw new Error('누를 수 없음: ' + sel + ' ' + JSON.stringify(b)); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: b.x, y: b.y, button: 'left', clickCount: 1 }); };
  return {
    send, ev, until, key, click, logs, open: url => send('Page.navigate', { url }), size: (w, h, mob = false) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: mob }),
    shot: async f => writeFileSync(f, Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).data, 'base64')),
    close: async () => { await Promise.race([send('Browser.close').catch(() => {}), new Promise(r => setTimeout(r, 2000))]); ws.close(); await new Promise(r => p.exitCode !== null ? r() : p.on('exit', r)); try { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch {} },
  };
}
