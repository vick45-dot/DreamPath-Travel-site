import * as THREE from 'three';

/**
 * The 3D landing scene: a contour-line landscape with the savings trail winding across it.
 * The camera flies along the trail as the page scrolls; a beacon marks the traveller and a flag the destination.
 */

const INK = new THREE.Color('#0f2e3a');
const FLAMINGO = new THREE.Color('#ff5c7a');
const GOLD = new THREE.Color('#f2b33d');

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createNoise(seed) {
  const rand = mulberry32(seed);
  const perm = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i -= 1) { const j = Math.floor(rand() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  const p = new Uint8Array(512);
  for (let i = 0; i < 512; i += 1) p[i] = perm[i & 255];
  const grad = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
  const F2 = 0.5 * (Math.sqrt(3) - 1); const G2 = (3 - Math.sqrt(3)) / 6;
  return (xin, yin) => {
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s); const j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const x0 = xin - (i - t); const y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0; const j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2; const y1 = y0 - j1 + G2; const x2 = x0 - 1 + 2 * G2; const y2 = y0 - 1 + 2 * G2;
    const ii = i & 255; const jj = j & 255;
    const g0 = grad[p[ii + p[jj]] % 8]; const g1 = grad[p[ii + i1 + p[jj + j1]] % 8]; const g2 = grad[p[ii + 1 + p[jj + 1]] % 8];
    let n0 = 0; let n1 = 0; let n2 = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0; if (t0 >= 0) { t0 *= t0; n0 = t0 * t0 * (g0[0] * x0 + g0[1] * y0); }
    let t1 = 0.5 - x1 * x1 - y1 * y1; if (t1 >= 0) { t1 *= t1; n1 = t1 * t1 * (g1[0] * x1 + g1[1] * y1); }
    let t2 = 0.5 - x2 * x2 - y2 * y2; if (t2 >= 0) { t2 *= t2; n2 = t2 * t2 * (g2[0] * x2 + g2[1] * y2); }
    return 70 * (n0 + n1 + n2);
  };
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const easeOut = (t) => 1 - (1 - t) ** 3;

const TERRAIN_VERT = `
  uniform float uNear; uniform float uFar;
  varying float vH; varying float vFog;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vH = position.y;
    vFog = smoothstep(uNear, uFar, length(cameraPosition - wp.xyz));
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

const TERRAIN_FRAG = `
  uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uLine; uniform vec3 uFogColor; uniform float uSpacing; uniform float uTime;
  varying float vH; varying float vFog;
  float contour(float h) { float g = abs(fract(h - 0.5) - 0.5) / max(fwidth(h), 1e-4); return 1.0 - clamp(g, 0.0, 1.0); }
  void main() {
    float minor = contour(vH / uSpacing);
    float major = contour(vH / (uSpacing * 5.0));
    vec3 base = mix(uLow, uHigh, smoothstep(-1.5, 6.0, vH));
    float pulse = 0.82 + 0.18 * sin(vH * 2.4 - uTime * 0.9);
    vec3 col = base + uLine * minor * 0.32 * pulse + uLine * major * 0.6;
    col = mix(col, uFogColor, vFog);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

const TRAIL_VERT = `varying float vU; void main() { vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const TRAIL_FRAG = `
  uniform float uProgress; uniform float uTime; uniform vec3 uColor;
  varying float vU;
  void main() {
    float done = step(vU, uProgress);
    float dots = step(0.5, fract(vU * 300.0));
    if (done < 0.5 && dots < 0.5) discard;
    float head = smoothstep(0.05, 0.0, abs(vU - uProgress)) * done;
    vec3 col = mix(vec3(0.72, 0.82, 0.82), uColor, done) + head * 0.6;
    gl_FragColor = vec4(col, done > 0.5 ? 1.0 : 0.55);
    #include <colorspace_fragment>
  }`;

const BEAM_FRAG = `varying vec2 vUv; void main() { float a = pow(1.0 - vUv.y, 1.6) * 0.85; gl_FragColor = vec4(1.0, 0.36, 0.48, a);
  #include <colorspace_fragment>
}`;
const BEAM_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export function createWorld(canvas, { reducedMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(INK, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 220);

  const noise = createNoise(11);
  const fbm = (x, z) => noise(x, z) * 0.6 + noise(x * 2.1 + 7, z * 2.1 - 3) * 0.28 + noise(x * 4.3 - 5, z * 4.3 + 9) * 0.12;

  // The trail path in the ground plane, first. The land is flattened a little around it so the trail reads clearly.
  const flatCtrl = [[-27, 20], [-17, 13], [-9, 17], [-1, 7], [6, -1], [14, 3], [21, -8], [27, -19]].map(([x, z]) => new THREE.Vector3(x, 0, z));
  const flatCurve = new THREE.CatmullRomCurve3(flatCtrl, false, 'catmullrom', 0.5);
  const flatPts = flatCurve.getPoints(160);

  const heightAt = (x, z) => {
    let h = fbm(x * 0.035, z * 0.035) * 8 + fbm(x * 0.09 + 20, z * 0.09) * 2.6;
    const d = Math.hypot(x, z);
    h += (Math.max(0, d - 20) / 16) ** 2 * 4.5;
    let near = 1e9;
    for (let i = 0; i < flatPts.length; i += 4) { const dx = x - flatPts[i].x; const dz = z - flatPts[i].z; const dd = dx * dx + dz * dz; if (dd < near) near = dd; }
    return h * (0.3 + 0.7 * smooth(0, 6.5, Math.sqrt(near)));
  };

  // Terrain
  const SEG = window.innerWidth < 700 ? 110 : 170;
  const geo = new THREE.PlaneGeometry(90, 90, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeBoundingSphere();
  const terrainMat = new THREE.ShaderMaterial({
    vertexShader: TERRAIN_VERT, fragmentShader: TERRAIN_FRAG,
    uniforms: {
      uLow: { value: new THREE.Color('#0a2430') }, uHigh: { value: new THREE.Color('#1a5063') }, uLine: { value: new THREE.Color('#8fc7bd') },
      uFogColor: { value: INK.clone() }, uSpacing: { value: 0.42 }, uTime: { value: 0 }, uNear: { value: 18 }, uFar: { value: 70 },
    },
  });
  const terrain = new THREE.Mesh(geo, terrainMat);
  scene.add(terrain);

  // The trail, riding on the land
  const lifted = flatCurve.getPoints(70).map((p) => new THREE.Vector3(p.x, heightAt(p.x, p.z) + 0.32, p.z));
  const curve = new THREE.CatmullRomCurve3(lifted, false, 'catmullrom', 0.5);
  const tubeGeo = new THREE.TubeGeometry(curve, 520, 0.14, 8, false);
  const trailMat = new THREE.ShaderMaterial({
    vertexShader: TRAIL_VERT, fragmentShader: TRAIL_FRAG, transparent: true,
    uniforms: { uProgress: { value: 0.08 }, uTime: { value: 0 }, uColor: { value: FLAMINGO.clone() } },
  });
  scene.add(new THREE.Mesh(tubeGeo, trailMat));

  // Traveller beacon
  const beacon = new THREE.Group();
  beacon.add(new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffffff })));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.8, 24, 16), new THREE.MeshBasicMaterial({ color: FLAMINGO, transparent: true, opacity: 0.28, depthWrite: false }));
  beacon.add(halo);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.06, 56), new THREE.MeshBasicMaterial({ color: FLAMINGO, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = -0.1;
  beacon.add(ring);
  const beamGeo = new THREE.CylinderGeometry(0.07, 0.07, 8, 10, 1, true); beamGeo.translate(0, 4, 0);
  const beam = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({ vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  beacon.add(beam);
  scene.add(beacon);

  // Milestones (quarter points) and the destination flag
  const milestones = [0.25, 0.5, 0.75].map((t) => {
    const g = new THREE.Group();
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), new THREE.MeshBasicMaterial({ color: 0x4a6a74 }));
    const ringM = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.58, 40), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    ringM.rotation.x = -Math.PI / 2; ringM.position.y = -0.1;
    g.add(dot, ringM); g.position.copy(curve.getPointAt(t)); g.userData = { t, dot };
    scene.add(g); return g;
  });
  const flag = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.6, 8), new THREE.MeshBasicMaterial({ color: 0xe8f1ef })); pole.position.y = 1.8;
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 3.6, 0, 1.7, 3.15, 0, 0, 2.7, 0]), 3));
  const flagCloth = new THREE.Mesh(cloth, new THREE.MeshBasicMaterial({ color: GOLD, side: THREE.DoubleSide }));
  const flagRing = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.3, 56), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
  flagRing.rotation.x = -Math.PI / 2; flagRing.position.y = 0.05;
  flag.add(pole, flagCloth, flagRing); flag.position.copy(curve.getPointAt(1));
  scene.add(flag);

  // Drifting fireflies
  const N = 520;
  const pArr = new Float32Array(N * 3);
  const rnd = mulberry32(5);
  for (let i = 0; i < N; i += 1) { pArr[i * 3] = (rnd() - 0.5) * 80; pArr[i * 3 + 1] = 1 + rnd() * 15; pArr[i * 3 + 2] = (rnd() - 0.5) * 80; }
  const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
  const fireflies = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xffe7a8, size: 0.16, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(fireflies);

  // State
  let target = 0; let prog = 0; let intro = reducedMotion ? 1 : 0; let t = 0; let last = performance.now();
  const ptrTarget = { x: 0, y: 0 }; const ptr = { x: 0, y: 0 };
  let raf = 0; let dirty = true; let disposed = false;

  const overview = new THREE.Vector3(); const lookOverview = new THREE.Vector3(0, 1.2, 0);
  const tmpA = new THREE.Vector3(); const tmpB = new THREE.Vector3(); const lookNow = new THREE.Vector3(); const lookAim = new THREE.Vector3();

  function resize() {
    const w = window.innerWidth; const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = w / h < 0.8 ? 62 : 46; camera.updateProjectionMatrix();
    dirty = true;
  }

  function place() {
    const ei = easeOut(intro);
    const narrow = camera.aspect < 0.8;
    overview.set(0, (27 + (1 - ei) * 16) * (narrow ? 0.78 : 1), (40 + (1 - ei) * 14) * (narrow ? 0.74 : 1));
    const u = 0.03 + prog * 0.94;
    const back = curve.getPointAt(Math.max(0, u - 0.07));
    const tan = curve.getTangentAt(Math.min(1, Math.max(0, u - 0.03)));
    const follow = tmpA.copy(back).addScaledVector(tan, -6.5).add(new THREE.Vector3(0, 5.4, 0));
    const lookFollow = tmpB.copy(curve.getPointAt(Math.min(1, u + 0.06))).add(new THREE.Vector3(0, 0.7, 0));
    const w = smooth(0.015, 0.2, prog);
    const e = smooth(0.9, 1, prog);
    camera.position.lerpVectors(overview, follow, w);
    lookAim.lerpVectors(lookOverview, lookFollow, w);
    if (e > 0) {
      camera.position.lerp(new THREE.Vector3(flag.position.x + 7, flag.position.y + 7.5, flag.position.z + 11), e);
      lookAim.lerp(new THREE.Vector3(flag.position.x, flag.position.y + 1.6, flag.position.z), e);
    }
    camera.position.x += ptr.x * 1.8 * (1 - w * 0.5);
    camera.position.y += -ptr.y * 1.1 * (1 - w * 0.5);
    lookNow.copy(lookAim);
    camera.lookAt(lookNow);

    const trailP = Math.min(1, 0.07 + prog * 0.93);
    trailMat.uniforms.uProgress.value = trailP;
    beacon.position.copy(curve.getPointAt(Math.min(0.999, trailP)));
    milestones.forEach((m) => { const hit = trailP >= m.userData.t; m.userData.dot.material.color.set(hit ? 0xf2b33d : 0x4a6a74); });
  }

  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    let animating = false;
    if (!reducedMotion) {
      t += dt; animating = true;
      if (intro < 1) intro = Math.min(1, intro + dt / 2.6);
      terrainMat.uniforms.uTime.value = t; trailMat.uniforms.uTime.value = t;
      const pulse = 1 + Math.sin(t * 2.4) * 0.12;
      ring.scale.setScalar(pulse); halo.scale.setScalar(1 + Math.sin(t * 3) * 0.1);
      flagRing.scale.setScalar(1 + Math.sin(t * 1.8) * 0.08); flag.rotation.y = Math.sin(t * 0.7) * 0.08;
      fireflies.rotation.y = t * 0.012; fireflies.position.y = Math.sin(t * 0.5) * 0.25;
    }
    const k = reducedMotion ? 1 : Math.min(1, dt * 4.5);
    const dp = target - prog; const dx = ptrTarget.x - ptr.x; const dy = ptrTarget.y - ptr.y;
    if (Math.abs(dp) > 1e-4 || Math.abs(dx) > 1e-3 || Math.abs(dy) > 1e-3 || animating || dirty) {
      prog += dp * k; ptr.x += dx * Math.min(1, dt * 3); ptr.y += dy * Math.min(1, dt * 3);
      place(); renderer.render(scene, camera); dirty = false;
    }
  }

  resize(); place();
  window.addEventListener('resize', resize);
  raf = requestAnimationFrame(frame);

  return {
    setProgress(p) { target = Math.min(1, Math.max(0, p)); dirty = true; },
    setPointer(nx, ny) { ptrTarget.x = nx; ptrTarget.y = ny; },
    dispose() {
      disposed = true; cancelAnimationFrame(raf); window.removeEventListener('resize', resize);
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); });
      renderer.dispose();
    },
  };
}
