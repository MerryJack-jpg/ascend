/* Twenty achievements. Unlocks live in the save, so backups and cloud saves carry them. */
(function (A) {
  'use strict';
  function rank(n) { return function (d) { return d.rank >= n; }; }
  function stat(k, n) { return { test: function (d) { return d.stats[k] >= n; }, at: function (d) { return [Math.min(n, Math.floor(d.stats[k])), n]; } }; }
  function track(id, n) {
    function got(d) { return d.tracks[id] ? d.tracks[id].correct : 0; }
    return { test: function (d) { return got(d) >= n; }, at: function (d) { return [Math.min(n, got(d)), n]; } };
  }
  function make(id, name, how, rule) { return { id: id, name: name, how: how, test: rule.test || rule, at: rule.at || null }; }

  var LIST = [
    make('first-blood', 'First Blood', 'Answer a question correctly', stat('correct', 1)),
    make('taste', 'A Taste for It', 'Answer 50 correctly', stat('correct', 50)),
    make('feast', 'The Feast', 'Answer 175 correctly', stat('correct', 175)),
    make('bottomless', 'Bottomless', 'Answer 500 correctly', stat('correct', 500)),
    make('streak-5', 'Warming Up', 'Get 5 right in a row', stat('bestStreak', 5)),
    make('streak-15', 'Bloodlust', 'Get 15 right in a row', stat('bestStreak', 15)),
    make('streak-30', 'Untouchable', 'Get 30 right in a row', stat('bestStreak', 30)),
    make('long-25', 'Growing Pains', 'Reach a length of 25', stat('longest', 25)),
    make('long-50', 'Great Serpent', 'Reach a length of 50', stat('longest', 50)),
    make('long-80', 'World Eater', 'Reach the full length of 80', stat('longest', 80)),
    make('rank-e', 'You Moved', 'Reach rank E', rank(1)),
    make('rank-c', 'Halfway Up', 'Reach rank C', rank(3)),
    make('rank-a', 'What Gets Chased', 'Reach rank A', rank(5)),
    make('rank-s', 'Nothing Above', 'Reach rank S', rank(6)),
    make('python', 'Snake Charmer', 'Answer 40 Python questions correctly', track('python', 40)),
    make('fitness', 'Iron Fangs', 'Answer 40 Fitness & Health questions correctly', track('fitness', 40)),
    make('general', 'Old Knowledge', 'Answer 40 General Knowledge questions correctly', track('general', 40)),
    make('quick', 'Quick Strike', 'Answer correctly within 3 seconds', function (d, e) { return !!e && e.correct && e.seconds <= 3; }),
    make('last-second', 'By a Fang', 'Answer correctly with 2 seconds or less left', function (d, e) { return !!e && e.correct && e.left <= 2; }),
    make('reborn', 'Reborn', 'Be cut down to your head, then rank up', function (d, e) { return !!e && e.rankUp && d.stats.starved > 0; })
  ];

  A.achievements = {
    list: LIST,
    has: function (id) { return !!A.progress.data.ach[id]; },
    count: function () { return LIST.filter(function (a) { return A.achievements.has(a.id); }).length; },
    /* Unlocks whatever has been earned. event describes the answer just given. Returns the new ones. */
    check: function (event) {
      var d = A.progress.data;
      var won = LIST.filter(function (a) { return !d.ach[a.id] && a.test(d, event); });
      won.forEach(function (a) { d.ach[a.id] = Date.now(); });
      if (won.length) A.progress.save();
      return won;
    }
  };
})(window.ASCEND);
