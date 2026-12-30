#!/usr/bin/env node
/* Measures the game's own work per frame (not the graphics card) in headless Chrome,
   with the processor slowed down 4 times to act like a weak laptop.
     node tools/speed.mjs */
import { serve, launch } from '../tests/lib/browser.mjs';
const s = await serve(), b = await launch({ url: s.url }); await b.enter();
await b.ev('ASCEND.progress.data.pending=-1;ASCEND.speed=30;ASCEND.game.begin()'); await b.until("ASCEND.game.debug.state==='play'", 60000);
await b.ev("ASCEND.game.pause()"); await b.send('Emulation.setCPUThrottlingRate', { rate: 4 });
const r = await b.ev(`(()=>{const g=ASCEND.game.debug,out={};function time(n,f){const t=[];for(let i=0;i<n;i++){const a=performance.now();f();t.push(performance.now()-a)}t.sort((a,b)=>a-b);return [t[n>>1],t[Math.floor(n*.95)]].map(x=>+x.toFixed(2))}
  for(const len of [7,40,80]){g.snake.length=g.snake.shown=len;out['snake, length '+len]=time(150,()=>g.snake.update(1/60))}
  const head=g.snake.head.p;out['orbs']=time(150,()=>g.orbs.update(1/60,1,head,null));
  const P=g.orbs.pool;P.clear();out['sparks, quiet']=time(150,()=>P.update(1/60));P.burst(head,4000,10,ASCEND.EMBERS,.4,99,0);out['sparks, big burst']=time(150,()=>P.update(1/600));return out})()`);
console.log('Milliseconds per frame, processor slowed 4x (a 60 fps frame is 16.7 ms)\n'); console.log('part'.padEnd(22), 'typical'.padStart(8), 'slowest 5%'.padStart(11));
for (const [k, v] of Object.entries(r)) console.log(k.padEnd(22), String(v[0]).padStart(8), String(v[1]).padStart(11));

/* The whole picture. Headless Chrome draws with the processor, which is far slower than any real
   graphics card, so only compare these numbers with each other. */
await b.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await b.size(1366, 768);
const levels = await b.ev('ASCEND.DETAIL.length'), rows = [];
await b.ev("document.getElementById('pause').hidden=true");
for (const world of [0, 4, 6]) { const row = [];
  await b.ev(`ASCEND.game.travel(${world})`);
  for (let l = 0; l < levels; l++) row.push(await b.ev(`(()=>{const g=ASCEND.game.debug;ASCEND.progress.settings.detail='auto';ASCEND.progress.settings.level=${l};dispatchEvent(new Event('resize'));const t=[];for(let i=0;i<9;i++){const a=performance.now();g.step(1/60);g.finish();t.push(performance.now()-a)}return t.sort((a,b)=>a-b)[4]})()`));
  rows.push([await b.ev(`ASCEND.WORLDS[${world}].name`), row]); }
console.log('\nWhole picture at 1366x768, compared with full detail\n'); console.log('world'.padEnd(22) + ['full', 'level 1', 'level 2', 'level 3'].map(x => x.padStart(9)).join(''));
for (const [n, r2] of rows) console.log(n.padEnd(22) + r2.map(x => (Math.round(x / r2[0] * 100) + '%').padStart(9)).join(''), ' ', r2.map(x => x.toFixed(0) + ' ms').join(', '));
await b.close(); s.close();
