// Kukla Sahnesi: wires the stage, face tracker and voice changer to the interface.
import { Stage } from './stage.js';
import { CHARACTERS } from './puppet.js';
import { FaceTracker } from './tracker.js';
import { VoiceChanger, VOICES, voiceOf } from './voice.js';

const $ = id => document.getElementById(id);
const STORE = 'puppet-stage-v1';
const DRIVER_NOTE = { face1: 'Sen oynatıyorsun', face2: '2. kişi oynatıyor', none: 'Kendi kendine' };
const charOf = id => CHARACTERS.find(c => c.id === id) || CHARACTERS[0];
const uid = () => Math.random().toString(36).slice(2, 9);

function freshState() {
  return {
    puppets: [{ id: uid(), character: 'anne', name: 'Anne', driver: 'face1', voice: { preset: 'kadin' }, pos: [0, 0, 0], rot: [0, 0, 0], scale: 1 }],
    active: null, backdrop: { kind: 'theatre', color: '#2b5d7d', ledge: true, brightness: 1, warmth: 0.5 }, colors: { theatre: '#2b5d7d', studio: '#e8c9a0', chroma: '#00b140' },
    aspect: '16:9', shots: [], view: null, mirror: true, mouth: 1, expression: 1, lipsync: true, monitor: true, volume: 1, pip: true, camDevice: '', micDevice: '', outDevice: 'default'
  };
}
let state = freshState();
try { const saved = JSON.parse(localStorage.getItem(STORE)); if (saved?.puppets?.length) state = { ...state, ...saved, backdrop: { ...state.backdrop, ...saved.backdrop }, colors: { ...state.colors, ...saved.colors } }; } catch { /* first visit or private mode */ }
if (!state.puppets.some(p => p.id === state.active)) state.active = state.puppets[0].id;
let saveTimer = 0;
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* storage full or blocked: the session still works */ } }, 300); };

const stage = new Stage($('stage'));
const tracker = new FaceTracker($('cam'));
const voice = new VoiceChanger();
const active = () => state.puppets.find(p => p.id === state.active);
let gizmoMode = '';

// ---------- toast ----------
let toastTimer = 0;
function toast(text, error = false, ms = 3200) {
  const t = $('toast'); t.textContent = text; t.classList.toggle('error', error); t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, error ? 7000 : ms);
}

// ---------- stage contents ----------
function applyBackdrop() { stage.setBackdrop(state.backdrop); }
function placePuppet(p) { stage.addPuppet(p.id, charOf(p.character), p); }
function syncVoice() { const p = active(); if (p) voice.setVoice(voiceOf(p.voice)); }
function setActive(id) { state.active = id; stage.select(id, gizmoMode || null); syncVoice(); renderAll(); save(); }
stage.onpick = id => setActive(id);
stage.onchange = () => {
  for (const p of state.puppets) Object.assign(p, stage.transformOf(p.id));
  state.view = stage.getView(); $('fov').value = Math.round(state.view.fov); paintRanges(); save();
};

const portraits = {};
function portrait(id) { return portraits[id] ||= stage.portrait(charOf(id)); }

// ---------- rendering the panel ----------
function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }

function renderCast() {
  const cast = $('cast'); cast.replaceChildren();
  for (const p of state.puppets) {
    const b = el('button', { className: 'member' + (p.id === state.active ? ' active' : ''), type: 'button' },
      el('img', { src: portrait(p.character), alt: '' }),
      el('span', {}, el('b', { textContent: p.name }), el('small', { textContent: `${DRIVER_NOTE[p.driver]} · ${voiceOf(p.voice).name}` })));
    b.dataset.id = p.id; b.onclick = () => setActive(p.id);
    if (state.puppets.length > 1) {
      const x = el('button', { className: 'x', type: 'button', textContent: '×', title: `${p.name} sahneden insin` });
      x.onclick = e => { e.stopPropagation(); removePuppet(p.id); }; b.append(x);
    }
    cast.append(b);
  }
  if (state.puppets.length < 6) { const add = el('button', { className: 'member add', type: 'button', textContent: '+ Kukla ekle' }); add.onclick = addPuppet; cast.append(add); }
}

function renderChars() {
  const p = active(), box = $('chars'); box.replaceChildren();
  for (const c of CHARACTERS) {
    const b = el('button', { className: 'char', type: 'button' }, el('img', { src: portrait(c.id), alt: '' }), c.name);
    b.setAttribute('aria-pressed', c.id === p.character);
    b.onclick = () => {
      const renamed = p.name !== charOf(p.character).name;
      p.character = c.id; if (!renamed) p.name = c.name; p.voice = { preset: c.voice };
      stage.removePuppet(p.id); placePuppet(p); setActive(p.id);
    };
    box.append(b);
  }
}

function renderVoices() {
  const p = active(), v = voiceOf(p.voice), box = $('voices'); box.replaceChildren();
  $('voice-for').textContent = p.name + ' kuklasının';
  for (const preset of VOICES) {
    const b = el('button', { className: 'voice', type: 'button' }, el('b', { textContent: preset.name }), el('small', { textContent: preset.note }));
    b.setAttribute('aria-pressed', preset.id === p.voice.preset);
    b.onclick = () => { p.voice = { preset: preset.id }; syncVoice(); renderAll(); save(); };
    box.append(b);
  }
  $('v-pitch').value = v.pitch; $('v-formant').value = v.formant; $('v-tremor').value = v.tremor; $('v-echo').value = v.echo;
}

function renderShots() {
  const list = $('shots'); list.replaceChildren();
  if (!state.shots.length) { list.append(el('li', { className: 'empty', textContent: 'Henüz kayıtlı açı yok. Sahneyi çevir, “Bu açıyı kaydet”e bas.' })); return; }
  state.shots.forEach((s, i) => {
    const name = el('input', { value: s.name, maxLength: 24, ariaLabel: `${i + 1}. açının adı` });
    name.onchange = () => { s.name = name.value || `Açı ${i + 1}`; save(); };
    const go = el('button', { type: 'button', textContent: 'Geç' }); go.onclick = () => stage.flyTo(s.view);
    const del = el('button', { type: 'button', textContent: 'Sil' }); del.onclick = () => { state.shots.splice(i, 1); renderShots(); save(); };
    list.append(el('li', {}, el('kbd', { textContent: i + 1 }), name, go, del));
  });
}

const RANGE_TEXT = {
  mouth: v => `%${Math.round(v * 100)}`, expression: v => `%${Math.round(v * 100)}`, volume: v => `%${Math.round(v * 100)}`, brightness: v => `%${Math.round(v * 100)}`,
  warmth: v => v < 0.4 ? 'Soğuk' : v > 0.6 ? 'Sıcak' : 'Doğal', fov: v => `${v}°`, 'v-echo': v => `%${Math.round(v / 0.6 * 100)}`, 'v-tremor': v => +v ? `%${Math.round(v / 1.5 * 100)}` : 'Yok',
  'v-pitch': v => { const st = 12 * Math.log2(v); return Math.abs(st) < 0.05 ? 'Aynı' : `${st > 0 ? '+' : ''}${st.toFixed(1)} yarım ses`; },
  'v-formant': v => v < 0.97 ? 'Daha iri' : v > 1.03 ? 'Daha ufak' : 'Aynı'
};
function paintRanges() { for (const id in RANGE_TEXT) { const i = $(id); i.parentElement.querySelector('output').textContent = RANGE_TEXT[id](+i.value); } }
const press = (group, attr, value) => { for (const b of $(group).children) b.setAttribute('aria-pressed', b.dataset[attr] === value); };

function renderAll() {
  const p = active();
  renderCast(); renderChars(); renderVoices(); renderShots();
  $('p-name').value = p.name; $('p-driver').value = p.driver;
  $('mirror').checked = state.mirror; $('lipsync').checked = state.lipsync; $('monitor').checked = state.monitor; $('ledge').checked = state.backdrop.ledge; $('show-pip').checked = state.pip;
  $('mouth').value = state.mouth; $('expression').value = state.expression; $('volume').value = state.volume;
  $('brightness').value = state.backdrop.brightness; $('warmth').value = state.backdrop.warmth; $('fov').value = Math.round(stage.camera.fov);
  $('bg-color').value = state.backdrop.color; $('color-label').textContent = state.backdrop.kind === 'chroma' ? 'Perde rengi' : 'Duvar rengi';
  press('backdrop', 'kind', state.backdrop.kind); press('aspect', 'aspect', state.aspect); press('gizmo', 'mode', gizmoMode);
  paintRanges();
}

// ---------- puppets on stage ----------
function addPuppet() {
  const used = new Set(state.puppets.map(p => p.character)), c = CHARACTERS.find(x => !used.has(x.id)) || CHARACTERS[state.puppets.length % CHARACTERS.length];
  const xs = state.puppets.map(p => p.pos[0]), x = xs.length ? Math.max(...xs) + 2.7 : 0;
  const p = { id: uid(), character: c.id, name: c.name, driver: state.puppets.some(q => q.driver === 'face1') ? 'none' : 'face1', voice: { preset: c.voice }, pos: [x, 0, 0], rot: [0, 0, 0], scale: 1 };
  state.puppets.push(p);
  // Keep the group centred on the stage.
  const shift = -(Math.min(...state.puppets.map(q => q.pos[0])) + x) / 2;
  for (const q of state.puppets) { q.pos[0] += shift; if (q !== p) stage.puppets.get(q.id).holder.position.x = q.pos[0]; }
  placePuppet(p); setActive(p.id);
}
function removePuppet(id) {
  state.puppets = state.puppets.filter(p => p.id !== id); stage.removePuppet(id);
  setActive(state.active === id ? state.puppets[0].id : state.active);
}

// ---------- devices ----------
async function listDevices() {
  const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  const fill = (select, kind, chosen, fallback) => {
    const items = devices.filter(d => d.kind === kind && d.deviceId);
    select.replaceChildren(...(items.length ? items.map((d, i) => el('option', { value: d.deviceId, textContent: d.label || `${fallback} ${i + 1}` })) : [el('option', { value: '', textContent: 'Önce izin ver' })]));
    if (items.some(d => d.deviceId === chosen)) select.value = chosen;
  };
  fill($('cam-device'), 'videoinput', state.camDevice, 'Kamera'); fill($('mic-device'), 'audioinput', state.micDevice, 'Mikrofon'); fill($('out-device'), 'audiooutput', state.outDevice, 'Çıkış');
  $('out-field').hidden = !voice.canPickOutput;
}
function signal(id, text, mode) { const s = $(id); s.className = 'signal' + (mode ? ' ' + mode : ''); s.querySelector('b').textContent = text; }
const mediaError = (e, what) => e.name === 'NotAllowedError' ? `${what} izni verilmedi. Adres çubuğundaki kilit simgesinden izin ver, sonra tekrar dene.`
  : e.name === 'NotFoundError' || e.name === 'OverconstrainedError' ? `${what} bulunamadı. Takılı olduğundan emin ol.`
  : e.name === 'NotReadableError' ? `${what} başka bir uygulama tarafından kullanılıyor. Onu kapatıp tekrar dene.` : `${what} açılamadı: ${e.message}`;

async function startCamera() {
  signal('sig-cam', 'Kamera açılıyor', 'warn');
  try { state.camDevice = await tracker.start(state.camDevice) || ''; }
  catch (e) {
    if (e.name === 'OverconstrainedError' && state.camDevice) { state.camDevice = ''; return startCamera(); }
    signal('sig-cam', 'Kamera kapalı'); toast(mediaError(e, 'Kamera'), true); return false;
  }
  $('pip').hidden = !state.pip; signal('sig-cam', 'Yüz aranıyor', 'warn'); return true;
}
async function startMic() {
  signal('sig-mic', 'Mikrofon açılıyor', 'warn');
  voice.monitor = state.monitor; voice.volume = state.volume; voice.sink = state.outDevice;
  try { state.micDevice = await voice.start(state.micDevice) || ''; }
  catch (e) {
    if (e.name === 'OverconstrainedError' && state.micDevice) { state.micDevice = ''; return startMic(); }
    signal('sig-mic', 'Mikrofon kapalı'); toast(mediaError(e, 'Mikrofon'), true); return false;
  }
  syncVoice(); signal('sig-mic', 'Mikrofon açık', 'on');
  $('latency').textContent = `Ses yaklaşık ${voice.latencyMs} ms gecikmeyle çıkar. Hoparlörle dinlerken yankı yapabilir, kulaklık tak.`;
  return true;
}
$('go').onclick = async () => {
  if (tracker.stream || voice.running) { tracker.stop(); voice.stop(); $('pip').hidden = true; signal('sig-cam', 'Kamera kapalı'); signal('sig-mic', 'Mikrofon kapalı'); $('go').textContent = 'Kamerayı ve mikrofonu aç'; return; }
  if (!navigator.mediaDevices?.getUserMedia) return toast('Bu tarayıcı kamera ve mikrofona erişemiyor. Chrome ya da Edge ile aç.', true);
  $('go').disabled = true;
  const mic = await startMic(), cam = await startCamera();
  $('go').disabled = false;
  if (cam || mic) { $('go').textContent = 'Kamerayı ve mikrofonu kapat'; await listDevices(); save(); }
};
$('cam-device').onchange = e => { state.camDevice = e.target.value; if (tracker.stream) startCamera(); save(); };
$('mic-device').onchange = e => { state.micDevice = e.target.value; if (voice.running) startMic(); save(); };
$('out-device').onchange = e => { state.outDevice = e.target.value; voice.setOutput(state.outDevice).catch(() => toast('Bu çıkış seçilemedi.', true)); save(); };
navigator.mediaDevices?.addEventListener?.('devicechange', listDevices);

// ---------- controls ----------
for (const tab of document.querySelectorAll('.tabs button')) tab.onclick = () => {
  for (const t of document.querySelectorAll('.tabs button')) t.setAttribute('aria-selected', t === tab);
  for (const pane of document.querySelectorAll('.pane')) pane.hidden = pane.dataset.pane !== tab.dataset.tab;
};
$('p-name').oninput = e => { active().name = e.target.value || charOf(active().character).name; renderCast(); $('voice-for').textContent = active().name + ' kuklasının'; save(); };
$('p-driver').onchange = e => { active().driver = e.target.value; renderCast(); save(); };
$('gizmo').onclick = e => { const b = e.target.closest('button'); if (!b) return; gizmoMode = b.dataset.mode; stage.select(state.active, gizmoMode || null); press('gizmo', 'mode', gizmoMode); };
const bind = (id, key, apply) => { $(id).oninput = e => { const v = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; state[key] = v; apply?.(v); paintRanges(); save(); }; };
bind('mirror', 'mirror'); bind('mouth', 'mouth'); bind('expression', 'expression'); bind('lipsync', 'lipsync');
bind('monitor', 'monitor', v => voice.setMonitor(v)); bind('volume', 'volume', v => voice.setVolume(v)); bind('show-pip', 'pip', v => { $('pip').hidden = !v || !tracker.stream; });
const custom = (id, key) => { $(id).oninput = e => { const p = active(); p.voice.custom = { ...p.voice.custom, [key]: +e.target.value }; syncVoice(); paintRanges(); renderCast(); save(); }; };
custom('v-pitch', 'pitch'); custom('v-formant', 'formant'); custom('v-tremor', 'tremor'); custom('v-echo', 'echo');
$('calibrate').onclick = calibrate; $('wave').onclick = () => stage.puppets.get(state.active).wave();
function calibrate() { if (!tracker.raw.length) return toast('Önce kamerayı aç ve yüzün görünsün.', true); tracker.calibrate(); toast('Düz bakış ayarlandı.'); }

$('backdrop').onclick = e => { const b = e.target.closest('button'); if (!b) return; state.backdrop.kind = b.dataset.kind; state.backdrop.color = state.colors[b.dataset.kind]; applyBackdrop(); renderAll(); save(); };
$('bg-color').oninput = e => { state.backdrop.color = state.colors[state.backdrop.kind] = e.target.value; applyBackdrop(); save(); };
const scene = (id, key) => { $(id).oninput = e => { state.backdrop[key] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; applyBackdrop(); paintRanges(); save(); }; };
scene('ledge', 'ledge'); scene('brightness', 'brightness'); scene('warmth', 'warmth');
$('aspect').onclick = e => { const b = e.target.closest('button'); if (!b) return; state.aspect = b.dataset.aspect; press('aspect', 'aspect', state.aspect); fit(); save(); };
$('fov').oninput = e => { stage.setFov(+e.target.value); state.view = stage.getView(); paintRanges(); save(); };
$('shot-save').onclick = () => {
  if (state.shots.length >= 6) return toast('En fazla 6 açı kaydedilir. Birini sil.', true);
  state.shots.push({ name: `Açı ${state.shots.length + 1}`, view: stage.getView() }); renderShots(); save(); toast(`Açı kaydedildi. Kısayolu: ${state.shots.length}`);
};
$('shot-home').onclick = () => stage.home();
$('reset').onclick = () => { if (!confirm('Kuklalar, açılar ve ayarlar silinsin mi?')) return; localStorage.removeItem(STORE); location.reload(); };

// ---------- on air, recording, snapshots ----------
function setLive(on) { document.body.classList.toggle('live', on); stage.setEditing(!on); fit(); }
$('live').onclick = () => setLive(true);
function download(blob, name) { const a = el('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); }
const stamp = () => new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
$('snap').onclick = () => { stage.render(0); $('stage').toBlob(b => download(b, `kukla-${stamp()}.png`)); };
let recorder = null;
$('rec').onclick = () => {
  if (recorder) return recorder.stop();
  if (!window.MediaRecorder) return toast('Bu tarayıcı kayıt yapamıyor.', true);
  const stream = $('stage').captureStream(30); if (voice.audioTrack) stream.addTrack(voice.audioTrack);
  const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(t => MediaRecorder.isTypeSupported(t));
  const chunks = [], started = Date.now(), label = $('rec').querySelector('span');
  recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6e6 });
  recorder.ondataavailable = e => e.data.size && chunks.push(e.data);
  const tick = setInterval(() => { const s = Math.floor((Date.now() - started) / 1000); label.textContent = `Durdur ${String(s / 60 | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 500);
  recorder.onstop = () => { clearInterval(tick); recorder = null; $('rec').classList.remove('on'); label.textContent = 'Kaydet'; download(new Blob(chunks, { type }), `kukla-${stamp()}.${type.includes('mp4') ? 'mp4' : 'webm'}`); toast('Kayıt indirildi.'); };
  recorder.start(1000); $('rec').classList.add('on'); label.textContent = 'Durdur 00:00';
  if (!voice.running) toast('Mikrofon kapalı: kayıt sessiz olacak.');
};

addEventListener('keydown', e => {
  if (e.target.matches('input[type=text], .shots input, select') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'h') setLive(!document.body.classList.contains('live'));
  else if (k === 'escape') setLive(false);
  else if (k >= '1' && k <= '6') { const s = state.shots[+k - 1]; if (s) stage.flyTo(s.view); }
  else if (k === 'tab') { e.preventDefault(); const i = state.puppets.findIndex(p => p.id === state.active); setActive(state.puppets[(i + (e.shiftKey ? state.puppets.length - 1 : 1)) % state.puppets.length].id); }
  else if (k === ' ') { e.preventDefault(); stage.puppets.get(state.active).wave(); }
  else if (k === 'c') calibrate();
  else if (k === 'm') { state.monitor = !state.monitor; voice.setMonitor(state.monitor); $('monitor').checked = state.monitor; save(); }
});

// ---------- sizing ----------
function fit() {
  const frame = $('frame'), live = document.body.classList.contains('live'), pad = live ? 0 : 28;
  const [aw, ah] = state.aspect.split(':').map(Number), maxW = frame.clientWidth - pad, maxH = frame.clientHeight - pad;
  let w = maxW, h = w * ah / aw; if (h > maxH) { h = maxH; w = h * aw / ah; }
  w = Math.max(160, Math.floor(w)); h = Math.max(90, Math.floor(h));
  const c = $('stage'); c.style.width = w + 'px'; c.style.height = h + 'px'; stage.resize(w, h);
}
new ResizeObserver(fit).observe($('frame'));

// ---------- start ----------
applyBackdrop();
for (const p of state.puppets) placePuppet(p);
if (state.view) stage.setView(state.view);
fit(); stage.select(state.active, gizmoMode); renderAll(); listDevices();

let last = performance.now(), noFace = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  tracker.options.mirror = state.mirror; tracker.options.mouth = state.mouth; tracker.options.expression = state.expression;
  const faces = tracker.update(now), level = voice.update();
  for (const p of state.puppets) {
    const pose = p.driver === 'face1' ? faces[0] : p.driver === 'face2' ? faces[1] : null;
    const speaks = p.id === state.active && state.lipsync && (p.driver === 'none' || !pose || pose.jaw < 0.12);
    stage.puppets.get(p.id).update(dt, pose || null, { voice: speaks ? Math.min(1, level * state.mouth) * 0.85 : 0 });
  }
  if (tracker.stream) {
    noFace = faces.length ? 0 : noFace + dt;
    const found = faces.length > 0;
    if (tracker.running) signal('sig-cam', found ? (faces.length > 1 ? '2 yüz izleniyor' : 'Yüzün izleniyor') : 'Yüz aranıyor', found ? 'on' : 'warn');
    $('pip').classList.toggle('found', found);
    $('pip-note').textContent = found ? (faces.length > 1 ? '2 yüz bulundu' : 'Yüz bulundu') : noFace > 2 ? 'Yüzün görünmüyor, ışığa dön' : 'Yüz aranıyor';
  }
  $('meter').style.width = Math.round(level * 100) + '%';
  const talking = level > 0.12;
  for (const m of $('cast').children) m.classList.toggle('talking', talking && m.dataset.id === state.active);
  stage.render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Lets automated checks drive a puppet without a camera.
window.puppetStage = { stage, tracker, voice, get state() { return state; } };
