#!/usr/bin/env node
/* Playtest bot. Plays the real rules (js/progress.js, js/data.js) without graphics.

     node tools/playtest.mjs                 500 games
     node tools/playtest.mjs --games 2000 --seed 7 --all

   What it can and can't tell you:
   A bot does not know how hard a fact is for a person, so it takes the rank as the
   difficulty. What it CAN measure is how a question is built:
     too easy  a player who knows nothing, but spots patterns (the longest choice, a
               choice that repeats words from the question), still gets it right
     too hard  reading the question and its choices eats most of the timer
   Players who know things use the same reading speed and the same guessing habits. */
import { writeFileSync } from 'node:fs';
import { loadGame, seeded, questionsFile } from '../tests/lib/game.mjs';

const arg = (name, d) => { const i = process.argv.indexOf('--' + name); return i < 0 ? d : Number(process.argv[i + 1]); };
const GAMES = arg('games', 500), SEED = arg('seed', 1), LENGTH = arg('questions', 250), rand = seeded(SEED);

const words = s => s.toLowerCase().match(/[a-z0-9_']+/g) || [];
const SMALL = new Set('the a an of in to is are what which who how does do it for and or on with that you your by from this not no print'.split(' '));

/* Seconds to read a question once: 3.5 words a second, slower for code, plus the choices. */
export function readingTime(q) {
  const cut = q.question.indexOf('\n\n'), code = cut >= 0 ? q.question.slice(cut + 2) : '';
  const lines = code ? code.split('\n').filter(l => l.trim()).length : 0;
  const text = words(cut >= 0 ? q.question.slice(0, cut) : q.question).length / 3.5;
  const choices = (q.choices || []).reduce((n, c) => n + Math.max(.35, words(c).length / 3.5), 0);
  return .6 + text + lines * 1.5 + choices;
}
/* How a clueless but crafty player weighs each choice. Returns their chance to be right. */
export function craftyChance(q) {
  if (q.type !== 'multiple_choice') return 0;
  const about = new Set(words(q.question).filter(w => !SMALL.has(w)));
  const len = q.choices.map(c => c.length), mean = len.reduce((a, b) => a + b) / len.length;
  const w = q.choices.map((c, i) => {
    const longer = len[i] / Math.max(4, mean), share = words(c).filter(x => about.has(x)).length;
    return Math.pow(Math.max(.25, Math.min(3, longer)), 1.6) * (1 + .5 * share);
  });
  const right = q.choices.indexOf([].concat(q.answer)[0]);
  return w[right] / w.reduce((a, b) => a + b);
}

const PLAYERS = [
  { name: 'New to it', skill: 0, share: .2 }, { name: 'Casual', skill: 1.5, share: .3 }, { name: 'Keen', skill: 3.2, share: .3 }, { name: 'Expert', skill: 6, share: .2 }
];
function knows(p, tier) { return .97 / (1 + Math.exp(1.15 * (tier - p.skill - .9))); }

export function play(games = GAMES) {
  const file = questionsFile(), seen = new Map(), out = { ranks: [], byPlayer: {}, deaths: 0, answered: 0, correct: 0, late: 0 };
  const facts = new Map(file.map(q => [q.id, { q, read: readingTime(q), crafty: craftyChance(q) }]));
  let left = PLAYERS.map(p => ({ p, n: Math.round(games * p.share) }));
  left[0].n += games - left.reduce((a, b) => a + b.n, 0);
  left.forEach(({ p, n }) => {
    for (let g = 0; g < n; g++) {
      const { A } = loadGame({ builtin: false, random: rand, files: ['config', 'progress', 'data'] });
      A.data.questions = checked(A, file); A.progress.save = () => {};
      const tracks = ['mixed', ...A.data.tracks().map(t => t.id)]; A.progress.data.track = tracks[g % tracks.length];
      const speed = .75 + rand() * .6;                                   // some people read faster
      for (let i = 0; i < LENGTH && A.progress.data.rank < 6; i++) {
        const q = A.data.pick(), f = facts.get(q.id), tier = A.RANKS.indexOf(q.tier), limit = A.timeFor ? A.timeFor(q) : A.TIMER_SECONDS;
        const think = f.read / speed + 1 + rand() * (q.type === 'typed' ? 6 : 4), late = think > limit;
        const ok = !late && (rand() < knows(p, tier) || rand() < f.crafty);
        const res = A.progress.answer(ok, q.track);
        const s = seen.get(q.id) || { n: 0, ok: 0, late: 0 }; s.n++; s.ok += ok; s.late += late; seen.set(q.id, s);
        out.answered++; out.correct += ok; out.late += late; out.deaths += res.starved;
      }
      const r = A.progress.data.rank; out.ranks.push(r); (out.byPlayer[p.name] = out.byPlayer[p.name] || []).push(r);
    }
  });
  const A = loadGame({ builtin: false }).A;
  out.easy = [...facts.values()].filter(f => f.crafty > .5).sort((a, b) => b.crafty - a.crafty);
  out.hard = [...facts.values()].map(f => ({ ...f, use: f.read / (A.timeFor ? A.timeFor(f.q) : A.TIMER_SECONDS) })).filter(f => f.use > .6).sort((a, b) => b.use - a.use);
  out.meanCrafty = [...facts.values()].filter(f => f.q.choices).reduce((a, f, i, l) => a + f.crafty / l.length, 0);
  out.asked = seen.size; out.total = file.length; out.A = A; return out;
}
let ready; function checked(A, file) { return ready || (ready = A.data.checkQuestions(file).good); }

export function report(o, all) {
  const R = o.A.RANKS, avg = l => l.reduce((a, b) => a + b, 0) / l.length, name = x => `${x.toFixed(2)} (about ${R[Math.round(x)]})`;
  const list = (l, f) => (all ? l : l.slice(0, 15)).map(f).join('\n') + (!all && l.length > 15 ? `\n- and ${l.length - 15} more` : '');
  const short = q => q.question.replace(/\s+/g, ' ').slice(0, 80);
  return `# Playtest report

${o.ranks.length} games, up to ${LENGTH} questions each, seed ${SEED}. F is 0 and S is 6.

| Player | Games | Average rank reached | Reached S |
|---|---|---|---|
${Object.entries(o.byPlayer).map(([n, l]) => `| ${n} | ${l.length} | ${name(avg(l))} | ${Math.round(l.filter(r => r === 6).length / l.length * 100)}% |`).join('\n')}
| **Everyone** | ${o.ranks.length} | ${name(avg(o.ranks))} | ${Math.round(o.ranks.filter(r => r === 6).length / o.ranks.length * 100)}% |

- Questions answered: ${o.answered.toLocaleString('en-US')}, ${Math.round(o.correct / o.answered * 100)}% right
- Ran out of time: ${(o.late / o.answered * 100).toFixed(1)}%
- Times the snake was down to its head: ${(o.deaths / o.ranks.length).toFixed(1)} per game
- Different questions asked: ${o.asked} of ${o.total}
- A player who knows nothing but spots patterns: ${Math.round(o.meanCrafty * 100)}% on multiple choice (25% is pure luck)

## Too easy: ${o.easy.length}
The right answer gives itself away (over 50% without knowing it).

${list(o.easy, f => `- \`${f.q.id}\` ${Math.round(f.crafty * 100)}% ${short(f.q)}`) || 'None.'}

## Too hard: ${o.hard.length}
Just reading it takes over 60% of the timer.

${list(o.hard, f => `- \`${f.q.id}\` ${Math.round(f.use * 100)}% ${short(f.q)}`) || 'None.'}
`;
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  const text = report(play(), process.argv.includes('--all')); console.log(text);
  const f = process.argv.indexOf('--out'); if (f > 0) writeFileSync(process.argv[f + 1], text);
}
