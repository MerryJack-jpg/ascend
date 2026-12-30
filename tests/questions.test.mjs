import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, questionsFile, quotesFile, seeded, fakeStorage } from './lib/game.mjs';
const mc = (o = {}) => ({ id: 'a', tier: 'F', type: 'multiple_choice', question: 'Q?', choices: ['x', 'y'], answer: 'x', ...o });
const plain = x => JSON.parse(JSON.stringify(x));

test('the shipped bank loads with no problems', () => {
  const { A } = loadGame(), r = A.data.checkQuestions(questionsFile());
  assert.deepEqual(plain(r.bad), []); assert.ok(r.good.length >= 1260);
});
test('every track has 60 or more questions for every rank', () => {
  const n = {}; questionsFile().forEach(q => { const k = q.track + q.tier; n[k] = (n[k] || 0) + 1; });
  for (const t of ['python', 'fitness', 'general']) for (const r of 'FEDCBAS') assert.ok(n[t + r] >= 60, `${t} ${r}: ${n[t + r]}`);
});
test('no question or id appears twice', () => {
  const f = questionsFile(); assert.equal(new Set(f.map(q => q.id)).size, f.length);
  assert.equal(new Set(f.map(q => q.question.replace(/[^\S\n]+/g, ' ').trim())).size, f.length);
});
test('every answer, choice and explanation is usable', () => {
  const { A } = loadGame();
  questionsFile().forEach(q => {
    assert.ok(q.explanation, q.id);
    if (q.type === 'multiple_choice') { assert.equal(q.choices.length, 4, q.id); assert.equal(new Set(q.choices.map(c => c.trim())).size, 4, q.id); assert.ok(q.choices.includes(q.answer), q.id); }
    else [].concat(q.answer).forEach(a => assert.ok(A.data.matches(a, q.answer), q.id));
  });
});
test('builtin-data.js is an exact copy of the .json files', () => {
  const { A } = loadGame(); assert.deepEqual(plain(A.BUILTIN.questions), questionsFile()); assert.deepEqual(plain(A.BUILTIN.quotes), quotesFile());
});
test('broken questions are skipped and explained', () => {
  const { A } = loadGame();
  const r = A.data.checkQuestions([mc(), mc(), mc({ id: 'b', tier: 'Z' }), mc({ id: 'c', answer: 'nope' }), mc({ id: 'd', choices: ['x'] }), mc({ id: 'e', type: 'essay' }), mc({ id: '' }), mc({ id: 'f', question: ' ' }), null, mc({ id: 'g', tier: 's' })]);
  assert.deepEqual(plain(r.good.map(q => q.id)), ['a', 'g']); assert.equal(r.bad.length, 8);
  assert.equal(r.good[1].tier, 'S'); assert.equal(r.good[0].track, 'custom');
  assert.throws(() => A.data.checkQuestions({ nope: 1 }), /must be a list/);
});
test('typed answers forgive capitals, spaces, periods and number formats', () => {
  const m = loadGame().A.data.matches;
  assert.ok(m('  PARIS. ', 'Paris')); assert.ok(m('.5', '0.5')); assert.ok(m('1,024', '1024')); assert.ok(m('usa', ['United States', 'USA']));
  assert.ok(!m('', 'Paris')); assert.ok(!m('Pari', 'Paris')); assert.ok(!m('12', '1,2'));
});
test('questions.json is used on a website, and the built-in copy if it is missing or broken', async () => {
  const ok = { ok: true, text: async () => JSON.stringify([mc()]) };
  let g = loadGame({ fetch: async u => u.startsWith('questions') ? ok : { ok: false } }); await g.A.data.load();
  assert.equal(g.A.data.source.questions, 'file'); assert.equal(g.A.data.questions.length, 1); assert.equal(g.A.data.source.quotes, 'builtin');
  g = loadGame({ fetch: async () => ({ ok: true, text: async () => '[ oops' }) }); await g.A.data.load();
  assert.equal(g.A.data.source.questions, 'builtin'); assert.ok(g.A.data.questions.length > 1000); assert.match(g.A.data.problems[0], /was not used/);
});
test('opened from a folder, it uses the file you loaded', async () => {
  const g = loadGame({ protocol: 'file:', storage: fakeStorage({ 'ascend.import.questions': JSON.stringify([mc({ id: 'mine' })]) }) });
  await g.A.data.load(); assert.equal(g.A.data.source.questions, 'imported'); assert.equal(g.A.data.questions[0].id, 'mine');
});
test('a chosen track only asks its own questions, without repeats until all are used', () => {
  const { A } = loadGame({ random: seeded(3) }); A.data.questions = A.data.checkQuestions(questionsFile()).good; A.progress.data.track = 'python';
  const all = A.data.questions.filter(q => q.track === 'python' && q.tier === 'F').length, seen = new Set();
  for (let i = 0; i < all; i++) { const q = A.data.pick(); assert.equal(q.track, 'python'); assert.equal(q.tier, 'F'); assert.ok(!seen.has(q.id)); seen.add(q.id); }
  assert.ok(seen.has(A.data.pick().id));
  A.progress.data.track = 'general'; assert.equal(A.data.pick().track, 'general');
});
test('Mixed gives each track a fair turn', () => {
  const { A } = loadGame({ random: seeded(5) }); A.data.questions = A.data.checkQuestions(questionsFile()).good; const n = {};
  for (let i = 0; i < 150; i++) { const t = A.data.pick().track; n[t] = (n[t] || 0) + 1; }
  for (const t of ['python', 'fitness', 'general']) assert.ok(n[t] > 30, JSON.stringify(n));
});
test('a rank with no questions falls back to a lower rank, then a higher one', () => {
  const { A } = loadGame(); A.progress.data.rank = 3;
  A.data.questions = A.data.checkQuestions([mc({ id: 'e', tier: 'E' }), mc({ id: 's', tier: 'S' })]).good; assert.equal(A.data.pick().id, 'e');
  A.data.questions = A.data.checkQuestions([mc({ id: 's', tier: 'S' })]).good; assert.equal(A.data.pick().id, 's');
  A.data.questions = []; assert.equal(A.data.pick(), null);
});
test('long questions get more time, up to a minute', () => {
  const { A } = loadGame(); assert.equal(A.timeFor(mc()), 20); assert.equal(A.timeFor({ type: 'typed', question: 'Q?' }), 25);
  assert.equal(A.timeFor(mc({ question: 'Q?\n\na\nb\nc\nd' })), 26); assert.equal(A.timeFor(mc({ question: 'Q?\n\n' + 'x\n'.repeat(90) })), 60);
});
