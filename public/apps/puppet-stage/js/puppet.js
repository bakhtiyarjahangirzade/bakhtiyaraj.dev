// Procedural plush hand puppets: a soft head with a hinged mouth plate, lidded eyes, boucle hair
// and a fabric sleeve. Everything is generated in code, so there are no model files to load.
import * as THREE from '/vendor/puppet/three.js';

const TAU = Math.PI * 2;
const MOUTH_PLANE = 0.3;        // radians below horizontal where the mouth splits the head
const JAW_SPAN = 1.75;          // how far the jaw shell wraps under the chin
const MOUTH_EDGE = 0.72;        // polar angle from the ear axis where the mouth corners sit
const JAW_MAX = 0.62;

export const CHARACTERS = [
  { id: 'anne', name: 'Anne', voice: 'kadin', skin: '#f0bd8e', hair: { style: 'long', color: '#8f4716' }, lid: '#e8a3b7', iris: '#2fa9c0', lashes: true,
    outfit: { kind: 'floral', bg: '#dfa018', flowers: ['#fff6dc', '#fff6dc', '#2a281f'], leaf: '#3b3a20', collar: '#fbf7ee' } },
  { id: 'kiz', name: 'Kız', voice: 'kiz', size: 0.92, skin: '#f2c196', hair: { style: 'pigtails', color: '#cf8433', tie: '#f29ab5' }, lid: '#ecb4c6', iris: '#2fa9c0', lashes: true,
    outfit: { kind: 'floral', bg: '#fbeedd', flowers: ['#dc3f63', '#f1879f', '#c22c4c', '#f4b7c2'], leaf: '#7aa35a', collar: '#ffffff', dense: true } },
  { id: 'baba', name: 'Baba', voice: 'kalin', skin: '#eeb88a', hair: { style: 'short', color: '#93481a' }, lid: '#d8b587', iris: '#2b2624',
    outfit: { kind: 'plaid', bg: '#f4f1ea', bands: [['#1f2a4f', 0.0, 0.34], ['#c7303a', 0.46, 0.1], ['#1f2a4f', 0.68, 0.16], ['#c7303a', 0.9, 0.05]] } },
  { id: 'dede', name: 'Dede', voice: 'dede', skin: '#efbb8e', hair: { style: 'short', color: '#f3eee3', thin: true }, lid: '#efd0ad', iris: '#2b2624', mustache: '#f1ece2', brow: '#e9e3d6',
    outfit: { kind: 'plaid', bg: '#e9dfc9', bands: [['#3f86b8', 0.0, 0.3], ['#6a4a33', 0.38, 0.2], ['#8fc0dc', 0.68, 0.14], ['#6a4a33', 0.9, 0.04]], sleeves: '#fbf8f1', collar: '#fbf8f1' } },
  { id: 'oglan', name: 'Oğlan', voice: 'oglan', size: 0.95, skin: '#f1be92', hair: { style: 'short', color: '#b96a22', thin: true }, lid: '#5a90c8', iris: '#2b2624',
    outfit: { kind: 'plaid', bg: '#e9b526', bands: [['#1d2748', 0.0, 0.26], ['#f6f1e2', 0.36, 0.05], ['#1d2748', 0.56, 0.2], ['#f0cf5a', 0.86, 0.06]] } },
  { id: 'nine', name: 'Nine', voice: 'nine', skin: '#f0bd90', hair: { style: 'bun', color: '#f5f0e5' }, lid: '#e6a4be', iris: '#2fa9c0', lashes: true, brow: '#ece6da',
    outfit: { kind: 'cardigan', bg: '#c6a0de', panel: '#63709a', flowers: ['#f2a7bd', '#ffffff', '#e06c8f'], leaf: '#8fb07a', sleeves: '#c6a0de' } },
  { id: 'tuylu', name: 'Tüylü', voice: 'dev', skin: '#1f9a96', nose: '#f08a2e', hair: { style: 'none', color: '#1f9a96' }, lid: '#177a77', iris: '#2b2624',
    fur: { length: 0.2, density: 30, shag: 0.55, clump: 5, root: 0.4 }, outfit: { kind: 'fur' } }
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

function drawFlowers(g, s, o, seed, x0 = 0, x1 = s) {
  const r = rng(seed), n = (o.dense ? 150 : 46) * (x1 - x0) / s;
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), y = r() * s, size = s * (o.dense ? 0.016 : 0.02) * (0.7 + r() * 0.6), col = o.flowers[r() * o.flowers.length | 0];
    for (const [dx, dy] of [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]) {
      g.save(); g.translate(x + dx, y + dy); g.rotate(r() * TAU);
      if (!o.dense) { g.strokeStyle = o.leaf; g.lineWidth = s * 0.006; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(size * 2, size * 2, size * 1.2, size * 5); g.stroke(); }
      g.fillStyle = o.leaf; g.beginPath(); g.ellipse(size * 1.6, size * 1.4, size * 1.1, size * 0.5, 0.8, 0, TAU); g.fill();
      g.fillStyle = col;
      for (let p = 0; p < 5; p++) { g.beginPath(); g.arc(Math.cos(p * TAU / 5) * size, Math.sin(p * TAU / 5) * size, size * 0.75, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(255,220,120,.9)'; g.beginPath(); g.arc(0, 0, size * 0.4, 0, TAU); g.fill();
      g.restore();
    }
  }
}
function fabricMap(o, id) {
  if (o.kind === 'plaid') return texture('plaid' + id, 256, (g, s) => {
    g.fillStyle = o.bg; g.fillRect(0, 0, s, s);
    for (const vertical of [false, true]) for (const [col, at, w] of o.bands) {
      g.globalAlpha = 0.62; g.fillStyle = col;
      vertical ? g.fillRect(at * s, 0, w * s, s) : g.fillRect(0, at * s, s, w * s);
    }
    g.globalAlpha = 0.1; g.strokeStyle = '#000'; g.lineWidth = 1;
    for (let i = -s; i < s; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s, s); g.stroke(); }
    g.globalAlpha = 1;
  }, [4, 2.4]);
  if (o.kind === 'cardigan') return texture('cardigan' + id, 512, (g, s) => {
    g.fillStyle = o.bg; g.fillRect(0, 0, s, s);
    g.fillStyle = o.panel; g.fillRect(s * 0.16, 0, s * 0.18, s);          // front opening shows the dress
    g.save(); g.beginPath(); g.rect(s * 0.16, 0, s * 0.18, s); g.clip();
    drawFlowers(g, s, { ...o, dense: true }, 31, s * 0.16, s * 0.34); g.restore();
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(s * 0.155, 0, s * 0.012, s); g.fillRect(s * 0.335, 0, s * 0.012, s);
  }, [1, 1]);
  return texture('floral' + id, 512, (g, s) => { g.fillStyle = o.bg; g.fillRect(0, 0, s, s); drawFlowers(g, s, o, 11); }, [2, 1.4]);
}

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
    if (vFur > furTip || length(furIn) > 0.6 * (1.0 - 0.8 * vFur / furTip)) discard;
  }
`;
function plush(color, { length = 0.05, density = 70, shag = 0.25, clump = 9, root = 0.5 } = {}) {
  const c = new THREE.Color(color);
  const m = new THREE.MeshPhysicalMaterial({
    color: c, roughness: 1, sheen: 0.5, sheenRoughness: 0.5, sheenColor: c.clone().lerp(new THREE.Color('#ffffff'), 0.3), side: THREE.DoubleSide
  });
  const u = { furLength: { value: length }, furDensity: { value: density }, furShag: { value: shag }, furClump: { value: clump }, furRoot: { value: root }, furLayers: { value: FUR_LAYERS } };
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = 'uniform float furLength, furDensity, furShag, furClump, furLayers;\nvarying float vFur;\nvarying vec3 vFurPos;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + FUR_VERTEX);
    shader.fragmentShader = 'uniform float furRoot;\nvarying float vFur;\nvarying vec3 vFurPos;\n' + shader.fragmentShader
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + FUR_FRAGMENT)
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= mix(furRoot, 1.08, vFur);');
  };
  m.customProgramCacheKey = () => 'fur';
  return m;
}
const FUR_LAYERS = 22;
// A mesh drawn FUR_LAYERS times; `places` puts copies of it (hair curls) at several positions.
function furry(geometry, material, places = null) {
  const list = places || [new THREE.Matrix4()], mesh = new THREE.InstancedMesh(geometry, material, list.length * FUR_LAYERS);
  list.forEach((m, i) => { for (let l = 0; l < FUR_LAYERS; l++) mesh.setMatrixAt(i * FUR_LAYERS + l, m); });
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}
function felt(color) { return new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide, bumpMap: fuzzMap([6, 6]), bumpScale: 1.2 }); }
function cloth(o, id) {
  return new THREE.MeshPhysicalMaterial({ map: fabricMap(o, id), roughness: 0.92, sheen: 0.15, sheenRoughness: 0.7, sheenColor: new THREE.Color('#ffffff'), bumpMap: weaveMap([70, 46]), bumpScale: 1.6 });
}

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

function hairPoints(style, thin) {
  if (style === 'none') return [];
  const pts = [], r = rng(style.length * 13 + 5), n = 520;
  const line = z => (z > 0 ? 0.46 + 0.44 * z : 0.46 + 0.85 * z) + (thin ? 0.05 : 0);
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + 0.5) / n, rad = Math.sqrt(1 - y * y), a = i * 2.399963;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    if (y > line(z)) pts.push([x * 1.03, y * 1.0, z * 0.98, 0.115 + r() * 0.06]);
  }
  const blob = (cx, cy, cz, radius, count, size = 0.15) => {
    for (let i = 0; i < count; i++) {
      const u = r() * 2 - 1, a = r() * TAU, q = Math.cbrt(r()) * radius, s = Math.sqrt(1 - u * u);
      pts.push([cx + s * Math.cos(a) * q, cy + u * q, cz + s * Math.sin(a) * q, size * (0.8 + r() * 0.5)]);
    }
  };
  if (style === 'long') for (const side of [-1, 1]) for (let i = 0; i < 46; i++) {
    const t = i / 45, wave = Math.sin(t * 9 + side) * 0.06;
    pts.push([side * (0.98 + 0.22 * Math.sin(t * 2.6) + wave) + (r() - 0.5) * 0.12, 0.5 - t * 1.75, -0.05 + (r() - 0.5) * 0.5 - t * 0.1, 0.15 + r() * 0.07]);
    if (i % 2) pts.push([side * (0.75 + r() * 0.3), 0.2 - t * 1.6, -0.55 - r() * 0.25, 0.16 + r() * 0.06]);
  }
  if (style === 'pigtails') for (const side of [-1, 1]) blob(side * 1.3, 0.22, -0.08, 0.36, 44, 0.16);
  if (style === 'bun') blob(0, 1.12, -0.22, 0.3, 38, 0.15);
  return pts;
}

function curls(points, material) {
  const places = points.map(([x, y, z, r]) => new THREE.Matrix4().makeScale(r, r, r).setPosition(x, y, z));
  return furry(new THREE.SphereGeometry(1, 12, 9), material, places);
}

function buildEye(def, side, lift) {
  const R = 0.2, eye = new THREE.Group();
  const n = dir(Math.PI / 2 - side * 0.36, -0.4);
  eye.position.copy(n).multiplyScalar(0.975 + lift);
  eye.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n.clone().normalize());
  eye.scale.set(1, 1, 0.6);
  const white = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 20), new THREE.MeshPhysicalMaterial({ color: '#fbfbf8', roughness: 0.25, clearcoat: 0.6 }));
  const gaze = new THREE.Group();
  const cap = (angle, r, color) => {
    const g = new THREE.SphereGeometry(r, 24, 8, 0, TAU, 0, angle); g.rotateX(Math.PI / 2);
    return new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color, roughness: 0.2, clearcoat: 1 }));
  };
  gaze.add(cap(0.56, R * 1.012, def.iris), cap(0.33, R * 1.022, '#14110f'));
  const glint = new THREE.Mesh(new THREE.SphereGeometry(R * 0.085, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  glint.position.set(-R * 0.14, R * 0.16, R * 1.0); gaze.add(glint);
  const lid = new THREE.Group();
  lid.add(furry(new THREE.SphereGeometry(R * 1.09, 28, 12, 0, TAU, 0, Math.PI / 2), plush(def.lid, { length: 0.018, density: 110, root: 0.7 })));
  if (def.lashes) {
    const g = new THREE.TorusGeometry(R * 1.1, 0.016, 6, 28, Math.PI); g.rotateX(Math.PI / 2);
    lid.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#1a1512', roughness: 0.8 })));
  }
  eye.add(white, gaze, lid);
  return { eye, gaze, lid };
}

export function createPuppet(def) {
  const root = new THREE.Group(), sway = new THREE.Group(), neck = new THREE.Group(), head = new THREE.Group();
  root.add(sway); sway.add(neck); neck.add(head);
  sway.position.y = -3.4;                       // the puppeteer's wrist: the whole puppet leans from here
  neck.position.y = 3.4 - 0.78; head.position.y = 0.78;
  const size = def.size || 1; root.scale.setScalar(size);

  const fur = def.fur || {}, o = def.outfit;
  const skin = plush(def.skin, { length: 0.05, density: 78, shag: 0.3, root: 0.62, ...fur });
  const hairMat = plush(def.hair.color, { length: 0.62, density: 9, shag: 1.1, clump: 2.2, root: 0.4 });
  const p1 = MOUTH_PLANE, p2 = MOUTH_PLANE + JAW_SPAN, te = MOUTH_EDGE;

  // head shell (everything but the jaw) and jaw
  const skull = furry(merge([patch(1, 0, Math.PI, p2, p1 + TAU, 36, 60), patch(1, 0, te, p1, p2, 10, 20), patch(1, Math.PI - te, Math.PI, p1, p2, 10, 20)]), skin);
  const jaw = new THREE.Group();
  const jawShell = furry(merge([patch(0.985, te, Math.PI - te, p1, p2, 22, 26)]), skin);
  const red = felt('#c5121f'), deep = felt('#7d0b16');
  const roof = new THREE.Mesh(plate(0.995), red); roof.rotation.x = p1;
  const floor = new THREE.Mesh(plate(0.985), red); floor.rotation.x = p1;
  const tongueFrame = new THREE.Group(); tongueFrame.rotation.x = p1;
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), felt('#f08a9d'));
  tongue.scale.set(0.33, 0.06, 0.34); tongue.position.set(0, 0.035, 0.56);
  const groove = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.42), felt('#c9576f')); groove.position.set(0, 0.097, 0.6);
  tongueFrame.add(tongue, groove);
  jaw.add(jawShell, floor, tongueFrame);
  head.add(skull, roof, jaw, new THREE.Mesh(cheekWall(1, 1), deep), new THREE.Mesh(cheekWall(1, -1), deep));

  const nose = furry(new THREE.SphereGeometry(0.2, 24, 18), plush(def.nose || new THREE.Color(def.skin).offsetHSL(0, 0.06, -0.04), { length: 0.02, density: 120, root: 0.75 }));
  nose.position.copy(dir(Math.PI / 2, -0.03, 1.07 + (fur.length || 0) * 0.6)); nose.scale.set(1.05, 1, 1); head.add(nose);
  for (const side of [-1, 1]) {
    const ear = furry(new THREE.SphereGeometry(0.2, 18, 14), skin);
    ear.position.set(side * 1.0, 0.02, -0.06); ear.scale.set(0.55, 1, 0.8); head.add(ear);
  }

  const eyes = [-1, 1].map(side => buildEye(def, side, (fur.length || 0) * 0.75));
  const browLift = (fur.length || 0) * 0.9;
  const browMat = plush(def.brow || def.hair.color, { length: 0.03, density: 90, shag: 0.4 });
  const brows = [-1, 1].map(side => {
    const pivot = new THREE.Group(), g = new THREE.CapsuleGeometry(0.036, 0.2, 4, 10); g.rotateZ(Math.PI / 2);
    const b = furry(g, browMat); pivot.add(b); head.add(pivot);
    return { pivot, side };
  });
  eyes.forEach(e => head.add(e.eye));

  const hairPts = hairPoints(def.hair.style, def.hair.thin); if (hairPts.length) head.add(curls(hairPts, hairMat));
  if (def.hair.tie) for (const side of [-1, 1]) {
    const tie = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), felt(def.hair.tie)); tie.position.set(side * 0.97, 0.3, -0.06); head.add(tie);
  }
  if (def.mustache) {
    const pts = [];
    for (let i = -5; i <= 5; i++) { const t = i / 5, v = dir(Math.PI / 2 - t * 0.5, 0.17 + Math.abs(t) * 0.1, 1.03); pts.push([v.x, v.y, v.z, 0.1 - Math.abs(t) * 0.035]); }
    head.add(curls(pts, plush(def.mustache, { length: 0.6, density: 7, shag: 0.6, clump: 3 })));
  }
  head.scale.set(1.07, 0.96, 0.96);

  // sleeve body, collar, arms
  const fabric = o.kind === 'fur' ? skin : cloth(o, def.id);
  const profile = [[0.0, -0.5], [0.4, -0.62], [0.46, -0.85], [0.78, -1.02], [0.97, -1.3], [1.02, -1.7], [1.08, -2.6], [1.16, -3.7]].reverse().map(([r, y]) => new THREE.Vector2(r, y));
  const bodyGeo = new THREE.LatheGeometry(profile, 48); bodyGeo.rotateY(-Math.PI / 2 - TAU * 0.25);
  const body = o.kind === 'fur' ? furry(bodyGeo, fabric) : new THREE.Mesh(bodyGeo, fabric); body.scale.z = 0.7; body.position.y = 3.4;
  sway.add(body);
  if (o.collar) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.11, 10, 32), felt(o.collar));
    collar.rotation.x = Math.PI / 2; collar.scale.set(1, 0.72, 0.8); collar.position.y = 3.4 - 0.93; sway.add(collar);
  }
  const sleeveMat = o.sleeves ? plush(o.sleeves, { length: 0.03, density: 90 }) : fabric;
  const arms = [-1, 1].map(side => {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.8, 3.4 - 1.42, 0.06);
    const g = new THREE.CapsuleGeometry(0.25, 0.5, 6, 16); g.rotateZ(Math.PI / 2); g.translate(side * 0.36, 0, 0);
    const sleeve = sleeveMat === fabric && o.kind !== 'fur' ? new THREE.Mesh(g, sleeveMat) : furry(g, sleeveMat);
    const hand = furry(new THREE.SphereGeometry(0.25, 18, 14), skin); hand.position.x = side * 0.84; hand.scale.set(1.15, 0.85, 0.65);
    const thumb = furry(new THREE.SphereGeometry(0.1, 10, 8), skin); thumb.position.set(side * 0.8, 0.2, 0.06);
    pivot.add(sleeve, hand, thumb); sway.add(pivot);
    return { pivot, side };
  });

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
    jaw.rotation.x = s.jaw * JAW_MAX;
    const stretch = 1 + s.smile * 0.05 - s.pucker * 0.07;
    head.scale.set(1.07 * stretch, 0.96 / Math.sqrt(stretch) * (1 + s.jaw * 0.02), 0.96);

    eyes.forEach((e, i) => {
      const blink = i ? s.blinkR : s.blinkL;
      const open = -0.1 - s.browUp * 0.45 + s.smile * 0.08 + s.browDown * 0.12;
      e.lid.rotation.x = open + (1.15 - open) * blink;
      e.gaze.rotation.set(-s.gazeY * 0.38, s.gazeX * 0.42, 0);
    });
    brows.forEach(({ pivot, side }) => {
      const lift = s.browUp * 0.13 - s.browDown * 0.07, v = dir(Math.PI / 2 - side * 0.37, -0.75 - lift, 1.015 + browLift);
      pivot.position.copy(v);
      pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v.clone().normalize());
      pivot.rotateZ(side * (-0.12 - s.browUp * 0.25 + s.browDown * 0.4));
    });
    wave = Math.max(0, wave - dt);
    arms.forEach(({ pivot, side }) => {
      const talk = s.jaw * 0.22 * Math.sin(clock * 9 + side), waving = side > 0 && wave > 0 ? 0.9 + Math.sin(clock * 14) * 0.35 : 0;
      pivot.rotation.z = side * (0.1 + Math.sin(clock * 1.3 + side) * 0.05 + talk + waving);
      pivot.rotation.y = -side * (0.18 + s.jaw * 0.1);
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
