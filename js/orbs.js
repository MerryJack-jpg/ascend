/* The floating particle orbs the snake hunts. */
(function (A) {
  'use strict';
  var N = 190;
  function Orbs(count, pool) {
    this.group = new THREE.Group(); this.pool = pool; this.list = [];
    var pos = new Float32Array(N * 3), size = new Float32Array(N), kind = new Float32Array(N), i;
    for (i = 0; i < N; i++) {                         // even spread on a sphere, plus a white heart
      var u = 1 - 2 * (i + .5) / N, a = i * 2.39996, s = Math.sqrt(1 - u * u), r = i % 4 === 0 ? .45 : 1;
      pos[i * 3] = s * Math.cos(a) * r; pos[i * 3 + 1] = u * r; pos[i * 3 + 2] = s * Math.sin(a) * r;
      size[i] = i % 4 === 0 ? .4 : .17 + (i % 5) * .025; kind[i] = i % 4 === 0 ? 0 : i % 3 ? 1 : 2;
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
    this.colors = [0, 1, 2].map(function () { return new THREE.Color(); });
    for (i = 0; i < count; i++) {
      var m = new THREE.ShaderMaterial({
        uniforms: { uPx: A.shared.uPx, uTime: A.shared.uTime, uSeed: { value: i * 1.7 }, uNear: { value: 0 }, uFade: { value: 1 }, uOpacity: { value: 1 }, uSoft: { value: 0 },
          c0: { value: this.colors[0] }, c1: { value: this.colors[1] }, c2: { value: this.colors[2] } },
        vertexShader: 'attribute float aSize,aKind; uniform float uPx,uTime,uSeed,uNear,uFade; uniform vec3 c0,c1,c2; varying vec3 vC; varying float vA;' +
          'void main(){ vec3 p=position; float w=sin(uTime*3.+uSeed+p.y*4.)*.07; p*=1.+w; p+=uNear*.13*sin(uTime*34.+position.yzx*40.);' +
          'vC=aKind<.5?c0:aKind<1.5?c1:c2; vA=uFade; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=aSize*uPx/-m.z*uFade; }',
        fragmentShader: A.FRAG, transparent: true
      });
      var o = { mesh: new THREE.Points(g, m), mat: m, seed: i * 1.7, x: 0, z: 0, fade: 0, state: 'idle', t: 0 };
      o.mesh.frustumCulled = false; o.mesh.renderOrder = 5; this.group.add(o.mesh); this.list.push(o);
    }
  }
  A.Orbs = Orbs;
  Orbs.prototype.palette = function (hexes) { var c = this.colors; hexes.forEach(function (h, i) { c[i].set(h); }); this.rgb = hexes.map(A.rgb); };
  /* A free spot away from the snake's head and the other orbs. */
  Orbs.prototype.spot = function (head, self) {
    var best = null, score = -1;
    for (var k = 0; k < 24; k++) {
      var r = Math.sqrt(Math.random()) * (A.ARENA_RADIUS - 5), a = Math.random() * 6.283, x = r * Math.cos(a), z = r * Math.sin(a);
      var d = Math.min(14, Math.hypot(x - head.x, z - head.z));
      this.list.forEach(function (o) { if (o !== self) d = Math.min(d, Math.hypot(x - o.x, z - o.z)); });
      if (d > score) { score = d; best = [x, z]; }
    }
    return best;
  };
  Orbs.prototype.respawn = function (o, head) { var s = this.spot(head, o); o.x = s[0]; o.z = s[1]; o.fade = 0; o.state = 'idle'; o.t = 0; };
  Orbs.prototype.scatter = function (head) {
    var me = this; this.list.forEach(function (o) { o.x = o.z = 999; });
    this.list.forEach(function (o) { me.respawn(o, head); });
  };
  Orbs.prototype.escape = function (o, head) { var s = this.spot(head, o); o.from = [o.x, o.z]; o.to = s; o.state = 'flee'; o.t = 0; };
  Orbs.prototype.nearest = function (p) {
    var best = null, d = 1e9;
    this.list.forEach(function (o) { if (o.state !== 'idle' || o.fade < .8) return; var k = Math.hypot(o.x - p.x, o.z - p.z); if (k < d) { d = k; best = o; } });
    return { orb: best, dist: d };
  };
  Orbs.prototype.update = function (dt, time, head, near) {
    var me = this;
    this.list.forEach(function (o) {
      o.t += dt; if (o.state !== 'eaten') o.fade = Math.min(1, o.fade + dt * 1.6);
      var y = 1.1 + Math.sin(time * 1.6 + o.seed) * .45, s = 1;
      if (o.state === 'flee') {
        var k = Math.min(1, o.t / 1.1), e = k * k * (3 - 2 * k); o.x = o.from[0] + (o.to[0] - o.from[0]) * e; o.z = o.from[1] + (o.to[1] - o.from[1]) * e; y += Math.sin(k * Math.PI) * 7;
        me.pool.add(o.x, y, o.z, 0, 0, 0, me.rgb[1], .4, .5, 0, 0);
        if (k >= 1) o.state = 'idle';
      } else if (o.state === 'eaten') {                // pulled into the mouth
        var q = Math.min(1, o.t / .22); o.x += (head.x - o.x) * q; o.z += (head.z - o.z) * q; y += (head.y - y) * q; s = 1 - q * .8;
      }
      o.mat.uniforms.uNear.value = o === near ? 1 : 0; o.mat.uniforms.uFade.value = o.fade;
      o.mesh.position.set(o.x, y, o.z); o.mesh.scale.setScalar(s * (.4 + .6 * o.fade)); o.mesh.rotation.y = time * .8 + o.seed; o.y = y;
    });
  };
})(window.ASCEND);
