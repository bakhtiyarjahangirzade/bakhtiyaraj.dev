// Point-sprite effects: dust in the air of the rooms and the sparkle trail of a flying painting.
import * as THREE from 'three';
import { HALL } from './world.js';

const VERT = /* glsl */`
  attribute float aSize; attribute float aSeed; attribute float aLife;
  uniform float uTime; uniform float uScale; uniform float uDrift;
  varying float vAlpha;
  void main(){
    vec3 p = position;
    p += uDrift * vec3(sin(uTime*0.11 + aSeed*6.3)*0.6, sin(uTime*0.08 + aSeed*9.1)*0.5, cos(uTime*0.1 + aSeed*4.7)*0.6);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float tw = mix(1.0, 0.45 + 0.55*sin(uTime*0.9 + aSeed*50.0), uDrift);
    gl_PointSize = aSize * aLife * uScale / max(0.1, -mv.z);
    vAlpha = aLife * tw * smoothstep(0.25, 1.2, -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = /* glsl */`
  uniform vec3 uColor; varying float vAlpha;
  void main(){
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.0, d);
    gl_FragColor = vec4(uColor * a * a * vAlpha, 0.0);
  }`;

function points(count, { color, drift = 0 }) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3), size = new Float32Array(count), seed = new Float32Array(count), life = new Float32Array(count).fill(1);
  for (let i = 0; i < count; i++) seed[i] = Math.random();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 600 }, uColor: { value: color }, uDrift: { value: drift } },
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor
  });
  const mesh = new THREE.Points(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, pos, size, life, geo, mat };
}

export function createFx(scene, world, { quality }) {
  const { W, H, END, VEST } = HALL;

  // Dust: faint, neutral, only really seen where a spot crosses it
  const moteCount = quality === 'low' ? 160 : 420;
  const motes = points(moteCount, { color: new THREE.Color(0.5, 0.45, 0.36), drift: 1 });
  for (let i = 0; i < moteCount; i++) {
    motes.pos.set([(Math.random() - 0.5) * (W - 1), 0.4 + Math.random() * (H - 1.2), END + Math.random() * (VEST - END)], i * 3);
    motes.size[i] = 0.012 + Math.random() * 0.022;
  }
  scene.add(motes.mesh);

  // Sparks
  const N = quality === 'low' ? 260 : 520;
  const sparks = points(N, { color: new THREE.Color(2.2, 1.65, 0.8) });
  sparks.life.fill(0);
  const vel = new Float32Array(N * 3);
  let head = 0;
  scene.add(sparks.mesh);
  function emit(p, n = 1, spread = 0.3) {
    for (let k = 0; k < n; k++) {
      const i = head; head = (head + 1) % N;
      sparks.pos.set([p.x, p.y, p.z], i * 3);
      vel.set([(Math.random() - 0.5) * spread, (Math.random() - 0.2) * spread, (Math.random() - 0.5) * spread], i * 3);
      sparks.size[i] = 0.035 + Math.random() * 0.06;
      sparks.life[i] = 1;
    }
  }

  let relicClock = 0;
  return {
    emit,
    update(time, dt, scale) {
      for (const p of [motes, sparks]) { p.mat.uniforms.uTime.value = time; p.mat.uniforms.uScale.value = scale; }
      for (let i = 0; i < N; i++) {
        if (sparks.life[i] <= 0) continue;
        sparks.life[i] = Math.max(0, sparks.life[i] - dt / 1.4);
        const o = i * 3;
        vel[o + 1] -= 0.25 * dt;
        sparks.pos[o] += vel[o] * dt; sparks.pos[o + 1] += vel[o + 1] * dt; sparks.pos[o + 2] += vel[o + 2] * dt;
      }
      sparks.geo.attributes.position.needsUpdate = true;
      sparks.geo.attributes.aLife.needsUpdate = true;
      sparks.geo.attributes.aSize.needsUpdate = true;
      relicClock += dt;
      if (relicClock > 0.35) { relicClock = 0; emit(world.relicPos, 1, 0.08); }
    }
  };
}
