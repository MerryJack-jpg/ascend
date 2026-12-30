/* Ties everything together: 3D scene, camera, controls and the game's states.
   States: menu, reveal, play, question, feedback, ceremony, pause */
(function (A) {
  'use strict';
  var U = A.ui, P = A.progress, X = A.audio, $ = U.$;
  function fatal(text) { $('fatalText').textContent = text; U.show('fatal'); }
  if (!window.THREE) return fatal('Three.js did not load. Check that js/vendor/three.min.js is there, then refresh the page.');

  THREE.ColorManagement.enabled = false;
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); }
  catch (e) { return fatal('Your browser could not start 3D graphics (WebGL). Try turning on hardware acceleration, or use another browser.'); }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x050203);

  var small = Math.min(screen.width, screen.height) < 700 || (navigator.hardwareConcurrency || 8) <= 3;
  var quality = small ? .55 : 1;
  var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .5, 400);
  var pool = new A.Pool(small ? 2200 : 4200), snake = new A.Snake(small ? .7 : 1), orbs = new A.Orbs(A.ORB_COUNT, pool);
  scene.add(snake.group, orbs.group, pool.mesh);

  var state = 'menu', world = null, dim = 1, dimTo = 1, dimRate = 1, time = 0, clock = performance.now();
  var target = null, question = null, seconds = 20, deadline = 0, lastTick = 0, grace = 0, revealT = 0, saveT = 0, exTo = 0, exRate = 3;
  var awardsLater = [], shakeAmp = 0, shakeT = 0, shakeLen = 1, cam = new THREE.Vector3(0, 6, 24), look = new THREE.Vector3(), hinted = false;

  function setWorld(i) {
    if (world && world.index === i) return;
    if (world) { scene.remove(world.group); world.dispose(); }
    world = A.buildWorld(i, quality); scene.add(world.group); world.dim(dim);
    orbs.palette(A.WORLDS[i].orb);
  }
  function level() { var s = P.settings; return s.detail === 'high' ? 0 : s.detail === 'low' ? A.DETAIL.length - 1 : s.level; }
  /* Auto detail: if most frames in the last second were slow, draw a little less.
     It only ever steps down, so the picture doesn't flicker between levels. */
  var times = [], slowRuns = 0;
  function watch(ms) {
    if (P.settings.detail !== 'auto' || document.hidden || ms > 250) { times.length = 0; return; }
    times.push(ms); if (times.length < 60) return;
    var mid = times.sort(function (a, b) { return a - b; })[30]; times = [];
    slowRuns = mid > 19 ? slowRuns + 1 : 0;
    if (slowRuns < 2 || P.settings.level >= A.DETAIL.length - 1) return;
    slowRuns = 0; P.settings.level++; P.save(); resize();
  }
  function resize() {
    var w = innerWidth, h = innerHeight;
    var d = A.DETAIL[level()];
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75, d.ratio)); renderer.setSize(w, h, false);
    A.shared.uKeep.value = d.keep;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    A.shared.uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  }
  addEventListener('resize', resize); resize();

  /* ---------- flow ---------- */
  function begin() {
    if (state !== 'menu') return;
    X.unlock(); U.show('start', false);
    if (P.data.pending >= 0) return ceremony();
    enter();
  }
  /* Drop into the arena with a sweeping look at the world. */
  function enter() {
    state = 'reveal'; revealT = 0;
    setWorld(P.data.world); world.bloomT = 0;
    snake.mode = 'game'; snake.length = P.data.length; snake.shown = Math.min(snake.shown, snake.length); snake.scaleTo = A.snakeScale(P.data.rank);
    snake.place(0, 4, -Math.PI / 2); pool.clear(); orbs.scatter(snake.pos); orbs.group.visible = true;
    dimTo = 0; dimRate = .9; X.music(P.data.world); X.muffle(false); U.hud(); U.show('hud');
    U.toast(A.WORLDS[P.data.world].name, 3000);
  }
  function menu() {
    state = 'menu'; P.save();
    ['pause', 'hud', 'hint', 'toast'].forEach(function (id) { U.show(id, false); });
    snake.mode = 'coil'; snake.length = 44; snake.scaleTo = 1.12; orbs.group.visible = false; pool.clear();
    dimTo = 1; dimRate = 3; X.muffle(false); X.music(P.data.world); U.start();
  }
  function pause() { if (state !== 'play' && state !== 'reveal') return; state = 'pause'; X.muffle(true); U.show('pause'); $('resumeBtn').focus(); P.save(); }
  function resume() { if (state !== 'pause') return; state = 'play'; grace = Math.max(grace, .4); X.muffle(false); U.show('pause', false); $('resumeBtn').blur(); }

  function ask(orb) {
    question = A.data.pick();
    if (!question) { grace = 5; return U.toast('No usable questions found. Check Settings.', 4500); }
    state = 'question'; target = orb; seconds = A.timeFor(question); deadline = performance.now() + seconds * 1000; lastTick = 6;
    X.muffle(true); X.sfx('open'); U.show('hint', false);
    U.question(question, answer);
  }
  function answer(given) {
    if (state !== 'question') return;
    state = 'feedback';
    var ok = given !== null && A.data.matches(given, question.answer);
    if (question.type === 'multiple_choice') ok = given === question.answer[0];
    var left = Math.max(0, (deadline - performance.now()) / 1000), res = P.answer(ok, question.track);
    var won = A.achievements.check({ correct: ok, seconds: seconds - left, left: left, rankUp: res.rankUp });
    if (res.rankUp) awardsLater = awardsLater.concat(won); else U.award(won);        // the ceremony comes first
    X.sfx(ok ? 'right' : 'wrong'); if (!ok) U.flash();
    U.result(question, given, res, function () { settle(res); });
  }
  /* Runs when the question window closes. */
  function settle(res) {
    if (state !== 'feedback') return;
    U.show('question', false); X.muffle(false); grace = 1; state = 'play';
    var orb = target, S = snake.scale; target = null;
    if (res.correct) {
      orb.state = 'eaten'; orb.t = 0; X.sfx('devour'); shake(.35, .35);
      setTimeout(function () {
        pool.burst(snake.head.p, small ? 140 : 260, 15 * S, A.EMBERS.concat(orbs.rgb), .42 * S, 1, 3);
        orbs.respawn(orb, snake.pos);
      }, 200);
      snake.length = P.data.length; if (!res.rankUp) U.hud();
      if (res.rankUp) { state = 'ceremony'; X.sfx('rankup'); setTimeout(ceremony, 750); }
      return;
    }
    var from = snake.length, spots = [];
    for (var s = from; s > from - res.lost; s -= .12) spots.push(snake.at(s));
    spots.forEach(function (p) { pool.burst(p, small ? 9 : 16, 10 * S, A.EMBERS, .4 * S, 1.6, 5); });
    X.sfx('shatter'); shake(.6, .5); orbs.escape(orb, snake.pos);
    snake.length = snake.shown = Math.max(0, from - res.lost);
    if (res.starved) {
      X.sfx('death');
      U.toast(res.xpLost ? 'Only the head is left. You lost all XP in rank ' + A.RANKS[P.data.rank] + '.' : 'Only the head is left.', 4200);
      grace = 2.6;
      setTimeout(function () { if (snake.mode === 'game') { snake.length = P.data.length; U.hud(); } }, 1700);     // it re-forms
    }
    U.hud(); if (res.starved) $('hudLen').textContent = 0;
  }

  function ceremony() {
    var rank = P.data.pending;
    state = 'ceremony'; ['hud', 'hint', 'toast'].forEach(function (id) { U.show(id, false); });
    A.ceremony(rank, stage).then(function () {
      P.data.pending = -1; P.save(); enter(); U.award(awardsLater); awardsLater = [];
    });
  }
  /* What the ceremony may do to the 3D scene. */
  var stage = {
    darken: function (rate) { dimTo = 1; dimRate = rate; },
    focus: function () { snake.mode = 'coil'; snake.coilT = 0; orbs.group.visible = false; pool.clear(); snake.length = Math.max(24, P.data.length); },
    shake: shake,
    explode: function (power) { exTo = power; exRate = 5; pool.burst(new THREE.Vector3(), small ? 200 : 420, 16 + power * 10, A.EMBERS, .5, 1.6, 0); },
    reform: function (rank) { exTo = 0; exRate = 2.2; snake.scaleTo = A.snakeScale(rank) * 1.05; },
    gold: function (n) { pool.burst(new THREE.Vector3(0, 5, 0), n, 18, ['#f2c14e', '#fff1b8', '#a86a12'].map(A.rgb), .4, 1.8, 6); }
  };
  function shake(amp, seconds) { if (!P.settings.shake) return; shakeAmp = amp; shakeT = shakeLen = seconds; }

  A.game = {
    begin: begin, pause: pause, resume: resume, menu: menu,
    detail: function (d) { P.settings.detail = d; if (d === 'auto') P.settings.level = 0; P.save(); resize(); },
    travel: function (i) {
      P.data.world = i; P.save();
      if (state === 'menu') { X.music(i); return; }
      if (state === 'pause') { setWorld(i); world.bloomT = 9; X.music(i); X.muffle(true); }
    },
    reset: function () { P.reset(); U.show('settings', false); menu(); U.toast('Progress erased.'); },
    /* Renders a world once and copies the picture for the Trophy Room. */
    thumbnail: function (i) {
      var w = A.buildWorld(i, .5), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(60, 16 / 9, .5, 400), cv = document.createElement('canvas');
      cv.width = 384; cv.height = 216; s.add(w.group); c.position.set(0, 24, 42); c.lookAt(0, 0, -12);
      if (i === 6) { c.position.set(0, 78, 26); c.lookAt(0, -10, 2); }
      renderer.render(s, c); cv.getContext('2d').drawImage(renderer.domElement, 0, 0, 384, 216); w.dispose(); return cv;
    },
    debug: { finish: function () { var g = renderer.getContext(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); }, watch: watch, snake: snake, orbs: orbs, get state() { return state; }, get world() { return world; }, get question() { return question; }, expire: function () { deadline = 0; }, step: function (dt) { frame(clock + dt * 1000, true); } }
  };

  /* ---------- controls ---------- */
  var KEYS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }, held = {};
  function steer(x, y) { if (x || y) { if (state === 'reveal' && revealT > .1) revealT = Math.max(revealT, .85); snake.want = Math.atan2(y, x); hinted = true; U.show('hint', false); } }
  function steerKeys() { var x = 0, y = 0; Object.keys(held).forEach(function (k) { x += KEYS[k][0]; y += KEYS[k][1]; }); steer(Math.sign(x), Math.sign(y)); }
  addEventListener('keydown', function (e) {
    X.unlock();
    var over = U.overlay();
    if (e.key === 'Escape') {
      if (over) U.close(over); else if (state === 'pause') resume(); else pause();
      return;
    }
    if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return U.toggleMute();
    if (over || e.ctrlKey || e.metaKey || e.altKey) return;
    if (state === 'question' && question.type === 'multiple_choice' && /^[1-9]$/.test(e.key) && !e.repeat) return U.pickChoice(+e.key - 1);
    if ((state === 'play' || state === 'reveal') && KEYS[e.code]) { e.preventDefault(); held[e.code] = 1; steerKeys(); }
    else if (state === 'play' && e.code === 'KeyP') pause();
  });
  addEventListener('keyup', function (e) { if (held[e.code]) { delete held[e.code]; if (state === 'play') steerKeys(); } });
  addEventListener('blur', function () { held = {}; });
  // Swipe, or hold and drag like a joystick.
  var touch = null, view = $('view');
  addEventListener('pointerdown', function () { X.unlock(); }, true);
  addEventListener('pointerup', function () { X.unlock(); }, true);
  view.addEventListener('pointerdown', function (e) { touch = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  addEventListener('pointermove', function (e) {
    if (!touch || touch.id !== e.pointerId || (state !== 'play' && state !== 'reveal')) return;
    var dx = e.clientX - touch.x, dy = e.clientY - touch.y, d = Math.hypot(dx, dy);
    if (d < 14) return; steer(dx, dy);
    if (d > 46) { touch.x = e.clientX - dx / d * 46; touch.y = e.clientY - dy / d * 46; }
  });
  ['pointerup', 'pointercancel'].forEach(function (n) { addEventListener(n, function (e) { if (touch && touch.id === e.pointerId) touch = null; }); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { pause(); P.save(); if (X.ctx) X.ctx.suspend(); } else if (X.ctx) X.ctx.resume(); });
  addEventListener('pagehide', function () { P.save(); });

  /* ---------- the loop ---------- */
  var camGoal = new THREE.Vector3(), lookGoal = new THREE.Vector3();
  function frame(now, manual) {
    if (!manual) { requestAnimationFrame(frame); if (state === 'play') watch(now - clock); }
    var dt = Math.min(.05, Math.max(0, (now - clock) / 1000)); clock = now;
    var paused = state === 'pause';
    if (!paused) { time += dt; A.shared.uTime.value = time; }

    if (dim !== dimTo) {
      dim += Math.sign(dimTo - dim) * Math.min(Math.abs(dimTo - dim), dt * dimRate);
      if (world) world.dim(dim);
    }
    if (world && !paused) { world.bloomT += dt; world.bloom(Math.min(1, world.bloomT / 5)); }

    var near = null;
    if (state === 'play') {
      snake.advance(dt, A.SPEED * (1 + (snake.scale - 1) * .5));
      grace -= dt;
      var n = orbs.nearest(snake.pos), reach = 1.7 + snake.scale * 1.1; near = n.dist < 11 ? n.orb : null;
      var want = Math.max(0, Math.min(1, (13 - n.dist) / 9));
      snake.pulse += (want - snake.pulse) * Math.min(1, dt * 6); snake.jaw += (Math.max(0, (9 - n.dist) / 7) - snake.jaw) * Math.min(1, dt * 8);
      if (grace <= 0 && n.dist < reach) ask(n.orb);
    } else if (state === 'question') {
      var left = Math.max(0, (deadline - performance.now()) / 1000); U.timer(left / seconds, left);
      if (left <= 5 && Math.ceil(left) < lastTick && left > 0) { lastTick = Math.ceil(left); X.sfx('tick'); }
      if (left <= 0) answer(null);
    } else if (state === 'reveal') {
      revealT += dt / (world.index === 6 ? 8.5 : 3.4); if (revealT >= 1) { state = 'play'; grace = .6; if (!hinted) { $('hint').textContent = matchMedia('(pointer: coarse)').matches ? 'Swipe or drag to steer. Hunt the orbs.' : 'Steer with the arrow keys or WASD. Hunt the orbs.'; U.show('hint'); } }
    }
    if (state === 'menu' || state === 'ceremony') { snake.coilT += dt * (state === 'menu' ? 4.2 : 6.5); snake.pulse = .5; snake.jaw = .25 + .25 * Math.sin(time * .9); }
    if (state === 'play' || state === 'question' || state === 'feedback') {
      P.data.stats.time += dt; saveT += dt; if (saveT > 5) { saveT = 0; P.save(); }
    }
    snake.explode += (exTo - snake.explode) * Math.min(1, dt * exRate); if (exTo === 0 && snake.explode < .004) snake.explode = 0;
    if (!paused) {
      var calm = state === 'question' ? .25 : 1;       // the scene slows while you think
      snake.update(dt * calm); if (state !== 'feedback') snake.sparks(pool, dt * calm);
      if (orbs.group.visible) orbs.update(dt, time, snake.head.p, near || target);
      pool.update(dt);
    }

    // Camera
    var S = snake.scale, tall = Math.max(1, 1.25 / camera.aspect), ease = 1 - Math.exp(-dt * 4.5);
    if (snake.mode === 'coil') {
      var a = time * .12, D = (state === 'menu' ? 17.5 : 23) * Math.min(2.2, Math.max(1, 1.15 / camera.aspect));
      camGoal.set(Math.sin(a) * D * .5, 9 + Math.sin(time * .2) * 2, D); lookGoal.set(0, state === 'menu' ? -.3 : 0, 0);
    } else {
      var h = (11 + 5 * S) * Math.sqrt(tall);
      lookGoal.set(snake.pos.x, 0, snake.pos.z - h * .55); camGoal.set(snake.pos.x, h, snake.pos.z + h * 1.2);
      if (state === 'reveal') {
        var k = world.index === 6 ? Math.min(1, (1 - revealT) / .3) : 1 - revealT, e = k * k * (3 - 2 * k); if (world.index === 6) { camGoal.y += 78 * e; camGoal.z += 26 * e; } else { camGoal.y += 34 * e; camGoal.z += 30 * e; lookGoal.y += 6 * e; lookGoal.z -= 14 * e; } ease = revealT < .03 ? 1 : ease * 1.6;
      }
    }
    cam.lerp(camGoal, Math.min(1, ease)); look.lerp(lookGoal, Math.min(1, ease)); camera.position.copy(cam);
    if (shakeT > 0 && !paused) { shakeT -= dt; var q = shakeAmp * Math.max(0, shakeT / shakeLen); camera.position.x += (Math.random() - .5) * q; camera.position.y += (Math.random() - .5) * q; }
    camera.lookAt(look);
    renderer.render(scene, camera);
  }

  P.load(); resize(); U.init(A.game);
  A.achievements.check();                               // counts progress made before achievements existed
  A.lock.bind(); A.cloud.init();
  A.data.load().then(function () { snake.shown = 44; requestAnimationFrame(function (t) { clock = t; frame(t); }); return A.lock.gate(); }).then(menu);
})(window.ASCEND);
