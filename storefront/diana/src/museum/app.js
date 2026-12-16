// Museum controller: connects the 3D scene to the booth, the ticket printer, the HUD and the product panel.
import { t, getLang, onLang, workTitle } from '../i18n.js';
import { works } from '../data.js';
import { createPanel, h } from '../panel.js';
import { getTicket, issueTicket, clearTicket } from '../visitor.js';
import { sound } from '../sound.js';
import { createScene } from './scene.js';

const $ = id => document.getElementById(id);

export function createMuseum({ canvas }) {
  const mz = $('mz'), fade = $('mz-fade'), booth = $('booth'), printer = $('printer'), welcome = $('mz-welcome');
  const hud = $('hud'), rail = $('rail'), track = $('mz-track'), tip = $('mz-tip'), focusEl = $('focus'), hint = $('hud-hint');
  const form = $('booth-form'), back = $('booth-back'), nameIn = $('booth-name'), emailIn = $('booth-email');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sleep = ms => new Promise(r => setTimeout(r, calm ? Math.min(ms, 150) : ms));
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const signText = () => t('gate.sign').toLocaleUpperCase(getLang());

  let scene = null, failed = false, phase = 'hero', savedScroll = 0, heroVisible = true, pendingFocus = -1, stop = 0, busy = false;

  const coarse = matchMedia('(pointer: coarse)').matches;
  const panel = createPanel($('focus-panel'), { onClose: () => closeFocus(), onView: view => focusEl.classList.toggle('is-form', view !== 'detail') });

  async function init() {
    try {
      await Promise.all([
        document.fonts.load('900 80px "Big Shoulders Stencil Variable"'),
        document.fonts.load('italic 400 80px "Fraunces Variable"'),
        document.fonts.load('600 40px "Hanken Grotesk Variable"')
      ]).catch(() => {});
      scene = await createScene(canvas, {
        works, titleOf: workTitle, signText: signText(), calm,
        onCue: cue => { if (cue === 'doors') sound.doors(); else if (cue === 'flight') sound.flight(); }
      });
      scene.onStop = setStop;
      const hero = document.getElementById('hero');
      let n = 0;
      scene.onFrame = () => {
        if (phase !== 'hero' || n++ % 3) return;
        const d = scene.doorScreen();
        hero.style.setProperty('--door-x', `${d.x.toFixed(2)}%`);
        hero.style.setProperty('--door-y', `${d.y.toFixed(2)}%`);
      };
      if (heroVisible && !document.hidden) scene.start();
      canvas.classList.add('is-live');
      window.__museum = { scene, api };
      return true;
    } catch (err) {
      console.warn('[museum] 3D unavailable:', err);
      failed = true;
      return false;
    }
  }

  // ---- Shared listeners ----
  // A phone's address bar and keyboard change the window height without changing what the visitor should see.
  // The canvas is sized in large-viewport units, so only a width change (rotation) or a big jump needs a resize.
  let lastW = innerWidth, lastH = innerHeight;
  addEventListener('resize', () => {
    if (coarse && innerWidth === lastW && Math.abs(innerHeight - lastH) < innerHeight * 0.45) return;
    lastW = innerWidth; lastH = innerHeight;
    scene?.resize();
    if (phase === 'walk' || phase === 'focus') onScroll();
  });
  // Once typing starts the card stays at the top: moving it back on blur would slide the button from under the finger.
  booth.addEventListener('focusin', ev => { if (coarse && ev.target.matches('input')) booth.classList.add('is-typing'); });
  document.addEventListener('visibilitychange', () => {
    if (!scene) return;
    if (document.hidden) scene.stop(); else if (phase !== 'hero' || heroVisible) scene.start();
  });
  let moveQueued = false, lastMove = null;
  addEventListener('pointermove', ev => {
    if (!scene) return;
    scene.setPointer((ev.clientX / innerWidth) * 2 - 1, (ev.clientY / innerHeight) * 2 - 1);
    if (phase !== 'walk' || ev.pointerType === 'touch') return;
    lastMove = ev;
    if (moveQueued) return;
    moveQueued = true;
    requestAnimationFrame(() => {
      moveQueued = false;
      if (phase !== 'walk') return;
      const i = lastMove.target === canvas ? scene.pick(lastMove.clientX, lastMove.clientY) : -1;
      setHover(i, lastMove.clientX, lastMove.clientY);
    });
  }, { passive: true });

  let hovered = -1;
  function setHover(i, x, y) {
    if (i !== hovered) {
      hovered = i;
      scene.setHover(i);
      canvas.classList.toggle('is-hot', i >= 0);
      tip.classList.toggle('is-on', i >= 0);
      if (i >= 0) { tip.textContent = workTitle(works[i]); sound.tick(); }
    }
    if (i >= 0) tip.style.transform = `translate(${Math.min(innerWidth - 220, x + 18)}px, ${y + 22}px)`;
  }

  let down = null;
  canvas.addEventListener('pointerdown', ev => { down = { x: ev.clientX, y: ev.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', ev => {
    if (!down || phase !== 'walk' || !scene) return;
    const moved = Math.hypot(ev.clientX - down.x, ev.clientY - down.y);
    const quick = performance.now() - down.t < 600;
    down = null;
    if (moved > 10 || !quick) return;
    const i = scene.pick(ev.clientX, ev.clientY);
    if (i >= 0) openFocus(i);
  });

  addEventListener('keydown', ev => {
    if (phase === 'hero' || ev.defaultPrevented) return;
    if (ev.key === 'Escape') {
      if (phase === 'focus') closeFocus();
      else if (phase === 'booth') exit();
    } else if (phase === 'walk' && !ev.target.closest?.('input,textarea,button,a')) {
      if (ev.key === 'ArrowRight') { ev.preventDefault(); goTo(Math.min(works.length - 1, stop + 1)); }
      else if (ev.key === 'ArrowLeft') { ev.preventDefault(); goTo(Math.max(0, stop - 1)); }
      else if (ev.key === 'Enter') openFocus(stop);
    } else if (phase === 'focus' && !ev.target.closest?.('input,textarea')) {
      if (ev.key === 'ArrowRight') step(1); else if (ev.key === 'ArrowLeft') step(-1);
    }
  });

  // ---- Booth ----
  function showBooth(ticket) {
    booth.hidden = false;
    booth.classList.remove('is-typing');
    booth.classList.add('is-off');
    form.hidden = !!ticket;
    back.hidden = !ticket;
    if (ticket) $('booth-hello').textContent = t('b.back', { name: ticket.name });
    for (const id of ['booth-name-err', 'booth-email-err']) $(id).hidden = true;
    nextFrame().then(() => booth.classList.remove('is-off'));
    // no automatic focus on touch screens: it would open the keyboard before the visitor has seen the booth
    if (!coarse || ticket) setTimeout(() => (ticket ? $('booth-enter') : nameIn).focus({ preventScroll: true }), calm ? 50 : 900);
  }

  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (busy) return;
    const name = nameIn.value.trim(), email = emailIn.value.trim();
    const errName = $('booth-name-err'), errEmail = $('booth-email-err');
    errName.hidden = !!name; errName.textContent = t('b.errname');
    const emailOk = !email || /^\S+@\S+\.\S{2,}$/.test(email);
    errEmail.hidden = emailOk; errEmail.textContent = t('b.erremail');
    nameIn.setAttribute('aria-invalid', String(!name));
    emailIn.setAttribute('aria-invalid', String(!emailOk));
    if (!name) { nameIn.focus(); return; }
    if (!emailOk) { emailIn.focus(); return; }
    busy = true;
    const ticket = issueTicket({ name, email });
    await printTicket(ticket);
    await walkIn(ticket, {});
    busy = false;
  });
  $('booth-enter').addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    booth.classList.add('is-off');
    await walkIn(getTicket(), {});
    busy = false;
  });
  $('booth-new').addEventListener('click', () => { clearTicket(); nameIn.value = ''; emailIn.value = ''; showBooth(null); });

  async function printTicket(ticket) {
    phase = 'printing';
    booth.classList.add('is-off');
    await sleep(420);
    booth.hidden = true;
    $('ticket-name').textContent = ticket.name;
    $('ticket-no').textContent = ticket.no;
    $('ticket-stub-no').textContent = ticket.no;
    $('ticket-date').textContent = new Intl.DateTimeFormat(getLang(), { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
    printer.className = 'printer';
    printer.hidden = false;
    await nextFrame();
    printer.classList.add('is-printing');
    sound.print();
    await sleep(2500);
    printer.classList.add('is-out');
    printer.classList.remove('is-printing');
    printer.classList.add('is-cut');
    sound.cut();
    await sleep(1150);
    void printer.offsetWidth;
    printer.classList.add('is-fly');
  }

  function setHudTicket(ticket) {
    $('hud-name').textContent = ticket.name;
    $('hud-no').textContent = `№ ${ticket.no}`;
  }

  async function walkIn(ticket, { fast = false }) {
    phase = 'intro';
    fade.classList.remove('is-clear', 'is-quick');
    await sleep(950);
    printer.hidden = true; booth.hidden = true;
    setHudTicket(ticket);
    if (!fast) {
      welcome.textContent = t('t.welcome', { name: ticket.name });
      welcome.classList.add('is-on');
      await sleep(1900);
      welcome.classList.remove('is-on');
      await sleep(650);
    }
    const entering = scene.enter({ fast });
    await nextFrame();
    fade.classList.add('is-clear');
    await entering;
    startWalk();
  }

  // ---- Walk ----
  function buildRail() {
    rail.replaceChildren(...works.map((w, i) => h('button', {
      type: 'button', class: 'rail__stop', 'aria-label': t('m.goto', { n: String(i + 1), title: workTitle(w) }), title: workTitle(w),
      onclick: () => goTo(i)
    })));
    paintStop();
  }
  function paintStop() {
    [...rail.children].forEach((b, i) => {
      b.setAttribute('aria-current', String(i === stop));
      b.classList.toggle('is-seen', i < stop);
    });
    $('hud-idx').textContent = `${String(stop + 1).padStart(2, '0')} / ${String(works.length).padStart(2, '0')}`;
    $('hud-title').textContent = workTitle(works[stop]);
  }
  function setStop(i) { stop = i; if (phase === 'walk' || phase === 'focus') paintStop(); }

  const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
  function onScroll() {
    if (phase !== 'walk' && phase !== 'focus') return;
    scene.setProgress(scrollY / maxScroll());
    if (scrollY > 60) hint.classList.add('is-off');
  }
  addEventListener('scroll', onScroll, { passive: true });

  function goTo(i, { instant = false } = {}) {
    const top = scene.progressOfStop(i) * maxScroll();
    scrollTo({ top, behavior: instant || calm ? 'instant' : 'smooth' });
  }

  function startWalk() {
    phase = 'walk';
    stop = 0;
    track.style.height = `${works.length * 115 + 100}vh`;
    document.body.classList.remove('mz-lock');
    scrollTo(0, 0);
    hud.hidden = false;
    hint.classList.remove('is-off');
    buildRail();
    sound.ambience(true);
    canvas.focus({ preventScroll: true });
    if (pendingFocus >= 0) {
      const i = pendingFocus; pendingFocus = -1;
      goTo(i, { instant: true });
      scene.setProgress(scene.progressOfStop(i), { snap: true });
      openFocus(i);
    }
  }
  $('hud-open').addEventListener('click', () => { if (phase === 'walk') openFocus(stop); });

  // ---- Cinematic focus ----
  async function openFocus(i) {
    if (phase !== 'walk' && phase !== 'focus') return;
    const first = phase !== 'focus';
    phase = 'focus';
    setHover(-1);
    document.body.classList.add('mz-lock');
    mz.classList.add('is-cine');
    focusEl.hidden = false;
    panel.show(works[i]);
    $('focus-prev').disabled = i === 0;
    $('focus-next').disabled = i === works.length - 1;
    if (first) await nextFrame();
    focusEl.classList.add('is-on');
    goTo(i, { instant: true });
    scene.setProgress(scene.progressOfStop(i));
    setStop(i);
    await scene.focus(i);
    if (phase === 'focus' && scene.focused === i) panel.focus();
  }
  function step(dir) {
    const i = scene.focused + dir;
    if (phase === 'focus' && i >= 0 && i < works.length) openFocus(i);
  }
  $('focus-prev').addEventListener('click', () => step(-1));
  $('focus-next').addEventListener('click', () => step(1));

  async function closeFocus() {
    if (phase !== 'focus') return;
    phase = 'closing';
    focusEl.classList.remove('is-on');
    mz.classList.remove('is-cine');
    await scene.unfocus();
    if (phase !== 'closing') return;
    focusEl.hidden = true;
    panel.clear();
    phase = 'walk';
    document.body.classList.remove('mz-lock');
    canvas.focus({ preventScroll: true });
  }

  // ---- Open / leave ----
  async function open({ focusId } = {}) {
    if (phase !== 'hero') return;
    mz.hidden = false;
    if (failed || !scene) {
      $('mz-fail').hidden = false;
      document.body.classList.add('in-museum', 'mz-lock');
      $('mz-fail-btn').focus();
      phase = 'fail';
      return;
    }
    sound.unlock();
    savedScroll = scrollY;
    document.body.classList.add('in-museum', 'mz-lock');
    scrollTo(0, 0);
    scene.start();
    pendingFocus = focusId ? works.findIndex(w => w.id === focusId) : -1;
    const ticket = getTicket();
    if (ticket && pendingFocus >= 0) { await walkIn(ticket, { fast: true }); return; }
    phase = 'booth';
    scene.setMode('booth');
    showBooth(ticket);
  }

  async function exit() {
    if (phase === 'hero') return;
    const wasFail = phase === 'fail';
    phase = 'leaving';
    if (!wasFail) {
      fade.classList.add('is-quick');
      fade.classList.remove('is-clear');
      await sleep(380);
      if (scene.focused >= 0) scene.unfocus();
      scene.setHover(-1);
      scene.setMode('hero', { snap: true });
    }
    sound.ambience(false);
    for (const el of [hud, booth, printer, focusEl, $('mz-fail')]) el.hidden = true;
    focusEl.classList.remove('is-on');
    mz.classList.remove('is-cine');
    tip.classList.remove('is-on');
    canvas.classList.remove('is-hot');
    panel.clear();
    mz.hidden = true;
    track.style.height = '';
    document.body.classList.remove('in-museum', 'mz-lock');
    scrollTo({ top: savedScroll, behavior: 'instant' });
    phase = 'hero';
    busy = false;
    if (scene && !heroVisible) scene.stop();
    await nextFrame();
    fade.classList.add('is-clear');
  }
  $('mz-exit').addEventListener('click', exit);
  $('mz-fail-btn').addEventListener('click', async () => { await exit(); document.getElementById('works').scrollIntoView(); });

  const soundBtn = $('mz-sound');
  const paintSound = () => {
    soundBtn.setAttribute('aria-pressed', String(sound.on));
    const label = t(sound.on ? 'm.soundoff' : 'm.soundon');
    soundBtn.setAttribute('aria-label', label); soundBtn.title = label;
  };
  soundBtn.addEventListener('click', () => { sound.set(!sound.on); paintSound(); });
  paintSound();

  onLang(() => {
    paintSound();
    if (scene) scene.setLabels({ titleOf: workTitle, signText: signText() });
    if (phase === 'walk' || phase === 'focus') buildRail();
    panel.refresh();
    const ticket = getTicket();
    if (ticket && !back.hidden) $('booth-hello').textContent = t('b.back', { name: ticket.name });
  });

  const api = {
    init, open, exit,
    get phase() { return phase; },
    get failed() { return failed; },
    tease(on) { if (phase === 'hero') scene?.setTease(on); },
    setHeroVisible(v) {
      heroVisible = v;
      if (!scene || phase !== 'hero') return;
      if (v && !document.hidden) scene.start(); else scene.stop();
    }
  };
  return api;
}
