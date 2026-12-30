# Overnight work log

## Summary

All nine items are done and pushed to `ascend-game`. All 31 tests pass.

- The game now has 1,305 questions in three tracks, a track picker with Mixed, 20 achievements, new sounds with mute, and a phone layout.
- The bot's 500 games reach rank B on average (4.31, where F is 0 and S is 6). It found 22 questions that gave themselves away and 22 that took too long to read. Now it finds 5 and 0.
- The tests turned up an old bug: restoring a backup and "Forgot PIN" did nothing. Both work now.

**Worth checking yourself:**
1. Skim the Fitness and General questions. I wrote them from knowledge and did not look each one up.
2. Play it on a real phone and on your slowest laptop. I could only imitate both, so I can't promise 60 fps there.

## Checklist

- [x] 1. Question bank: 3 tracks (Python/CS50P, Fitness & Health, General Knowledge), 60+ questions for every rank F to S in each, no repeats, in both `questions.json` and `js/builtin-data.js`
- [x] 2. Track picker, plus a "Mixed" mode
- [x] 3. Playtest bot: 500 headless games, a report, and questions rebalanced from what it finds
- [x] 4. Mobile: swipe controls and a layout that fits small screens, tested at phone sizes
- [x] 5. Sound: coded effects for eating, wrong answers, rank-ups and death, plus a mute button
- [x] 6. Achievements: 20, saved locally, with a page that shows them
- [x] 7. Tests: question loader, rank logic, save/restore and PIN lock, all passing
- [x] 8. Speed: measure and optimize for 60 fps on a weak laptop
- [x] 9. Final pass: README and CHANGELOG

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
- **Item 8.** Measured with the processor slowed 4 times: the longest snake takes 3.2 ms a frame and a big burst 1.7 ms, well inside the 16.7 ms that 60 fps allows. The graphics card does most of the work, so I went after that:
  - Auto detail: when most frames in two seconds are slow, the game draws fewer world particles, less sharply, and remembers it. The lowest level needs 39 to 57% less drawing time than full detail.
  - Spark data is no longer sent to the graphics card when there are no sparks, and only the part of the snake that exists is sent.
  - Not proven: this machine has no graphics card, so I could compare levels but not see a real frame rate.
- **Item 9.** README updated (it still said Three.js came from a CDN) and CHANGELOG added. Version is now 1.1.
- **Polish:** scroll bars were bright white and are now dark red on black. The question window no longer gets a white outline when it opens.
