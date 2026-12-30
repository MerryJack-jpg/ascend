/* Tunable numbers and world palettes. */
window.ASCEND = window.ASCEND || {};
(function (A) {
  'use strict';
  A.VERSION = '1.1';
  A.RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
  // Correct answers needed to leave each rank. S is the top, so it has no exit.
  A.NEED = [10, 15, 20, 30, 40, 60, Infinity];
  A.XP_PER_CORRECT = 10;      // only changes the number shown on the bar

  // Question tracks. A track shows in the picker once a question uses it.
  A.TRACKS = {
    python: { name: 'Python', about: 'From print() to generators, in the order of CS50P.' },
    fitness: { name: 'Fitness & Health', about: 'Muscles, training, food, sleep and first aid.' },
    general: { name: 'General Knowledge', about: 'Science, history, places, books, art and math.' },
    custom: { name: 'Your questions', about: 'Questions from your file that name no track.' }
  };

  A.TIMER_SECONDS = 20;
  // Long questions get more time: 3 seconds for each line of code after the second,
  // 1 second for every 4 words after the 25th, and 5 seconds for typing.
  A.timeFor = function (q) {
    var cut = q.question.indexOf('\n\n'), code = cut < 0 ? 0 : q.question.slice(cut + 2).split('\n').length;
    var words = ((cut < 0 ? q.question : q.question.slice(0, cut)) + ' ' + (q.choices || []).join(' ')).split(/\s+/).length;
    var extra = Math.max(0, code - 2) * 3 + Math.max(0, Math.floor((words - 25) / 4)) + (q.type === 'typed' ? 5 : 0);
    return Math.min(60, A.TIMER_SECONDS + extra);
  };
  A.START_LENGTH = 7;         // body segments behind the head
  A.GROW = 2;                 // segments gained per orb
  A.LOSS = 3;                 // segments lost per wrong answer
  A.MAX_LENGTH = 80;
  A.ARENA_RADIUS = 40;
  A.ORB_COUNT = 11;
  A.SPEED = 11;               // units per second
  A.TURN = 4.2;               // radians per second
  /* Picture detail, best first. ratio: sharpness, keep: share of the world's particles drawn.
     On Auto the game steps down by itself when frames take too long. */
  A.DETAIL = [{ ratio: 1.75, keep: 1 }, { ratio: 1.25, keep: .8 }, { ratio: 1, keep: .6 }, { ratio: .75, keep: .42 }];
  A.snakeScale = function (rank) { return 1 + rank * 0.12; };

  // top / horizon / ground are the sky colours; the rest colour the particles.
  A.WORLDS = [
    { name: 'First Light',        sky: ['#58c4ec', '#d9f7ff', '#8fe3cf'], orb: ['#ffffff', '#ff4fa0', '#4a5cff'] },
    { name: 'Starfield',          sky: ['#4b46e8', '#c79bff', '#8d86ff'], orb: ['#ffffff', '#5ff4ff', '#ff8ff0'] },
    { name: 'Winter Snow Forest', sky: ['#6db9f5', '#eefaff', '#cfeafc'], orb: ['#ffffff', '#1fb6d9', '#7a5cff'] },
    { name: 'Ocean of Light',     sky: ['#22b8e6', '#b8fff2', '#22cfd6'], orb: ['#ffffff', '#ff7fc0', '#2b5cff'] },
    { name: 'City Skyline',       sky: ['#5aa9ff', '#ffc9ee', '#b9b4ff'], orb: ['#ffffff', '#00c8e8', '#ff3fae'] },
    { name: 'Galaxy Spiral',      sky: ['#6b3df2', '#ff9be0', '#9a6bff'], orb: ['#ffffff', '#6ffff0', '#ffa6ea'] },
    { name: 'Supernova Rose',     sky: ['#9fc4ff', '#fff0f6', '#ffd9e8'], orb: ['#ffffff', '#21c4d8', '#7c5cff'] }
  ];
})(window.ASCEND);
