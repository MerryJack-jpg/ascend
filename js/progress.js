/* Rules and saved progress. Nothing in here draws or makes sound. */
(function (A) {
  'use strict';
  var KEY = 'ascend.save.v1', frozen = false;
  function fresh() {
    return {
      rank: 0, xp: 0, length: A.START_LENGTH, world: 0,
      pending: 0,            // rank whose ceremony still has to play (-1 = none; 0 = first launch)
      track: 'mixed',        // which questions to ask: a key of A.TRACKS, or 'mixed'
      used: {},              // question ids already asked, per tier
      tracks: {},            // per track: { answered, correct }
      stats: { answered: 0, correct: 0, streak: 0, bestStreak: 0, time: 0, longest: A.START_LENGTH, starved: 0 },
      ach: {}                // achievement id: when it was unlocked
    };
  }
  function freshSettings() {
    var calm = false;
    try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    return { music: 0.7, sfx: 0.8, shake: !calm, mute: false, detail: 'auto', level: 0 };
  }
  function int(v, lo, hi, d) { v = Math.floor(Number(v)); return v >= lo && v <= hi ? v : d; }
  function vol(v, d) { v = Number(v); return v >= 0 && v <= 1 ? v : d; }

  var P = A.progress = {
    data: fresh(), settings: freshSettings(), storageOk: true,

    load: function () {
      var raw;
      try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
      if (!raw || typeof raw !== 'object') return;
      var d = fresh(), r = raw.data || {}, s = r.stats || {}, o = raw.settings || {};
      d.rank = int(r.rank, 0, 6, 0);
      d.xp = int(r.xp, 0, d.rank === 6 ? 1e9 : A.NEED[d.rank] - 1, 0);
      d.length = int(r.length, 1, A.MAX_LENGTH, A.START_LENGTH);
      d.world = int(r.world, 0, d.rank, d.rank);
      d.pending = int(r.pending, -1, d.rank, -1);
      if (r.used && typeof r.used === 'object')
        A.RANKS.forEach(function (t) { if (Array.isArray(r.used[t])) d.used[t] = r.used[t].map(String); });
      if (typeof r.track === 'string' && /^[a-z0-9 _&-]{1,40}$/.test(r.track)) d.track = r.track;
      if (r.tracks && typeof r.tracks === 'object') Object.keys(r.tracks).slice(0, 30).forEach(function (t) {
        var a = int(r.tracks[t] && r.tracks[t].answered, 0, 1e9, 0);
        if (a) d.tracks[t] = { answered: a, correct: int(r.tracks[t].correct, 0, a, 0) };
      });
      if (r.ach && typeof r.ach === 'object') Object.keys(r.ach).slice(0, 100).forEach(function (k) {
        var t = int(r.ach[k], 1, 1e15, 0); if (t && /^[a-z0-9-]{1,40}$/.test(k)) d.ach[k] = t;
      });
      Object.keys(d.stats).forEach(function (k) {
        var v = Number(s[k]); if (v >= 0 && isFinite(v)) d.stats[k] = v;
      });
      P.data = d;
      P.settings = {
        music: vol(o.music, 0.7), sfx: vol(o.sfx, 0.8),
        mute: o.mute === true,
        detail: ['auto', 'high', 'low'].indexOf(o.detail) >= 0 ? o.detail : 'auto', level: int(o.level, 0, A.DETAIL.length - 1, 0),
        shake: typeof o.shake === 'boolean' ? o.shake : P.settings.shake
      };
    },
    /* Call before replacing the save and reloading, or the page would write the old one back as it closes. */
    freeze: function () { frozen = true; },
    save: function () {
      if (frozen) return;
      try { localStorage.setItem(KEY, JSON.stringify({ data: P.data, settings: P.settings })); }
      catch (e) { P.storageOk = false; }
    },
    reset: function () { P.data = fresh(); P.save(); },

    need: function () { return A.NEED[P.data.rank]; },

    /* Apply one answer. Returns what happened so the game can show it. */
    answer: function (correct, track) {
      var d = P.data, s = d.stats, out = { correct: correct, lost: 0, starved: false, rankUp: false };
      s.answered++;
      if (track) {
        var t = d.tracks[track] = d.tracks[track] || { answered: 0, correct: 0 };
        t.answered++; if (correct) t.correct++;
      }
      if (correct) {
        s.correct++; s.streak++;
        s.bestStreak = Math.max(s.bestStreak, s.streak);
        d.length = Math.min(A.MAX_LENGTH, d.length + A.GROW);
        s.longest = Math.max(s.longest, d.length);
        d.xp++;
        if (d.xp >= A.NEED[d.rank]) {
          d.rank++; d.xp = 0; d.world = d.rank; d.pending = d.rank;
          out.rankUp = true;
        }
      } else {
        s.streak = 0;
        out.lost = Math.min(A.LOSS, d.length);
        d.length -= out.lost;
        if (d.length <= 0) {
          s.starved++; out.starved = true; out.xpLost = d.xp;
          d.xp = 0;                       // the tier itself is never lost
          d.length = A.START_LENGTH;      // the snake re-forms
        }
      }
      P.save();
      return out;
    }
  };
})(window.ASCEND);
