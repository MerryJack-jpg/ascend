# ASCEND

A browser game. You are a black and blood red snake made of particles. Hunt the orbs, answer the question inside each one, and climb from rank F to rank S.

It is plain HTML, CSS and JavaScript with [Three.js](https://threejs.org), which is stored in the repo. There is nothing to install or build, and it works without an internet connection.

## Play

Open `index.html` in a browser.

| | |
|---|---|
| Steer | Arrow keys or WASD. On a phone, swipe, or hold and drag |
| Pick a choice | Click it, or press 1 to 9 |
| Pause | Esc, P, or the pause button |
| Mute | M, or the speaker button |

- Touch an orb and the game stops to ask a question. You have 20 seconds, and more for long questions, code and typed answers.
- **Correct:** the snake devours the orb, grows by 2 segments and gains XP.
- **Wrong or out of time:** 3 tail segments shatter and the orb escapes.
- **Only the head left:** you lose all XP in your current rank, but never the rank itself. The snake then re-forms at its starting length.

| Rank up | Correct answers | World unlocked |
|---|---|---|
| F to E | 10 | Starfield |
| E to D | 15 | Winter Snow Forest |
| D to C | 20 | Ocean of Light |
| C to B | 30 | City Skyline |
| B to A | 40 | Galaxy Spiral |
| A to S | 60 | Supernova Rose |

**Tracks:** pick Python (CS50P topics), Fitness & Health, General Knowledge, or Mixed on the start screen or while paused. Your rank carries over between them.

**Achievements:** there are 20. They are part of your save.

Progress is saved in your browser, so it stays on that browser and device. You can revisit any unlocked world from the Trophy Room.

**Reset everything:** open Settings, tap the version number at the bottom five times, then press "Erase all progress" twice.

## Add or change questions

The game ships with 1,305 questions: 62 or more for every rank in each of the three tracks. They live in `questions.json`, which is a list of blocks like these:

```json
[
  {
    "id": "f-001",
    "track": "general",
    "tier": "F",
    "type": "multiple_choice",
    "question": "Your question text",
    "choices": ["First choice", "Second choice", "Third choice"],
    "answer": "Second choice",
    "explanation": "Shown after the player answers."
  },
  {
    "id": "f-002",
    "track": "python",
    "tier": "F",
    "type": "typed",
    "question": "Your question text",
    "answer": "the answer",
    "explanation": "Shown after the player answers."
  }
]
```

| Field | What to put |
|---|---|
| `id` | Any text that no other question uses |
| `track` | `python`, `fitness`, `general`, or a name of your own, which gets its own button in the track picker. Without one, the question goes under "Your questions" |
| `tier` | `F`, `E`, `D`, `C`, `B`, `A` or `S` |
| `type` | `multiple_choice` or `typed` |
| `question` | The question |
| `choices` | Multiple choice only. At least 2. The game shuffles them |
| `answer` | Multiple choice: exactly the same text as one choice. Typed: the answer, or a list of accepted answers such as `["USA", "United States"]` |
| `explanation` | Shown after every answer. Optional |

- Typed answers ignore capital letters, extra spaces and a final full stop. `0.5` and `.5` count as the same number.
- In the `python` track, everything after a blank line (`\n\n`) in the question shows in a code box.
- Put a comma between blocks, but not after the last one.
- To use a quote mark inside your text, write `\"`.
- A question with a mistake is skipped. Settings lists which one and why.
- After editing, run `node tools/sync-builtin.mjs`. It copies your questions into `js/builtin-data.js`, which is used when the game is opened from a folder.

**How questions are picked:** the game uses your track and your current rank's tier. Mixed picks a track at random first, then a question. If that tier has no questions it uses the next lower tier that has some. If nothing lower exists either, it uses a higher one so the game never gets stuck. A question does not repeat until every question in its tier and track has been asked.

### Making the game see your edits

Browsers do not let a page opened straight from a folder read other files. So it depends on how you open the game:

- **Double-clicking `index.html`:** open Settings, press "Load a .json file" and choose your `questions.json` or `quotes.json`. The game remembers it. Load it again after each edit.
- **From a web address, such as GitHub Pages:** edits are picked up when you refresh. To turn on GitHub Pages, open the repository's Settings, then Pages, and choose to deploy from the `main` branch.
- **From a local server:** run `python3 -m http.server` in this folder and open `http://localhost:8000`. Edits are picked up when you refresh.

## Edit the quotes

`quotes.json` has one entry per rank:

```json
"C": { "quote": "Your old self is starting to fear you.", "glow": "fear you." }
```

`glow` is the part that glows red. It must match the end of the quote exactly. If it doesn't, the last three words glow instead.

## How the code is organized

| File | What it does |
|---|---|
| `index.html` | Every screen and window |
| `css/style.css` | The black and red system window look |
| `questions.json`, `quotes.json` | Your content |
| `js/config.js` | Numbers to tweak (speed, timer, XP needed) and world colours |
| `js/builtin-data.js` | Backup copy of the questions and quotes, used when the game is opened from a folder. Made by `tools/sync-builtin.mjs` |
| `js/progress.js` | Rules, ranks, stats and saving |
| `js/data.js` | Loads, checks and picks questions |
| `js/achievements.js` | The 20 achievements |
| `js/audio.js` | All music and sound effects, generated with Web Audio |
| `js/particles.js` | Particle drawing, bursts and embers |
| `js/snake.js` | The snake |
| `js/worlds.js` | The seven arenas |
| `js/orbs.js` | The orbs |
| `js/ui.js` | Windows, HUD, Trophy Room, stats and settings |
| `js/ceremony.js` | The rank-up ceremony |
| `js/main.js` | Camera, controls and the main loop |
| `tools/`, `tests/` | Scripts for you, not part of the game |

## Scripts

These need [Node](https://nodejs.org) 22 or newer. There is nothing to install.

| Command | What it does |
|---|---|
| `npm test` | Runs all tests. Some open the game in Chrome without a window. If Chrome isn't found, set `CHROME=/path/to/chrome` |
| `npm run playtest` | A bot plays 500 games and writes `PLAYTEST.md`: average rank, and questions that are too easy or too hard |
| `npm run sync` | Copies `questions.json` and `quotes.json` into `js/builtin-data.js` |
| `npm run speed` | Measures the time each frame takes |

## Speed

Settings has **Picture detail**: Auto, High or Low. On Auto the game watches its frame rate and draws fewer particles, less sharply, when most frames are slow. Choose Auto again to start over at full detail.

## PIN lock and backups

- On first launch you create a 4-digit PIN. After that the game asks for it every time it opens, and again after 5 minutes away.
- The PIN is stored as a salted hash, never as the digits themselves.
- **Settings → Your save:** download a backup file, restore one, change your PIN, or lock right away.
- **Forgot PIN?** The only way back in is to erase all progress, so keep a backup.
- This stops casual hands (someone grabbing your laptop). It is not real security: anyone who knows browser developer tools can get around it. Real accounts would need a login service.

## Privacy

The game makes no requests to any outside server: fonts (Chakra Petch and Cinzel, SIL Open Font License, see `fonts/`) and Three.js are stored in the repo. No analytics, no tracking. The one exception is Google login, below, which is off unless you set it up.

## Google login (cloud saves)

Off until `js/firebase-config.js` has your Firebase web config. Then, on the website version (GitHub Pages), a **Sign in with Google** button appears on the start screen and in Settings.
- Your save is stored at `saves/{your-uid}` in Firestore. The rules only let you read or write your own save.
- On sign-in, whichever save is further along (local or cloud) wins. After that, every save also goes to the cloud.
- Accounts are 13+ (asked once before the first sign-in). No analytics.
- Firebase SDK files are stored in `js/vendor/` and only load when login is configured.
