/* The snake: a black particle core, a blood red shell and a soft red haze,
   all wrapped around a "spine" that follows the head. */
(function (A) {
  'use strict';
  var SEG = 1.05, STEP = .25, HIST = .1, HN = 4096;
  var RED = A.rgb('#b3001b'), HOT = A.rgb('#ff2338'), DARK = A.rgb('#4a0009'), BLACK = [.018, 0, .008], WHITE = A.OFFWHITE;
  function R(a, b) { return a + Math.random() * (b - a); }

  /* Closed knot the snake slides along on the menu and in ceremonies. */
  var knot = (function () {
    var n = 1600, raw = [], out = [], i, len = [0], total;
    for (i = 0; i <= n; i++) {
      var u = i / n * Math.PI * 2, r = 6 + 2.9 * Math.cos(3 * u);
      raw.push([r * Math.cos(2 * u) * 1.25, 3.6 * Math.sin(3 * u), r * Math.sin(2 * u)]);
      if (i) { var a = raw[i], b = raw[i - 1]; len.push(len[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); }
    }
    total = len[n]; var k = 0, m = 1200;
    for (i = 0; i < m; i++) {
      var d = i / m * total; while (len[k + 1] < d) k++;
      var f = (d - len[k]) / (len[k + 1] - len[k]);
      out.push([0, 1, 2].map(function (c) { return raw[k][c] + (raw[k + 1][c] - raw[k][c]) * f; }));
    }
    return { pts: out, length: total };
  })();

  function Snake(quality) {
    this.group = new THREE.Group();
    this.length = this.shown = A.START_LENGTH;
    this.scale = this.scaleTo = 1;
    this.pulse = this.jaw = this.explode = 0;
    this.mode = 'coil'; this.coilT = 0; this.time = 0;
    this.pos = new THREE.Vector3(); this.angle = -Math.PI / 2; this.want = this.angle;
    this.hist = new Float32Array(HN * 3); this.hi = 0; this.rem = 0;
    var maxS = Math.ceil(A.MAX_LENGTH * SEG / STEP) + 8;
    this.sp = new Float32Array(maxS * 3); this.sn = new Float32Array(maxS * 3); this.sb = new Float32Array(maxS * 3); this.maxS = maxS;
    this.head = { p: new THREE.Vector3(), f: new THREE.Vector3(1, 0, 0), u: new THREE.Vector3(0, 1, 0), s: new THREE.Vector3(0, 0, 1) };
    var q = quality;
    this.layers = [
      this.layer('glow', 1, Math.round(9 * q), 60, true),
      this.layer('core', 0, Math.round(70 * q), Math.round(620 * q), false),
      this.layer('shell', 2, Math.round(64 * q), Math.round(430 * q), true)
    ];
    this.place(0, 0, -Math.PI / 2);
  }
  A.Snake = Snake;

  Snake.prototype.layer = function (kind, order, perSeg, headN, soft) {
    var extra = kind === 'core' ? 0 : kind === 'shell' ? 90 : 0;      // eyes and fangs
    var n = headN + extra + perSeg * A.MAX_LENGTH, i, L = { kind: kind, headN: headN + extra, perSeg: perSeg, n: n };
    var col = new Float32Array(n * 3), size = new Float32Array(n), seed = new Float32Array(n), near = new Float32Array(n);
    L.pos = new Float32Array(n * 3); L.a = new Float32Array(n * 4); L.dir = new Float32Array(n * 3);
    for (i = 0; i < n; i++) {
      var c, sz, j = i * 3, k = i * 4;
      if (i < headN) {
        // Head: x forward, y up, z sideways. Fourth value: 1 upper jaw, -1 lower jaw.
        var u = R(-1, 1), t = R(0, 6.283), v = Math.sqrt(1 - u * u), r = kind === 'core' ? Math.cbrt(Math.random()) * .95 : kind === 'shell' ? R(.98, 1.12) : R(.8, 1.25);
        var x = u * r, y = v * Math.sin(t) * r, z = v * Math.cos(t) * r, w = x > 0 ? 1 - .42 * x * x : 1;
        L.a[k] = x * 1.55 + .35; L.a[k + 1] = y * (y > 0 ? .62 : .46) * (x > 0 ? 1 - .3 * x : 1); L.a[k + 2] = z * 1.0 * w; L.a[k + 3] = y > 0 ? 1 : -1;
        near[i] = 1;
        c = kind === 'core' ? BLACK : Math.random() < .2 ? HOT : Math.random() < .3 ? DARK : RED;
        sz = kind === 'core' ? R(.3, .46) : kind === 'shell' ? R(.06, .15) : R(1.5, 2.5);
      } else if (i < L.headN) {
        var e = i - headN, side = e % 2 ? 1 : -1;
        if (e < 50) {        // slanted eyes
          var s = R(-1, 1); L.a[k] = 1.02 + s * .3; L.a[k + 1] = .5 - s * .11 + R(-.03, .03); L.a[k + 2] = side * (.56 - s * .15);
          L.a[k + 3] = 1; c = Math.abs(s) < .45 ? [1, .95, .88] : HOT; sz = R(.13, .22);
        } else {             // fangs
          var h = Math.random(); L.a[k] = 1.55 + R(-.03, .03); L.a[k + 1] = .06 - h * .42; L.a[k + 2] = side * .3 * (1 - h * .1); L.a[k + 3] = 1;
          c = WHITE; sz = .13 * (1 - h * .5);
        }
        near[i] = 0;
      } else {
        var seg = Math.floor((i - L.headN) / perSeg), ang = R(0, 6.283);
        var rad = kind === 'core' ? Math.sqrt(Math.random()) * .9 : kind === 'shell' ? R(.96, 1.16) : R(.5, 1.3);
        L.a[k] = (seg + Math.random()) * SEG; L.a[k + 1] = Math.cos(ang) * rad; L.a[k + 2] = Math.sin(ang) * rad;
        near[i] = Math.exp(-seg / 2.5) * .8;
        c = kind === 'core' ? BLACK : Math.random() < .22 ? HOT : Math.random() < .35 ? DARK : RED;
        sz = kind === 'core' ? R(.26, .42) : kind === 'shell' ? R(.07, .17) : R(1.4, 2.4);
      }
      col.set(c, j); size[i] = sz; seed[i] = Math.random();
      var du = R(-1, 1), da = R(0, 6.283), dv = Math.sqrt(1 - du * du), dl = R(3, 20);
      L.dir[j] = dv * Math.cos(da) * dl; L.dir[j + 1] = du * dl * .8; L.dir[j + 2] = dv * Math.sin(da) * dl;
    }
    var g = L.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(L.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1)); g.setAttribute('aNear', new THREE.BufferAttribute(near, 1));
    L.mat = new THREE.ShaderMaterial({
      uniforms: { uPx: A.shared.uPx, uTime: A.shared.uTime, uOpacity: { value: kind === 'glow' ? .15 : 1 }, uSoft: { value: kind === 'glow' ? 1 : kind === 'core' ? 2 : 0 },
        uScale: { value: 1 }, uPulse: { value: 0 }, uFlick: { value: kind === 'core' ? 0 : 1 } },
      vertexShader: [
        'attribute vec3 aColor; attribute float aSize,aSeed,aNear; uniform float uPx,uTime,uScale,uPulse,uFlick; varying vec3 vC; varying float vA;',
        'void main(){',
        '  float f = .5 + .5*sin(uTime*(5.+aSeed*13.) + aSeed*90.); f *= .6 + .4*sin(uTime*2.3 + position.x*.8 + position.z*.8);',
        '  float p = uPulse * aNear;',
        '  vC = aColor * mix(1., .65 + .85*f, uFlick);',
        '  vC = mix(vC, vec3(1.,.06,.1), p * (uFlick > .5 ? .85 : .5));',
        '  vA = 1.;',
        '  vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m;',
        '  gl_PointSize = min(220., aSize * uScale * (1. + uFlick*.45*f + p*.45) * uPx / -m.z);',
        '}'].join('\n'),
      fragmentShader: A.FRAG, transparent: true, depthWrite: kind === 'core'
    });
    L.mesh = new THREE.Points(g, L.mat); L.mesh.frustumCulled = false; L.mesh.renderOrder = 10 + order;
    this.group.add(L.mesh);
    return L;
  };

  /* Put the snake down in a straight line behind a point. */
  Snake.prototype.place = function (x, z, angle) {
    this.pos.set(x, 0, z); this.angle = this.want = angle; this.rem = 0;
    for (var i = 0; i < HN; i++) {
      var j = ((this.hi - i + HN) % HN) * 3;
      this.hist[j] = x - Math.cos(angle) * i * HIST; this.hist[j + 1] = 0; this.hist[j + 2] = z - Math.sin(angle) * i * HIST;
    }
  };
  /* Move forward, turning towards this.want and staying inside the arena. */
  Snake.prototype.advance = function (dt, speed) {
    var limit = A.ARENA_RADIUS, r = Math.hypot(this.pos.x, this.pos.z), want = this.want;
    if (r > limit - 5) {                       // near the edge: bend back inwards
      var out = Math.atan2(this.pos.z, this.pos.x), d0 = wrap(want - out), k = Math.min(1, (r - limit + 5) / 5);
      var min = Math.PI / 2 * (.6 + .75 * k);
      if (Math.abs(d0) < min) want = out + (wrap(this.angle - out) < 0 ? -min : min);
    }
    var d = wrap(want - this.angle), max = A.TURN * dt;
    this.angle += Math.max(-max, Math.min(max, d));
    var dx = Math.cos(this.angle), dz = Math.sin(this.angle), move = speed * dt;
    while (move > 0) {
      var part = Math.min(move, HIST - this.rem); move -= part; this.rem += part;
      this.pos.x += dx * part; this.pos.z += dz * part;
      r = Math.hypot(this.pos.x, this.pos.z);
      if (r > limit) { this.pos.x *= limit / r; this.pos.z *= limit / r; }
      if (this.rem >= HIST - 1e-6) {
        this.rem = 0; this.hi = (this.hi + 1) % HN;
        this.hist[this.hi * 3] = this.pos.x; this.hist[this.hi * 3 + 1] = 0; this.hist[this.hi * 3 + 2] = this.pos.z;
      }
    }
  };
  function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  A.wrapAngle = wrap;

  Snake.prototype.spine = function (d, out) {
    var f, a, b, i;
    if (this.mode === 'coil') {
      f = (((this.coilT - d) / knot.length) % 1 + 1) % 1 * knot.pts.length; i = Math.floor(f); f -= i;
      a = knot.pts[i % knot.pts.length]; b = knot.pts[(i + 1) % knot.pts.length];
      out[0] = a[0] + (b[0] - a[0]) * f; out[1] = a[1] + (b[1] - a[1]) * f; out[2] = a[2] + (b[2] - a[2]) * f; return;
    }
    if (d <= this.rem) { a = this.pos; f = this.rem > 0 ? d / this.rem : 0; var h = this.hi * 3;
      out[0] = a.x + (this.hist[h] - a.x) * f; out[1] = 0; out[2] = a.z + (this.hist[h + 2] - a.z) * f; return; }
    f = (d - this.rem) / HIST; i = Math.min(HN - 2, Math.floor(f)); f -= i;
    a = ((this.hi - i + HN) % HN) * 3; b = ((this.hi - i - 1 + HN) % HN) * 3;
    out[0] = this.hist[a] + (this.hist[b] - this.hist[a]) * f; out[1] = 0; out[2] = this.hist[a + 2] + (this.hist[b + 2] - this.hist[a + 2]) * f;
  };

  /* World position a given number of segments behind the head. */
  Snake.prototype.at = function (seg) {
    var i = Math.max(0, Math.min(this.count - 1, Math.round(seg * SEG / STEP))) * 3;
    return new THREE.Vector3(this.sp[i], this.sp[i + 1], this.sp[i + 2]);
  };

  var tmp = [0, 0, 0];
  Snake.prototype.update = function (dt) {
    this.time += dt;
    var t = this.time, S = this.scale += (this.scaleTo - this.scale) * Math.min(1, dt * 3);
    this.shown += (this.length - this.shown) * Math.min(1, dt * 5);
    if (Math.abs(this.shown - this.length) < .01) this.shown = this.length;
    var L = this.shown * SEG, n = this.count = Math.min(this.maxS, Math.ceil(L / STEP) + 5), i, j;
    var sp = this.sp, sn = this.sn, sb = this.sb, game = this.mode === 'game';
    for (i = 0; i < n; i++) { this.spine(i * STEP * S, tmp); sp[i * 3] = tmp[0]; sp[i * 3 + 1] = tmp[1]; sp[i * 3 + 2] = tmp[2]; }
    // Carry a sideways vector along the spine so the body never twists.
    var nx = 0, ny = 1, nz = 0;
    for (i = 0; i < n; i++) {
      j = i * 3; var a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3;
      var tx = sp[a] - sp[b], ty = sp[a + 1] - sp[b + 1], tz = sp[a + 2] - sp[b + 2], m = Math.hypot(tx, ty, tz) || 1; tx /= m; ty /= m; tz /= m;
      var dot = nx * tx + ny * ty + nz * tz; nx -= tx * dot; ny -= ty * dot; nz -= tz * dot; m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
      sn[j] = nx; sn[j + 1] = ny; sn[j + 2] = nz;
      sb[j] = ty * nz - tz * ny; sb[j + 1] = tz * nx - tx * nz; sb[j + 2] = tx * ny - ty * nx;
      if (i === 0) this.head.f.set(tx, ty, tz);
    }
    if (game) for (i = 0; i < n; i++) {        // slither
      j = i * 3; var amp = Math.min(1, i / 14) * .42 * S, w = Math.sin(i * STEP * 1.15 - t * 7) * amp;
      sp[j] += sb[j] * w; sp[j + 2] += sb[j + 2] * w; sp[j + 1] += .55 * S + Math.sin(i * STEP * .6 - t * 3) * .18 * S;
    }
    var H = this.head; H.p.set(sp[0], sp[1], sp[2]); H.u.set(sn[0], sn[1], sn[2]); H.s.set(sb[0], sb[1], sb[2]);

    var beat = .5 + .5 * Math.sin(t * (6 + this.pulse * 7));
    var pulse = this.pulse * (.35 + .65 * beat), open = this.jaw * (.75 + .25 * Math.sin(t * 9)) + .06;
    var ex = this.explode, breathe = 1 + .05 * Math.sin(t * 2.6);
    for (var q = 0; q < this.layers.length; q++) {
      var Y = this.layers[q], P = Y.pos, D = Y.a, E = Y.dir, end = Math.min(Y.n, Y.headN + Math.ceil(this.shown) * Y.perSeg), k;
      var hs = S * .98 * (1 + pulse * .1), co = Math.cos(open * .55), si = Math.sin(open * .55);
      for (i = 0, j = 0, k = 0; i < end; i++, j += 3, k += 4) {
        if (i < Y.headN) {
          var x = D[k], y = D[k + 1], z = D[k + 2];
          if (x > -.1) { var hx = x + .1, sgn = D[k + 3]; x = hx * co - y * sgn * si - .1; y = y * co + hx * si * sgn; }
          x *= hs; y *= hs; z *= hs;
          P[j] = H.p.x + H.f.x * x + H.u.x * y + H.s.x * z; P[j + 1] = H.p.y + H.f.y * x + H.u.y * y + H.s.y * z; P[j + 2] = H.p.z + H.f.z * x + H.u.z * y + H.s.z * z;
        } else {
          var s = D[k]; if (s > L) { P[j + 1] = -9999; P[j] = P[j + 2] = 0; continue; }
          var left = L - s, r = .84 * S * breathe * Math.min(1, .16 + left / 5.5) * (s < 1.6 ? .78 + .14 * s : 1);
          var fi = s / STEP, i0 = fi | 0, fr = fi - i0, g = i0 * 3, g2 = Math.min(n - 1, i0 + 1) * 3, c1 = D[k + 1] * r, c2 = D[k + 2] * r;
          P[j] = sp[g] + (sp[g2] - sp[g]) * fr + sn[g] * c1 + sb[g] * c2;
          P[j + 1] = sp[g + 1] + (sp[g2 + 1] - sp[g + 1]) * fr + sn[g + 1] * c1 + sb[g + 1] * c2;
          P[j + 2] = sp[g + 2] + (sp[g2 + 2] - sp[g + 2]) * fr + sn[g + 2] * c1 + sb[g + 2] * c2;
        }
        if (ex > 0) { P[j] += E[j] * ex; P[j + 1] += E[j + 1] * ex; P[j + 2] += E[j + 2] * ex; }
      }
      Y.geo.setDrawRange(0, end); var at = Y.geo.attributes.position; if (at.clearUpdateRanges) { at.clearUpdateRanges(); at.addUpdateRange(0, end * 3); } at.needsUpdate = true;
      Y.mat.uniforms.uScale.value = S; Y.mat.uniforms.uPulse.value = pulse;
    }
  };

  /* Off-white sparks from the tail, red embers from the body. */
  Snake.prototype.sparks = function (pool, dt) {
    if (this.explode > .02) return;
    this.sparkT = (this.sparkT || 0) + dt * 46;
    while (this.sparkT > 1) {
      this.sparkT--;
      var tail = Math.random() < .65, p = this.at(tail ? this.shown : Math.random() * this.shown), S = this.scale;
      pool.add(p.x + R(-.25, .25) * S, p.y + R(-.2, .3) * S, p.z + R(-.25, .25) * S, R(-1, 1), R(.2, 1.9), R(-1, 1),
        tail ? WHITE : A.EMBERS[(Math.random() * 4) | 0], (tail ? R(.2, .36) : R(.1, .2)) * S, R(.5, 1.4), .8, 0);
    }
  };
})(window.ASCEND);
