# Overnight work log

## Checklist

- [x] 1. Question bank: 3 tracks (Python/CS50P, Fitness & Health, General Knowledge), 60+ questions for every rank F to S in each, no repeats, in both `questions.json` and `js/builtin-data.js`
- [x] 2. Track picker, plus a "Mixed" mode
- [x] 3. Playtest bot: 500 headless games, a report, and questions rebalanced from what it finds
- [x] 4. Mobile: swipe controls and a layout that fits small screens, tested at phone sizes
- [x] 5. Sound: coded effects for eating, wrong answers, rank-ups and death, plus a mute button
- [x] 6. Achievements: 20, saved locally, with a page that shows them
- [x] 7. Tests: question loader, rank logic, save/restore and PIN lock, all passing
- [ ] 8. Speed: measure and optimize for 60 fps on a weak laptop
- [ ] 9. Final pass: README and CHANGELOG

Rules: black and blood red look, no third-party network requests.

## Log

- **Item 1.** Wrote 1,305 questions: Python/CS50P 434, Fitness & Health 434, General Knowledge 437, with 62 or more for every rank in every track. Every "What does this print?" answer was checked by running the code in Python 3.13. A script looked for repeats and near-repeats, and about 40 were replaced. Fitness and general facts were written from knowledge and not checked against a source one by one.
- Added `tools/sync-builtin.mjs`, which copies `questions.json` into `js/builtin-data.js` so the two can't drift apart.
- **Item 2.** Track picker on the start screen and pause menu: Mixed, Python, Fitness & Health, General Knowledge. Mixed picks the track first, then the question. Rank is shared between tracks. Accuracy is kept per track. Code in Python questions now shows in its own code box.
- **Item 3.** `tools/playtest.mjs` plays 500 games on the real rules in about 7 seconds and writes `PLAYTEST.md`. Average rank reached: 4.33 before rebalancing, 4.31 after (about B).
  - Too easy (right answer gives itself away): 22 before, 5 after. I rewrote the wrong answers on 15 questions. Four of the 5 left are code questions, where a longer answer isn't really a hint.
  - Too hard (reading eats the timer): 22 before, 0 after. Long questions, code and typed answers now get extra seconds.
  - Limit: a bot can't know how hard a fact is for a person, so it uses the rank as the difficulty and measures how each question is built. Real players may still find some questions in the wrong rank.
- **Item 4.** Swipe and drag steering was already there; I tested it with real touch events and it works. New layout for phones: a smaller HUD, buttons that keep their size, code that wraps, a two-column pause menu in landscape. Checked at 320×568, 375×667, 390×844, 412×915, 667×375, 844×390 and 768×1024. This was Chrome pretending to be a phone, not a real phone.
- **Item 5.** Eating and wrong-answer sounds existed. New: a rank-up fanfare, a death groan with last heartbeats, and an achievement bell, all made in code. Mute button on the start screen and in play, a switch in Settings, and the M key.
- **Item 6.** 20 achievements with progress bars, a page for them, and pop-ups that wait until a rank-up ceremony is over. They live in the save, so backups carry them.
- **Item 7.** 31 tests (`npm test`, nothing to install). All pass.
- **Bug fixed (old):** "Restore backup" never worked. Closing the page wrote the old progress back over the restored file. The same bug meant "Forgot PIN" didn't erase anything, and a cloud save could be overwritten as it loaded. All three now stop saving before they reload.
