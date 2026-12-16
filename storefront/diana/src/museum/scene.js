// Renderer, camera rig and choreography of the museum.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { buildWorld, loadEnvironment, HALL } from './world.js';
import { buildGallery } from './gallery.js';
import { createFx } from './fx.js';

const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

const GRADE = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVignette: { value: 0.55 }, uGrain: { value: 0.028 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uVignette; uniform float uGrain; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 q = vUv - 0.5;
      float v = smoothstep(0.85, 0.2, length(q * vec2(1.0, 1.15)));
      c.rgb *= mix(1.0 - uVignette, 1.0, v) * vec3(0.965, 1.0, 1.05);
      c.rgb += (hash(vUv * 900.0 + uTime) - 0.5) * uGrain * (0.4 + c.g);
      gl_FragColor = c;
    }`
};

export function pickQuality() {
  const q = new URLSearchParams(location.search).get('q');
  if (['low', 'mid', 'high'].includes(q)) return q;
  const coarse = matchMedia('(pointer: coarse)').matches;
  if (coarse || Math.min(innerWidth, innerHeight) < 620) return 'low';
  return (navigator.hardwareConcurrency || 4) >= 8 ? 'high' : 'mid';
  // The frame loop steps quality down further if the device cannot keep up.
}

export async function createScene(canvas, { works, titleOf, signText, onLoaded, onCue = () => {}, calm = false }) {
  const { W, END, GAP, FIRST } = HALL;
  const quality = pickQuality();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  let scale = 1, slow = 0, step = 0;
  const noAdapt = new URLSearchParams(location.search).has('q');
  const dpr = () => Math.min(devicePixelRatio || 1, quality === 'low' ? 1.25 : quality === 'mid' ? 1.5 : 1.75) * scale;
  renderer.setPixelRatio(dpr());
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = quality !== 'low';
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050608);
  scene.fog = new THREE.FogExp2(0x0a0c0f, 0.011);
  // Image-based light from a photographed museum hall, turned down to a night level
  scene.environment = await loadEnvironment(renderer);
  scene.environmentIntensity = 0.72;

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 140);
  camera.layers.enable(1);
  scene.add(camera);

  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const world = await buildWorld(scene, { quality, signText, aniso });
  const gallery = await buildGallery(scene, works, { world, maxAniso: aniso, onLoaded, titleOf, calm });
  const fx = createFx(scene, world, { quality });
  const items = gallery.items;

  // The veil dims the hall behind a painting that has come forward.
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x010403, transparent: true, opacity: 0, depthWrite: false }));
  veil.layers.set(1); veil.renderOrder = 20; veil.visible = false;
  camera.add(veil);
  world.aoHide.push(veil);

  const spot = new THREE.SpotLight(0xffe6c4, 0, 14, 0.5, 0.8, 1.4);
  scene.add(spot, spot.target);

  // Post
  const size = new THREE.Vector2();
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality === 'low' ? 0 : 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  // Ambient occlusion grounds frames, door cases and skirting; transparent helpers are kept out of its depth pass.
  let gtao = null;
  if (quality === 'high') {
    gtao = new GTAOPass(scene, camera, 256, 256, undefined, { radius: 0.55, distanceExponent: 1.4, thickness: 1.4, scale: 1.15, samples: 12 }, { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    gtao.blendIntensity = 0.9;
    const renderAO = gtao.render.bind(gtao);
    gtao.render = (...args) => {
      const hidden = world.aoHide.filter(o => o.visible);
      for (const o of hidden) o.visible = false;
      renderAO(...args);
      for (const o of hidden) o.visible = true;
    };
    composer.addPass(gtao);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.14, 0.55, 1.0);
  composer.addPass(bloom);
  const grade = new ShaderPass(GRADE);
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  // ---- Camera rig ----
  const st = {
    mode: 'hero', running: false, time: 0, portrait: false,
    uCur: 0, uTarget: 0, walkPhase: 0, focus: -1, focusBlend: 0, focusWant: 0,
    px: 0, py: 0, pxs: 0, pys: 0, tease: 0, teaseWant: 0, doors: 0, stop: -1, hover: -1, heroT: 0
  };
  const pos = new THREE.Vector3(), tgt = new THREE.Vector3();
  const curPos = new THREE.Vector3(0, 2, 13), curTgt = new THREE.Vector3(0, 2.4, 0);
  const cine = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  const focusPose = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  let posCurve, tgtCurve, stopKeys = [], keyCount = 1;

  const poses = () => st.portrait
    ? { hero: [[0.15, 2.3, 13.5], [0.25, 2.9, 0]], booth: [[0.6, 1.7, 13.2], [3.05, -0.05, 6.3]], door: [[0, 1.8, 8.6], [0, 2.5, 0]] }
    : { hero: [[-0.5, 2.05, 13.2], [-1.7, 2.5, 0]], booth: [[0.15, 1.72, 10.3], [1.9, 1.9, 6.6]], door: [[0, 1.75, 7.6], [0, 2.3, 0]] };

  function viewDistance(it) {
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const need = Math.max(it.outerH / 0.62 / (2 * tanV), it.outerW / 0.8 / (2 * tanV * camera.aspect));
    return THREE.MathUtils.clamp(need, 2.9, 4.9);
  }

  function buildPath() {
    const P = [], Tg = [];
    stopKeys = [];
    P.push(new THREE.Vector3(0, 1.75, -1.4)); Tg.push(new THREE.Vector3(0, 2.0, -14));
    for (const it of items) {
      const s = it.work.side;
      if (s !== 0) {
        const z = it.slotPos.z, d = viewDistance(it);
        P.push(new THREE.Vector3(-s * 0.9, 1.75, z + 3.9)); Tg.push(new THREE.Vector3(s * 3.2, 2.1, z - 1.5));
        P.push(new THREE.Vector3(s * (W / 2 - d), 1.72, z + 0.25)); Tg.push(new THREE.Vector3(s * W / 2, it.slotPos.y, z));
      } else {
        const d = Math.max(7.2, viewDistance(it) * 1.75);
        P.push(new THREE.Vector3(0, 1.8, END + d + 7)); Tg.push(new THREE.Vector3(0, 2.6, END));
        P.push(new THREE.Vector3(0, 1.85, END + d)); Tg.push(new THREE.Vector3(0, it.slotPos.y - 0.1, END));
      }
      stopKeys.push(P.length - 1);
    }
    keyCount = P.length;
    posCurve = new THREE.CatmullRomCurve3(P, false, 'catmullrom', 0.5);
    tgtCurve = new THREE.CatmullRomCurve3(Tg, false, 'catmullrom', 0.5);
  }

  // Scroll progress 0..1 → path parameter, lingering at each painting.
  function uOf(progress) {
    const n = stopKeys.length;
    const r = THREE.MathUtils.clamp(progress, 0, 1) * n;
    const k = Math.min(n - 1, Math.floor(r));
    const f = r - k;
    const e = f < 0.5 ? 0.5 * Math.pow(2 * f, 1.7) : 1 - 0.5 * Math.pow(2 * (1 - f), 1.7);
    const a = k === 0 ? 0 : stopKeys[k - 1], b = stopKeys[k];
    return a + (b - a) * e;
  }

  // Where a painting comes to rest when it flies to the viewer (in the frame of the focus camera).
  const probe = new THREE.PerspectiveCamera();
  const holdPos = new THREE.Vector3(), holdQuat = new THREE.Quaternion(), tiltQ = new THREE.Quaternion(), tiltE = new THREE.Euler();
  let holdDist = 3;
  function setFocusPose(it) {
    const s = it.work.side;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fracH = st.portrait ? 0.34 : 0.66, fracW = st.portrait ? 0.8 : 0.42;
    const cx = st.portrait ? 0 : -0.36, cy = st.portrait ? 0.5 : 0;
    const d = Math.max(1.3, it.outerH / fracH / (2 * tanV), it.outerW / fracW / (2 * tanV * camera.aspect));
    holdDist = d;
    // The painting comes to rest on the axis of the hall beside its own wall; the camera backs off as far as
    // the frame needs, looking down the enfilade (through a doorway if it has to).
    const holdZ = s !== 0 ? it.slotPos.z + 0.3 : END + 6.5;
    const eye = Math.max(1.95, it.outerH / 2 + 0.5);     // tall works are held clear of the floor
    focusPose.pos.set(0, eye, holdZ + d);
    focusPose.tgt.set(0, eye, holdZ - 10);
    probe.fov = camera.fov; probe.aspect = camera.aspect;
    probe.position.copy(focusPose.pos); probe.lookAt(focusPose.tgt); probe.updateMatrixWorld(true);
    holdPos.set(cx * d * tanV * camera.aspect, cy * d * tanV, -d).applyMatrix4(probe.matrixWorld);
    holdQuat.copy(probe.quaternion);
  }
  const holdTarget = (it) => (p, q, time) => {
    p.copy(holdPos); p.y += Math.sin(time * 0.9) * 0.025;
    tiltE.set(-st.pys * 0.1, st.pxs * 0.22 + Math.sin(time * 0.6) * 0.03, Math.sin(time * 0.5) * 0.01);
    q.copy(holdQuat).multiply(tiltQ.setFromEuler(tiltE));
  };

  // ---- Tweens ----
  const tweens = new Set();
  const tween = (dur, fn, ease = easeInOut) => new Promise(resolve => {
    if (calm) dur = Math.min(dur, 0.3);
    tweens.add({ t: 0, dur, fn, ease, resolve });
  });
  const wait = s => tween(s, () => {}, t => t);

  // ---- Sizing ----
  let sized = '';
  function resize(force = false) {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    const key = `${w}x${h}@${dpr().toFixed(3)}`;
    if (key === sized && !force) return;       // nothing changed: do not reallocate the buffers
    sized = key;
    st.portrait = w / h < 0.9;
    renderer.setPixelRatio(dpr());
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr());
    composer.setSize(w, h);
    renderer.getDrawingBufferSize(size);
    bloom.resolution.set(size.x / 2, size.y / 2);
    gtao?.setSize(size.x, size.y);
    camera.aspect = w / h;
    camera.fov = st.portrait ? 64 : 50;
    camera.updateProjectionMatrix();
    buildPath();
    if (st.focus >= 0) setFocusPose(items[st.focus]);
  }
  resize();

  // ---- Frame ----
  const clock = new THREE.Clock();
  const right = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3();
  let raf = 0;
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    st.time += dt;
    const time = st.time;

    for (const tw of tweens) {
      tw.t = Math.min(1, tw.t + dt / Math.max(0.0001, tw.dur));
      tw.fn(tw.ease(tw.t), tw.t);
      if (tw.t >= 1) { tweens.delete(tw); tw.resolve(); }
    }

    st.pxs = damp(st.pxs, st.px, 4, dt); st.pys = damp(st.pys, st.py, 4, dt);
    const P = poses();
    let parallax = 0.25;
    if (st.mode === 'hero') {
      st.heroT += dt;
      pos.fromArray(P.hero[0]); tgt.fromArray(P.hero[1]);
      pos.x += Math.sin(st.heroT * 0.16) * 0.5 + st.pxs * 0.9;
      pos.y += Math.sin(st.heroT * 0.11) * 0.12 - st.pys * 0.35;
      pos.z += Math.cos(st.heroT * 0.13) * 0.5 - st.tease * 1.3;
      parallax = 0.5;
      st.tease = damp(st.tease, st.teaseWant, 2.2, dt);
      setDoors(0.03 + st.tease * 0.13);
    } else if (st.mode === 'booth') {
      pos.fromArray(P.booth[0]); tgt.fromArray(P.booth[1]);
      pos.x += Math.sin(time * 0.3) * 0.05;
    } else if (st.mode === 'cine') {
      pos.copy(cine.pos); tgt.copy(cine.tgt);
      parallax = 0.08;
    } else {
      const du = st.uTarget - st.uCur;
      st.uCur = damp(st.uCur, st.uTarget, 3.0, dt);
      st.walkPhase += Math.abs(du) * dt * 9;
      const k = THREE.MathUtils.clamp(st.uCur / (keyCount - 1), 0, 1);
      posCurve.getPoint(k, pos); tgtCurve.getPoint(k, tgt);
      pos.y += Math.sin(st.walkPhase) * 0.018 * Math.min(1, Math.abs(du) * 3);
      st.focusBlend = damp(st.focusBlend, st.focusWant, 2.6, dt);
      if (st.focusBlend > 0.001) {
        const e = easeInOut(st.focusBlend);
        pos.lerp(focusPose.pos, e); tgt.lerp(focusPose.tgt, e);
        parallax *= 1 - e;
      }
      setZone(pos.z < -19 ? 'gallery' : 'both');
      let near = -1, best = 0.55;
      for (let i = 0; i < stopKeys.length; i++) { const d = Math.abs(st.uCur - stopKeys[i]); if (d < best) { best = d; near = i; } }
      if (near !== st.stop && near !== -1) { st.stop = near; api.onStop?.(near); }
    }
    const snap = st.snap; st.snap = false;
    curPos.lerp(pos, snap ? 1 : 1 - Math.exp(-dt * (st.mode === 'walk' ? 14 : 2.4)));
    curTgt.lerp(tgt, snap ? 1 : 1 - Math.exp(-dt * (st.mode === 'walk' ? 14 : 2.4)));
    camera.position.copy(curPos);
    camera.lookAt(curTgt);
    camera.getWorldDirection(fwd);
    right.crossVectors(fwd, up).normalize();
    camera.position.addScaledVector(right, st.pxs * parallax * 0.4);
    camera.lookAt(tgt.copy(curTgt).addScaledVector(right, st.pxs * parallax).addScaledVector(up, -st.pys * parallax * 0.6));

    // A key light for the painting that has come forward
    if (st.focus >= 0 && st.mode === 'walk') {
      const lit = items[st.focus];
      spot.position.copy(focusPose.pos); spot.position.y += 2.2; spot.position.x -= 0.6;
      spot.target.position.lerp(lit.body.position, Math.min(1, dt * 5));
      spot.intensity = damp(spot.intensity, lit.mode === 'held' ? 26 : 12, 3, dt);
    } else spot.intensity = damp(spot.intensity, 0, 4, dt);

    // Step quality down if frames are slow for a couple of seconds
    slow = dt > 0.034 ? slow + dt : Math.max(0, slow - dt * 2);
    if (slow > 2.2 && step < 5 && !noAdapt) {
      slow = 0; step++;
      if (step === 1 && gtao) gtao.enabled = false;
      else if (scale > 0.62) { scale = Math.max(0.6, scale - 0.15); resize(); }
      else { world.setReflection(false); bloom.enabled = false; step = 5; }
    }
    // Only the nearest picture lights are switched on; the count never changes, so no shader is rebuilt.
    lightClock += dt;
    if (lightClock > 0.3) { lightClock = 0; pickLights(); }

    world.setBeams(1 - easeInOut(Math.min(1, st.focusBlend * 1.4)));
    world.update(time);
    gallery.update(dt, time, st.mode === 'hero' || st.mode === 'booth' ? null : fx.emit);
    fx.update(time, dt, size.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))));
    grade.uniforms.uTime.value = time % 10;
    composer.render(dt);
    api.onFrame?.();
  }

  function setDoors(a) {
    st.doors = a;
    world.setDoors(a);
    const glow = Math.min(1, a * 3.2);
    world.spill.material.opacity = 0.7 * glow * (1 - Math.max(0, a - 0.5) * 1.6);
    world.burst.intensity = 70 * Math.sin(Math.min(1, a) * Math.PI) + 14 * glow;
  }

  function setFar() { camera.far = st.mode === 'hero' || st.mode === 'booth' ? 24 : 140; camera.updateProjectionMatrix(); }
  gallery.setSwirl();
  setFar();
  // Lights are grouped by zone so each room only pays for its own. Compiling all three sets now
  // means switching later never stalls a frame.
  let zone = '', lightClock = 0;
  const LIT = quality === 'low' ? 3 : quality === 'mid' ? 4 : 5;
  const endLight = items[items.length - 1].light;
  const lightOrder = [...world.zones.gallery];
  function pickLights() {
    if (zone === 'lobby') return;
    const from = camera.position;
    lightOrder.sort((a, b) => a.target.position.distanceToSquared(from) - b.target.position.distanceToSquared(from));
    let left = LIT;
    // the portrait at the end of the enfilade is seen from every room, so it stays lit whenever there is room for it
    if (LIT >= 4) { endLight.visible = true; left--; }
    for (const l of lightOrder) {
      if (LIT >= 4 && l === endLight) continue;
      l.visible = left > 0;
      if (left > 0) left--;
    }
  }
  const setZone = name => { if (name !== zone) { zone = name; world.setZone(name); pickLights(); } };
  for (const name of ['gallery', 'both', 'lobby']) { setZone(name); renderer.compile(scene, camera); }

  // ---- Picking ----
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(gallery.hits, false)[0];
    return hit && hit.distance < 26 ? hit.object.userData.index : -1;
  }

  const api = {
    quality, items,
    onStop: null, onFrame: null,
    start() { if (!st.running) { st.running = true; clock.getDelta(); frame(); } },
    stop() { st.running = false; cancelAnimationFrame(raf); },
    resize,
    get mode() { return st.mode; },
    get stopCount() { return stopKeys.length; },
    setPointer(x, y) { st.px = x; st.py = y; },
    setTease(on) { st.teaseWant = on ? 1 : 0; },
    setMode(mode, { snap = false } = {}) { st.mode = mode; st.snap = snap; setFar(); setZone('lobby'); if (mode === 'booth') setDoors(0); },
    setLabels({ titleOf: fn, signText: text }) { titleOf = fn; gallery.label(); world.setSign(text); },
    progressOfStop: i => (i + 1) / stopKeys.length,
    setProgress(p, { snap = false } = {}) { st.uTarget = uOf(p); if (snap) { st.uCur = st.uTarget; st.snap = true; } },
    pick,
    setHover(i) { if (i !== st.hover) { st.hover = i; gallery.setHover(i); } },
    screenOf(i, out = new THREE.Vector3()) {
      out.copy(items[i].body.position).project(camera);
      return { x: (out.x * 0.5 + 0.5) * canvas.clientWidth, y: (-out.y * 0.5 + 0.5) * canvas.clientHeight };
    },

    // Doors open, the camera walks in, the paintings fly to their walls.
    async enter({ fast = false } = {}) {
      const P = poses();
      st.mode = 'cine'; setFar(); setZone('both');
      gallery.setSwirl();
      cine.pos.fromArray(P.door[0]); cine.tgt.fromArray(P.door[1]);
      st.snap = true;
      setDoors(0);
      st.uCur = st.uTarget = 0;
      if (fast) {
        setDoors(1);
        for (const it of items) it.mode = 'wall';
        st.mode = 'walk'; st.snap = true;
        return;
      }
      await wait(0.9);
      onCue('doors');
      const from = cine.pos.clone(), fromT = cine.tgt.clone();
      const to = posCurve.getPoint(0), toT = tgtCurve.getPoint(0);
      const doors = tween(3.4, e => setDoors(e));
      await wait(1.5);
      const walk = tween(4.6, e => { cine.pos.lerpVectors(from, to, e); cine.tgt.lerpVectors(fromT, toT, e); });
      await wait(1.3);
      onCue('flight');
      const flights = items.map((it, i) => wait(i * 0.24).then(() => gallery.flyTo(it, 'wall', { dur: 1.9 + i * 0.06, spin: 1, arc: 0.5 })));
      await Promise.all([doors, walk, ...flights]);
      st.mode = 'walk';
    },

    async focus(i) {
      const it = items[i];
      if (st.focus === i) return;
      const prev = st.focus >= 0 ? items[st.focus] : null;
      st.focus = i;
      setFocusPose(it);
      st.focusWant = 1;
      veil.visible = true;
      veil.position.set(0, 0, -(holdDist + 1.1));
      veil.scale.set(60, 40, 1);
      if (prev) gallery.flyTo(prev, 'wall', { dur: 1.2, spin: 0, arc: 0.3 });
      onCue('flight');
      const o = veil.material.opacity;
      tween(1.1, e => { veil.material.opacity = o + (0.86 - o) * e; });
      const target = holdTarget(it);
      await gallery.flyTo(it, target, { dur: 1.65, spin: 1, arc: 0.45, mode: 'held' });
      if (st.focus === i) { it.held = target; it.mode = 'held'; }
    },

    async unfocus() {
      if (st.focus < 0) return;
      const it = items[st.focus];
      st.focus = -1;
      st.focusWant = 0;
      const o = veil.material.opacity;
      tween(0.9, e => { veil.material.opacity = o * (1 - e); }).then(() => { if (st.focus < 0) veil.visible = false; });
      onCue('flight');
      await gallery.flyTo(it, 'wall', { dur: 1.35, spin: 1, arc: 0.35 });
    },

    get focused() { return st.focus; },
    // Screen position (in % of the canvas) of the middle of the doors, for the hero hotspot.
    doorScreen(v = new THREE.Vector3()) {
      v.set(0, 2.2, 0.2).project(camera);
      return { x: (v.x * 0.5 + 0.5) * 100, y: (-v.y * 0.5 + 0.5) * 100 };
    },
    dispose() { api.stop(); renderer.dispose(); target.dispose(); }
  };
  return api;
}
