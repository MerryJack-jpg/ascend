/* Runs the real page in headless Chrome: PIN lock, backup and restore, sound, and network rules. */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, sleep, findChrome } from './lib/browser.mjs';
const skip = findChrome() ? false : 'Chrome was not found. Set CHROME=/path/to/chrome';
let s, b; const $ = id => `document.getElementById('${id}')`, shown = id => b.ev(`!${$(id)}.hidden`), text = id => b.ev(`${$(id)}.textContent`);
before(async () => { if (!skip) { s = await serve(); b = await launch({ url: s.url }); } });
after(async () => { if (b) await b.close(); if (s) s.close(); });

test('PIN: first launch asks for a new one and checks it', { skip }, async () => {
  assert.equal(await text('lockTitle'), 'Create your PIN'); assert.equal(await shown('start'), false);
  await b.pin('12'); assert.match(await text('lockMsg'), /4 digits/);
  await b.pin('4821'); assert.match(await text('lockMsg'), /again/); await b.pin('1111'); assert.match(await text('lockMsg'), /Didn't match/); assert.equal(await shown('lock'), true);
  await b.pin('4821'); await b.pin('4821'); await b.until(`!${$('start')}.hidden`); assert.equal(await shown('lock'), false);
});
test('PIN: saved as a salted hash, never as digits', { skip }, async () => {
  const l = JSON.parse(await b.ev("localStorage.getItem('ascend.lock.v1')")); assert.match(l.hash, /^[0-9a-f]{64}$/); assert.equal(l.salt.length, 16); assert.ok(!JSON.stringify(l.hash).includes('4821'));
});
test('PIN: reload locks again, and only the right PIN opens it', { skip }, async () => {
  await b.open(s.url); assert.equal(await text('lockTitle'), 'Enter your PIN');
  for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape' });
  assert.equal(await shown('lock'), true); assert.equal(await shown('start'), false);
  await b.pin('0000'); assert.equal(await text('lockMsg'), 'Wrong PIN.'); assert.equal(await shown('lock'), true);
  await b.pin('4821'); await b.until(`!${$('start')}.hidden`);
});
test('PIN: Lock now, then change it', { skip }, async () => {
  await b.ev(`${$('lockNowBtn')}.click()`); assert.equal(await shown('lock'), true); await b.pin('4821'); assert.equal(await shown('lock'), false);
  await b.ev(`${$('changePinBtn')}.click()`); await b.pin('7777'); await b.pin('7777'); await b.ev(`${$('lockNowBtn')}.click()`);
  await b.pin('4821'); assert.equal(await shown('lock'), true); await b.pin('7777'); assert.equal(await shown('lock'), false);
});
test('backup and restore bring the save back, and a wrong file is refused', { skip }, async () => {
  await b.ev(`(()=>{const P=ASCEND.progress;P.data.pending=-1;for(let i=0;i<14;i++)P.answer(true,'python');P.save();
    window.keep=null;const old=URL.createObjectURL;URL.createObjectURL=x=>{x.text().then(t=>window.keep=t);return old(x)};HTMLAnchorElement.prototype.click=()=>{};${$('backupBtn')}.click()})()`);
  await b.until('!!window.keep'); const file = await b.ev('window.keep'); assert.equal(JSON.parse(file).save.data.rank, 1);
  const put = t => b.ev(`(()=>{const i=${$('restoreFile')},d=new DataTransfer();d.items.add(new File([${JSON.stringify(t)}],'b.json'));i.files=d.files;i.onchange()})()`);
  await put('{"game":"OTHER"}'); await b.until(`/isn't an ASCEND backup/.test(${$('backupMsg')}.textContent)`);
  await b.ev('ASCEND.progress.reset()'); assert.equal(await b.ev('ASCEND.progress.data.rank'), 0);
  await b.ev('window.before=1'); await put(file); await b.until("!window.before && document.readyState==='complete' && !!(window.ASCEND&&ASCEND.game) && !document.getElementById('lock').hidden");
  assert.equal(await b.ev('ASCEND.progress.data.rank'), 1); assert.equal(await b.ev('ASCEND.progress.data.xp'), 4); await b.pin('7777'); await b.until(`!${$('start')}.hidden`);
});
test('a full round: play, answer, eat, get cut down', { skip }, async () => {
  await b.ev('ASCEND.progress.data.pending=-1;ASCEND.game.begin()'); await b.until("ASCEND.game.debug.state==='play'", 60000);
  const ask = async right => { await b.ev("(()=>{const g=ASCEND.game.debug,o=g.orbs.list.find(o=>o.state==='idle');for(let i=0;i<60&&g.state==='play';i++){o.x=g.snake.pos.x;o.z=g.snake.pos.z;o.fade=1;g.step(.05)}})()"); await b.until("ASCEND.game.debug.state==='question'");
    await b.ev(right ? "(()=>{const q=ASCEND.game.debug.question;if(q.choices)[...document.querySelectorAll('.choice')].find(c=>c.dataset.value===q.answer[0]).click();else{document.getElementById('qInput').value=q.answer[0];document.getElementById('qForm').requestSubmit()}})()" : 'ASCEND.game.debug.expire();ASCEND.game.debug.step(.01)');
    await b.until("ASCEND.game.debug.state==='feedback'"); const v = await text('qVerdict'); await b.ev(`${$('qNext')}.click()`); return v; };
  assert.match(await ask(true), /Correct/); assert.equal(await b.ev('ASCEND.progress.data.xp'), 5);
  await b.ev('ASCEND.progress.data.length=2'); assert.match(await ask(false), /Out of time/); assert.equal(await b.ev('ASCEND.progress.data.stats.starved'), 1);
});
test('PIN: "Forgot PIN" really erases the save', { skip }, async () => {
  await b.ev(`ASCEND.game.menu();${$('lockNowBtn')}.click();${$('lockForgot')}.click();window.before=1;${$('lockForgot')}.click()`);
  await b.until("!window.before && document.readyState==='complete' && !!(window.ASCEND&&ASCEND.game) && !document.getElementById('lock').hidden");
  assert.equal(await text('lockTitle'), 'Create your PIN'); assert.equal(await b.ev('ASCEND.progress.data.rank'), 0); assert.equal(await b.ev('ASCEND.progress.data.stats.answered'), 0); await b.enter('4821');
});
test('every sound effect plays, and mute silences everything', { skip }, async () => {
  const names = await b.ev("(()=>{ASCEND.audio.unlock();return ASCEND.audio.names()})()"); for (const n of ['devour', 'wrong', 'rankup', 'death', 'unlock']) assert.ok(names.includes(n));
  await b.until("ASCEND.audio.ctx.state==='running'"); await b.ev('ASCEND.audio.names().forEach(ASCEND.audio.sfx)');
  await b.ev("ASCEND.game.menu();document.querySelector('#start .muteBtn').click()"); assert.equal(await b.ev('ASCEND.progress.settings.mute'), true); assert.equal(await b.ev("document.querySelector('#hud .muteBtn').getAttribute('aria-pressed')"), 'true');
});
test('nothing is ever requested from another server, and there are no errors', { skip }, async () => {
  await sleep(300); assert.deepEqual(b.requests.filter(u => !u.startsWith(s.url) && !/^(data|blob|about):/.test(u)), []); assert.deepEqual(b.errors, []);
});
