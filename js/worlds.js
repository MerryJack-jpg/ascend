/* The seven arenas. Each builder returns point clouds made from maths alone. */
(function (A) {
  'use strict';
  var TAU = Math.PI * 2;
  function R(a, b) { return a + Math.random() * (b - a); }
  function pick(list) { return list[(Math.random() * list.length) | 0]; }
  function cols(s) { return s.split(' ').map(A.rgb); }
  function disc(r0, r1) { var r = Math.sqrt(R(r0 * r0, r1 * r1)), a = R(0, TAU); return [r * Math.cos(a), r * Math.sin(a)]; }

  // How a cloud moves: 0 twinkle, 1 waves, 2 falling, 3 spiral, 4 bloom, 5 rising
  var VERT = [
    'attribute vec3 aColor, aTo; attribute float aSize, aSeed; uniform float uPx,uTime,uDim,uBloom,uKeep; uniform int uMode; varying vec3 vC; varying float vA;',
    'void main(){',
    '  if (aSeed > uKeep) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vC = vec3(0.); vA = 0.; return; }',
    '  vec3 p = position; float tw = .5 + .5*sin(uTime*(1.+aSeed*3.) + aSeed*80.); float size = aSize, heat = 0.; vA = 1.;',
    '  if (uMode == 1) { float h = sin(p.x*.16+uTime*1.1)*.9 + sin(p.z*.21-uTime*.8)*.8 + sin((p.x+p.z)*.4+uTime*1.7)*.25; p.y += h; vA = .75 + .25*tw; size *= 1. + max(0.,h)*.35; }',
    '  else if (uMode == 2) { p.y = mod(p.y - uTime*(1.6+aSeed*2.4), 34.) - 2.; p.x += sin(uTime*.7+aSeed*40.)*1.6; p.z += cos(uTime*.5+aSeed*70.)*1.4; }',
    '  else if (uMode == 3) { float r = length(p.xz), a = uTime*1.1/(4.+r*.22); p.xz = mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz; vA = .7+.3*tw; }',
    '  else if (uMode == 4) {',
    '    float o = smoothstep(0.,.3,uBloom), c = smoothstep(.3+aSeed*.25,.75+aSeed*.25,uBloom);',
    '    vec3 mid = p * o; float sw = (1.-c)*2.5; vec3 to = aTo; to.xz = mat2(cos(sw),-sin(sw),sin(sw),cos(sw))*to.xz;',
    '    p = mix(mid, to, c); p *= 1. + .012*sin(uTime*.9 + length(aTo.xz)*.12)*c; size *= mix(1.3, 1., c); vA = .85 + .15*tw; heat = (1.-c)*(1.-.45*o); }',
    '  else if (uMode == 5) { p.y = mod(p.y + uTime*(.7+aSeed*1.8), 26.) - 1.; vA = smoothstep(26.,16.,p.y)*(.5+.5*tw); }',
    '  else { size *= .75 + .5*tw; }',
    '  vC = mix(aColor, mix(vec3(.45,.85,1.), vec3(1.), aSeed), heat) * (1. - uDim);',
    '  vec4 m = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*m;',
    '  gl_PointSize = min(64., max(1.5, size*uPx*(1.6 - .6*uKeep)/-m.z));',
    '}'].join('\n');

  function Builder(quality) { this.q = quality; this.group = new THREE.Group(); this.mats = []; }
  /* fn(i, n) returns [x, y, z, color, size, (tx, ty, tz)] */
  Builder.prototype.cloud = function (n, mode, fn) {
    n = Math.round(n * this.q);
    var pos = new Float32Array(n * 3), to = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), seed = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var p = fn(i, n), j = i * 3;
      pos[j] = p[0]; pos[j + 1] = p[1]; pos[j + 2] = p[2]; col.set(p[3], j); size[i] = p[4]; seed[i] = Math.random();
      if (mode === 4) { to[j] = p[5]; to[j + 1] = p[6]; to[j + 2] = p[7]; }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aTo', new THREE.BufferAttribute(to, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    var m = new THREE.ShaderMaterial({
      uniforms: { uPx: A.shared.uPx, uTime: A.shared.uTime, uKeep: A.shared.uKeep, uDim: { value: 0 }, uBloom: { value: 1 }, uMode: { value: mode }, uOpacity: { value: 1 }, uSoft: { value: 0 } },
      vertexShader: VERT, fragmentShader: A.FRAG, transparent: true, depthWrite: false
    });
    this.mats.push(m);
    var pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = this.mats.length * .1; this.group.add(pts);
  };
  Builder.prototype.floor = function (n, y, palette, size, mode) {
    this.cloud(n, mode || 0, function () { var p = disc(0, 88); return [p[0], (typeof y === 'function' ? y(p[0], p[1]) : y) + R(-.15, .15), p[1], pick(palette), size * R(.5, 1.4)]; });
  };

  var BUILD = [
    /* F: soft pastel dunes at sunrise */
    function (b) {
      var dune = function (x, z) { var r = Math.hypot(x, z); return -2.4 + Math.sin(x * .13) * Math.cos(z * .11) * .9 + Math.max(0, r - 44) * .16 * (1 + Math.sin(x * .09 + z * .07)); };
      b.floor(26000, dune, cols('#5fd6bd #b5f5df #ffffff #7fe0e8 #ffc2dd'), .5);
      b.cloud(900, 5, function () { var p = disc(0, 60); return [p[0], R(0, 26), p[1], pick(cols('#ffffff #fff3fa #ff9fcb')), R(.15, .4)]; });
      b.cloud(2600, 0, function () { var a = R(0, TAU), r = 11 * Math.sqrt(Math.random()); return [r * Math.cos(a), 13 + r * Math.sin(a), -84, pick(cols('#ffffff #ffd6ea #ff9fc6')), R(.4, 1)]; });
    },
    /* E: starfield */
    function (b) {
      b.floor(24000, function (x, z) { return -3.5 - 2 * Math.random() * Math.random() + Math.max(0, Math.hypot(x, z) - 45) * .1; }, cols('#ffffff #cfc8ff #6a5cff #5ff4ff #ff9cf0 #b3a8ff'), .42);
      b.cloud(5200, 0, function () { var u = R(-.1, 1), a = R(0, TAU), s = Math.sqrt(1 - u * u), r = R(80, 115); return [r * s * Math.cos(a), r * u, r * s * Math.sin(a), pick(cols('#ffffff #ffffff #a8f6ff #ffb8f5')), R(.3, 1.3)]; });
      // big four-point stars
      b.cloud(4200, 0, function (i) { var k = i % 26, a = k * 2.4, r = 47 + (k * 17 % 30), t = R(-1, 1), v = Math.random() < .5, w = R(-.12, .12) * (1 - Math.abs(t)) * 2, q = 2 + (k % 4);
        return [r * Math.cos(a) + (v ? w : t) * q, 3 + (k * 7 % 16) + (v ? t : w) * q, r * Math.sin(a) - 6, k % 3 ? [1, 1, 1] : A.rgb('#8ff8ff'), R(.18, .42)]; });
      b.cloud(700, 5, function () { var p = disc(0, 55); return [p[0], R(0, 26), p[1], pick(cols('#ffffff #ffb3f6 #9ff7ff')), R(.15, .4)]; });
    },
    /* D: snow forest */
    function (b) {
      b.floor(26000, function (x, z) { return -2.2 + Math.sin(x * .1 + 1) * Math.sin(z * .12) * .8 + Math.max(0, Math.hypot(x, z) - 44) * .05; }, cols('#ffffff #ffffff #a9d8f5 #8cc5ee #dff3ff'), .55);
      var trees = []; for (var i = 0; i < 120; i++) { var p = disc(45, 84); trees.push([p[0], p[1], p[1] > 25 ? R(5, 7) : R(8, 15), pick(['#0e9f8e', '#1387a8', '#19b39a', '#3b7fd1'])]); }
      b.cloud(30000, 0, function (i) {
        var t = trees[i % trees.length], h = Math.random(), tier = (h * 5) % 1, r = (1 - h) * .34 * t[2] * (1.12 - tier * .55) * Math.sqrt(R(.35, 1)), a = R(0, TAU);
        if (h < .06) { r = .3; }
        return [t[0] + r * Math.cos(a), -1.6 + h * t[2], t[1] + r * Math.sin(a), h < .06 ? A.rgb('#7a5a6a') : Math.random() < .2 + (1 - tier) * .4 ? [1, 1, 1] : A.rgb(t[3]), R(.22, .5)];
      });
      b.cloud(3200, 2, function () { var p = disc(0, 65); return [p[0], R(0, 34), p[1], [1, 1, 1], R(.16, .42)]; });
    },
    /* C: ocean of light */
    function (b) {
      b.floor(30000, -2.6, cols('#0f9fd0 #17c3d8 #5ff0e6 #ffffff #0b86c4 #a8fff0'), .55, 1);
      b.cloud(1500, 5, function () { var p = disc(0, 62); return [p[0], R(0, 26), p[1], pick(cols('#ffffff #c9fff6 #ffc4e6')), R(.18, .5)]; });
      // columns of light beyond the shore
      b.cloud(9000, 0, function (i) { var k = i % 16, a = k / 16 * TAU + .2, r = 60 + (k * 7 % 18), h = Math.random() * Math.random() * (Math.sin(a) > .3 ? 9 : 38), s = R(-1, 1) * (1.6 - h * .02);
        return [r * Math.cos(a) + s, h - 2, r * Math.sin(a) + R(-1, 1), k % 4 === 0 ? A.rgb('#ffb0dc') : pick(cols('#ffffff #d6fffa #8af5ff')), R(.2, .5)]; });
      // jellyfish
      b.cloud(5200, 1, function (i) { var k = i % 13, a = k * 2.4, r = 46 + (k * 5 % 16), u = Math.random(), t = R(0, TAU), y, q;
        if (Math.random() < .6) { q = 2.6 * Math.sin(u * Math.PI / 2); y = 2.2 * Math.cos(u * Math.PI / 2); } else { t = Math.floor(R(0, 7)) / 7 * TAU; q = 1.7 + Math.sin(u * 7) * .3; y = -u * 4.5; }
        return [r * Math.cos(a) + q * Math.cos(t), 5 + (k % 4) + y, r * Math.sin(a) + q * Math.sin(t), pick(k % 2 ? cols('#ff8fd0 #ffd0ee #ffffff') : cols('#7a8bff #c8d0ff #ffffff')), R(.18, .36)]; });
    },
    /* B: city skyline */
    function (b) {
      var street = cols('#ffffff #ff8fdc #6fe6ff'), pave = cols('#cfc9ff #a7a0ff #e6e2ff #8f9cff');
      b.cloud(20000, 0, function () { var p = disc(0, 88), g = 8, x = p[0], z = p[1];
        if (Math.random() < .45) { if (Math.random() < .5) x = Math.round(x / g) * g + R(-.12, .12); else z = Math.round(z / g) * g + R(-.12, .12); return [x, -2, z, pick(street), R(.25, .5)]; }
        return [x, -2.1, z, pick(pave), R(.3, .6)]; });
      var bl = []; for (var i = 0; i < 95; i++) { var p = disc(48, 86), s = p[1] > 14 ? R(2, 6) : R(12, 40) * (1 - Math.abs(p[0]) / 190); bl.push([Math.round(p[0] / 8) * 8 + 4, Math.round(p[1] / 8) * 8 + 4, R(2, 3.2), R(2, 3.2), s, pick(['#3d6bff', '#8a4dff', '#00b4e0', '#ff5fb8', '#4a4fe0'])]); }
      b.cloud(42000, 0, function (i) {
        var t = bl[i % bl.length], y = Math.random() * t[4], u = R(-1, 1), f = (Math.random() * 4) | 0, roof = Math.random() < .08;
        var x = f < 2 ? u : (f === 2 ? 1 : -1), z = f < 2 ? (f ? 1 : -1) : u; if (roof) { x = u; z = R(-1, 1); y = t[4]; }
        var win = !roof && (Math.floor(y * 1.1) % 2 === 0) && (Math.floor((u + 1) * 3.5) % 2 === 0);
        return [t[0] + x * t[2], y - 2, t[1] + z * t[3], win ? pick(cols('#ffffff #c8fbff #ffe0f5')) : A.rgb(t[5]), win ? R(.3, .5) : R(.24, .46)];
      });
      b.cloud(900, 5, function () { var p = disc(0, 60); return [p[0], R(0, 26), p[1], pick(cols('#ffffff #7ff0ff #ff9be2')), R(.15, .35)]; });
    },
    /* A: galaxy spiral */
    function (b) {
      b.cloud(34000, 3, function (i) {
        var r = Math.pow(Math.random(), .62) * 88, arm = (i % 4) / 4 * TAU, sp = (Math.random() + Math.random() + Math.random() - 1.5) * .75, a = arm + r * .075 + sp;
        var c = r < 13 ? pick(cols('#ffffff #ffe3fa #ffc2f1')) : Math.abs(sp) < .28 ? pick(cols('#ffffff #ff8fe6 #8ff5ff #ffc9f4')) : pick(cols('#5a32e0 #7fd8ff #c59bff #4a22c8'));
        return [r * Math.cos(a), -4 + R(-1, 1) * (1 + 3 * Math.exp(-r / 9)), r * Math.sin(a), c, R(.22, .72)];
      });
      b.cloud(5200, 0, function () { var u = R(-.05, 1), a = R(0, TAU), s = Math.sqrt(1 - u * u), r = R(85, 118); return [r * s * Math.cos(a), r * u, r * s * Math.sin(a), pick(cols('#ffffff #ffd4f7 #a6f4ff')), R(.3, 1.2)]; });
      // small galaxies hanging in the distance
      b.cloud(7000, 0, function (i) { var k = i % 7, a = -Math.PI * (k + .5) / 7, r = Math.pow(Math.random(), .7) * (5 + k % 3 * 2), t = (i % 2) * Math.PI + r * .7 + R(-.3, .3), x = r * Math.cos(t), y = r * Math.sin(t);
        return [76 * Math.cos(a) + x, 14 + (k * 5 % 13) + y * .55, 76 * Math.sin(a) + y * .7, pick(k % 2 ? cols('#ffffff #7ff3ff #4fd0ff') : cols('#ffffff #ff9dea #ff6fd8')), R(.2, .5)]; });
      b.cloud(800, 5, function () { var p = disc(0, 60); return [p[0], R(0, 26), p[1], [1, 1, 1], R(.15, .35)]; });
    },
    /* S: a supernova that blooms into a rose. The rose is the arena floor. */
    function (b) {
      // Layers of petals drawn from the outside in, so each one overlaps the last.
      var edge = A.rgb('#fff6fa'), mid = A.rgb('#ff9cc6'), deep = A.rgb('#c81e70'), petals = [], total = 0;
      [[78, 8], [66, 7], [55, 7], [45, 6], [36, 6], [28, 5], [20.5, 5], [14, 4], [8.5, 3], [4.5, 3]].forEach(function (l, k) {
        for (var j = 0; j < l[1]; j++) { var share = l[0] * l[0] / l[1] + 25; total += share; petals.push({ r: l[0], n: l[1], k: k, a: (j + k * .618) / l[1] * TAU, end: total }); }
      });
      var at = 0;
      b.cloud(80000, 4, function (i, n) {
        if (i === 0) at = 0;
        while (at < petals.length - 1 && i / n * total > petals[at].end) at++;
        var p = petals[at], w = Math.PI / p.n * 1.45, s = R(-1, 1), v = Math.sqrt(R(.12, 1));
        var rr = p.r * (1 - .3 * Math.pow(Math.abs(s), 3)) * v, th = p.a + s * w, t = Math.pow(v, 2.8), lit = v > .962 ? 1 : 0;
        var c = [0, 1, 2].map(function (q) { var x = deep[q] + (mid[q] - deep[q]) * Math.min(1, t * 1.15 - p.k * .02 + s * .12); return x + (edge[q] - x) * (lit ? .9 : t * .22); });
        var u = R(-1, 1), a = R(0, TAU), sn = Math.sqrt(1 - u * u), q = R(25, 85);
        return [q * sn * Math.cos(a), q * u * .7, q * sn * Math.sin(a), c, (.5 + p.r * .014) * (lit ? .6 : R(.85, 1.3)), rr * Math.cos(th), -14 + p.k * .95 + Math.pow(v, 5) * 1.6, rr * Math.sin(th)];
      });
      b.cloud(2600, 0, function () { var u = R(0, 1), a = R(0, TAU), s = Math.sqrt(1 - u * u), r = R(85, 115); return [r * s * Math.cos(a), r * u, r * s * Math.sin(a), pick(cols('#ffffff #ff9cc9 #7fb2ff')), R(.3, 1.1)]; });
      b.cloud(1300, 2, function () { var p = disc(0, 62); return [p[0], R(0, 34), p[1], pick(cols('#ff9ac6 #ffffff #ffc6de')), R(.25, .6)]; });
    }
  ];

  /* Sky dome plus the ring that marks the arena edge. */
  A.buildWorld = function (index, quality) {
    var b = new Builder(quality), w = A.WORLDS[index], c = w.sky.map(function (h) { return new THREE.Color(h); });
    var sky = new THREE.ShaderMaterial({
      uniforms: { a: { value: c[0] }, b: { value: c[1] }, c: { value: c[2] }, uDim: { value: 0 } }, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 a,b,c; uniform float uDim; varying float h; void main(){ vec3 k = h > 0. ? mix(b, a, smoothstep(0.,.55,h)) : mix(b, c, smoothstep(0.,-.3,h)); gl_FragColor = vec4(k*(1.-uDim),1.); }'
    });
    var dome = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 24), sky); dome.renderOrder = -1; dome.frustumCulled = false; b.group.add(dome);
    BUILD[index](b);
    b.cloud(1500, 0, function () { var a = R(0, TAU), r = A.ARENA_RADIUS + 1.8 + R(-.2, .2); return [r * Math.cos(a), R(-.6, .5), r * Math.sin(a), [1, 1, 1], R(.25, .55)]; });
    b.mats.push(sky);
    return {
      index: index, group: b.group, bloomT: 0,
      dim: function (v) { b.mats.forEach(function (m) { m.uniforms.uDim.value = v; }); b.group.visible = v < .995; },
      bloom: function (v) { b.mats.forEach(function (m) { if (m.uniforms.uBloom) m.uniforms.uBloom.value = v; }); },
      dispose: function () { b.group.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); b.mats.forEach(function (m) { m.dispose(); }); }
    };
  };
})(window.ASCEND);
