// Diana Mammadova, the shop page: a wall of works that runs by itself, a two-column collection, a product
// view that walks from a room to the paint, and an order request in steps. No WebGL: the rooms are
// pre-rendered stills (see rooms.js) and the painting is hung on them in CSS.
import './styles/atelier.css';
import { t, setLang, getLang, detectLang, onLang, workTitle, workText, applyI18n } from './i18n.js';
import { wallWorks, seriesIds, config, money, optionsFor, priceOf, lowestPrint } from './data.js';
import { saveOrder, orderCode, lastContact } from './visitor.js';
import { ROOMS, CARD } from './rooms.js';

const $ = sel => document.querySelector(sel);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// DOM nodes only, styles through CSSOM: the site's CSP allows nothing else.
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}
const sizeOf = w => `${w.cm[0]} × ${w.cm[1]} ${t('p.cm')}`;
const metaOf = w => `${w.year}, ${t('p.mediumv')}, ${sizeOf(w)}`;

// ---- Language ----
for (const btn of document.querySelectorAll('[data-lang]')) btn.addEventListener('click', () => setLang(btn.dataset.lang));
const markLang = () => {
  for (const btn of document.querySelectorAll('[data-lang]')) btn.setAttribute('aria-pressed', String(btn.dataset.lang === getLang()));
};

// ---- Menu (phones). A plain sheet for now; the final form is still being chosen. ----
const menuBtn = $('#menu-btn'), menu = $('#menu');
function setMenu(open) {
  menu.hidden = !open;
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.textContent = t(open ? 'p.close' : 'nav.menu');
}
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
menu.addEventListener('click', ev => { if (ev.target.closest('a')) setMenu(false); });

// ---- Hero: the wall runs by itself. Tap it to stop, tap again to go on; drag to move it by hand. ----
const run = $('#run'), runRow = $('#run-row'), runToggle = $('#run-toggle');
const runner = { x: 0, w: 0, paused: calm, onScreen: true, last: 0, dragging: false, moved: 0, lastX: 0 };
function renderRun() {
  const item = (w, copy) => {
    const pic = h('span', { class: 'cv' }, h('img', { src: w.src, alt: copy ? '' : workTitle(w), decoding: 'async', draggable: 'false' }));
    pic.style.setProperty('--cmw', String(w.cm[0])); pic.style.setProperty('--cmh', String(w.cm[1]));
    return h('figure', { class: 'run__item', 'aria-hidden': copy ? 'true' : null }, pic,
      h('figcaption', null, h('button', { type: 'button', class: 'run__open', tabindex: copy ? '-1' : null, onclick: ev => { ev.stopPropagation(); if (runner.moved < 6) openSheet(w); } },
        h('b', { text: workTitle(w) }), h('span', { text: w.sold ? t('pl.sold') : money(w.original) }))));
  };
  // the row is laid twice so the end runs into the beginning
  runRow.replaceChildren(...wallWorks.map(w => item(w, false)), ...wallWorks.map(w => item(w, true)));
  measureRun();
}
function measureRun() { runner.w = runRow.scrollWidth / 2; }
function setPaused(p) {
  runner.paused = p;
  run.classList.toggle('is-paused', p);
  runToggle.setAttribute('aria-pressed', String(p));
  runToggle.setAttribute('aria-label', t(p ? 'a.play' : 'a.pause'));
}
function runFrame(now) {
  const dt = Math.min(64, now - (runner.last || now)); runner.last = now;
  if (!runner.paused && !runner.dragging && runner.onScreen && runner.w) runner.x -= Math.max(28, innerWidth * 0.03) * dt / 1000;
  if (runner.w) { if (runner.x <= -runner.w) runner.x += runner.w; if (runner.x > 0) runner.x -= runner.w; }
  runRow.style.transform = `translate3d(${runner.x.toFixed(1)}px,0,0)`;
  requestAnimationFrame(runFrame);
}
run.addEventListener('pointerdown', ev => { runner.dragging = true; runner.moved = 0; runner.lastX = ev.clientX; });
run.addEventListener('pointermove', ev => {
  if (!runner.dragging) return;
  const dx = ev.clientX - runner.lastX; runner.lastX = ev.clientX;
  runner.moved += Math.abs(dx); runner.x += dx;
});
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) run.addEventListener(type, () => { runner.dragging = false; });
run.addEventListener('click', () => { if (runner.moved < 6) setPaused(!runner.paused); });
new IntersectionObserver(entries => { runner.onScreen = entries[0].isIntersecting; }).observe(run);

// ---- Collection: two columns (more on wide screens), pictures at their own proportions ----
const state = { series: 'all' };
const filter = $('#filter'), grid = $('#grid');
const columns = () => (matchMedia('(min-width: 1100px)').matches ? 4 : matchMedia('(min-width: 700px)').matches ? 3 : 2);
let shownColumns = 0;
function renderFilter() {
  filter.replaceChildren(...seriesIds.map(id => h('button', { type: 'button', 'aria-pressed': String(state.series === id), text: t(`series.${id}`),
    onclick: () => { state.series = id; renderFilter(); renderGrid(); } })));
}
function renderGrid() {
  const list = wallWorks.filter(w => state.series === 'all' || w.series === state.series);
  shownColumns = columns();
  const cols = Array.from({ length: Math.min(shownColumns, Math.max(2, list.length)) }, () => ({ el: h('div', { class: 'grid__col' }), tall: 0 }));
  for (const w of list) {
    const col = cols.reduce((a, b) => (b.tall < a.tall ? b : a));
    const pic = h('img', { src: w.src, alt: '', loading: 'lazy', decoding: 'async' });
    pic.style.aspectRatio = String(w.ratio);
    col.el.append(h('button', { type: 'button', class: 'work', 'aria-label': t('works.open', { title: workTitle(w) }), onclick: () => openSheet(w) },
      pic,
      h('span', { class: 'work__row' }, h('b', { text: workTitle(w) }), w.sold ? h('span', { class: 'sold', text: t('pl.sold') }) : h('span', { text: money(w.original) })),
      h('span', { class: 'work__meta', text: sizeOf(w) })));
    col.tall += 1 / w.ratio + 0.3;
  }
  grid.replaceChildren(...cols.map(c => c.el));
}
// neighbouring columns drift a little against each other as the page scrolls
let gridTick = false;
function gridDrift() {
  gridTick = false;
  const r = grid.getBoundingClientRect();
  grid.style.setProperty('--d', clamp((r.top + r.height / 2 - innerHeight / 2) / innerHeight, -1, 1).toFixed(3));
}
if (!calm) addEventListener('scroll', () => { if (!gridTick) { gridTick = true; requestAnimationFrame(gridDrift); } }, { passive: true });

// ---- Product view: one camera move from the room to the paint ----
const sheet = $('#sheet'), stage = $('#stage'), cam = $('#cam'), cnv = $('#cnv'), cnvImg = $('#cnv-img');
const roomDay = $('#room-day'), roomNight = $('#room-night'), lmDay = $('#lm-day'), lmNight = $('#lm-night');
const hint = $('#stage-hint'), panel = $('#sheet-panel');
const view = { work: null, room: 0, time: 'day', z: 0, panX: 0, panY: 0, drag: false, moved: 0, px: 0, py: 0 };
let opener = null, toastTimer = 0;
const px = n => `${n.toFixed(1)}px`;

function loadRoom() {
  const r = ROOMS[view.room];
  roomDay.src = r.day; roomNight.src = r.night; lmDay.src = r.lmDay; lmNight.src = r.lmNight;
}
// Places the room still, hangs the canvas at its true size, and moves the camera to the current stop.
// Everything is laid out at the "wall" stop, where the painting fills the stage, so the picture is drawn at
// full sharpness there; the room stop is that layout scaled down and the paint stop is it scaled up.
function layout() {
  const w = view.work; if (!w) return;
  const r = ROOMS[view.room], W = stage.clientWidth, H = stage.clientHeight;
  if (!W || !H) return;
  const S0 = Math.max(W, H);                                  // at the room stop the square still covers the stage
  const left0 = (W - S0) / 2, top0 = clamp(0.42 * H - r.cy * S0, H - S0, 0);
  const fit = Math.min(0.86 * W / (w.cm[0] * r.cm * S0), 0.84 * H / (w.cm[1] * r.cm * S0));
  const S = S0 * fit, cw = w.cm[0] * r.cm * S, ch = w.cm[1] * r.cm * S;
  // a tall work hangs a little higher so its lower edge clears the furniture, but never off the light card
  const lift = clamp(r.clear + w.cm[1] / 2 - r.h, 0, Math.max(0, (CARD.h - w.cm[1]) / 2)) * r.cm;
  const cyNow = r.cy - lift;
  const ox = r.cx * S, oy = cyNow * S;                        // canvas centre, in the still
  Object.assign(cam.style, { width: px(S), height: px(S), left: px(W / 2 - ox), top: px(H / 2 - oy), transformOrigin: `${px(ox)} ${px(oy)}` });
  Object.assign(cnv.style, { width: px(cw), height: px(ch), left: px(ox - cw / 2), top: px(oy - ch / 2) });
  cnv.style.setProperty('--sh', px(cw * 0.012));
  const lw = CARD.w * r.cm * S, lh = CARD.h * r.cm * S;
  for (const lm of [lmDay, lmNight]) Object.assign(lm.style, { width: px(lw), height: px(lh), left: px((cw - lw) / 2), top: px((ch - lh) / 2 + lift * S) });
  let s = 1, dx = 0, dy = 0;
  if (view.z === 0) { s = 1 / fit; dx = left0 + r.cx * S0 - W / 2; dy = top0 + cyNow * S0 - H / 2; }
  if (view.z === 2) {
    s = 2.7;
    const mx = Math.max(0, (cw * s - W) / 2 + 12), my = Math.max(0, (ch * s - H) / 2 + 12);
    view.panX = clamp(view.panX, -mx, mx); view.panY = clamp(view.panY, -my, my);
    dx = view.panX; dy = view.panY;
  }
  cam.style.transform = `translate3d(${px(dx)},${px(dy)},0) scale(${s.toFixed(5)})`;
  sheet.dataset.z = String(view.z);
  sheet.dataset.time = view.time;
  hint.textContent = t(view.z === 2 ? 'v.pan' : 'v.hint');
}
function setStop(z) {
  view.z = z; if (z !== 2) { view.panX = 0; view.panY = 0; }
  layout();
  for (const b of panel.querySelectorAll('[data-stop]')) b.setAttribute('aria-pressed', String(Number(b.dataset.stop) === z));
}
stage.addEventListener('pointerdown', ev => { view.drag = true; view.moved = 0; view.px = ev.clientX; view.py = ev.clientY; if (view.z === 2) stage.setPointerCapture(ev.pointerId); });
stage.addEventListener('pointermove', ev => {
  if (!view.drag) return;
  const dx = ev.clientX - view.px, dy = ev.clientY - view.py; view.px = ev.clientX; view.py = ev.clientY;
  view.moved += Math.abs(dx) + Math.abs(dy);
  if (view.z === 2) { view.panX += dx; view.panY += dy; stage.classList.add('is-pan'); layout(); }
});
for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, () => { view.drag = false; stage.classList.remove('is-pan'); });
stage.addEventListener('click', () => { if (view.moved < 8) setStop((view.z + 1) % 3); });

function renderPanel() {
  const w = view.work; if (!w) return;
  const stops = ['v.room', 'v.wall', 'v.paint'];
  const print = lowestPrint(w);
  const toast = h('span', { class: 'toast', role: 'status' });
  const share = async () => {
    const url = location.href, title = `${workTitle(w)}, Diana Mammadova`;
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      const ta = h('textarea'); ta.value = url; sheet.append(ta); ta.select();
      try { document.execCommand('copy'); } catch { /* nothing else to try */ }
      ta.remove();
    }
    toast.textContent = t('s.linked'); toast.classList.add('is-on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('is-on'), 1800);
  };
  panel.replaceChildren(
    h('div', { class: 'pn' },
      h('div', { class: 'seg', role: 'group', 'aria-label': t('v.view') }, stops.map((key, i) =>
        h('button', { type: 'button', 'data-stop': String(i), 'aria-pressed': String(view.z === i), text: t(key), onclick: () => setStop(i) }))),
      h('p', { class: 'pn__series', text: t(`series.${w.series}`) }),
      h('h2', { id: 'sheet-title', text: workTitle(w) }),
      h('p', { class: 'pn__meta', text: metaOf(w) }),
      h('p', { class: 'pn__text', text: workText(w) }),
      h('div', { class: 'pn__rooms', role: 'group', 'aria-label': t('v.rooms') }, ROOMS.map((r, i) =>
        h('button', { type: 'button', class: 'roomb', 'aria-pressed': String(view.room === i),
          onclick: () => { view.room = i; loadRoom(); if (view.z !== 0) view.z = 0; view.panX = view.panY = 0; layout(); renderPanel(); } },
          h('img', { src: r.thumb, alt: '', loading: 'lazy' }), h('span', { text: t(`r.${r.id}`) })))),
      h('div', { class: 'seg seg--two', role: 'group', 'aria-label': t('v.light') }, ['day', 'night'].map(time =>
        h('button', { type: 'button', 'aria-pressed': String(view.time === time), text: t(`v.${time}`), onclick: () => { view.time = time; layout(); renderPanel(); } }))),
      h('p', { class: 'pn__note', text: t('v.true') }),
      h('dl', { class: 'prices' },
        h('div', null, h('dt', { text: t('pl.original') }), h('dd', { class: w.sold ? 'sold' : null, text: w.sold ? t('pl.sold') : money(w.original) })),
        print != null && h('div', null, h('dt', { text: t('pl.print') }), h('dd', { text: t('works.from', { price: money(print) }) }))),
      h('div', { class: 'pn__nav' },
        h('button', { type: 'button', class: 'more more--back', text: t('p.prev'), onclick: () => step(-1) }),
        h('button', { type: 'button', class: 'more', text: t('p.next'), onclick: () => step(1) }),
        h('button', { type: 'button', class: 'more more--plain', text: t('s.share'), onclick: share }), toast)),
    h('div', { class: 'buy' },
      h('p', { class: 'buy__price' }, h('span', { text: w.sold && print != null ? t('pl.print') : t('pl.original') }),
        h('b', { text: w.sold && print != null ? t('works.from', { price: money(print) }) : money(w.original) })),
      h('button', { type: 'button', class: 'pill', text: t('p.order'), onclick: () => openDrawer(w) })));
}
function openSheet(w) {
  view.work = w; view.z = 0; view.panX = view.panY = 0;
  cnvImg.src = w.src; cnvImg.alt = workTitle(w);
  loadRoom(); renderPanel();
  if (!sheet.open) { opener = document.activeElement; sheet.showModal(); }
  history.replaceState(null, '', `?work=${w.id}`);
  layout();
  panel.scrollTop = 0;
}
function step(dir) {
  const i = wallWorks.indexOf(view.work);
  openSheet(wallWorks[(i + dir + wallWorks.length) % wallWorks.length]);
}
$('#sheet-close').addEventListener('click', () => sheet.close());
sheet.addEventListener('keydown', ev => {
  if (ev.target.closest('input,textarea')) return;
  if (ev.key === 'ArrowRight') step(1); else if (ev.key === 'ArrowLeft') step(-1);
});
sheet.addEventListener('close', () => {
  view.work = null;
  history.replaceState(null, '', location.pathname);
  opener?.focus?.();
  // an order sent from here makes its name and contact available to the commission form
  if (!com.done && !Object.keys(com.errors).length && !comHost.contains(document.activeElement)) renderCommission();
});
new ResizeObserver(() => layout()).observe(stage);

// ---- Order request, in steps: option, contact, request ----
const drawer = $('#drawer'), drawerIn = $('#drawer-in');
const order = { work: null, step: 1, option: 'original', framed: false, form: null, errors: {}, sent: null };
const optionLabel = o => `${o.kind === 'original' ? t('p.original') : t('p.print')}, ${o.size} ${t('p.cm')}`;
const picked = () => optionsFor(order.work).find(o => o.id === order.option) || optionsFor(order.work)[0];
const framed = () => order.framed && picked().kind === 'print';
const total = () => money(priceOf(order.work, order.option, framed()));

function field(host, key, label, attrs = {}) {
  const input = h(attrs.rows ? 'textarea' : 'input', { class: 'field__in', id: `${host.prefix}-${key}`, name: key, ...attrs,
    'aria-invalid': host.errors[key] ? 'true' : null, 'aria-describedby': host.errors[key] ? `${host.prefix}-${key}-err` : null });
  input.value = host.form[key];
  input.addEventListener('input', () => { host.form[key] = input.value; });
  return h('div', { class: 'field' }, h('label', { for: `${host.prefix}-${key}`, text: label }), input,
    host.errors[key] && h('p', { class: 'field__err', id: `${host.prefix}-${key}-err`, role: 'alert', text: host.errors[key] }));
}
function copyButton(text) {
  const btn = h('button', { type: 'button', class: 'pill pill--soft', text: t('o.copy') });
  btn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); } catch {
      const ta = h('textarea'); ta.value = text; (drawer.open ? drawer : document.body).append(ta); ta.select();
      try { document.execCommand('copy'); } catch { /* nothing else to try */ }
      ta.remove();
    }
    btn.textContent = t('o.copied');
  });
  return btn;
}
// The finished request: its code, the message, and the ways to send it.
function sentBlock(sent, subject) {
  const { whatsapp, email } = config.contact;
  return [
    h('p', { class: 'code', text: sent.code }),
    h('p', { class: 'lead', text: whatsapp || email ? t('o.donelead') : t('o.donelocal') }),
    h('pre', { class: 'msg', tabindex: '0', text: sent.text }),
    h('div', { class: 'row' },
      whatsapp && h('a', { class: 'pill', target: '_blank', rel: 'noopener', href: `https://wa.me/${whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(sent.text)}`, text: t('o.whatsapp') }),
      email && h('a', { class: 'pill pill--soft', href: `mailto:${email}?subject=${encodeURIComponent(`${subject} ${sent.code}`)}&body=${encodeURIComponent(sent.text)}`, text: t('o.email') }),
      copyButton(sent.text))];
}
function renderDrawer() {
  const w = order.work; if (!w) return;
  const names = ['st.1', 'st.2', 'st.3'];
  const head = h('div', { class: 'drawer__head' },
    h('ol', { class: 'stepper' }, names.map((key, i) => h('li', { 'aria-current': order.step === i + 1 ? 'step' : null }, h('span', { text: String(i + 1) }), t(key)))),
    h('button', { type: 'button', class: 'round', 'aria-label': t('p.close'), onclick: () => drawer.close() }));
  const title = h('h2', { id: 'drawer-title', text: workTitle(w) });
  let body;
  if (order.step === 1) {
    const frame = h('input', { type: 'checkbox', id: 'o-frame' });
    frame.checked = framed(); frame.disabled = picked().kind !== 'print';
    frame.addEventListener('change', () => { order.framed = frame.checked; renderDrawer(); });
    body = [
      h('div', { class: 'opts', role: 'radiogroup', 'aria-label': t('p.choose') }, optionsFor(w).map(o => {
        const radio = h('input', { type: 'radio', name: 'option', id: `o-${o.id}`, value: o.id });
        radio.checked = order.option === o.id; radio.disabled = !!o.soldOut;
        radio.addEventListener('change', () => { order.option = o.id; renderDrawer(); });
        return h('label', { class: 'opt', for: `o-${o.id}` }, radio,
          h('span', { class: 'opt__name' }, optionLabel(o), h('small', { text: o.soldOut ? t('pl.sold') : o.kind === 'original' ? t('p.originalnote') : t('p.printnote') })),
          h('span', { class: 'opt__price', text: money(o.price) }));
      })),
      h('label', { class: 'check', for: 'o-frame' }, frame, h('span', null, t('p.frame'), h('small', { text: picked().kind === 'print' ? t('p.frameadd', { price: money(config.framePrice) }) : t('p.frameonly') }))),
      h('div', { class: 'drawer__foot' },
        h('p', { class: 'buy__price' }, h('span', { text: t('p.total') }), h('b', { text: total() })),
        h('button', { type: 'button', class: 'pill', text: t('st.next'), onclick: () => { order.step = 2; renderDrawer(); } }))];
  } else if (order.step === 2) {
    const host = { prefix: 'o', form: order.form, errors: order.errors };
    body = [h('form', { novalidate: true, onsubmit: submitOrder },
      field(host, 'name', t('o.name'), { type: 'text', autocomplete: 'name', maxlength: '60', required: true }),
      field(host, 'contact', t('o.contact'), { type: 'text', autocomplete: 'email', maxlength: '80', required: true }),
      field(host, 'city', t('o.city'), { type: 'text', autocomplete: 'address-level2', maxlength: '60', required: true }),
      field(host, 'note', t('o.note'), { rows: '2', maxlength: '300' }),
      h('p', { class: 'lead', text: t('o.nopay') }),
      h('div', { class: 'drawer__foot' },
        h('button', { type: 'button', class: 'more more--back', text: t('p.back'), onclick: () => { order.step = 1; renderDrawer(); } }),
        h('button', { type: 'submit', class: 'pill', text: t('o.send') })))];
  } else {
    body = [...sentBlock(order.sent, t('o.title')),
      h('div', { class: 'drawer__foot' }, h('button', { type: 'button', class: 'more', text: t('o.another'), onclick: () => { drawer.close(); sheet.close(); location.hash = '#works'; } }))];
  }
  drawerIn.replaceChildren(head, title, h('p', { class: 'pn__meta', text: `${optionLabel(picked())}${framed() ? `, ${t('o.msg.framed')}` : ''}` }), ...body);
}
function submitOrder(ev) {
  ev.preventDefault();
  const f = order.form, errors = {};
  if (!f.name.trim()) errors.name = t('o.errname');
  const c = f.contact.trim();
  if (!(/^\S+@\S+\.\S{2,}$/.test(c) || c.replace(/\D/g, '').length >= 7)) errors.contact = t('o.errcontact');
  if (!f.city.trim()) errors.city = t('o.errcity');
  order.errors = errors;
  if (Object.keys(errors).length) { renderDrawer(); drawerIn.querySelector('[aria-invalid="true"]')?.focus(); return; }
  const code = orderCode();
  const text = [t('o.msg.hello'), '',
    `${t('o.msg.work')}: ${workTitle(order.work)}`,
    `${t('o.msg.option')}: ${optionLabel(picked())}${framed() ? `, ${t('o.msg.framed')}` : ''}`,
    `${t('o.msg.price')}: ${total()}`,
    `${t('o.name')}: ${f.name.trim()}`, `${t('o.contact')}: ${c}`, `${t('o.city')}: ${f.city.trim()}`,
    f.note.trim() ? `${t('o.note')}: ${f.note.trim()}` : null,
    `${t('o.code')}: ${code}`].filter(l => l != null).join('\n');
  order.sent = { code, text };
  saveOrder({ code, text, work: order.work.id, option: order.option, framed: framed(), name: f.name.trim(), contact: c, city: f.city.trim(), at: new Date().toISOString() });
  order.step = 3; renderDrawer();
  drawerIn.querySelector('.msg')?.focus();
}
function openDrawer(w) {
  const last = lastContact();
  const first = optionsFor(w).find(o => !o.soldOut) || optionsFor(w)[0];
  Object.assign(order, { work: w, step: 1, option: first.id, framed: false, errors: {}, sent: null,
    form: { name: last.name || '', contact: last.contact || '', city: last.city || '', note: '' } });
  renderDrawer();
  drawer.showModal();
}
drawer.addEventListener('click', ev => { if (ev.target === drawer) drawer.close(); });   // a tap on the backdrop

// ---- Commission request ----
const comHost = $('#commission-form');
const com = { prefix: 'c', form: null, errors: {}, done: null };
function renderCommission() {
  if (com.done) {
    comHost.replaceChildren(...sentBlock(com.done, t('c.title')),
      h('button', { type: 'button', class: 'more', text: t('c.again'), onclick: () => { com.done = null; com.form.idea = ''; renderCommission(); } }));
    return;
  }
  const last = lastContact();
  com.form ||= { name: '', contact: '', idea: '', size: '' };
  // a request sent earlier fills the name and contact once, never over typing
  com.form.name ||= last.name || '';
  com.form.contact ||= last.contact || '';
  comHost.replaceChildren(h('form', { novalidate: true, onsubmit: submitCommission },
    field(com, 'idea', t('c.idea'), { rows: '4', maxlength: '600', required: true }),
    field(com, 'size', t('c.size'), { type: 'text', maxlength: '60' }),
    field(com, 'name', t('o.name'), { type: 'text', autocomplete: 'name', maxlength: '60', required: true }),
    field(com, 'contact', t('o.contact'), { type: 'text', autocomplete: 'email', maxlength: '80', required: true }),
    h('button', { type: 'submit', class: 'pill', text: t('c.send') })));
}
function submitCommission(ev) {
  ev.preventDefault();
  const f = com.form, errors = {};
  if (!f.idea.trim()) errors.idea = t('c.erridea');
  if (!f.name.trim()) errors.name = t('o.errname');
  const c = f.contact.trim();
  if (!(/^\S+@\S+\.\S{2,}$/.test(c) || c.replace(/\D/g, '').length >= 7)) errors.contact = t('o.errcontact');
  com.errors = errors;
  if (Object.keys(errors).length) { renderCommission(); comHost.querySelector('[aria-invalid="true"]')?.focus(); return; }
  const code = orderCode();
  const text = [t('c.hello'), '', `${t('c.idea')} ${f.idea.trim()}`, f.size.trim() ? `${t('p.size')}: ${f.size.trim()}` : null,
    `${t('o.name')}: ${f.name.trim()}`, `${t('o.contact')}: ${c}`, `${t('o.code')}: ${code}`].filter(l => l != null).join('\n');
  com.done = { code, text };
  saveOrder({ code, text, work: 'commission', name: f.name.trim(), contact: c, city: '', at: new Date().toISOString() });
  renderCommission();
  comHost.querySelector('.msg')?.focus();
}

// ---- Footer ----
function renderFooter() {
  const { instagram, email, whatsapp } = config.contact;
  const links = [];
  if (instagram) links.push(h('li', null, h('a', { href: `https://instagram.com/${instagram.replace(/^@/, '')}`, rel: 'noopener', target: '_blank', text: 'Instagram' })));
  if (whatsapp) links.push(h('li', null, h('a', { href: `https://wa.me/${whatsapp.replace(/\D/g, '')}`, rel: 'noopener', target: '_blank', text: 'WhatsApp' })));
  if (email) links.push(h('li', null, h('a', { href: `mailto:${email}`, text: email })));
  $('#foot-links').replaceChildren(...links);
  $('#foot-note').hidden = !config.preview;
}

// ---- Start ----
function renderHeroText() {
  const prints = Math.min(...wallWorks.map(lowestPrint).filter(p => p != null));
  const originals = Math.min(...wallWorks.filter(w => !w.sold).map(w => w.original));
  $('#hero-sub').textContent = t('a.sub', { orig: money(originals), print: money(prints) });
}
onLang(() => {
  markLang(); applyI18n(); renderHeroText(); renderRun(); setPaused(runner.paused); renderFilter(); renderGrid(); renderCommission();
  setMenu(false);
  if (sheet.open && view.work) { cnvImg.alt = workTitle(view.work); renderPanel(); layout(); }
  if (drawer.open) renderDrawer();
});
setLang(detectLang(), { persist: false });
renderFooter();
addEventListener('resize', () => { measureRun(); if (columns() !== shownColumns) renderGrid(); });
addEventListener('load', measureRun);
requestAnimationFrame(runFrame);

const linked = wallWorks.find(w => w.id === new URLSearchParams(location.search).get('work'));
if (linked) openSheet(linked);
