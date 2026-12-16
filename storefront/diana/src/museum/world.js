// Architecture of the museum: a night-time picture gallery. Slate-painted plaster, oak herringbone,
// limestone door cases, brass fittings, track spots on every picture.
// Surfaces use photographed PBR sets from Poly Haven (CC0); see ../../ASSETS.md.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import * as T from './textures.js';

const urls = import.meta.glob('./tex/*', { eager: true, query: '?url', import: 'default' });
const url = name => urls[`./tex/${name}`];

export const HALL = { W: 10, H: 6.6, END: -60, VEST: 14, GAP: 7, FIRST: -7, DOOR_W: 3.4, DOOR_H: 4.6, SCALE: 0.025, WALLS: [-17.5, -31.5, -45.5], PORTAL_W: 4.4, PORTAL_H: 5.1 };

// Texture coordinates in metres, so one material tiles correctly on every box and wall.
function metricUV(geo, tile) {
  const uv = geo.attributes.uv, p = geo.parameters;
  if (geo.type === 'BoxGeometry') {
    const dims = [[p.depth, p.height], [p.depth, p.height], [p.width, p.depth], [p.width, p.depth], [p.width, p.height], [p.width, p.height]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / tile, uv.getY(k) * dims[f][1] / tile); }
  } else {
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * p.width / tile, uv.getY(i) * p.height / tile);
  }
  return geo;
}

async function loadSet(loader, name, { aniso, normal = true, arm = true }) {
  const load = async (file, srgb) => {
    const t = await loader.loadAsync(url(file));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = aniso;
    return t;
  };
  const [map, normalMap, armMap] = await Promise.all([
    load(`${name}-diff.webp`, true),
    normal ? load(`${name}-nor.webp`, false) : null,
    arm ? load(`${name}-arm.webp`, false) : null
  ]);
  return { map, normalMap, armMap };
}

export async function loadEnvironment(renderer) {
  const hdr = await new HDRLoader().loadAsync(url('museum.hdr'));
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(hdr).texture;
  hdr.dispose(); pmrem.dispose();
  return env;
}

export async function buildWorld(scene, { quality, signText, aniso }) {
  const { W, H, END, VEST, DOOR_W, DOOR_H, WALLS, PORTAL_W, PORTAL_H } = HALL;
  const L = -END;
  const root = new THREE.Group();
  scene.add(root);
  const aoHide = [];     // transparent helpers that must stay out of the ambient-occlusion depth pass

  const loader = new THREE.TextureLoader();
  const lite = quality === 'low';
  const [floorT, lobbyT, wallT, stoneT, woodT, leatherT] = await Promise.all([
    loadSet(loader, 'floor', { aniso }),
    loadSet(loader, 'lobby', { aniso }),
    loadSet(loader, 'wall', { aniso, arm: false }),
    loadSet(loader, 'stone', { aniso }),
    loadSet(loader, 'wood', { aniso, normal: !lite }),
    loadSet(loader, 'leather', { aniso, arm: false })
  ]);
  const pbr = (t, { tile, color = 0xffffff, rough = 1, normal = 1, metal = 0, env = 1, turn = false, even = false }) => {
    const pick = tex => {
      if (!tex || !turn) return tex;
      const c = tex.clone(); c.rotation = Math.PI / 2; c.needsUpdate = true; return c;
    };
    const m = new THREE.MeshStandardMaterial({ map: pick(t.map), color, roughness: rough, metalness: metal, envMapIntensity: env });
    if (t.normalMap) { m.normalMap = pick(t.normalMap); m.normalScale.setScalar(normal); }
    if (t.armMap) { m.aoMap = pick(t.armMap); if (!even) m.roughnessMap = m.aoMap; }
    m.userData.tile = tile;
    return m;
  };
  const mFloor = pbr(floorT, { tile: 2.3, rough: 0.64, normal: 0.5, color: 0x8d867e, env: 0.12, even: true });
  const mLobby = pbr(lobbyT, { tile: 4.2, rough: 0.3, normal: 0.45, color: 0x3a3a3b, env: 0.06 });
  const mSlate = pbr(wallT, { tile: 3.2, rough: 0.92, normal: 0.5, color: 0x5d7286 });
  const mCeil = pbr(wallT, { tile: 3.2, rough: 0.95, normal: 0.25, color: 0x8d8982 });
  const mCeilLobby = pbr(wallT, { tile: 3.2, rough: 0.95, normal: 0.25, color: 0x8b8379 });
  const mStone = pbr(stoneT, { tile: 4.2, rough: 0.9, normal: 1.0, color: 0xc9c4bb });
  const mWood = pbr(woodT, { tile: 1.7, rough: 0.48, normal: 0.5, color: 0xd9cfc6, env: 1.3 });
  const mWoodV = pbr(woodT, { tile: 1.7, rough: 0.46, normal: 0.5, color: 0xd9cfc6, env: 1.3, turn: true });
  const mLeather = pbr(leatherT, { tile: 0.7, rough: 0.55, normal: 0.9 });
  const mBrass = new THREE.MeshStandardMaterial({ color: 0xb48f4c, metalness: 1, roughness: 0.3 });
  const mBlack = new THREE.MeshStandardMaterial({ color: 0x0d0d0e, metalness: 0.6, roughness: 0.45 });
  const mGlass = new THREE.MeshStandardMaterial({ color: 0xdfe8e6, transparent: true, opacity: 0.2, roughness: 0.02, metalness: 0.55, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 3.2 });
  for (const m of [mBrass, mBlack, mGlass]) m.userData.tile = 1;

  const add = (geo, mat, x, y, z, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const tileOf = mat => (Array.isArray(mat) ? mat[4] : mat).userData.tile || 1;
  const box = (w, h, d, mat, x, y, z, parent) => add(metricUV(new THREE.BoxGeometry(w, h, d), tileOf(mat)), mat, x, y, z, parent);
  const wall = (w, h, mat, x, y, z, ry, parent) => { const m = add(metricUV(new THREE.PlaneGeometry(w, h), tileOf(mat)), mat, x, y, z, parent); m.rotation.y = ry; return m; };
  const cyl = (rt, rb, h, mat, x, y, z, parent, seg = 16) => add(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, parent);

  // ---- Shell ----
  wall(L, H, mSlate, -W / 2, H / 2, END / 2, Math.PI / 2);
  wall(L, H, mSlate, W / 2, H / 2, END / 2, -Math.PI / 2);
  wall(W, H, mSlate, 0, H / 2, END, 0);
  wall(VEST, H, mStone, -W / 2, H / 2, VEST / 2, Math.PI / 2);
  wall(VEST, H, mStone, W / 2, H / 2, VEST / 2, -Math.PI / 2);
  wall(W, H, mStone, 0, H / 2, VEST, Math.PI);
  add(metricUV(new THREE.PlaneGeometry(W, L), 3.2), mCeil, 0, H, END / 2).rotation.x = Math.PI / 2;
  add(metricUV(new THREE.PlaneGeometry(W, VEST), 3.2), mCeilLobby, 0, H, VEST / 2).rotation.x = Math.PI / 2;
  box(W, 0.07, 0.07, mStone, 0, H - 0.035, VEST - 0.035);
  for (const s of [-1, 1]) box(0.07, 0.07, VEST, mStone, s * (W / 2 - 0.035), H - 0.035, VEST / 2);

  // Skirting and cornice in limestone, a brass hanging rail under the cornice
  for (const s of [-1, 1]) {
    box(0.06, 0.34, L, mStone, s * (W / 2 - 0.03), 0.17, END / 2);
    box(0.16, 0.46, L, mStone, s * (W / 2 - 0.08), H - 0.23, END / 2);
    box(0.025, 0.025, L, mBrass, s * (W / 2 - 0.03), H - 0.62, END / 2);
    box(0.08, 0.3, VEST, mStone, s * (W / 2 - 0.04), 0.15, VEST / 2);
  }
  box(W, 0.34, 0.06, mStone, 0, 0.17, END + 0.03);
  box(W, 0.46, 0.16, mStone, 0, H - 0.23, END + 0.08);

  // A wall with a tall doorway. `front`/`back` are the materials facing +z and -z.
  function doorway(z, openW, openH, front, back, depth, c = 0.3) {
    const sideW = (W - openW) / 2;
    const mats = [back, back, back, back, front, back];
    for (const s of [-1, 1]) box(sideW, H, depth, mats, s * (openW + sideW) / 2, H / 2, z);
    box(openW, H - openH, depth, mats, 0, openH + (H - openH) / 2, z);
    // limestone case lining the opening, with a lintel and cornice over it
    const proud = depth + 0.1;
    for (const s of [-1, 1]) box(c, openH, proud, mStone, s * (openW / 2 + c / 2), openH / 2, z);
    box(openW + c * 2 + 0.24, 0.34, proud + 0.08, mStone, 0, openH + 0.17, z);
    box(openW + c * 2 + 0.42, 0.07, proud + 0.2, mStone, 0, openH + 0.375, z);
    box(openW + c * 2 + 0.52, 0.05, proud + 0.3, mStone, 0, openH + 0.435, z);
  }
  doorway(0, DOOR_W, DOOR_H, mStone, mSlate, 0.6, 0.1);
  for (const z of WALLS) {
    doorway(z, PORTAL_W, PORTAL_H, mSlate, mSlate, 0.7, 0.3);
    // a bench on each side of the doorway, facing the room ahead
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(s * 3.55, 0, z - 0.95); root.add(g);
      box(1.7, 0.1, 0.52, mLeather, 0, 0.47, 0, g);
      box(1.74, 0.06, 0.56, mWood, 0, 0.39, 0, g);
      for (const lx of [-0.72, 0.72]) box(0.07, 0.36, 0.5, mWoodV, lx, 0.18, 0, g);
    }
  }

  // ---- Ceiling: a laylight and two lighting tracks per room ----
  const rooms = [];
  const bounds = [0, ...WALLS, END];
  for (let i = 0; i < bounds.length - 1; i++) rooms.push([bounds[i], bounds[i + 1]]);
  const gc = document.createElement('canvas');
  gc.width = 256; gc.height = 256;
  const g2 = gc.getContext('2d');
  const grad = g2.createRadialGradient(128, 128, 20, 128, 128, 180);
  grad.addColorStop(0, '#b4bcc6'); grad.addColorStop(1, '#7d8794');
  g2.fillStyle = grad; g2.fillRect(0, 0, 256, 256);
  g2.strokeStyle = '#1b2026'; g2.lineWidth = 10; g2.strokeRect(0, 0, 256, 256);
  const layTex = new THREE.CanvasTexture(gc);
  layTex.wrapS = layTex.wrapT = THREE.RepeatWrapping; layTex.colorSpace = THREE.SRGBColorSpace;
  const mLay = new THREE.MeshBasicMaterial({ map: layTex });
  mLay.color.setScalar(0.3);
  mLay.userData.tile = 1.1;
  for (const [a, b] of rooms) {
    const len = a - b - 3.4, zc = (a + b) / 2;
    const lay = add(metricUV(new THREE.PlaneGeometry(3.3, len), 1.1), mLay, 0, H - 0.05, zc);
    lay.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) box(0.12, 0.1, len + 0.24, mStone, s * 1.71, H - 0.05, zc);
    for (const e of [-1, 1]) box(3.54, 0.1, 0.12, mStone, 0, H - 0.05, zc + e * (len / 2 + 0.06));
    for (const s of [-1, 1]) box(0.05, 0.04, a - b - 1.6, mBlack, s * (W / 2 - 2.5), H - 0.02, zc);
  }
  box(0.05, 0.04, 9, mBlack, 0, H - 0.02, END + 6);

  // ---- Floors: polished stone in the lobby, oak herringbone in the rooms, both mirroring the space ----
  const floors = [
    add(metricUV(new THREE.PlaneGeometry(W, VEST), 4.2), mLobby, 0, 0, VEST / 2),
    add(metricUV(new THREE.PlaneGeometry(W, L), 2.3), mFloor, 0, 0, END / 2)
  ];
  for (const f of floors) { f.rotation.x = -Math.PI / 2; f.receiveShadow = true; }
  let mirror = null;
  const reflStrength = { value: 1 };
  if (quality !== 'low') {
    const res = quality === 'high' ? 1024 : 640;
    mirror = new Reflector(new THREE.PlaneGeometry(W, L + VEST), { textureWidth: res, textureHeight: res, clipBias: 0.003, multisample: 0 });
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.set(0, -0.02, (END + VEST) / 2);
    root.add(mirror);
    mirror.updateMatrixWorld(true);
    const toLocal = mirror.matrixWorld.clone().invert();
    const reflMatrix = new THREE.Matrix4();
    const draw = mirror.onBeforeRender;
    mirror.onBeforeRender = function (...args) {
      for (const f of floors) f.visible = false;
      draw.apply(this, args);
      for (const f of floors) f.visible = true;
      // world space -> mirror texture
      reflMatrix.copy(mirror.material.uniforms.textureMatrix.value).multiply(toLocal);
    };
    const tRefl = { value: mirror.getRenderTarget().texture };
    const reflective = (mat, base, grazing) => {
      mat.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, { tRefl, reflMatrix: { value: reflMatrix }, reflStrength, reflBase: { value: base }, reflGrazing: { value: grazing } });
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform mat4 reflMatrix;\nvarying vec4 vRefl;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRefl = reflMatrix * modelMatrix * vec4( position, 1.0 );');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform sampler2D tRefl;\nuniform float reflStrength;\nuniform float reflBase;\nuniform float reflGrazing;\nvarying vec4 vRefl;')
          .replace('#include <opaque_fragment>', /* glsl */`
            vec2 ruv = vRefl.xy / vRefl.w;
            float rb = 0.0012 + roughnessFactor * 0.011;
            vec3 rc = texture2D( tRefl, ruv ).rgb * 0.28
              + ( texture2D( tRefl, ruv + vec2( rb, 0.0 ) ).rgb + texture2D( tRefl, ruv - vec2( rb, 0.0 ) ).rgb ) * 0.16
              + ( texture2D( tRefl, ruv + vec2( 0.0, rb * 2.2 ) ).rgb + texture2D( tRefl, ruv - vec2( 0.0, rb * 2.2 ) ).rgb ) * 0.12
              + ( texture2D( tRefl, ruv + vec2( 0.0, rb * 5.0 ) ).rgb + texture2D( tRefl, ruv - vec2( 0.0, rb * 5.0 ) ).rgb ) * 0.08;
            float rf = pow( 1.0 - clamp( dot( normalize( vViewPosition ), normal ), 0.0, 1.0 ), 5.0 );
            outgoingLight += rc * ( reflBase + reflGrazing * rf ) * ( 1.0 - roughnessFactor * 0.5 ) * reflStrength;
            #include <opaque_fragment>`);
      };
    };
    reflective(mLobby, 0.06, 0.94);
    reflective(mFloor, 0.025, 0.6);
    aoHide.push(mirror);
  }

  // ---- Track spots ----
  const canGeo = new THREE.CylinderGeometry(0.075, 0.06, 0.26, 20);
  canGeo.rotateX(Math.PI / 2);
  const lensGeo = new THREE.CircleGeometry(0.058, 20);
  const mLens = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.9, 2.6) });
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(1.0, 0.9, 0.76) }, uStrength: { value: 0.045 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vT; void main(){ vT = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uStrength; varying vec3 vN; varying vec3 vV; varying float vT; void main(){ float rim = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); float along = smoothstep(0.0, 0.03, vT) * pow(1.0 - vT, 1.6); gl_FragColor = vec4(uColor * rim * along * uStrength, 0.0); }'
  });
  const zones = { lobby: [], gallery: [] };
  // A ceiling spot aimed at `target`, standing `out` metres off the wall along `normal`.
  function addSpot(target, normal, { out = 2.5, spread = 1.6, power = 150, beam = true } = {}) {
    const from = new THREE.Vector3().copy(target).addScaledVector(normal, out); from.y = H - 0.2;
    const dist = from.distanceTo(target);
    const angle = Math.min(0.62, Math.atan((spread / 2 + 0.45) / dist));
    const light = new THREE.SpotLight(0xffe9d2, power, dist + 6, angle, 0.7, 1.7);
    light.position.copy(from);
    light.target.position.copy(target);
    scene.add(light, light.target);
    const can = add(canGeo, mBlack, from.x, from.y, from.z);
    can.lookAt(target);
    const lens = add(lensGeo, mLens, 0, 0, 0, can);
    lens.position.set(0, 0, 0.131);
    cyl(0.012, 0.012, 0.2, mBlack, from.x, H - 0.1, from.z);
    if (beam && quality !== 'low') {
      const r = Math.tan(angle) * dist * 0.92;
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(r, 0.06, dist, 28, 1, true), beamMat);
      cone.position.copy(from).lerp(target, 0.5);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), target.clone().sub(from).normalize());
      cone.renderOrder = 3;
      root.add(cone);
      aoHide.push(cone);
    }
    zones.gallery.push(light);
    return light;
  }
  // A recessed downlight in the lobby ceiling.
  const discGeo = new THREE.CircleGeometry(0.06, 20);
  const trimGeo = new THREE.RingGeometry(0.06, 0.09, 24);
  const mDisc = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 4.4, 3.1) });
  function downlight(x, z, { power = 0, shadow = false } = {}) {
    add(discGeo, mDisc, x, H - 0.004, z).rotation.x = Math.PI / 2;
    add(trimGeo, mBlack, x, H - 0.003, z).rotation.x = Math.PI / 2;
    if (!power) return null;
    const light = new THREE.SpotLight(0xfff0e0, power, 13, 0.9, 1, 1.5);
    light.position.set(x, H - 0.06, z);
    light.target.position.set(x, 0, z);
    if (shadow && quality !== 'low') {
      light.castShadow = true;
      light.shadow.mapSize.set(512, 512);
      light.shadow.bias = -0.0012;
      light.shadow.camera.near = 0.5; light.shadow.camera.far = 9;
      light.shadow.autoUpdate = false; light.shadow.needsUpdate = true;
    }
    scene.add(light, light.target);
    zones.lobby.push(light);
    return light;
  }

  // ---- The brush under glass, kept as a museum vitrine ----
  const relic = new THREE.Group();
  relic.position.set(-3.35, 0, END + 4.6);
  root.add(relic);
  box(0.62, 1.05, 0.62, mStone, 0, 0.525, 0, relic);
  cyl(0.31, 0.33, 0.05, mBrass, 0, 1.075, 0, relic, 32);
  const dome = add(new THREE.SphereGeometry(0.28, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mGlass, 0, 1.6, 0, relic);
  const tube = add(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 32, 1, true), mGlass, 0, 1.35, 0, relic);
  dome.renderOrder = tube.renderOrder = 4;
  aoHide.push(dome, tube);
  const brush = new THREE.Group();
  brush.position.set(0, 1.5, 0);
  relic.add(brush);
  cyl(0.012, 0.018, 0.34, mWood, 0, 0.12, 0, brush, 10);
  cyl(0.02, 0.02, 0.07, mBrass, 0, -0.08, 0, brush, 10);
  add(new THREE.ConeGeometry(0.024, 0.11, 10), new THREE.MeshStandardMaterial({ color: 0x1f4fb0, roughness: 0.35, emissive: 0x1f4fb0, emissiveIntensity: 0.5 }), 0, -0.17, 0, brush).rotation.x = Math.PI;
  brush.rotation.z = 0.5;
  const relicPos = new THREE.Vector3(relic.position.x, 1.34, relic.position.z);
  addSpot(new THREE.Vector3(relic.position.x, 1.4, relic.position.z), new THREE.Vector3(0.35, 0, 1).normalize(), { out: 1.4, spread: 0.5, power: 70, beam: true });

  // Rope in front of the last portrait
  const rope = (points, y = 0.92) => {
    const pts = points.map(([x, z]) => new THREE.Vector3(x, y, z));
    const mRope = new THREE.MeshStandardMaterial({ color: 0x5a1b22, roughness: 0.95 });
    for (const p of pts) {
      cyl(0.15, 0.17, 0.04, mBrass, p.x, 0.02, p.z, root, 18);
      cyl(0.022, 0.022, 0.95, mBrass, p.x, 0.5, p.z, root, 10);
      add(new THREE.SphereGeometry(0.05, 14, 10), mBrass, p.x, 1.0, p.z);
      cyl(0.022, 0.022, 0.95, mBrass, p.x, 0.5, p.z, root, 10).castShadow = true;
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const mid = pts[i].clone().lerp(pts[i + 1], 0.5); mid.y -= 0.2;
      add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(pts[i], mid, pts[i + 1]), 16, 0.022, 8), mRope, 0, 0, 0);
    }
  };
  rope([[-1.9, END + 1.5], [0, END + 1.5], [1.9, END + 1.5]]);

  // ---- Lobby: doors, lettering, sconces, ticket desk ----
  const doors = new THREE.Group();
  root.add(doors);
  const leaves = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * DOOR_W / 2, 0, -0.05);
    doors.add(pivot);
    const lw = DOOR_W / 2 - 0.012, lh = DOOR_H - 0.03;
    const slab = box(lw, lh, 0.08, mWoodV, -s * lw / 2, lh / 2, 0, pivot);
    slab.castShadow = true;
    for (const face of [1, -1]) {
      const g = new THREE.Group(); g.position.set(-s * lw / 2, 0, face * 0.041); pivot.add(g);
      box(lw, 0.06, 0.006, mBrass, 0, 0.03, 0, g);
      const px = s * (lw / 2 - 0.2);
      cyl(0.019, 0.019, 1.35, mBrass, px, 1.55, face * 0.065, g, 14);
      for (const dy of [-0.55, 0.55]) cyl(0.011, 0.011, 0.065, mBrass, px, 1.55 + dy, face * 0.032, g, 8).rotation.x = Math.PI / 2;
    }
    leaves.push({ pivot, s });
  }
  const setDoors = a => { for (const l of leaves) l.pivot.rotation.y = l.s * a * 1.88; };

  const signTex = T.plate([{ text: 'DIANA MAMMADOVA', size: 150, color: '#d9b877', spacing: '14px', family: '"Big Shoulders Display Variable", "Arial Narrow", sans-serif', weight: 800 }], { w: 1536, h: 220, bg: null });
  const sign = add(new THREE.PlaneGeometry(3.3, 0.47), new THREE.MeshStandardMaterial({ map: signTex, transparent: true, metalness: 0.7, roughness: 0.4, color: 0xffffff, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.32 }), 0, 5.75, 0.36);
  aoHide.push(sign);

  const mGlobe = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.6, 1.7) });
  const tubeTex = T.glow('rgba(255,255,255,1)', 'rgba(255,236,206,.92)', 3.5, 1.15);
  const mTube = new THREE.MeshBasicMaterial({ map: tubeTex, color: new THREE.Color(2.3, 1.85, 1.3) });
  for (const s of [-1, 1]) {
    const x = s * (DOOR_W / 2 + 0.82), y = 2.7, z = 0.3;
    box(0.11, 0.2, 0.03, mBrass, x, y - 0.3, z + 0.015);
    cyl(0.012, 0.012, 0.13, mBrass, x, y - 0.3, z + 0.09, root, 8).rotation.x = Math.PI / 2;
    cyl(0.062, 0.062, 0.035, mBrass, x, y - 0.25, z + 0.15, root, 20);
    cyl(0.055, 0.055, 0.5, mTube, x, y + 0.015, z + 0.15, root, 24);
    cyl(0.062, 0.062, 0.02, mBrass, x, y + 0.275, z + 0.15, root, 20);
    const p = new THREE.PointLight(0xffe2c2, 5.5, 8, 1.7);
    p.position.set(x, y, z + 0.42);
    scene.add(p); zones.lobby.push(p);
  }

  const booth = new THREE.Group();
  booth.position.set(3.05, 0, 6.3);
  booth.rotation.y = -0.5;
  root.add(booth);
  box(2.76, 0.12, 1.66, mWood, 0, 0.06, 0, booth);
  box(2.6, 0.96, 1.5, mWoodV, 0, 0.6, 0, booth);
  for (const px of [-0.84, 0, 0.84]) {            // recessed base panels with a moulding
    box(0.7, 0.66, 0.02, mWoodV, px, 0.6, 0.752, booth);
    box(0.56, 0.52, 0.03, mWoodV, px, 0.6, 0.762, booth);
  }
  box(2.9, 0.06, 1.86, mWood, 0, 1.11, 0, booth);
  box(2.94, 0.018, 1.9, mBrass, 0, 1.074, 0, booth);
  for (const px of [-1.2, 1.2]) for (const pz of [-0.65, 0.65]) box(0.2, 1.95, 0.2, mWoodV, px, 2.115, pz, booth);
  box(2.6, 0.56, 1.5, mWoodV, 0, 3.37, 0, booth);
  box(2.86, 0.07, 1.76, mWood, 0, 3.685, 0, booth);
  box(2.96, 0.06, 1.86, mWood, 0, 3.75, 0, booth);
  box(2.9, 0.02, 1.8, mBrass, 0, 3.64, 0, booth);
  // inside: panelled back wall and side walls
  box(2.2, 1.95, 0.05, mWoodV, 0, 2.115, -0.7, booth);
  for (const px of [-0.72, 0, 0.72]) box(0.6, 1.5, 0.03, mWoodV, px, 2.15, -0.665, booth);
  for (const px of [-1.2, 1.2]) box(0.04, 1.95, 1.1, mWoodV, px, 2.115, 0, booth);
  const glass = add(new THREE.PlaneGeometry(2.2, 1.95), mGlass, 0, 2.115, 0.66, booth);
  glass.renderOrder = 5;
  aoHide.push(glass);
  for (const gx of [-1.1, -0.37, 0.37, 1.1]) box(0.026, 1.95, 0.03, mBrass, gx, 2.115, 0.665, booth);
  for (const gy of [1.15, 3.08]) box(2.22, 0.026, 0.03, mBrass, 0, gy, 0.665, booth);
  const grille = add(new THREE.TorusGeometry(0.075, 0.012, 10, 28), mBrass, 0, 1.75, 0.67, booth);
  for (const a of [0, 1.05, 2.1]) { const bar = cyl(0.005, 0.005, 0.15, mBrass, 0, 1.75, 0.67, booth, 6); bar.rotation.z = a; }
  box(0.44, 0.03, 0.2, mBrass, 0, 1.155, 0.74, booth);
  for (const cx of [0.5, 0.63, 0.76]) { const card = box(0.1, 0.13, 0.004, new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.8 }), cx, 1.2, 0.5, booth); card.rotation.x = -0.35; }
  // banker's lamp
  cyl(0.085, 0.1, 0.025, mBrass, -0.62, 1.153, 0.25, booth, 24);
  cyl(0.011, 0.011, 0.3, mBrass, -0.62, 1.3, 0.25, booth, 10);
  const shade = cyl(0.075, 0.075, 0.3, new THREE.MeshStandardMaterial({ color: 0x0f5b3f, roughness: 0.25, emissive: 0x0a3a28, emissiveIntensity: 1.2 }), -0.62, 1.47, 0.25, booth, 20);
  shade.rotation.z = Math.PI / 2; shade.scale.set(1, 1, 0.82);
  box(0.26, 0.012, 0.09, mGlobe, -0.62, 1.415, 0.25, booth);
  const makeSign = text => T.plate([{ text, size: 150, spacing: '22px', color: '#2a2118', family: '"Big Shoulders Display Variable", "Arial Narrow", sans-serif', weight: 800 }], { w: 1024, h: 230, bg: '#f4e8cf' });
  const boothSign = add(new THREE.PlaneGeometry(2.24, 0.4), new THREE.MeshBasicMaterial({ map: makeSign(signText) }), 0, 3.37, 0.757, booth);
  boothSign.material.color.setScalar(1.1);
  for (const e of [-1, 1]) box(2.3, 0.03, 0.03, mBrass, 0, 3.37 + e * 0.215, 0.765, booth);
  const boothLight = new THREE.PointLight(0xffca8c, 5, 6, 1.8);
  boothLight.position.copy(booth.localToWorld(new THREE.Vector3(-0.55, 1.5, 0.3)));
  scene.add(boothLight); zones.lobby.push(boothLight);
  booth.traverse(o => { if (o.isMesh && o.material !== mGlass && o !== boothSign) o.castShadow = true; });
  rope([[0.7, 9.6], [1.6, 8.1], [1.55, 6.3]]);
  // Recessed downlights: every fitting glows, four of them carry the light
  for (const z of [1.7, 5.1, 8.5, 11.9]) for (const x of [-3.1, 0, 3.1]) {
    const lit = (x !== 0) && (z === 1.7 || z === 8.5);
    downlight(x, z, { power: lit ? (z === 1.7 ? 125 : 135) : 0, shadow: x > 0 && z === 8.5 });
  }

  // ---- Ambient: a cool night sky through the laylights, warm bounce from the oak ----
  const hemi = new THREE.HemisphereLight(0xa6b8cc, 0x4d443a, 0.55);
  scene.add(hemi);
  const burst = new THREE.PointLight(0xffe2b8, 0, 22, 1.6);
  burst.position.set(0, 3, -1.6);
  scene.add(burst);
  const spill = add(new THREE.PlaneGeometry(DOOR_W - 0.2, DOOR_H - 0.1), new THREE.MeshBasicMaterial({ map: T.glow('rgba(255,240,214,1)', 'rgba(255,214,160,.5)', 1.3, 1.7), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), 0, DOOR_H / 2, -0.5);
  aoHide.push(spill);

  const zoneOf = { lobby: [true, false], both: [true, true], gallery: [false, true] };
  return {
    root, mirror, burst, spill, setDoors, brush, relicPos, booth, addSpot, aoHide, zones,
    setZone(name) {
      const [lobby, gallery] = zoneOf[name];
      for (const l of zones.lobby) l.visible = lobby;
      for (const l of zones.gallery) l.visible = gallery;
    },
    setBeams(v) { beamMat.uniforms.uStrength.value = 0.045 * v; },
    setReflection(on) { if (mirror) { mirror.visible = on; reflStrength.value = on ? 1 : 0; } },
    setSign(text) { boothSign.material.map.dispose(); boothSign.material.map = makeSign(text); },
    update(time) {
      brush.rotation.y = time * 0.8;
      brush.position.y = 1.5 + Math.sin(time * 1.3) * 0.03;
    }
  };
}
