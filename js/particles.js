/* Shared point-cloud shader plus the pool used for sparks, bursts and embers. */
(function (A) {
  'use strict';
  var FRAG = [
    'uniform float uOpacity; uniform float uSoft; varying vec3 vC; varying float vA;',
    'void main(){',
    '  float d = length(gl_PointCoord - .5) * 2.;',
    '  if (d > 1.) discard;',
    '  float a = uSoft > 1.5 ? 1. : uSoft > .5 ? pow(1. - d, 1.6) : smoothstep(1., .55, d);',
    '  a *= vA * uOpacity; if (a < .01) discard;',
    '  gl_FragColor = vec4(vC, a);',
    '}'].join('\n');
  A.FRAG = FRAG;

  // One value object shared by every material, so one write updates them all.
  A.shared = { uPx: { value: 500 }, uTime: { value: 0 }, uKeep: { value: 1 } };

  /* Pool of free-flying particles, simulated on the CPU. */
  function Pool(max) {
    this.max = max; this.next = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.full = new Float32Array(max);
    this.drag = new Float32Array(max); this.grav = new Float32Array(max); this.base = new Float32Array(max);
    var g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uPx: A.shared.uPx, uOpacity: { value: 1 }, uSoft: { value: 0 } },
      vertexShader: 'attribute vec3 aColor; attribute float aSize; attribute float aAlpha; uniform float uPx; varying vec3 vC; varying float vA;' +
        'void main(){ vC=aColor; vA=aAlpha; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=aAlpha<=0.?0.:min(90.,aSize*uPx/-m.z); }',
      fragmentShader: FRAG, transparent: true, depthWrite: false
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
  }
  Pool.prototype.add = function (x, y, z, vx, vy, vz, color, size, life, drag, grav) {
    var i = this.next, j = i * 3; this.next = (i + 1) % this.max;
    this.pos[j] = x; this.pos[j + 1] = y; this.pos[j + 2] = z;
    this.vel[j] = vx; this.vel[j + 1] = vy; this.vel[j + 2] = vz;
    this.col[j] = color[0]; this.col[j + 1] = color[1]; this.col[j + 2] = color[2];
    this.base[i] = size; this.life[i] = this.full[i] = life; this.drag[i] = drag || 0; this.grav[i] = grav || 0;
  };
  /* A sphere of particles thrown outwards. colors = list of [r,g,b]. */
  Pool.prototype.burst = function (p, n, speed, colors, size, life, grav) {
    for (var k = 0; k < n; k++) {
      var u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), v = speed * (.25 + Math.random());
      this.add(p.x, p.y, p.z, s * Math.cos(a) * v, u * v, s * Math.sin(a) * v,
        colors[k % colors.length], size * (.5 + Math.random()), life * (.5 + Math.random() * .7), 2.2, grav || 0);
    }
  };
  Pool.prototype.update = function (dt) {
    var alive = false;
    for (var i = 0, j = 0; i < this.max; i++, j += 3) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      alive = true; this.life[i] -= dt;
      var k = Math.max(0, this.life[i] / this.full[i]), f = Math.exp(-this.drag[i] * dt);
      this.vel[j] *= f; this.vel[j + 1] = this.vel[j + 1] * f - this.grav[i] * dt; this.vel[j + 2] *= f;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      this.alpha[i] = Math.min(1, k * 2) * (.7 + .3 * Math.sin(i * 7 + this.life[i] * 22));
      this.size[i] = this.base[i] * (.35 + .65 * k);
    }
    // Nothing to send to the graphics card while the pool is empty.
    this.mesh.visible = alive; if (!alive) return;
    var a = this.geo.attributes;
    a.position.needsUpdate = a.aColor.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = true;
  };
  Pool.prototype.clear = function () { this.life.fill(0); this.alpha.fill(0); };
  A.Pool = Pool;

  A.rgb = function (hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  A.EMBERS = ['#b3001b', '#e0122f', '#ff3a3a', '#5a000d'].map(A.rgb);
  A.OFFWHITE = A.rgb('#f4ece0');
})(window.ASCEND);
