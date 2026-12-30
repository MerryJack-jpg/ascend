/* Loads, checks and picks questions and quotes. */
(function (A) {
  'use strict';
  var isFile = location.protocol === 'file:';
  var IMPORT = 'ascend.import.';

  function clean(s) {
    return String(s).normalize('NFKC').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')
      .replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '').trim();
  }
  function num(s) {
    s = s.replace(/^([+-]?\d{1,3})((?:,\d{3})+)(?=\.|$)/, function (m) { return m.replace(/,/g, ''); });
    return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null;
  }
  function has(v) { return v !== undefined && v !== null && String(v).trim() !== ''; }

  var D = A.data = {
    isFile: isFile, questions: [], quotes: {}, problems: [],
    source: { questions: 'builtin', quotes: 'builtin' },

    matches: function (given, answer) {
      return [].concat(answer).some(function (a) {
        var g = clean(given), b = clean(a);
        if (!g) return false;
        if (g === b) return true;
        var x = num(g), y = num(b);
        return x !== null && y !== null && x === y;
      });
    },

    /* Turns raw JSON into usable questions; anything broken is skipped and reported. */
    checkQuestions: function (raw) {
      var list = raw && !Array.isArray(raw) && Array.isArray(raw.questions) ? raw.questions : raw;
      if (!Array.isArray(list)) throw new Error('the file must be a list: [ {...}, {...} ]');
      var good = [], bad = [], seen = {};
      list.forEach(function (q, i) {
        var label = 'Question ' + (i + 1) + (q && has(q.id) ? ' (' + q.id + ')' : '');
        function no(why) { bad.push(label + ': ' + why); }
        if (!q || typeof q !== 'object') return no('is not a { } block');
        if (!has(q.id)) return no('has no "id"');
        var id = String(q.id), tier = String(q.tier || '').trim().toUpperCase();
        if (seen[id]) return no('uses an "id" that is already taken');
        if (A.RANKS.indexOf(tier) < 0) return no('"tier" must be F, E, D, C, B, A or S');
        if (!has(q.question)) return no('has no "question" text');
        var answers = [].concat(q.answer).filter(has).map(String);
        if (!answers.length) return no('has no "answer"');
        var track = has(q.track) ? String(q.track).trim().toLowerCase() : 'custom';
        var out = { id: id, track: track, tier: tier, type: q.type, question: String(q.question),
          explanation: has(q.explanation) ? String(q.explanation) : '', answer: answers };
        if (q.type === 'multiple_choice') {
          if (!Array.isArray(q.choices) || q.choices.length < 2) return no('needs at least 2 "choices"');
          out.choices = q.choices.map(String);
          var hit = out.choices.filter(function (c) { return answers.some(function (a) { return a.trim() === c.trim(); }); });
          if (hit.length !== 1) return no('"answer" must match exactly one of the "choices"');
          out.answer = hit;
        } else if (q.type !== 'typed') return no('"type" must be "multiple_choice" or "typed"');
        seen[id] = true; good.push(out);
      });
      return { good: good, bad: bad };
    },
    checkQuotes: function (raw) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('the file must look like { "F": {...} }');
      var out = {};
      A.RANKS.forEach(function (r) {
        var q = raw[r]; if (typeof q === 'string') q = { quote: q };
        if (!q || !has(q.quote)) q = A.BUILTIN.quotes[r];
        var text = String(q.quote).trim(), glow = has(q.glow) ? String(q.glow).trim() : '';
        // The glow has to be the end of the quote; otherwise use its last three words.
        if (!glow || text.slice(-glow.length) !== glow) glow = text.split(/\s+/).slice(-3).join(' ');
        out[r] = { quote: text, glow: glow };
      });
      return out;
    },

    use: function (kind, raw, source) {
      if (kind === 'questions') {
        var res = D.checkQuestions(raw);
        D.questions = res.good; D.problems = res.bad;
      } else D.quotes = D.checkQuotes(raw);
      D.source[kind] = source;
    },

    load: function () {
      return Promise.all(['questions', 'quotes'].map(function (kind) {
        function fallback(note) {
          D.use(kind, A.BUILTIN[kind], 'builtin');
          if (note) D.problems.push(note);
        }
        if (isFile) {
          try {
            var saved = localStorage.getItem(IMPORT + kind);
            if (saved) { D.use(kind, JSON.parse(saved), 'imported'); return; }
          } catch (e) {}
          fallback(); return;
        }
        return fetch(kind + '.json', { cache: 'no-cache' }).then(function (r) {
          if (!r.ok) throw new Error('it could not be found');
          return r.text();
        }).then(function (t) { D.use(kind, JSON.parse(t.replace(/^\uFEFF/, '')), 'file'); })
          .catch(function (e) { fallback(kind + '.json was not used: ' + e.message); });
      }));
    },
    /* Used by Settings when the game is opened straight from a folder. */
    importFile: function (file) {
      return file.text().then(function (t) {
        var raw = JSON.parse(t.replace(/^\uFEFF/, ''));
        var kind = Array.isArray(raw) || Array.isArray(raw && raw.questions) ? 'questions' : 'quotes';
        if (kind === 'quotes' && !A.RANKS.some(function (r) { return raw && raw[r]; }))
          throw new Error('this is not a questions or quotes file');
        D.use(kind, raw, 'imported');
        try { localStorage.setItem(IMPORT + kind, t.replace(/^\uFEFF/, '')); } catch (e) {}
        return kind;
      });
    },

    /* Tracks that have questions, in the order of A.TRACKS, then any others. */
    tracks: function () {
      var count = {};
      D.questions.forEach(function (q) { count[q.track] = (count[q.track] || 0) + 1; });
      var known = Object.keys(A.TRACKS);
      return Object.keys(count).sort(function (a, b) { return (known.indexOf(a) + 1 || 99) - (known.indexOf(b) + 1 || 99); })
        .map(function (id) { var t = A.TRACKS[id] || {}; return { id: id, name: t.name || id, about: t.about || '', count: count[id] }; });
    },
    /* The chosen track, or 'mixed' if it has no questions. */
    track: function () {
      var t = A.progress.data.track;
      return t !== 'mixed' && D.questions.some(function (q) { return q.track === t; }) ? t : 'mixed';
    },
    trackName: function (id) { return id === 'mixed' ? 'Mixed' : (A.TRACKS[id] || {}).name || id; },

    /* Current tier first, then lower tiers, then (so the game never stalls) higher ones.
       A question does not repeat until every one in its tier and track has been asked. */
    pick: function () {
      var d = A.progress.data, track = D.track(), order = [], i;
      for (i = d.rank; i >= 0; i--) order.push(i);
      for (i = d.rank + 1; i < 7; i++) order.push(i);
      for (i = 0; i < order.length; i++) {
        var tier = A.RANKS[order[i]];
        var all = D.questions.filter(function (q) { return q.tier === tier && (track === 'mixed' || q.track === track); });
        if (!all.length) continue;
        var used = d.used[tier] || [];
        var left = all.filter(function (q) { return used.indexOf(q.id) < 0; });
        if (!left.length) {
          var last = used[used.length - 1], again = {};
          all.forEach(function (q) { again[q.id] = true; });
          used = used.filter(function (id) { return !again[id]; });   // other tracks keep their place
          left = all.length > 1 ? all.filter(function (q) { return q.id !== last; }) : all;
        }
        // Mixed picks the track first, so a big track can't crowd out a small one.
        if (track === 'mixed') {
          var names = left.map(function (q) { return q.track; }).filter(function (t, k, l) { return l.indexOf(t) === k; });
          var turn = names[Math.floor(Math.random() * names.length)];
          left = left.filter(function (q) { return q.track === turn; });
        }
        var q = left[Math.floor(Math.random() * left.length)];
        d.used[tier] = used.concat(q.id);
        A.progress.save();
        return q;
      }
      return null;
    }
  };
})(window.ASCEND);
