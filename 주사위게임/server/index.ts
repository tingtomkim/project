import { networkInterfaces } from 'node:os';
import { createApp } from './app.ts';
const port = Number(process.env.PORT) || 8787;
createApp().http.listen(port, '0.0.0.0', () => {
  console.log(`\n똥 참기 대작전 서버가 켜졌어요!\n  이 컴퓨터:        http://localhost:${port}`);
  for (const list of Object.values(networkInterfaces())) for (const n of list ?? []) if (n.family === 'IPv4' && !n.internal) console.log(`  같은 와이파이:    http://${n.address}:${port}`);
});
