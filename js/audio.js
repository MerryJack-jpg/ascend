/* All sound is generated here with Web Audio. No audio files. */
(function (A) {
  'use strict';
  var ctx, master, musicBus, musicFilter, sfxBus, verb, noiseBuf, timer, song = null;
  var MINOR = [0, 2, 3, 5, 7, 8, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11];
  var _ = null;

  /* One entry per rank. Each adds layers, speed and weight.
     prog = chord (scale step) per bar; arp/lead = scale steps on 16th/8th notes. */
  var SONGS = [
    { bpm: 72,  root: 57, scale: MAJOR, prog: [0, 3, 5, 3], pad: .5, arp: [0,_,_,_,2,_,_,_,4,_,_,_,2,_,_,_], arpGain: 1 },
    { bpm: 84,  root: 54, scale: MINOR, prog: [0, 5, 2, 6], pad: .7, bass: .5, arp: [0,_,4,_,7,_,4,_,9,_,7,_,4,_,2,_], arpGain: .6 },
    { bpm: 92,  root: 52, scale: MINOR, prog: [0, 2, 5, 4], pad: .8, bass: .6, bell: [7,_,_,9,_,_,11,_,9,_,_,7,_,_,4,_], kick: [0, 8], hat: 4, arp: [0,_,2,_,4,_,2,_,0,_,2,_,4,_,7,_], arpGain: .4 },
    { bpm: 104, root: 50, scale: MINOR, prog: [0, 5, 2, 6], pad: .9, bass: .8, arp: [0,2,4,7,9,7,4,2,0,2,4,7,11,7,4,2], arpGain: .55, kick: [0, 6, 8], hat: 2, snare: [4, 12], lead: [7,_,_,9,_,7,_,4,_,_,2,_,4,_,_,_], leadGain: .5 },
    { bpm: 118, root: 52, scale: MINOR, prog: [0, 5, 6, 4], pad: .9, bass: 1, drive: true, arp: [0,7,4,7,0,7,4,9,0,7,4,7,2,7,4,9], arpGain: .55, kick: [0, 4, 8, 12], hat: 2, snare: [4, 12], lead: [7,_,7,9,11,_,9,_,7,_,4,_,2,4,_,_], leadGain: .7 },
    { bpm: 126, root: 48, scale: MINOR, prog: [0, 5, 3, 6, 0, 2, 5, 4], pad: 1, choir: .8, bass: 1, drive: true, arp: [0,4,7,11,14,11,7,4,0,4,7,11,14,11,9,7], arpGain: .55, kick: [0, 3, 8, 11], hat: 2, snare: [4, 12], tom: [13, 14, 15], lead: [11,_,_,_,9,_,7,_,9,_,11,_,14,_,_,_], leadGain: .8 },
    { bpm: 138, root: 50, scale: MINOR, prog: [0, 5, 2, 6, 3, 5, 4, 4], pad: 1.1, choir: 1.2, bass: 1.1, drive: true, arp: [0,7,14,7,4,11,16,11,7,14,18,14,4,11,16,11], arpGain: .6, kick: [0, 3, 6, 8, 11, 14], hat: 1, snare: [4, 12], tom: [10, 13, 14, 15], bell: [14,_,_,_,_,_,16,_,18,_,_,_,16,_,_,_], lead: [14,_,_,14,16,_,18,_,16,_,14,_,11,_,13,_], leadGain: 1, octave: true }
  ];

  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function note(s, deg) { var n = s.scale.length; return s.root + 12 * Math.floor(deg / n) + s.scale[((deg % n) + n) % n]; }
  function gain(v, to) { var g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }
  function filt(type, f, q, to) { var b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || .7; b.connect(to); return b; }
  function env(t, a, peak, dur, to) {
    var g = gain(0, to);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  }
  function osc(type, f, t, dur, to, detune) {
    var o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (detune) o.detune.value = detune;
    o.connect(to); o.start(t); o.stop(t + dur + .05); return o;
  }
  function noise(t, dur, to) {
    var n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    n.connect(to); n.start(t, Math.random()); n.stop(t + dur + .05); return n;
  }

  /* ---------- instruments ---------- */
  function kick(t, out, v) { var g = env(t, .003, v, .32, out), o = osc('sine', 150, t, .32, g); o.frequency.exponentialRampToValueAtTime(42, t + .12); }
  function snare(t, out, v) { noise(t, .2, filt('highpass', 1500, .5, env(t, .002, v, .2, out))); osc('triangle', 190, t, .1, env(t, .002, v * .6, .1, out)); }
  function hat(t, out, v) { noise(t, .05, filt('highpass', 8000, .5, env(t, .001, v, .05, out))); }
  function tom(t, out, v, f) { var o = osc('sine', f * 1.6, t, .4, env(t, .003, v, .4, out)); o.frequency.exponentialRampToValueAtTime(f, t + .1); }

  function playStep(s, step, bar, t, bus) {
    var len = 60 / s.bpm / 4, i = step % 16, chord = s.prog[bar % s.prog.length];
    var full = bar >= 4 || !s.kick;                       // drums join after a short intro
    if (i === 0) {
      var dur = len * 16;
      [0, 2, 4].forEach(function (d, k) {
        var f = hz(note(s, chord + d));
        var lp = filt('lowpass', 700 + s.bpm * 6, .5, gain(1, bus.wet));
        var g = gain(0, lp);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035 * s.pad, t + dur * .3);
        g.gain.linearRampToValueAtTime(0, t + dur * 1.15);
        osc('sawtooth', f, t, dur * 1.15, g, -7); osc('sawtooth', f, t, dur * 1.15, g, 7);
        if (s.choir) {
          var c = gain(0, bus.wet);
          c.gain.setValueAtTime(0, t); c.gain.linearRampToValueAtTime(.16 * s.choir, t + dur * .25); c.gain.linearRampToValueAtTime(0, t + dur * 1.1);
          var v1 = filt('bandpass', 750, 6, c), v2 = filt('bandpass', 1150, 8, c);
          var o = osc('sawtooth', f * (k ? 2 : 1), t, dur * 1.1, v1, 4); o.connect(v2);
        }
      });
    }
    if (s.bass && (s.drive ? i % 2 === 0 : i % 8 === 0)) {
      var bd = s.drive ? len * 1.8 : len * 7;
      osc(s.drive ? 'sawtooth' : 'triangle', hz(note(s, chord) - 24 + (s.drive && i % 4 === 2 ? 12 : 0)), t, bd,
        filt('lowpass', s.drive ? 420 : 300, 1, env(t, .01, .2 * s.bass, bd, bus.dry)));
    }
    if (s.arp && s.arp[i] !== _) {
      var ag = env(t, .005, .075 * s.arpGain, .45, bus.wet);
      osc('triangle', hz(note(s, chord + s.arp[i]) + 12), t, .45, ag);
    }
    if (s.bell && s.bell[i] !== _) {
      var bf = hz(note(s, s.bell[i]) + 12), bg = env(t, .003, .045, 1.4, bus.wet);
      osc('sine', bf, t, 1.4, bg); osc('sine', bf * 2.76, t, .5, env(t, .002, .014, .5, bus.wet));
    }
    if (!full) return;
    if (s.lead && Math.floor(bar / 4) % 2 === 1 && s.lead[i] !== _) {
      var lg = env(t, .02, .06 * s.leadGain, .5, bus.wet), lf = hz(note(s, s.lead[i] + (bar % 2 ? 0 : chord % 2)) + (s.octave ? 0 : 12));
      var lp2 = filt('lowpass', 2600, .8, lg);
      osc('sawtooth', lf, t, .5, lp2, 5); osc('square', lf, t, .5, gain(.4, lp2), -5);
      if (s.octave) osc('sawtooth', lf * 2, t, .5, gain(.4, lp2));
    }
    if (s.kick && s.kick.indexOf(i) >= 0) kick(t, bus.dry, .42);
    if (s.snare && s.snare.indexOf(i) >= 0) snare(t, bus.wet, .13);
    if (s.hat && i % s.hat === 0) hat(t, bus.dry, i % 4 === 2 ? .06 : .03);
    if (s.tom && bar % 2 === 1 && s.tom.indexOf(i) >= 0) tom(t, bus.wet, .3, 130 - (i - 10) * 9);
  }

  function schedule() {
    if (!song || ctx.state !== 'running') return;
    var s = song.def, len = 60 / s.bpm / 4;
    if (song.next < ctx.currentTime - .2) song.next = ctx.currentTime + .05; // tab was asleep
    while (song.next < ctx.currentTime + .15) {
      playStep(s, song.step, Math.floor(song.step / 16), song.next, song.bus);
      song.next += len; song.step++;
    }
  }

  var X = A.audio = {
    ready: false, want: -1, songs: SONGS,
    /* Browsers only allow sound after a tap or key press, so this runs on the first one. */
    unlock: function () {
      if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(function () {}); return; }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC(); X.ctx = ctx;
      var comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
      master = gain(.85, comp);
      musicFilter = filt('lowpass', 18000, .5, master);
      musicBus = gain(0, musicFilter); sfxBus = gain(0, master);
      var n = ctx.sampleRate * 2, i, c;
      noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
      for (i = 0; i < n; i++) noiseBuf.getChannelData(0)[i] = Math.random() * 2 - 1;
      var ir = ctx.createBuffer(2, ctx.sampleRate * 2.4, ctx.sampleRate);
      for (c = 0; c < 2; c++) { var ch = ir.getChannelData(c); for (i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 2.6); }
      verb = ctx.createConvolver(); verb.buffer = ir;
      X.ready = true; X.volumes();
      timer = setInterval(schedule, 25);
      ctx.resume().catch(function () {});
      if (X.want >= 0) { var w = X.want; X.want = -1; X.music(w); }
    },
    volumes: function () {
      if (!ctx) return;
      var s = A.progress.settings;
      master.gain.setTargetAtTime(s.mute ? 0 : .85, ctx.currentTime, .02);
      musicBus.gain.setTargetAtTime(s.music * 1.9, ctx.currentTime, .05);
      sfxBus.gain.setTargetAtTime(s.sfx, ctx.currentTime, .05);
    },
    music: function (i) {
      if (X.want === i) return;
      X.want = i;
      if (!ctx) return;
      if (song) {
        var old = song; song = null;
        old.bus.out.gain.setTargetAtTime(0, ctx.currentTime, .35);
        setTimeout(function () { old.bus.out.disconnect(); }, 3000);
      }
      if (i < 0) return;
      var out = gain(1, musicBus), dry = gain(1, out), wet = gain(1, out), send = gain(.35, out);
      var cv = ctx.createConvolver(); cv.buffer = verb.buffer; wet.connect(cv); cv.connect(send);
      song = { def: SONGS[i], step: 0, next: ctx.currentTime + .1, bus: { out: out, dry: dry, wet: wet } };
    },
    mute: function (on) { A.progress.settings.mute = on; A.progress.save(); X.volumes(); },
    names: function () { return Object.keys(SFX); },
    /* Muffles the music while a question is open. */
    muffle: function (on) { if (ctx) musicFilter.frequency.setTargetAtTime(on ? 420 : 18000, ctx.currentTime, on ? .1 : .3); }
  };

  /* ---------- sound effects ---------- */
  var SFX = {
    click: function (t) { osc('square', 520, t, .05, env(t, .002, .05, .05, sfxBus)); },
    open: function (t) { [220, 330, 495].forEach(function (f, i) { osc('triangle', f, t + i * .05, .3, env(t + i * .05, .01, .1, .3, sfxBus)); }); },
    right: function (t) { [0, 7, 12].forEach(function (n, i) { osc('triangle', hz(64 + n), t + i * .07, .4, env(t + i * .07, .005, .14, .4, sfxBus)); }); },
    devour: function (t) {
      var o = osc('sawtooth', 320, t, .35, filt('lowpass', 900, 3, env(t, .01, .4, .35, sfxBus)));
      o.frequency.exponentialRampToValueAtTime(48, t + .3);
      for (var i = 0; i < 4; i++) noise(t + i * .045, .05, filt('bandpass', 700 + Math.random() * 900, 2, env(t + i * .045, .002, .45, .05, sfxBus)));
      var s = osc('sine', 90, t + .12, .5, env(t + .12, .01, .55, .5, sfxBus)); s.frequency.exponentialRampToValueAtTime(36, t + .5);
    },
    wrong: function (t) {
      [146, 155].forEach(function (f) { var o = osc('sawtooth', f, t, .6, filt('lowpass', 800, 1, env(t, .01, .2, .6, sfxBus))); o.frequency.exponentialRampToValueAtTime(f * .5, t + .55); });
    },
    shatter: function (t) {
      noise(t, .35, filt('highpass', 2500, .7, env(t, .002, .25, .35, sfxBus)));
      for (var i = 0; i < 14; i++) { var u = t + Math.random() * .5; osc('sine', 1800 + Math.random() * 4200, u, .12, env(u, .001, .06, .12, sfxBus)); }
      osc('sine', 70, t, .4, env(t, .005, .5, .4, sfxBus));
    },
    /* Down to the head: a falling groan, a dull thud and the last heartbeats. */
    death: function (t) {
      [110, 116.5, 55].forEach(function (f, i) {
        var lp = filt('lowpass', 900, 2, env(t, .02, i === 2 ? .3 : .2, 2, sfxBus)); lp.frequency.exponentialRampToValueAtTime(90, t + 1.7);
        osc('sawtooth', f, t, 2, lp).frequency.exponentialRampToValueAtTime(f * .35, t + 1.8);
      });
      noise(t + .1, 1.2, filt('bandpass', 420, .8, env(t + .1, .3, .12, 1.2, sfxBus)));
      kick(t, sfxBus, .8); kick(t + .75, sfxBus, .5); kick(t + .97, sfxBus, .35); kick(t + 2, sfxBus, .3);
    },
    /* Rank up: a rising run that opens into a bright chord. */
    rankup: function (t) {
      [0, 3, 7, 12, 15, 19, 24].forEach(function (n, i) {
        var u = t + i * .075, g = env(u, .005, .13, .55, sfxBus); osc('sawtooth', hz(50 + n), u, .55, filt('lowpass', 1600 + i * 350, 1, g), 6);
      });
      [62, 66, 69, 74].forEach(function (n) { osc('triangle', hz(n), t + .56, 1.6, env(t + .56, .01, .12, 1.6, sfxBus)); osc('sine', hz(n + 12), t + .56, 1.2, env(t + .56, .01, .05, 1.2, sfxBus)); });
      var s = osc('sine', 60, t + .56, .9, env(t + .56, .005, .6, .9, sfxBus)); s.frequency.exponentialRampToValueAtTime(30, t + 1.3);
    },
    /* Achievement: two struck bells. */
    unlock: function (t) {
      [76, 83].forEach(function (n, i) { var u = t + i * .13; osc('sine', hz(n), u, 1.1, env(u, .003, .13, 1.1, sfxBus)); osc('sine', hz(n) * 2.76, u, .4, env(u, .002, .04, .4, sfxBus)); });
    },
    tick: function (t) { osc('square', 880, t, .04, env(t, .001, .07, .04, sfxBus)); },
    type: function (t) { noise(t, .025, filt('bandpass', 1900 + Math.random() * 600, 3, env(t, .001, .12, .025, sfxBus))); }
  };
  X.sfx = function (name) { if (ctx && ctx.state === 'running') SFX[name](ctx.currentTime + .005); };

  /* A low swell under the ceremony. power 0..1 */
  X.rumble = function (seconds, power) {
    if (!ctx) return;
    var t = ctx.currentTime, end = t + seconds, g = gain(0, sfxBus);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35 + .45 * power, end); g.gain.linearRampToValueAtTime(0, end + .5);
    var lp = filt('lowpass', 60, 1.5, g); lp.frequency.linearRampToValueAtTime(130 + 160 * power, end);
    noise(t, seconds + .5, gain(1.6, lp));
    [32, 32.7, 48].slice(0, power > .4 ? 3 : 2).forEach(function (f) { var o = osc('sawtooth', f, t, seconds + .5, gain(.5, lp)); o.frequency.linearRampToValueAtTime(f * 1.5, end); });
  };
  /* The rank letter landing. */
  X.slam = function (power) {
    if (!ctx) return;
    var t = ctx.currentTime, long = 1.2 + power * 3, wet = gain(1, sfxBus), cv = ctx.createConvolver();
    cv.buffer = verb.buffer; var send = gain(.3 + power * .5, cv); cv.connect(gain(.6, sfxBus));
    var o = osc('sine', 120, t, long, env(t, .004, .7 + .3 * power, long, wet)); o.frequency.exponentialRampToValueAtTime(28, t + .5);
    noise(t, .5, filt('lowpass', 1400, .6, env(t, .002, .5, .5, send)));
    [1, 1.5, 2.02, 2.74, 3.76].slice(0, 2 + Math.round(power * 3)).forEach(function (m) { osc('triangle', 82 * m, t, long, env(t, .005, .13 / m + .03, long, send)); });
    setTimeout(function () { cv.disconnect(); }, (long + 3) * 1000);
  };
  X.heart = function () { if (!ctx) return; var t = ctx.currentTime; kick(t, sfxBus, .6); kick(t + .22, sfxBus, .4); };
})(window.ASCEND);
