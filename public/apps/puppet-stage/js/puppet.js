// A plush hand puppet built in code: fleece head with a hinged mouth plate, lidded eyes, fluffy brows,
// moustache and side hair, and a tailored suit. Modelled after a classic full-bodied "grandpa" glove puppet.
import * as THREE from '/vendor/puppet/three.js';

const TAU = Math.PI * 2;
const MOUTH_PLANE = 0.2;        // radians below horizontal where the mouth splits the head
const JAW_SPAN = 1.85;          // how far the jaw shell wraps under the chin
const MOUTH_EDGE = 0.6;         // polar angle from the ear axis where the mouth corners sit
const JAW_MAX = 0.66;

export const CHARACTERS = [
  { id: 'dede', name: 'Dede', voice: 'dede', skin: '#ec9d7f', nose: '#e58a76', hair: '#f1ede8', iris: '#149a52', suit: '#a3876a', shirt: '#f4f1f4', tie: '#e2231a', shoe: '#17161a' }
];

// ---------- textures ----------
const cache = new Map();
function texture(key, size, draw, repeat = [1, 1], color = true) {
  const id = key + repeat.join('x');
  if (cache.has(id)) return cache.get(id);
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(id, t);
  return t;
}
function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 | 0) >>> 0) / 4294967296; }

// Short random fibres: the nap of plush fabric.
const fuzzMap = (repeat) => texture('fuzz', 256, (g, s) => {
  const r = rng(7); g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 9000; i++) {
    const x = r() * s, y = r() * s, a = r() * TAU, l = 2 + r() * 4, v = 60 + r() * 140 | 0;
    g.strokeStyle = `rgba(${v},${v},${v},.55)`; g.lineWidth = 0.8 + r();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
}, repeat, false);
const weaveMap = (repeat) => texture('weave', 128, (g, s) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 4) for (let x = 0; x < s; x += 4) {
    g.fillStyle = (x + y) / 4 % 2 ? '#9a9a9a' : '#666'; g.fillRect(x, y, 3, 3);
  }
}, repeat, false);

// ---------- materials ----------
// Shell fur: the mesh is drawn as a stack of thin shells pushed out along the normal. Each shell keeps only
// the cross-sections of random strands, so the stack reads as individual fibres with a soft, fuzzy outline.
const FUR_VERTEX = `
  float furShell = mod(float(gl_InstanceID), furLayers) / (furLayers - 1.0);
  vFur = furShell; vFurPos = position * furDensity;
  vec3 furLean = vec3(sin(position.y * furClump + position.z * 2.3), -1.1, cos(position.x * furClump + position.y * 1.7)) * furShag;
  transformed += (normalize(objectNormal) + furLean * furShell) * furLength * furShell;
`;
const FUR_FRAGMENT = `
  if (vFur > 0.001) {
    vec3 furCell = floor(vFurPos), furIn = fract(vFurPos) - 0.5;
    float furRnd = fract(sin(dot(furCell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    float furTip = 0.4 + 0.6 * furRnd;
    furIn.xy += (furRnd - 0.5) * 0.5;
    if (vFur > furTip || length(furIn) > 0.6 * (1.0 - furTaper * vFur / furTip)) discard;
  }
`;
function plush(color, { length = 0.05, density = 70, shag = 0.25, clump = 9, root = 0.5, taper = 0.8 } = {}) {
  const c = new THREE.Color(color);
  const m = new THREE.MeshPhysicalMaterial({
    color: c, roughness: 1, sheen: 0.5, sheenRoughness: 0.5, sheenColor: c.clone().lerp(new THREE.Color('#ffffff'), 0.3), side: THREE.DoubleSide
  });
  const u = { furLength: { value: length }, furDensity: { value: density }, furShag: { value: shag }, furClump: { value: clump }, furRoot: { value: root }, furTaper: { value: taper }, furLayers: { value: FUR_LAYERS } };
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = 'uniform float furLength, furDensity, furShag, furClump, furLayers;\nvarying float vFur;\nvarying vec3 vFurPos;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + FUR_VERTEX);
    shader.fragmentShader = 'uniform float furRoot, furTaper;\nvarying float vFur;\nvarying vec3 vFurPos;\n' + shader.fragmentShader
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + FUR_FRAGMENT)
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= mix(furRoot, 1.06, vFur) * (0.95 + 0.1 * fract(sin(dot(floor(vFurPos), vec3(4.1, 7.7, 2.3))) * 917.3));');
  };
  m.customProgramCacheKey = () => 'fur';
  return m;
}
const FUR_LAYERS = 18;
// A mesh drawn FUR_LAYERS times; `places` puts copies of it (hair curls) at several positions.
function furry(geometry, material, places = null) {
  const list = places || [new THREE.Matrix4()], mesh = new THREE.InstancedMesh(geometry, material, list.length * FUR_LAYERS);
  list.forEach((m, i) => { for (let l = 0; l < FUR_LAYERS; l++) mesh.setMatrixAt(i * FUR_LAYERS + l, m); });
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}
function felt(color) { return new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide, bumpMap: fuzzMap([6, 6]), bumpScale: 1.2 }); }
// ---------- geometry ----------
// A patch of a sphere whose poles are the ears: theta runs ear to ear, phi runs from the face down under the chin.
function patch(r, t0, t1, p0, p1, st = 28, sp = 40) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= st; i++) for (let j = 0; j <= sp; j++) {
    const th = t0 + (t1 - t0) * i / st, ph = p0 + (p1 - p0) * j / sp;
    const x = Math.cos(th), y = -Math.sin(ph) * Math.sin(th), z = Math.cos(ph) * Math.sin(th);
    pos.push(x * r, y * r, z * r); nor.push(x, y, z); uv.push(ph / TAU, th / Math.PI);
  }
  for (let i = 0; i < st; i++) for (let j = 0; j < sp; j++) {
    const a = i * (sp + 1) + j, b = a + sp + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return { pos, nor, uv, idx };
}
function merge(parts) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const p of parts) { const base = pos.length / 3; pos.push(...p.pos); nor.push(...p.nor); uv.push(...p.uv); for (const i of p.idx) idx.push(i + base); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
// Flat mouth plate in the XZ plane, a slice of a disc between the mouth corners.
function plate(r, seg = 28) {
  const pos = [0, 0, 0], nor = [0, 1, 0], uv = [0.5, 0], idx = [];
  for (let i = 0; i <= seg; i++) {
    const th = MOUTH_EDGE + (Math.PI - 2 * MOUTH_EDGE) * i / seg;
    pos.push(Math.cos(th) * r, 0, Math.sin(th) * r); nor.push(0, 1, 0); uv.push(0.5 + Math.cos(th) / 2, Math.sin(th));
    if (i) idx.push(0, i, i + 1);
  }
  return merge([{ pos, nor, uv, idx }]);
}
// Inner cheek: closes the side of the open mouth.
function cheekWall(r, side, seg = 30) {
  const th = side > 0 ? MOUTH_EDGE : Math.PI - MOUTH_EDGE, pos = [0, 0, 0], nor = [-side, 0, 0], uv = [0, 0], idx = [];
  for (let i = 0; i <= seg; i++) {
    const ph = MOUTH_PLANE - 0.02 + (JAW_SPAN + 0.02) * i / seg;
    pos.push(Math.cos(th) * r, -Math.sin(ph) * Math.sin(th) * r, Math.cos(ph) * Math.sin(th) * r); nor.push(-side, 0, 0); uv.push(i / seg, 1);
    if (i) idx.push(0, i, i + 1);
  }
  return merge([{ pos, nor, uv, idx }]);
}
const dir = (th, ph, r = 1) => new THREE.Vector3(Math.cos(th) * r, -Math.sin(ph) * Math.sin(th) * r, Math.cos(ph) * Math.sin(th) * r);


// The head is not a ball: a tall dome above the mouth, a wider, squarer jaw below it.
const HEAD = { top: 1.2, z: 0.94 };
const widen = y => 1.04 + 0.13 * Math.min(1, Math.max(0, (0.3 - y) / 0.7));
function shapeHead(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), sx = widen(y), sy = y > 0 ? HEAD.top : 1;
    v.set(n.getX(i) / sx, n.getY(i) / sy, n.getZ(i) / HEAD.z).normalize(); n.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, p.getX(i) * sx, y * sy, p.getZ(i) * HEAD.z);
  }
  return geo;
}
// A point on the shaped head, given as a direction on the unit ball.
function onHead(th, ph, r = 1) { const v = dir(th, ph, r); return v.set(v.x * widen(v.y), v.y * (v.y > 0 ? HEAD.top : 1), v.z * HEAD.z); }
function headNormal(th, ph) { const v = dir(th, ph); return v.set(v.x / widen(v.y), v.y / (v.y > 0 ? HEAD.top : 1), v.z / HEAD.z).normalize(); }

// The part of the scalp that keeps its hair: both sides and the back, bald on top.
function scalpPatch() {
  const src = new THREE.SphereGeometry(1.012, 72, 48).toNonIndexed(), p = src.attributes.position, pos = [], nor = [], c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(new THREE.Vector3().fromBufferAttribute(p, i + k)); c.divideScalar(3);
    const side = Math.abs(c.x) > 0.52 && c.z < 0.42 && c.y > -0.45 && c.y < 0.72 - Math.max(0, c.z) * 0.6, back = c.z < -0.45 && c.y > -0.55 && c.y < 0.62;
    if (!side && !back) continue;
    for (let k = 0; k < 3; k++) { const v = new THREE.Vector3().fromBufferAttribute(p, i + k); pos.push(v.x, v.y, v.z); v.normalize(); nor.push(v.x, v.y, v.z); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return shapeHead(g);
}

const twill = (repeat) => texture('twill', 256, (g, s) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, s, s); g.lineWidth = 2.2;
  for (let i = -s; i < s * 2; i += 6) { g.strokeStyle = '#b4b4b4'; g.beginPath(); g.moveTo(i, 0); g.lineTo(i - s, s); g.stroke(); g.strokeStyle = '#555'; g.beginPath(); g.moveTo(i + 3, 0); g.lineTo(i + 3 - s, s); g.stroke(); }
  const r = rng(3); for (let i = 0; i < 2500; i++) { const v = 90 + r() * 80 | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(r() * s, r() * s, 1.5, 1.5); }
}, repeat, false);
function suiting(color, repeat = [14, 14]) {
  const c = new THREE.Color(color);
  return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.9, sheen: 0.35, sheenRoughness: 0.6, sheenColor: c.clone().lerp(new THREE.Color('#ffffff'), 0.4), bumpMap: twill(repeat), bumpScale: 1.4, side: THREE.DoubleSide });
}
const fleece = (color, more = {}) => plush(color, { length: 0.024, density: 170, shag: 0.12, clump: 14, root: 0.86, taper: 0.35, ...more });
const fluff = (color, more = {}) => plush(color, { length: 0.19, density: 24, shag: 0.42, clump: 4, root: 0.66, taper: 0.7, ...more });

function lapel(side, material) {
  const pts = [[0.3, -0.97], [0.6, -0.93], [0.69, -1.22], [0.53, -1.28], [0.57, -1.37], [0.05, -1.97], [0, -1.86]];
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * side, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
  const m = new THREE.Mesh(g, material); m.position.z = 0.64; m.rotation.y = side * 0.1; return m;
}

function buildEye(def, side, lidMat) {
  const R = 0.215, eye = new THREE.Group(), th = Math.PI / 2 - side * 0.31, ph = -0.4;
  eye.position.copy(onHead(th, ph, 0.985));
  eye.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), headNormal(th, ph));
  eye.scale.set(0.92, 1.12, 0.5);
  const gloss = (color, rough = 0.18) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.08 });
  const white = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), gloss('#fbfbf9', 0.3));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.985, 0.014, 8, 40), new THREE.MeshStandardMaterial({ color: '#1b1a1c', roughness: 0.6 }));
  const gaze = new THREE.Group();
  const cap = (angle, r, mat) => { const g = new THREE.SphereGeometry(r, 28, 10, 0, TAU, 0, angle); g.rotateX(Math.PI / 2); return new THREE.Mesh(g, mat); };
  gaze.add(cap(0.72, R * 1.012, gloss('#0f1512')), cap(0.64, R * 1.02, gloss(def.iris)), cap(0.36, R * 1.03, gloss('#121113')));
  const glint = new THREE.Mesh(new THREE.SphereGeometry(R * 0.075, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  glint.position.set(-R * 0.16, R * 0.18, R * 1.02); gaze.add(glint);
  const lid = new THREE.Group();
  lid.add(furry(new THREE.SphereGeometry(R * 1.07, 28, 12, 0, TAU, 0, Math.PI / 2), lidMat));
  eye.add(white, rim, gaze, lid);
  return { eye, gaze, lid };
}

function buildHand(side, skin) {
  const hand = new THREE.Group();
  const palm = furry(new THREE.SphereGeometry(1, 20, 16), skin); palm.scale.set(0.24, 0.2, 0.1); hand.add(palm);
  for (let i = 0; i < 4; i++) {
    const g = new THREE.CapsuleGeometry(0.052, 0.15, 4, 10); g.rotateZ(Math.PI / 2);
    const f = furry(g, skin), a = (i - 1.5) * 0.3;
    f.position.set(side * (0.2 + Math.cos(a) * 0.08), Math.sin(a) * 0.19 + 0.01, 0); f.rotation.z = side * a; hand.add(f);
  }
  const tg = new THREE.CapsuleGeometry(0.056, 0.11, 4, 10), thumb = furry(tg, skin);
  thumb.position.set(side * 0.04, 0.2, 0.02); thumb.rotation.z = -side * 0.35; hand.add(thumb);
  return hand;
}

export function createPuppet(def) {
  const root = new THREE.Group(), sway = new THREE.Group(), neck = new THREE.Group(), head = new THREE.Group(), torso = new THREE.Group();
  root.add(sway); sway.add(neck, torso); neck.add(head);
  sway.position.y = -3.4;                       // the puppeteer's wrist: the whole puppet leans from here
  neck.position.y = 3.4 - 0.85; head.position.y = 0.85; torso.position.y = 3.4; neck.scale.setScalar(1.1);   // torso is authored around the head centre

  const skin = fleece(def.skin), hairMat = fluff(def.hair);
  const p1 = MOUTH_PLANE, p2 = MOUTH_PLANE + JAW_SPAN, te = MOUTH_EDGE;

  // ----- head -----
  const skull = furry(shapeHead(merge([patch(1, 0, Math.PI, p2, p1 + TAU, 44, 72), patch(1, 0, te, p1, p2, 12, 24), patch(1, Math.PI - te, Math.PI, p1, p2, 12, 24)])), skin);
  const jaw = new THREE.Group();
  const jawShell = furry(shapeHead(merge([patch(0.99, te, Math.PI - te, p1, p2, 26, 30)])), skin);
  const red = felt('#d21f26'), dark = felt('#3a0a10'), wall = felt('#a8141c');
  const plateGeo = r => shapeHead(plate(r).rotateX(p1));
  const roof = new THREE.Mesh(plateGeo(0.995), red), floor = new THREE.Mesh(plateGeo(0.985), red);
  // throat shadow where the plates meet, then the tongue with its darker outline and centre crease
  const throat = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), dark); throat.scale.set(0.42, 0.04, 0.2);
  const mouthFrame = new THREE.Group(); mouthFrame.rotation.x = p1;
  throat.position.set(0, 0.03, 0.16);
  const edge = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14), felt('#7a3f73')); edge.scale.set(0.47, 0.05, 0.4); edge.position.set(0, 0.03, 0.56);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14), felt('#c98ac6')); tongue.scale.set(0.44, 0.07, 0.37); tongue.position.set(0, 0.045, 0.56);
  const crease = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.36), felt('#6b3566')); crease.position.set(0, 0.115, 0.62);
  mouthFrame.add(throat, edge, tongue, crease);
  jaw.add(jawShell, floor, mouthFrame);
  const upperThroat = throat.clone(); upperThroat.position.set(0, -0.03, 0.16); const roofFrame = new THREE.Group(); roofFrame.rotation.x = p1; roofFrame.add(upperThroat);
  head.add(skull, roof, roofFrame, jaw, new THREE.Mesh(shapeHead(cheekWall(1, 1)), wall), new THREE.Mesh(shapeHead(cheekWall(1, -1)), wall));

  const nose = furry(new THREE.SphereGeometry(0.2, 28, 20), fleece(def.nose));
  nose.position.copy(onHead(Math.PI / 2, -0.08, 1.1)); nose.scale.set(1, 1.05, 1.05); head.add(nose);
  for (const side of [-1, 1]) {
    const ear = furry(new THREE.SphereGeometry(0.19, 18, 14), skin);
    ear.position.set(side * 1.12, -0.05, -0.02); ear.scale.set(0.5, 1, 0.75); head.add(ear);
  }
  head.add(furry(scalpPatch(), hairMat));
  // moustache: two tufts sweeping out from under the nose
  for (const side of [-1, 1]) {
    const g = new THREE.CapsuleGeometry(0.075, 0.3, 6, 14); g.rotateZ(Math.PI / 2);
    const tuft = furry(g, fluff(def.hair, { length: 0.1, density: 44, shag: 0.9 }));
    tuft.position.copy(onHead(Math.PI / 2 - side * 0.27, 0.06, 1.03)); tuft.rotation.set(0, side * 0.3, -side * 0.2); head.add(tuft);
  }
  const lidMat = fleece(new THREE.Color(def.skin).offsetHSL(0, 0, -0.03), { length: 0.012 });
  const eyes = [-1, 1].map(side => buildEye(def, side, lidMat)); eyes.forEach(e => head.add(e.eye));
  const browMat = fluff(def.hair, { length: 0.07, density: 50, shag: 0.6 });
  const brows = [-1, 1].map(side => {
    const pivot = new THREE.Group(), g = new THREE.CapsuleGeometry(0.055, 0.24, 6, 12); g.rotateZ(Math.PI / 2);
    pivot.add(furry(g, browMat)); head.add(pivot); return { pivot, side };
  });

  // ----- suit -----
  const suit = suiting(def.suit), shirt = new THREE.MeshStandardMaterial({ color: def.shirt, roughness: 0.85, bumpMap: weaveMap([40, 40]), bumpScale: 0.6, side: THREE.DoubleSide });
  const profile = [[1.07, -2.98], [0.97, -2.3], [1.0, -1.5], [0.93, -1.07], [0.4, -0.8], [0.0, -0.72]].map(([r, y]) => new THREE.Vector2(r, y));
  const jacket = new THREE.Mesh(new THREE.LatheGeometry(profile, 56), suit); jacket.scale.z = 0.62; torso.add(jacket);
  const vee = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[-0.36, -0.95], [0.36, -0.95], [0, -1.9]].map(([x, y]) => new THREE.Vector2(x, y)))), shirt);
  vee.position.z = 0.636; torso.add(vee, lapel(1, suit), lapel(-1, suit));
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 1.05, 0.01), new THREE.MeshStandardMaterial({ color: new THREE.Color(def.suit).multiplyScalar(0.55), roughness: 1 }));
  seam.position.set(0.03, -2.46, 0.628); seam.rotation.x = -0.035; torso.add(seam);
  const buttonMat = new THREE.MeshPhysicalMaterial({ color: '#141316', roughness: 0.35, clearcoat: 0.6 });
  for (const y of [-2.12, -2.52]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.035, 20), buttonMat); b.rotation.x = Math.PI / 2; b.position.set(-0.03, y, 0.64 + (y + 2.3) * -0.03); torso.add(b);
  }
  const satin = new THREE.MeshPhysicalMaterial({ color: def.tie, roughness: 0.38, sheen: 1, sheenRoughness: 0.3, sheenColor: new THREE.Color('#ff9a8c'), clearcoat: 0.25 });
  const bow = new THREE.Group(); bow.position.set(0, -1.16, 0.7);
  for (const side of [-1, 1]) {
    const g = new THREE.ConeGeometry(0.15, 0.3, 18, 4); g.rotateZ(side * Math.PI / 2); g.translate(side * 0.17, 0, 0);
    const wing = new THREE.Mesh(g, satin); wing.scale.set(1, 1, 0.42); wing.rotation.z = side * 0.12; bow.add(wing);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 12), satin); knot.scale.set(1, 1.2, 0.9); bow.add(knot); torso.add(bow);

  const arms = [-1, 1].map(side => {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.82, -1.4, 0.04);
    const g = new THREE.CylinderGeometry(0.25, 0.29, 0.8, 24, 1, true); g.rotateZ(side * Math.PI / 2); g.translate(side * 0.4, 0, 0);
    const sleeve = new THREE.Mesh(g, suit); sleeve.scale.set(1, 1, 0.8);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.29, 20, 14), suit); cap.scale.set(0.8, 1, 0.8);
    const hand = buildHand(side, skin); hand.position.x = side * 0.92; hand.scale.setScalar(1.25);
    pivot.add(sleeve, cap, hand); torso.add(pivot);
    return { pivot, side };
  });
  const leather = new THREE.MeshPhysicalMaterial({ color: def.shoe, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.36, 1.75, 24), suit); leg.position.set(side * 0.42, -3.75, 0); leg.scale.z = 0.8;
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), leather); shoe.scale.set(0.42, 0.24, 0.58); shoe.position.set(side * 0.45, -4.72, 0.16);
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.41, 0.07, 24), new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.8 })); sole.scale.z = 1.38; sole.position.set(side * 0.45, -4.9, 0.16);
    torso.add(leg, shoe, sole);
  }

  root.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });

  // ---------- rig ----------
  const s = { yaw: 0, pitch: 0, roll: 0, jaw: 0, blinkL: 0, blinkR: 0, browUp: 0, browDown: 0, smile: 0, pucker: 0, gazeX: 0, gazeY: 0, x: 0, y: 0 };
  let clock = Math.random() * 10, blinkAt = 1 + Math.random() * 3, blinkPhase = 1, wave = 0;
  const ease = (key, target, rate, dt) => { s[key] += (target - s[key]) * (1 - Math.exp(-rate * dt)); };

  function update(dt, pose, opts = {}) {
    clock += dt;
    const live = !!pose, p = pose || {};
    // Untracked puppets idle: slow look-around, their own blinks.
    const idleYaw = Math.sin(clock * 0.43) * 0.12 + Math.sin(clock * 0.19 + 2) * 0.08, idleRoll = Math.sin(clock * 0.31 + 1) * 0.04;
    blinkAt -= dt; if (blinkAt < 0) { blinkAt = 2 + Math.random() * 4; blinkPhase = 0; }
    blinkPhase = Math.min(1, blinkPhase + dt * 7);
    const autoBlink = live ? 0 : Math.sin(blinkPhase * Math.PI);

    ease('yaw', live ? p.yaw : idleYaw, 16, dt); ease('pitch', live ? p.pitch : 0, 16, dt); ease('roll', live ? p.roll : idleRoll, 16, dt);
    ease('x', live ? p.x : 0, 10, dt); ease('y', live ? p.y : 0, 10, dt);
    const jawTarget = Math.max(live ? p.jaw : 0, opts.voice || 0);
    ease('jaw', jawTarget, jawTarget > s.jaw ? 38 : 22, dt);
    ease('blinkL', live ? p.blinkL : autoBlink, 40, dt); ease('blinkR', live ? p.blinkR : autoBlink, 40, dt);
    ease('browUp', live ? p.browUp : 0, 18, dt); ease('browDown', live ? p.browDown : 0, 18, dt);
    ease('smile', live ? p.smile : 0.15, 14, dt); ease('pucker', live ? p.pucker : 0, 14, dt);
    ease('gazeX', live ? p.gazeX : Math.sin(clock * 0.7) * 0.25, 20, dt); ease('gazeY', live ? p.gazeY : 0, 20, dt);

    const breathe = Math.sin(clock * 1.7) * 0.018;
    neck.rotation.set(s.pitch * 0.75 - s.jaw * 0.14, s.yaw * 0.7, s.roll * 0.6, 'YXZ');
    sway.rotation.set(s.pitch * 0.22, s.yaw * 0.38, s.roll * 0.45 - s.x * 0.22, 'YXZ');
    sway.position.x = s.x * 1.5; sway.position.y = -3.4 + s.y * 0.9 + breathe + s.jaw * 0.04;
    neck.position.y = 3.4 - 0.85 + s.jaw * 0.1;       // the top of the head lifts as the mouth opens
    jaw.rotation.x = s.jaw * JAW_MAX;
    const stretch = 1 + s.smile * 0.05 - s.pucker * 0.07;
    head.scale.set(stretch, 1 / Math.sqrt(stretch), 1);

    eyes.forEach((e, i) => {
      const blink = i ? s.blinkR : s.blinkL;
      const open = -0.62 - s.browUp * 0.3 + s.smile * 0.12 + s.browDown * 0.25;
      e.lid.rotation.x = open + (1.15 - open) * blink;
      e.gaze.rotation.set(-s.gazeY * 0.38, s.gazeX * 0.42, 0);
    });
    brows.forEach(({ pivot, side }) => {
      const lift = s.browUp * 0.12 - s.browDown * 0.08, th = Math.PI / 2 - side * 0.36, ph = -0.78 - lift;
      pivot.position.copy(onHead(th, ph, 1.02));
      pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), headNormal(th, ph));
      pivot.rotateZ(side * (-0.3 - s.browUp * 0.2 + s.browDown * 0.5));
    });
    wave = Math.max(0, wave - dt);
    arms.forEach(({ pivot, side }) => {
      const talk = s.jaw * 0.22 * Math.sin(clock * 9 + side), waving = side > 0 && wave > 0 ? 0.9 + Math.sin(clock * 14) * 0.35 : 0;
      pivot.rotation.z = side * (0.1 + Math.sin(clock * 1.3 + side) * 0.05 + talk + waving);
      pivot.rotation.y = -side * (0.22 + s.jaw * 0.1);
    });
  }
  update(0, null);

  return {
    def, root, update,
    wave() { wave = 1.6; },
    get mouth() { return s.jaw; },
    dispose() { root.traverse(m => { if (m.isMesh) { m.geometry.dispose(); } }); }
  };
}
