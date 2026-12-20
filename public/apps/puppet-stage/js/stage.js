// The 3D stage: renderer, lights, backdrops, the virtual camera with saved shots, and puppet placement.
import * as THREE from '/vendor/puppet/three.js';
import { OrbitControls, TransformControls, RoomEnvironment } from '/vendor/puppet/three.js';
import { createPuppet } from './puppet.js';

const HOME = { pos: [0, -0.3, 13], target: [0, -0.7, 0], fov: 32 };

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function drape(width, height, folds, material) {
  const g = new THREE.PlaneGeometry(width, height, folds * 8, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), gather = 0.55 + 0.45 * (0.5 - y / height);
    p.setZ(i, Math.sin(x / width * folds * Math.PI * 2) * 0.22 * gather);
    p.setX(i, x * (0.86 + 0.14 * (0.5 - y / height)));
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.castShadow = true; return m;
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.4;
    this.camera = new THREE.PerspectiveCamera(HOME.fov, 16 / 9, 0.1, 200);

    this.key = new THREE.DirectionalLight('#fff1dc', 2.6); this.key.position.set(4, 6, 9); this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.03; this.key.shadow.radius = 5;
    Object.assign(this.key.shadow.camera, { left: -11, right: 11, top: 8, bottom: -8, near: 1, far: 40 });
    this.fill = new THREE.DirectionalLight('#bcd4ff', 0.7); this.fill.position.set(-6, 1, 6);
    this.rim = new THREE.DirectionalLight('#ffd9a8', 1.1); this.rim.position.set(-3, 5, -6);
    this.scene.add(this.key, this.fill, this.rim, new THREE.HemisphereLight('#fff6ea', '#5a4a52', 0.55));

    this.backdrop = new THREE.Group(); this.scene.add(this.backdrop);
    this.puppets = new Map();
    this.cast = new THREE.Group(); this.scene.add(this.cast);

    this.orbit = new OrbitControls(this.camera, canvas);
    this.orbit.enableDamping = true; this.orbit.minDistance = 3; this.orbit.maxDistance = 40; this.orbit.maxPolarAngle = Math.PI * 0.62;
    this.gizmo = new TransformControls(this.camera, canvas);
    this.gizmo.setSize(0.8);
    this.gizmo.addEventListener('dragging-changed', e => { this.orbit.enabled = !e.value; if (!e.value) this.onchange?.(); });
    this.orbit.addEventListener('end', () => this.onchange?.());
    this.gizmoHelper = this.gizmo.getHelper(); this.scene.add(this.gizmoHelper); this.gizmoHelper.visible = false;
    this.setView(HOME);
    this.fly = null; this.editing = true; this.selected = null;

    this.ray = new THREE.Raycaster();
    let down = null;
    canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    canvas.addEventListener('pointerup', e => {
      if (!down || !this.editing || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || this.gizmo.dragging) return;
      const b = canvas.getBoundingClientRect();
      this.ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1), this.camera);
      const hit = this.ray.intersectObjects(this.cast.children, true)[0];
      if (!hit) return;
      let o = hit.object; while (o.parent !== this.cast) o = o.parent;
      this.onpick?.(o.userData.id);
    });
  }

  // ---------- backdrops ----------
  setBackdrop({ kind = 'theatre', color = '#2b5d7d', ledge = true, warmth = 0.5, brightness = 1 } = {}) {
    for (const o of [...this.backdrop.children]) { this.backdrop.remove(o); o.traverse(m => { m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.dispose(); }); }
    this.scene.background = null;
    const warm = new THREE.Color('#bcd4ff').lerp(new THREE.Color('#ffe2b8'), warmth);
    this.key.color.copy(warm).lerp(new THREE.Color('#ffffff'), 0.35); this.key.intensity = 2.6 * brightness;
    this.fill.intensity = 0.7 * brightness; this.rim.intensity = 1.1 * brightness;
    if (kind === 'chroma') { this.scene.background = new THREE.Color(color); return; }

    const wallTex = canvasTexture(1024, 512, (g, w, h) => {
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      const glow = g.createRadialGradient(w / 2, h * 0.42, 20, w / 2, h * 0.42, w * 0.55);
      glow.addColorStop(0, 'rgba(255,240,205,.42)'); glow.addColorStop(0.5, 'rgba(255,240,205,.08)'); glow.addColorStop(1, 'rgba(8,4,14,.6)');
      g.fillStyle = glow; g.fillRect(0, 0, w, h);
      if (kind === 'theatre') { g.fillStyle = 'rgba(255,246,214,.8)'; for (let i = 0; i < 60; i++) { g.globalAlpha = 0.25 + (i % 4) * 0.15; g.beginPath(); g.arc((i * 173.3) % w, (i * 97.7) % (h * 0.7), 0.7 + (i * 7 % 3) * 0.35, 0, 7); g.fill(); } g.globalAlpha = 1; }
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 22), new THREE.MeshStandardMaterial({ map: wallTex, roughness: 1 }));
    wall.position.set(0, 1, -5); wall.receiveShadow = true; this.backdrop.add(wall);

    if (kind === 'theatre') {
      const velvet = new THREE.MeshPhysicalMaterial({ color: '#8f1422', roughness: 0.9, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color('#ff7d86'), side: THREE.DoubleSide });
      for (const side of [-1, 1]) {
        const c = drape(5.2, 15, 5, velvet); c.position.set(side * 7.6, 0.5, -1.6); this.backdrop.add(c);
        const tie = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.13, 8, 24), new THREE.MeshStandardMaterial({ color: '#e6b340', roughness: 0.5, metalness: 0.4 }));
        tie.scale.set(1, 0.45, 0.6); tie.position.set(side * 7.5, -2.2, -1.5); this.backdrop.add(tie);
      }
      const valance = drape(24, 3.2, 14, velvet); valance.position.set(0, 4.5, -1.2); this.backdrop.add(valance);
      const fringe = new THREE.Mesh(new THREE.BoxGeometry(24, 0.22, 0.2), new THREE.MeshStandardMaterial({ color: '#e6b340', roughness: 0.55, metalness: 0.35 }));
      fringe.position.set(0, 2.95, -1.0); this.backdrop.add(fringe);
    }
    if (ledge) {
      const wood = canvasTexture(512, 64, (g, w, h) => {
        g.fillStyle = '#8a5a34'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${40 + i % 30},${20 + i % 12},8,${0.08 + (i % 5) * 0.03})`; g.lineWidth = 1 + i % 3; const y = (i * 37.1) % h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 4, w * 0.6, y - 4, w, y + 2); g.stroke(); }
      });
      const board = new THREE.Mesh(new THREE.BoxGeometry(26, 0.5, 2.2), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.6 }));
      board.position.set(0, -2.95, 1.2); board.castShadow = board.receiveShadow = true; this.backdrop.add(board);
      const stripes = canvasTexture(256, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f3e6cf' : kind === 'theatre' ? '#a51d2b' : '#33415c'; g.fillRect(i * w / 8, 0, w / 8, h); } });
      stripes.wrapS = THREE.RepeatWrapping; stripes.repeat.x = 3;
      const skirt = new THREE.Mesh(new THREE.PlaneGeometry(26, 9), new THREE.MeshStandardMaterial({ map: stripes, roughness: 1 }));
      skirt.position.set(0, -7.4, 2.3); skirt.receiveShadow = true; this.backdrop.add(skirt);
    }
  }

  // ---------- puppets ----------
  addPuppet(id, def, t = {}) {
    const p = createPuppet(def); p.root.userData.id = id; p.holder = new THREE.Group(); p.holder.userData.id = id; p.holder.add(p.root);
    p.holder.position.set(...(t.pos || [0, 0, 0])); p.holder.rotation.set(...(t.rot || [0, 0, 0])); p.holder.scale.setScalar(t.scale || 1);
    this.cast.add(p.holder); this.puppets.set(id, p); return p;
  }
  removePuppet(id) { const p = this.puppets.get(id); if (!p) return; if (this.selected === id) this.select(null); this.cast.remove(p.holder); p.dispose(); this.puppets.delete(id); }
  transformOf(id) { const h = this.puppets.get(id).holder; return { pos: h.position.toArray(), rot: [h.rotation.x, h.rotation.y, h.rotation.z], scale: h.scale.x }; }
  select(id, mode = this.mode) {
    this.selected = id; this.mode = mode;
    const p = id && this.puppets.get(id);
    if (p && mode && this.editing) { this.gizmo.attach(p.holder); this.gizmo.setMode(mode); this.gizmoHelper.visible = true; }
    else { this.gizmo.detach(); this.gizmoHelper.visible = false; }
  }
  setEditing(on) { this.editing = on; this.orbit.enabled = on; this.select(this.selected); }

  // ---------- camera ----------
  getView() { return { pos: this.camera.position.toArray(), target: this.orbit.target.toArray(), fov: this.camera.fov }; }
  setView(v) { this.camera.position.set(...v.pos); this.orbit.target.set(...v.target); this.camera.fov = v.fov; this.camera.updateProjectionMatrix(); this.orbit.update(); }
  flyTo(v, seconds = 0.7) { this.fly = { from: this.getView(), to: v, t: 0, seconds }; }
  home() { this.flyTo(HOME); }
  setFov(f) { this.camera.fov = f; this.camera.updateProjectionMatrix(); }

  resize(w, h) { this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  render(dt) {
    if (this.fly) {
      const f = this.fly; f.t = Math.min(1, f.t + dt / f.seconds);
      const k = f.t * f.t * (3 - 2 * f.t), mix = (a, b) => a.map((v, i) => v + (b[i] - v) * k);
      this.setView({ pos: mix(f.from.pos, f.to.pos), target: mix(f.from.target, f.to.target), fov: f.from.fov + (f.to.fov - f.from.fov) * k });
      if (f.t >= 1) this.fly = null;
    } else this.orbit.update();
    this.renderer.render(this.scene, this.camera);
  }

  // Head-and-shoulders portrait of a character for the picker.
  portrait(def, size = 220) {
    const scene = new THREE.Scene(); scene.environment = this.scene.environment; scene.environmentIntensity = 0.6;
    const key = new THREE.DirectionalLight('#fff1dc', 2.6); key.position.set(3, 4, 8);
    scene.add(key, new THREE.HemisphereLight('#fff6ea', '#6a5560', 0.8));
    const p = createPuppet(def); scene.add(p.root);
    const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50); cam.position.set(0, -0.35, 8.4); cam.lookAt(0, -0.45, 0);
    const target = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    const r = this.renderer, prevClear = r.getClearAlpha(); r.setClearAlpha(0);
    r.setRenderTarget(target); r.clear(); r.render(scene, cam);
    const px = new Uint8Array(size * size * 4); r.readRenderTargetPixels(target, 0, 0, size, size, px);
    r.setRenderTarget(null); r.setClearAlpha(prevClear); target.dispose(); p.dispose();
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), img = g.createImageData(size, size);
    for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    g.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  }
}
