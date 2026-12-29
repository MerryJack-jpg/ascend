/* The rank-up ceremony. Every number below grows with the rank. */
(function (A) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  A.speed = 1;                                         // tests raise this to skip the waiting
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms / A.speed); }); }

  /* stage is the 3D side, provided by main.js. */
  A.ceremony = function (rank, stage) {
    var p = rank / 6, first = rank === 0, skip = false;
    var quote = A.data.quotes[A.RANKS[rank]], letter = $('cLetter'), out = $('cQuote'), vig = $('cVignette'), next = $('cNext');
    letter.className = 'gold'; letter.textContent = A.RANKS[rank]; letter.style.setProperty('--s', .8 + p * .9);
    vig.className = ''; vig.style.setProperty('--v', .45 + p * .55); next.className = 'btn main'; out.textContent = '';
    A.ui.show('ceremony');

    // Lay the whole quote out invisibly first, so words never jump lines while typing.
    var holder = document.createElement('span'), parts = A.ui.split(quote), chars = [];
    holder.setAttribute('aria-label', quote.quote);
    parts.forEach(function (text, k) {
      Array.from(text).forEach(function (ch) { var s = document.createElement('span'); s.textContent = ch; s.setAttribute('aria-hidden', 'true'); if (k) s.className = 'glow'; holder.append(s); chars.push(s); });
    });
    out.append(holder);
    function hurry() { skip = true; }

    var swell = first ? 1600 : 2200 + p * 3200, blasts = first ? 0 : 1 + Math.floor(rank / 2);
    A.audio.music(-1);
    requestAnimationFrame(function () { vig.classList.add('on'); });
    A.audio.rumble(swell / 1000, p);
    stage.darken(first ? 1.2 : 1.6);
    stage.shake(.1 + p * .35, swell / 1000);

    return wait(swell * .55).then(function () {
      stage.focus();                                   // the world is black now; bring the snake forward
      return wait(swell * .45);
    }).then(function () {
      // The snake blows apart (more than once at higher ranks) and re-forms bigger.
      var chain = Promise.resolve();
      for (var i = 0; i < blasts; i++) (function (i) {
        chain = chain.then(function () {
          stage.explode(.6 + p * .8 + i * .25); A.audio.sfx('shatter'); A.audio.rumble(.8, p);
          stage.shake(.5 + p * 1.1, .7);
          return wait(i === blasts - 1 ? 900 + p * 500 : 620);
        });
      })(i);
      return chain;
    }).then(function () {
      stage.reform(rank);
      if (rank >= 5) vig.classList.add('beat');
      if (rank >= 4) { A.audio.heart(); }
      return wait(first ? 300 : 900 + p * 900);
    }).then(function () {
      letter.classList.add('slam');
      return wait(330);
    }).then(function () {
      A.audio.slam(first ? .15 : .25 + p * .75); stage.shake(.7 + p * 1.8, .5 + p * .8);
      if (!first) stage.gold(120 + rank * 90);
      return wait(900 + p * 1100);
    }).then(function () {
      $('ceremony').addEventListener('pointerdown', hurry); window.addEventListener('keydown', hurry);
      var i = 0, pace = 42 + p * 34;
      return new Promise(function (done) {
        (function step() {
          if (skip) { chars.forEach(function (c) { c.classList.add('in'); }); return done(); }
          if (i >= chars.length) return done();
          var c = chars[i++]; c.classList.add('in');
          var red = c.className.indexOf('glow') >= 0, t = c.textContent;
          if (t !== ' ') A.audio.sfx('type');
          setTimeout(step, (/[.,]/.test(t) ? pace * 7 : red ? pace * 1.6 : pace) / A.speed);
        })();
      });
    }).then(function () {
      $('ceremony').removeEventListener('pointerdown', hurry); window.removeEventListener('keydown', hurry);
      if (!first) { A.audio.heart(); stage.shake(.2 + p * .5, .4); }
      return wait(500);
    }).then(function () {
      next.classList.add('in'); next.focus();
      return new Promise(function (done) { next.onclick = done; });
    }).then(function () {
      next.onclick = null; A.ui.show('ceremony', false);
    });
  };
})(window.ASCEND);
