// The paintings: gilded frames, wall fittings, and the flights that carry them around the hall.
import * as THREE from 'three';
import * as T from './textures.js';
import { HALL } from './world.js';

const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const SERIF = '"Fraunces Variable", Georgia, serif';
const SANS = '"Hanken Grotesk Variable", Arial, sans-serif';

function ringGeometry(w, h, border, depth) {
  const ow = w / 2 + border, oh = h / 2 + border;
  const shape = new THREE.Shape();
  shape.moveTo(-ow, -oh); shape.lineTo(ow, -oh); shape.lineTo(ow, oh); shape.lineTo(-ow, oh); shape.lineTo(-ow, -oh);
  const hole = new THREE.Path();
  const iw = w / 2 - 0.004, ih = h / 2 - 0.004;
  hole.moveTo(-iw, -ih); hole.lineTo(-iw, ih); hole.lineTo(iw, ih); hole.lineTo(iw, -ih); hole.lineTo(-iw, -ih);
  shape.holes.push(hole);
  const bevel = Math.min(border * 0.32, depth * 0.3);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 1 });
  geo.translate(0, 0, bevel);
  return geo;
}

export async function buildGallery(scene, works, { world, maxAniso, onLoaded, titleOf, calm }) {
  const { W, END, GAP, FIRST, SCALE } = HALL;
  const loader = new THREE.TextureLoader();
  const group = new THREE.Group();
  scene.add(group);

  const goldBump = T.goldBump();
  const shadowTex = T.shadowBox();
  const mBack = new THREE.MeshStandardMaterial({ color: 0x120d08, roughness: 0.9 });

  let loaded = 0;
  const textures = await Promise.all(works.map(async w => {
    const t = await T.loadPainting(loader, w.src, maxAniso);
    onLoaded?.(++loaded / works.length);
    return t;
  }));

  let sideCount = 0;
  const items = works.map((work, i) => {
    const w = work.cm[0] * SCALE, h = work.cm[1] * SCALE;
    const grand = work.frame === 'grand';
    const border = grand ? 0.15 : 0.06, depth = grand ? 0.11 : 0.075;
    const outerW = w + border * 2, outerH = h + border * 2;

    // Where it hangs
    const slot = new THREE.Group();
    const side = work.side;
    let z, y;
    if (side === 0) { z = END + 0.06; y = 3.2; slot.position.set(0, y, z); }
    else { z = FIRST - sideCount++ * GAP; y = 2.45; slot.position.set(side * (W / 2 - 0.02), y, z); slot.rotation.y = -side * Math.PI / 2; }
    group.add(slot);
    slot.updateMatrixWorld(true);
    const slotPos = slot.position.clone();
    const slotQuat = slot.quaternion.clone();
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(slotQuat);

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(outerW * 1.5, outerH * 1.5), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: shadowTex, transparent: true, opacity: 0.7, depthWrite: false }));
    shadow.position.set(0, -0.16, 0.008);
    shadow.renderOrder = 2;
    world.aoHide.push(shadow);
    // A museum label: an off-white card beside the frame
    const plaqueMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.19), plaqueMat);
    plaque.position.set(outerW / 2 + 0.36, -outerH / 2 + 0.32, 0.006);
    slot.add(shadow, plaque);
    const light = world.addSpot(slotPos.clone(), normal, side === 0 ? { out: 3.2, spread: outerH, power: 190 } : { out: 2.5, spread: Math.max(outerW, outerH * 0.86), power: 125 });

    // The object that flies
    const body = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: grand ? 0xc9a04a : 0xb89243, metalness: 1, roughness: grand ? 0.28 : 0.36, bumpMap: goldBump, bumpScale: grand ? 0.5 : 0.2, emissive: 0xffb04a, emissiveIntensity: 0 });
    const frame = new THREE.Mesh(ringGeometry(w, h, border, depth), frameMat);
    body.add(frame);
    if (grand) {
      const liner = new THREE.Mesh(ringGeometry(w, h, 0.04, depth * 0.8), new THREE.MeshStandardMaterial({ color: 0x7c5f26, metalness: 1, roughness: 0.5 }));
      body.add(liner);
      const lip = new THREE.Mesh(ringGeometry(w + border * 1.5, h + border * 1.5, border * 0.25, depth * 1.12), frameMat);
      body.add(lip);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(outerW - 0.02, outerH - 0.02, 0.024), mBack);
    back.position.z = 0.012;
    const tex = textures[i];
    const canvasMat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 1.2, roughness: 0.6, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.045 });
    const canvas = new THREE.Mesh(new THREE.PlaneGeometry(w, h), canvasMat);
    canvas.position.z = depth * 0.55;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(outerW, outerH, depth), new THREE.MeshBasicMaterial());
    hit.position.z = depth / 2; hit.visible = false; hit.userData.index = i;
    body.add(back, canvas, hit);
    group.add(body);

    return {
      work, index: i, body, hit, slot, slotPos, slotQuat, normal, frameMat, canvasMat, shadow, plaqueMat, light,
      w, h, outerW, outerH, mode: 'wall', flight: null, hover: 0, hoverTarget: 0, attach: 1, wobble: 0,
      held: null, seed: i * 1.7 + 0.3
    };
  });

  function label() {
    for (const it of items) {
      it.plaqueMat.map?.dispose();
      it.plaqueMat.map = T.plate([
        { text: titleOf(it.work), size: 92, weight: 400, italic: true, family: SERIF, stretch: 'normal', color: '#06201b' },
        { text: `${it.work.year}   ${it.work.cm[0]} × ${it.work.cm[1]}`, size: 46, weight: 600, family: SANS, stretch: 'normal', color: '#06201b' }
      ], { w: 640, h: 300, bg: '#f2efe8', pad: 44, align: 'left' });
      it.plaqueMat.needsUpdate = true;
    }
  }
  label();

  const tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpE = new THREE.Euler(), spinQ = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0);

  function wallPose(it, time, pos, quat) {
    const lift = 0.012 + it.hover * (0.09 + Math.sin(time * 1.6 + it.seed) * 0.012);
    pos.copy(it.slotPos).addScaledVector(it.normal, lift);
    tmpE.set(0, 0, it.hover * Math.sin(time * 1.1 + it.seed) * 0.008 + it.wobble * Math.sin(time * 9));
    quat.copy(it.slotQuat).multiply(tmpQ.setFromEuler(tmpE));
  }

  // Before the doors open the paintings circle the first bays like a flock.
  function swirlPose(it, time, pos, quat) {
    const a = time * (0.55 + it.index * 0.03) + it.index * 0.9;
    const r = 1.7 + Math.sin(time * 0.4 + it.seed) * 0.5;
    pos.set(Math.cos(a) * r, 2.7 + Math.sin(a * 1.3 + it.seed) * 0.9, -6.5 - it.index * 1.15 + Math.sin(a) * 1.1);
    tmpE.set(Math.sin(time * 0.9 + it.seed) * 0.35, a + Math.PI / 2 + Math.sin(time * 0.7) * 0.4, Math.cos(time * 0.8 + it.seed) * 0.3);
    quat.setFromEuler(tmpE);
  }

  function flyTo(it, target, { dur = 1.7, spin = 1, arc = 0.7, mode = 'wall' } = {}) {
    if (calm) { dur = 0.45; spin = 0; arc = 0; }
    it.flight?.resolve();
    return new Promise(resolve => {
      it.flight = { from: it.body.position.clone(), fromQ: it.body.quaternion.clone(), target, t: 0, dur, spin, arc, next: mode, resolve };
      it.mode = 'fly';
    });
  }

  const toPos = new THREE.Vector3(), toQuat = new THREE.Quaternion();
  function update(dt, time, emit) {
    for (const it of items) {
      it.hover += (it.hoverTarget - it.hover) * Math.min(1, dt * 8);
      it.wobble *= Math.exp(-dt * 3.2);
      it.frameMat.emissiveIntensity = it.hover * 0.12;
      // a painting whose ceiling spot is switched off (far away) keeps a soft glow of its own
      const glow = it.mode !== 'wall' ? 0.12 : it.light.visible ? 0.045 : 0.34;
      it.canvasMat.emissiveIntensity += (glow - it.canvasMat.emissiveIntensity) * Math.min(1, dt * 3);
      const wantAttach = it.mode === 'wall' ? 1 : 0;
      it.attach += (wantAttach - it.attach) * Math.min(1, dt * 5);
      it.shadow.material.opacity = 0.7 * it.attach;
      if (it.mode === 'wall') wallPose(it, time, it.body.position, it.body.quaternion);
      else if (it.mode === 'swirl') swirlPose(it, time, it.body.position, it.body.quaternion);
      else if (it.mode === 'held') {
        it.held(toPos, toQuat, time);
        it.body.position.lerp(toPos, Math.min(1, dt * 7));
        it.body.quaternion.slerp(toQuat, Math.min(1, dt * 7));
      } else if (it.mode === 'fly') {
        const f = it.flight;
        f.t = Math.min(1, f.t + dt / f.dur);
        const p = easeInOut(f.t);
        if (f.target === 'wall') wallPose(it, time, toPos, toQuat); else f.target(toPos, toQuat, time);
        it.body.position.lerpVectors(f.from, toPos, p);
        const lift = Math.sin(Math.PI * p) * f.arc;
        it.body.position.y += lift;
        it.body.position.x += -Math.sign(it.body.position.x || 1) * lift * 0.35 * (f.target === 'wall' ? 1 : 0);
        it.body.quaternion.slerpQuaternions(f.fromQ, toQuat, p);
        if (f.spin) it.body.quaternion.multiply(spinQ.setFromAxisAngle(Y, f.spin * Math.PI * 2 * (1 - p)));
        if (emit && f.t < 0.97) {
          for (let k = 0; k < 2; k++) {
            tmpV.set((Math.random() - 0.5) * it.outerW, (Math.random() - 0.5) * it.outerH, 0).applyQuaternion(it.body.quaternion).add(it.body.position);
            emit(tmpV, 1, 0.25);
          }
        }
        if (f.t >= 1) {
          it.mode = f.next;
          if (f.next === 'held') it.held = f.target;
          it.flight = null;
          if (f.next === 'wall') { it.wobble = 0.03; if (emit) emit(it.body.position, 14, 0.9); }
          f.resolve();
        }
      }
    }
  }

  return {
    items, group, update, flyTo, label,
    hits: items.map(it => it.hit),
    setSwirl() { for (const it of items) it.mode = 'swirl'; },
    setHover(i) { for (const it of items) it.hoverTarget = it.index === i ? 1 : 0; }
  };
}
