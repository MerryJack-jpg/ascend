#!/usr/bin/env node
/* Copies questions.json and quotes.json into js/builtin-data.js.
   Run it after editing either file:  node tools/sync-builtin.mjs
   Add --check to only report whether the copy is up to date. */
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');
const questions = JSON.parse(read('questions.json')), quotes = JSON.parse(read('quotes.json'));
const out = `/* Backup copy of questions.json and quotes.json, made by tools/sync-builtin.mjs.
   Browsers block a page opened straight from a folder from reading .json files,
   so this copy is used then. Edit the .json files, not this one (see README). */
window.ASCEND = window.ASCEND || {};
ASCEND.BUILTIN = {
questions: [
${questions.map(q => JSON.stringify(q)).join(',\n')}
],
quotes: ${JSON.stringify(quotes, null, 2)}
};
`;
if (process.argv.includes('--check')) {
  const same = read('js/builtin-data.js') === out;
  console.log(same ? 'js/builtin-data.js is up to date.' : 'js/builtin-data.js is out of date. Run: node tools/sync-builtin.mjs');
  process.exit(same ? 0 : 1);
}
writeFileSync(new URL('js/builtin-data.js', root), out);
console.log(`Copied ${questions.length} questions into js/builtin-data.js`);
