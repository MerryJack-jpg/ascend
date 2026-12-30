/* Loads the game's rules (no graphics) into a sandbox, so scripts can play it. */
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');
export const questionsFile = () => JSON.parse(read('questions.json'));
export const quotesFile = () => JSON.parse(read('quotes.json'));
export function fakeStorage(start = {}) {
  const m = new Map(Object.entries(start));
  return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, map: m };
}
export function loadGame({ storage = fakeStorage(), protocol = 'http:', fetch, builtin = true, files = ['config', 'progress', 'data'], random } = {}) {
  const math = {}; Object.getOwnPropertyNames(Math).forEach(k => { math[k] = Math[k]; });
  if (random) math.random = random;
  const box = { localStorage: storage, location: { protocol }, matchMedia: () => ({ matches: false }), console, setTimeout, clearTimeout, Promise, Math: math, fetch };
  box.window = box; vm.createContext(box);
  if (builtin) vm.runInContext(read('js/builtin-data.js'), box);
  files.forEach(f => vm.runInContext(read(`js/${f}.js`), box, { filename: `js/${f}.js` }));
  return { A: box.ASCEND, storage, box };
}
/* Small seeded random, so a run can be repeated exactly. */
export function seeded(n) { return () => { n |= 0; n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
