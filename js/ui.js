/* Every window, button and HUD readout. */
(function (A) {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  var back = {}, versionTaps = 0, toastTimer, thumbs = {};

  var U = A.ui = {
    $: $,
    show: function (id, on) { $(id).hidden = on === false; },
    isOpen: function (id) { return !$(id).hidden; },
    overlay: function () { return ['tracks', 'trophy', 'stats', 'settings'].filter(U.isOpen)[0]; },

    hud: function () {
      var d = A.progress.data, top = d.rank === 6, need = A.progress.need();
      $('hudRank').textContent = A.RANKS[d.rank];
      $('hudXp').textContent = top ? d.xp + ' devoured' : d.xp * A.XP_PER_CORRECT + ' / ' + need * A.XP_PER_CORRECT + ' XP';
      $('hudBar').style.transform = 'scaleX(' + (top ? 1 : d.xp / need) + ')';
      $('hudLen').textContent = d.length; $('hudStreak').textContent = d.stats.streak;
    },
    toast: function (text, ms) {
      $('toast').textContent = text; U.show('toast');
      clearTimeout(toastTimer); toastTimer = setTimeout(function () { U.show('toast', false); }, ms || 2600);
    },
    flash: function () {
      var f = $('flash'); if (!f.animate) return;
      f.animate([{ opacity: .9 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' });
    },
    start: function () {
      var d = A.progress.data, n = A.data.questions.length;
      $('beginBtn').textContent = d.stats.answered ? 'Continue the hunt' : 'Begin the hunt';
      $('startInfo').textContent = n ? n + (n === 1 ? ' question' : ' questions') + ' loaded' + (A.data.problems.length ? '. Some of your file had a problem: see Settings' : '') : 'No usable questions found. See Settings';
      nowTrack(); U.show('start');
    },

    open: function (id) {
      back[id] = document.activeElement;
      if (id === 'tracks') tracks();
      if (id === 'trophy') trophy();
      if (id === 'stats') stats();
      if (id === 'settings') settings();
      U.show(id); $(id).scrollTop = 0; $(id).querySelector('[data-close]').focus();
    },
    close: function (id) { U.show(id, false); if (back[id] && back[id].focus) back[id].focus(); },

    /* ---------- question window ---------- */
    question: function (q, onAnswer) {
      var box = $('qChoices'), form = $('qForm'), multi = q.type === 'multiple_choice';
      $('question').classList.toggle('typed', !multi); $('qPanel').classList.remove('low');
      $('qTier').textContent = 'Tier ' + q.tier + ' · ' + A.data.trackName(q.track);
      var cut = q.track === 'python' ? q.question.indexOf('\n\n') : -1;     // code goes in its own box
      $('qText').textContent = cut < 0 ? q.question : q.question.slice(0, cut);
      $('qCode').textContent = cut < 0 ? '' : q.question.slice(cut + 2); U.show('qCode', cut >= 0);
      box.textContent = ''; U.show('qChoices', multi); U.show('qForm', !multi); U.show('qResult', false);
      if (multi) {
        shuffle(q.choices).forEach(function (c, i) {
          var b = el('button', 'btn choice'); b.type = 'button'; b.dataset.value = c;
          b.append(el('b', '', i + 1), el('span', '', c));
          b.onclick = function () { onAnswer(c); }; box.append(b);
        });
      } else {
        $('qInput').value = ''; $('qInput').disabled = false; form.querySelector('button').disabled = false;
        form.onsubmit = function (e) { e.preventDefault(); if ($('qInput').value.trim()) onAnswer($('qInput').value); };
      }
      U.timer(1, A.TIMER_SECONDS);
      U.show('question'); $('question').scrollTop = 0;
      (multi ? $('qPanel') : $('qInput')).focus();
    },
    timer: function (frac, left) {
      $('qBar').style.transform = 'scaleX(' + Math.max(0, frac) + ')';
      var n = Math.ceil(left); if ($('qTime').textContent !== String(n)) $('qTime').textContent = n;
      $('qPanel').classList.toggle('low', left <= 5);
    },
    result: function (q, given, res, onNext) {
      Array.prototype.forEach.call($('qChoices').children, function (b) {
        b.disabled = true;
        if (b.dataset.value === q.answer[0]) b.classList.add('hit'); else if (b.dataset.value === given) b.classList.add('miss');
      });
      $('qInput').disabled = true; $('qForm').querySelector('button').disabled = true;
      $('qVerdict').textContent = res.correct ? 'Correct. Devour it.' : given === null ? 'Out of time. It escapes.' : 'Wrong. It escapes.';
      $('qRight').textContent = res.correct ? '' : 'Answer: ' + q.answer[0]; U.show('qRight', !res.correct);
      $('qWhy').textContent = q.explanation; U.show('qWhy', !!q.explanation);
      U.show('qResult'); $('qNext').onclick = onNext; $('qNext').focus();
      $('qNext').scrollIntoView({ block: 'nearest' });
    },
    pickChoice: function (n) { var b = $('qChoices').children[n]; if (b && !b.disabled) b.click(); },

    init: function (game) {
      document.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        A.audio.sfx('click');
        if (b.dataset.open) U.open(b.dataset.open);
        if ('close' in b.dataset) U.close(b.closest('.screen').id);
      });
      $('beginBtn').onclick = game.begin; $('pauseBtn').onclick = game.pause; $('resumeBtn').onclick = game.resume; $('quitBtn').onclick = game.menu;
      function slide(id, key) { $(id).oninput = function () { A.progress.settings[key] = $(id).value / 100; A.audio.volumes(); A.progress.save(); }; }
      slide('setMusic', 'music'); slide('setSfx', 'sfx');
      $('setSfx').onchange = function () { A.audio.sfx('devour'); };
      $('setShake').onchange = function () { A.progress.settings.shake = $('setShake').checked; A.progress.save(); };
      $('setFile').onchange = function () {
        var f = $('setFile').files[0]; if (!f) return;
        A.data.importFile(f).then(function (kind) { $('setFileMsg').textContent = 'Loaded ' + kind + '.'; settings(true); if (U.isOpen('start')) U.start(); })
          .catch(function (e) { $('setFileMsg').textContent = 'That file was not loaded: ' + e.message; });
        $('setFile').value = '';
      };
      // Hidden: tap the version number five times to reveal the reset option.
      $('version').textContent = 'ASCEND ' + A.VERSION;
      $('version').onclick = function () { if (++versionTaps >= 5) { U.show('resetBox'); $('resetBox').scrollIntoView({ block: 'nearest' }); } };
      $('resetBtn').onclick = function () {
        if ($('resetBtn').dataset.sure) { game.reset(); return; }
        $('resetBtn').dataset.sure = 1; $('resetBtn').textContent = 'Press again to erase everything';
      };
    }
  };

  function shuffle(list) {
    list = list.slice();
    for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; }
    return list;
  }
  /* Splits a quote into its plain part and its glowing end. */
  U.split = function (q) { return [q.quote.slice(0, q.quote.length - q.glow.length), q.glow]; };

  function trophy() {
    var d = A.progress.data, quotes = $('quoteCards'), worlds = $('worldCards');
    var seen = d.pending >= 0 ? d.pending - 1 : d.rank;     // a ceremony still to come stays secret
    quotes.textContent = worlds.textContent = '';
    A.RANKS.forEach(function (r, i) {
      var open = i <= seen, c = el('article', 'card' + (open ? '' : ' locked')), p = el('p');
      c.append(el('span', 'gold', r));
      if (open) { var s = U.split(A.data.quotes[r]); p.append(s[0], el('em', '', s[1])); } else p.textContent = 'Reach rank ' + r + ' to unlock';
      c.append(p); quotes.append(c);

      open = i === 0 || i <= seen;
      var w = el('article', 'card' + (open ? '' : ' locked'));
      if (open) {
        var cv = el('canvas'); cv.width = 384; cv.height = 216; w.append(cv, el('p', '', A.WORLDS[i].name));
        if (!thumbs[i]) thumbs[i] = A.game.thumbnail(i);
        cv.getContext('2d').drawImage(thumbs[i], 0, 0);
        var b = el('button', 'btn', d.world === i ? 'Hunting here' : 'Hunt here'); b.disabled = d.world === i;
        b.onclick = function () { A.game.travel(i); trophy(); }; w.append(b);
      } else w.append(el('span', 'gold', r), el('p', '', 'Reach rank ' + r + ' to unlock'));
      worlds.append(w);
    });
  }
  function nowTrack() {
    var name = A.data.trackName(A.data.track());
    Array.prototype.forEach.call(document.querySelectorAll('.trackNow'), function (e) { e.textContent = name; });
  }
  function tracks() {
    var box = $('trackList'), now = A.data.track(), done = A.progress.data.tracks, list = A.data.tracks(), total = A.data.questions.length;
    box.textContent = '';
    [{ id: 'mixed', name: 'Mixed', about: 'A bit of everything, one track after another at random.', count: total }].concat(list).forEach(function (t) {
      var b = el('button', 'btn track'), s = done[t.id]; b.type = 'button';
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', t.id === now);
      b.append(el('b', '', t.name), el('span', '', t.about),
        el('small', '', t.count + (t.count === 1 ? ' question' : ' questions') + (s ? ' · ' + Math.round(s.correct / s.answered * 100) + '% right so far' : '')));
      b.onclick = function () { A.progress.data.track = t.id; A.progress.save(); nowTrack(); U.close('tracks'); };
      box.append(b);
    });
  }
  function stats() {
    var s = A.progress.data.stats, t = Math.floor(s.time), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60;
    var rows = [['Total correct', s.correct], ['Questions answered', s.answered], ['Accuracy', s.answered ? Math.round(s.correct / s.answered * 100) + '%' : 'None yet'],
      ['Best streak', s.bestStreak], ['Longest snake', s.longest], ['Time played', (h ? h + 'h ' : '') + (h || m ? m + 'm ' : '') + t % 60 + 's']];
    $('statList').textContent = ''; rows.forEach(function (r) { $('statList').append(el('dt', '', r[0]), el('dd', '', r[1])); });
  }
  function settings(keep) {
    var s = A.progress.settings, D = A.data, by = {};
    $('setMusic').value = s.music * 100; $('setSfx').value = s.sfx * 100; $('setShake').checked = s.shake;
    D.questions.forEach(function (q) { by[q.tier] = (by[q.tier] || 0) + 1; });
    var where = { file: 'questions.json', imported: 'the file you loaded', builtin: 'the built-in placeholders' }[D.source.questions];
    $('setData').textContent = D.questions.length + ' loaded from ' + where + '. ' + A.RANKS.map(function (r) { return r + ': ' + (by[r] || 0); }).join(', ') + '.' +
      (A.progress.storageOk ? '' : ' Your browser is blocking storage, so progress will not be saved.');
    $('setProblems').textContent = ''; D.problems.slice(0, 20).forEach(function (p) { $('setProblems').append(el('li', '', p)); });
    if (D.problems.length > 20) $('setProblems').append(el('li', '', 'and ' + (D.problems.length - 20) + ' more'));
    U.show('setImport', D.isFile);
    if (keep) return;
    $('setFileMsg').textContent = ''; versionTaps = 0; U.show('resetBox', false);
    delete $('resetBtn').dataset.sure; $('resetBtn').textContent = 'Erase all progress';
  }
})(window.ASCEND);
