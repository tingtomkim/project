// 게임리스트100.txt 를 고친 뒤 `node 만들기.mjs` 를 실행하면 index.html 이 새로 만들어집니다.
import fs from 'node:fs';
const dir = new URL('./', import.meta.url), groups = []; let g, it, top = [];
for (const raw of fs.readFileSync(new URL('게임리스트100.txt', dir), 'utf8').split(/\r?\n/)) {
  const l = raw.trim(); let m;
  if ((m = l.match(/^\[(\d+)\] (.+)$/))) { groups.push(g = { name: m[2], intro: '', items: [] }); it = null; }
  else if ((m = l.match(/^(\d{3})\. (.+) \((쉬움|보통|어려움)\)$/))) g.items.push(it = { n: +m[1], name: m[2], lv: m[3] });
  else if ((m = l.match(/^어떤 게임: (.+)/))) it.what = m[1]; else if ((m = l.match(/^성공 포인트: (.+)/))) it.why = m[1]; else if ((m = l.match(/^참고할 작품: (.+)/))) it.ref = m[1];
  else if ((m = l.match(/^추천 (\d{3})\. (.+?): (.+)$/))) top.push([+m[1], m[3]]);
  else if (g && !it && l && !/^[-=]+$/.test(l)) g.intro = l;
}
const n = groups.reduce((a, q) => a + q.items.length, 0), bad = groups.flatMap(q => q.items).filter(q => !q.what || !q.why || !q.ref);
if (n !== 100 || bad.length || new Set(groups.flatMap(q => q.items.map(i => i.name))).size !== 100) throw new Error(`확인 필요: ${n}개, 빠진 내용 ${bad.map(b => b.n)}`);
const html = fs.readFileSync(new URL('틀.html', dir), 'utf8').replace('/*DATA*/', () => `const GROUPS=${JSON.stringify(groups).replace(/</g, '\\u003c')},TOP=${JSON.stringify(top).replace(/</g, '\\u003c')};`);
fs.writeFileSync(new URL('index.html', dir), html); console.log('완성:', n + '개');
