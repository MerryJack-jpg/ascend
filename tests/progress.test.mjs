import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, fakeStorage } from './lib/game.mjs';
const KEY = 'ascend.save.v1', files = ['config', 'progress', 'data', 'achievements'];
const game = storage => loadGame({ storage, files, builtin: false });
const plain = x => JSON.parse(JSON.stringify(x));

test('correct answers fill the rank, then move up one', () => {
  const { A } = game(), P = A.progress; let r;
  for (let rank = 0; rank < 6; rank++) {
    for (let i = 1; i < A.NEED[rank]; i++) { r = P.answer(true); assert.equal(r.rankUp, false); assert.equal(P.data.rank, rank); }
    r = P.answer(true); assert.equal(r.rankUp, true); assert.equal(P.data.rank, rank + 1); assert.equal(P.data.xp, 0); assert.equal(P.data.pending, rank + 1);
  }
  for (let i = 0; i < 100; i++) assert.equal(P.answer(true).rankUp, false);
  assert.equal(P.data.rank, 6); assert.equal(P.data.xp, 100);
});
test('the snake grows by 2, loses 3, and never passes its limit', () => {
  const { A } = game(), P = A.progress; P.answer(true); assert.equal(P.data.length, A.START_LENGTH + 2);
  assert.equal(P.answer(false).lost, 3); assert.equal(P.data.length, A.START_LENGTH - 1);
  for (let i = 0; i < 100; i++) P.answer(true); assert.equal(P.data.length, A.MAX_LENGTH);
});
test('only the head left: lose the XP, keep the rank', () => {
  const { A } = game(), P = A.progress; P.data.rank = 2; P.data.xp = 9; P.data.length = 2; const r = P.answer(false);
  assert.equal(r.starved, true); assert.equal(r.lost, 2); assert.equal(r.xpLost, 9); assert.equal(P.data.rank, 2); assert.equal(P.data.xp, 0); assert.equal(P.data.length, A.START_LENGTH); assert.equal(P.data.stats.starved, 1);
});
test('streaks and per-track accuracy are counted', () => {
  const P = game().A.progress; [true, true, true, false, true].forEach(x => P.answer(x, 'python'));
  assert.equal(P.data.stats.bestStreak, 3); assert.equal(P.data.stats.streak, 1); assert.deepEqual(plain(P.data.tracks), { python: { answered: 5, correct: 4 } });
});
test('a save comes back exactly', () => {
  const storage = fakeStorage(), a = game(storage).A; for (let i = 0; i < 13; i++) a.progress.answer(true, 'fitness');
  a.progress.data.track = 'fitness'; a.progress.data.used.F = ['x', 'y']; a.progress.settings.music = .3; a.progress.settings.mute = true; a.achievements.check(); a.progress.save();
  const b = game(storage).A; b.progress.load(); assert.deepEqual(plain(b.progress.data), plain(a.progress.data)); assert.deepEqual(plain(b.progress.settings), plain(a.progress.settings));
});
test('a save from before tracks and achievements still loads', () => {
  const old = { data: { rank: 3, xp: 4, length: 20, world: 2, pending: -1, used: { F: ['example-1'] }, stats: { answered: 60, correct: 49, streak: 1, bestStreak: 12, time: 900, longest: 33 } }, settings: { music: .5, sfx: .5, shake: false } };
  const { A } = game(fakeStorage({ [KEY]: JSON.stringify(old) })); A.progress.load(); const d = A.progress.data;
  assert.equal(d.rank, 3); assert.equal(d.world, 2); assert.equal(d.track, 'mixed'); assert.deepEqual(plain(d.ach), {}); assert.equal(d.stats.longest, 33); assert.equal(A.progress.settings.shake, false); assert.equal(A.progress.settings.mute, false);
  assert.ok(plain(A.achievements.check().map(a => a.id)).includes('rank-c'));
});
test('damaged or edited saves are cleaned up', () => {
  for (const raw of ['', '{', 'null', '7', '[]', '{"data":5}', '{"data":{"rank":99,"xp":-4,"length":9999,"world":50,"used":{"F":3},"stats":{"time":"x"},"tracks":{"python":{"answered":2,"correct":90}},"ach":{"<b>":1,"ok":-1},"track":"<img>"}}']) {
    const { A } = game(fakeStorage({ [KEY]: raw })); A.progress.load(); const d = A.progress.data;
    assert.equal(d.rank, 0); assert.equal(d.xp, 0); assert.equal(d.length, A.START_LENGTH); assert.equal(d.track, 'mixed'); assert.deepEqual(plain(d.ach), {}); assert.ok(!d.tracks.python || d.tracks.python.correct <= d.tracks.python.answered);
  }
});
test('blocked storage does not stop the game', () => {
  const { A } = game({ getItem() { throw 1; }, setItem() { throw 1; } }); A.progress.load(); A.progress.answer(true); assert.equal(A.progress.storageOk, false);
});
test('there are 20 achievements and every one can be earned', () => {
  const { A } = game(), H = A.achievements, P = A.progress; assert.equal(H.list.length, 20); assert.equal(new Set(H.list.map(a => a.id)).size, 20);
  assert.equal(H.check().length, 0); P.data.length = 1; P.answer(false); H.check({ correct: false, seconds: 1, left: 1 }); assert.equal(H.count(), 0);
  for (let i = 0; i < 520; i++) { const r = P.answer(true, ['python', 'fitness', 'general'][i % 3]); H.check({ correct: true, seconds: i ? 8 : 2, left: i === 1 ? 1 : 9, rankUp: r.rankUp }); }
  assert.deepEqual(plain(H.list.filter(a => !H.has(a.id)).map(a => a.id)), []); assert.equal(H.check().length, 0);
});
