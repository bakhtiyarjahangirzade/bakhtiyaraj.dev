// Webcam face tracking with MediaPipe Face Landmarker, running fully in the browser.
// Each tracked face becomes a pose: head rotation, position and a handful of expression values.
import { FaceLandmarker, FilesetResolver } from '/vendor/puppet/vision.mjs';
import { Matrix4, Euler } from '/vendor/puppet/three.js';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ramp = (v, from, to) => clamp((v - from) / (to - from));

const gazeOf = s => ({
  x: ((s.eyeLookOutLeft || 0) - (s.eyeLookInLeft || 0) + (s.eyeLookInRight || 0) - (s.eyeLookOutRight || 0)) / 2,
  y: ((s.eyeLookUpLeft || 0) + (s.eyeLookUpRight || 0) - (s.eyeLookDownLeft || 0) - (s.eyeLookDownRight || 0)) / 2
});
const browOf = s => Math.max(s.browInnerUp || 0, ((s.browOuterUpLeft || 0) + (s.browOuterUpRight || 0)) / 2);

// Pure mapping from MediaPipe output to a puppet pose, exported for tests.
export function poseFromFace(shapes, euler, nose, { mirror = true, neutral = null, expression = 1, mouth = 1 } = {}) {
  const b = n => shapes[n] || 0, m = mirror ? -1 : 1, z = neutral || { yaw: 0, pitch: 0, roll: 0, x: 0, y: 0 };
  const blinkLeft = ramp(b('eyeBlinkLeft'), 0.2, 0.6), blinkRight = ramp(b('eyeBlinkRight'), 0.2, 0.6);
  const g = gazeOf(shapes), brow = browOf(shapes);
  const lookLeft = g.x - (z.gx || 0), lookUp = g.y - (z.gy || 0);
  return {
    yaw: clamp(m * (euler.y - z.yaw), -1.1, 1.1), pitch: clamp(euler.x - z.pitch, -0.8, 0.8), roll: clamp(m * (euler.z - z.roll), -0.8, 0.8),
    x: clamp(-m * (nose.x - 0.5) * 2 - z.x, -1.5, 1.5), y: clamp((0.5 - nose.y) * 2 - z.y, -1, 1),
    jaw: clamp((b('jawOpen') * 1.7 + b('mouthFunnel') * 0.3 - 0.04) * mouth),
    smile: clamp((b('mouthSmileLeft') + b('mouthSmileRight')) / 2 * 1.3 * expression), pucker: clamp(b('mouthPucker') * expression),
    browUp: clamp((brow - (z.brow ?? 0.2)) * 1.7 * expression),
    browDown: clamp((b('browDownLeft') + b('browDownRight')) / 2 * 1.3 * expression),
    // On a mirrored stage your left eye is the puppet eye on the left of the screen.
    blinkL: mirror ? blinkLeft : blinkRight, blinkR: mirror ? blinkRight : blinkLeft,
    gazeX: clamp(m * lookLeft * 1.3, -1, 1), gazeY: clamp(lookUp * 1.1, -1, 1)
  };
}

export class FaceTracker {
  constructor(video) { this.video = video; this.faces = []; this.raw = []; this.neutral = [null, null]; this.options = { mirror: true, expression: 1, mouth: 1 }; this.lastTime = -1; this.fps = 0; }

  async load() {
    if (this.landmarker) return;
    const files = await FilesetResolver.forVisionTasks('/vendor/puppet/wasm');
    const make = delegate => FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: '/apps/puppet-stage/models/face_landmarker.task', delegate },
      runningMode: 'VIDEO', numFaces: 2, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true
    });
    try { this.landmarker = await make('GPU'); } catch { this.landmarker = await make('CPU'); }
  }

  async start(deviceId) {
    this.stop();
    this.stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: deviceId ? { exact: deviceId } : undefined, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
    this.video.srcObject = this.stream; await this.video.play();
    await this.load();
    return this.stream.getVideoTracks()[0].getSettings().deviceId;
  }
  stop() { this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.video.srcObject = null; this.faces = []; this.raw = []; }
  get running() { return !!this.stream && !!this.landmarker; }

  // Remember the current head position, gaze and brows of every face as its resting pose.
  calibrate() { this.raw.forEach((r, i) => { this.neutral[i] = { yaw: r.euler.y, pitch: r.euler.x, roll: r.euler.z, x: -(this.options.mirror ? -1 : 1) * (r.nose.x - 0.5) * 2, y: (0.5 - r.nose.y) * 2, gx: gazeOf(r.shapes).x, gy: gazeOf(r.shapes).y, brow: browOf(r.shapes) }; }); }

  update(now) {
    const v = this.video;
    if (!this.running || v.readyState < 2 || v.currentTime === this.lastTime) return this.faces;
    this.fps += ((1 / Math.max(0.001, v.currentTime - this.lastTime)) - this.fps) * 0.1; this.lastTime = v.currentTime;
    // Timestamps must only ever move forward, and a failed graph has to be rebuilt before it tracks again.
    this.stamp = Math.max((this.stamp || 0) + 1, now);
    let result;
    try { result = this.landmarker.detectForVideo(v, this.stamp); this.failures = 0; }
    catch {
      if ((this.failures = (this.failures || 0) + 1) === 3) { const old = this.landmarker; this.landmarker = null; this.faces = []; try { old.close(); } catch { /* already gone */ } this.load().catch(() => {}); }
      return this.faces;
    }
    const matrix = new Matrix4(), euler = new Euler();
    const raw = result.faceLandmarks.map((marks, i) => {
      const shapes = {};
      for (const c of result.faceBlendshapes[i]?.categories || []) shapes[c.categoryName] = c.score;
      euler.setFromRotationMatrix(matrix.fromArray(result.facialTransformationMatrixes[i].data), 'YXZ');
      return { shapes, euler: { x: euler.x, y: euler.y, z: euler.z }, nose: marks[1] };
    });
    // Stable seats: the face on the left of the stage is always the first performer.
    raw.sort((a, b) => this.options.mirror ? b.nose.x - a.nose.x : a.nose.x - b.nose.x);
    this.raw = raw;
    this.faces = raw.map((r, i) => poseFromFace(r.shapes, r.euler, r.nose, { ...this.options, neutral: this.neutral[i] }));
    return this.faces;
  }
}
