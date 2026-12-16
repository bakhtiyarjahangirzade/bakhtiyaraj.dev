// The layered site: wall-elevation hero, plates, product sheet, order and commission requests. No WebGL.
import './styles/site.css';
import './styles/plate.css';
import { t, setLang, getLang, detectLang, onLang, workTitle, workText, applyI18n } from './i18n.js';
import { works, wallWorks, seriesIds, seriesOrder, config, money, workById, lowestPrint } from './data.js';
import { createPanel, h } from './panel.js';
import { saveOrder, orderCode, lastContact } from './visitor.js';

const $ = sel => document.querySelector(sel);
const state = { series: 'all' };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = x => x * x * (3 - 2 * x);

// Language
for (const btn of document.querySelectorAll('[data-lang]')) btn.addEventListener('click', () => setLang(btn.dataset.lang));
const markLang = () => {
  for (const btn of document.querySelectorAll('[data-lang]')) btn.setAttribute('aria-pressed', String(btn.dataset.lang === getLang()));
};

const frameOf = (w, attrs = {}) => h('span', { class: `frame frame--${w.frame}` }, h('img', { src: w.src, alt: '', decoding: 'async', ...attrs }));
const sized = (el, w) => { el.style.setProperty('--cmw', String(w.cm[0])); el.style.setProperty('--cmh', String(w.cm[1])); return el; };
const captionOf = w => `${w.year}. ${t('p.mediumv')}, ${w.cm[0]} × ${w.cm[1]} ${t('p.cm')}`;

// ---- Hero: the wall. Scrolling walks the camera along it. ----
const hero = $('#hero'), stage = $('#stage'), wall = $('#wall'), heroRow = $('#hero-row');
function renderHero() {
  heroRow.replaceChildren(...wallWorks.map(w => h('li', { class: 'hw__item' },
    sized(h('button', { type: 'button', class: 'hw__work', 'aria-label': t('works.open', { title: workTitle(w) }), onclick: () => openSheet(w), onfocus: ev => revealInHero(ev.currentTarget) },
      frameOf(w)), w),
    h('span', { class: 'hw__label' }, h('i', { text: workTitle(w) }), h('span', { text: money(w.original) })))));
  $('#from-original').textContent = t('works.from', { price: money(Math.min(...works.map(w => w.original))) });
  $('#from-print').textContent = t('works.from', { price: money(Math.min(...works.map(lowestPrint).filter(Boolean))) });
  measureHero();
}
let travel = 0;
function measureHero() {
  travel = calm ? 0 : Math.max(0, heroRow.scrollWidth - wall.clientWidth);
  hero.style.setProperty('--travel', `${travel}px`);
  schedule();
}
// A work reached with the keyboard may be off screen: move the page so the camera stands in front of it.
function revealInHero(btn) {
  // only for keyboard focus: moving the page under a finger or a mouse would swallow the click
  if (calm || !travel || !btn.matches(':focus-visible')) return;
  const centre = btn.offsetParent.offsetLeft + btn.offsetWidth / 2 - wall.clientWidth / 2;
  const p = clamp(centre / travel, 0, 1);
  scrollTo({ top: hero.offsetTop + p * (hero.offsetHeight - innerHeight), behavior: 'smooth' });
}

// ---- The wall of plates ----
const platesEl = $('#plates'), strip = $('#strip');
const seen = new Set();
const watcher = new IntersectionObserver(entries => {
  for (const e of entries) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); }
  schedule();
}, { rootMargin: '25% 0px' });
const current = () => wallWorks.filter(w => state.series === 'all' || w.series === state.series);

function renderChips() {
  $('#chips').replaceChildren(...seriesIds.map(id => h('button', {
    type: 'button', class: 'chip', 'aria-pressed': String(state.series === id), text: t('series.' + id),
    onclick: () => { state.series = id; renderChips(); renderPlates(); }
  })));
}

function priceRows(w) {
  const print = lowestPrint(w);
  return h('dl', { class: 'plate__prices' },
    h('div', { class: w.sold ? 'is-sold' : null }, h('dt', { text: t('pl.original') }), h('dd', { text: w.sold ? t('pl.sold') : money(w.original) })),
    print && h('div', null, h('dt', { text: t('pl.print') }), h('dd', { text: t('works.from', { price: money(print) }) })));
}

function renderPlates() {
  const list = current();
  $('#works-count').textContent = t('works.count', { n: String(list.length) });
  watcher.disconnect(); seen.clear();
  const nodes = [];
  let n = 0;
  for (const series of seriesOrder) {
    const group = list.filter(w => w.series === series);
    if (!group.length) continue;
    nodes.push(h('li', { class: 'series' },
      h('h3', { class: 'series__name', text: t('series.' + series) }),
      h('p', { class: 'series__text', text: t(`series.${series}.d`) })));
    for (const w of group) {
      const open = () => openSheet(w);
      const li = h('li', { class: `plate${n % 2 ? ' is-flip' : ''}`, id: `work-${w.id}` },
        h('span', { class: 'plate__ghost', 'aria-hidden': 'true', text: String(++n).padStart(2, '0') }),
        sized(h('button', { type: 'button', class: 'plate__hang', 'aria-label': t('works.open', { title: workTitle(w) }), onclick: open },
          h('span', { class: 'plate__shadow' }),
          frameOf(w, { loading: 'lazy' }),
          h('span', { class: 'plate__dim plate__dim--w', text: t('plate.w', { n: String(w.cm[0]) }) }),
          h('span', { class: 'plate__dim plate__dim--h', text: t('plate.h', { n: String(w.cm[1]) }) })), w),
        h('div', { class: 'plate__info' },
          h('h4', { class: 'plate__title', text: workTitle(w) }),
          h('p', { class: 'plate__caption', text: captionOf(w) }),
          h('p', { class: 'plate__text', text: workText(w) }),
          priceRows(w),
          h('button', { type: 'button', class: 'btn btn--key', text: t('plate.cta'), onclick: open })));
      li.dataset.id = w.id;
      watcher.observe(li);
      nodes.push(li);
    }
  }
  platesEl.replaceChildren(...nodes);
  strip.replaceChildren(...list.map(w => h('a', { href: `#work-${w.id}`, 'aria-label': workTitle(w), title: workTitle(w), 'data-id': w.id }, h('img', { src: w.src, alt: '', loading: 'lazy' }))));
  schedule();
}

// ---- Depth. One number per layer group, read by its layers in CSS. ----
const anatomy = $('#anatomy');
let queued = false, lit = '';
function measure() {
  queued = false;
  const vh = innerHeight;
  if (calm) return;
  const r = hero.getBoundingClientRect();
  const span = r.height - vh;
  if (r.bottom > 0) stage.style.setProperty('--p', (span > 0 ? clamp(-r.top / span, 0, 1) : 0).toFixed(4));
  let near = '', best = Infinity;
  for (const el of seen) {
    const b = el.getBoundingClientRect();
    const d = (b.top + b.height / 2 - vh / 2) / vh;
    el.style.setProperty('--d', clamp(d, -1.3, 1.3).toFixed(4));
    if (Math.abs(d) < best) { best = Math.abs(d); near = el.dataset.id; }
  }
  if (near !== lit) {
    lit = near;
    for (const a of strip.children) {
      const on = a.dataset.id === near;
      a.setAttribute('aria-current', String(on));
      if (on) strip.scrollTo({ left: a.offsetLeft - strip.clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' });
    }
  }
  // the layers of the painting close as the figure reaches the middle of the screen
  const a = anatomy.getBoundingClientRect();
  if (a.bottom > 0 && a.top < vh) anatomy.style.setProperty('--p', ease(clamp((vh * 0.92 - a.top) / (vh * 0.62), 0, 1)).toFixed(4));
}
function schedule() { if (!queued) { queued = true; requestAnimationFrame(measure); } }
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', () => { measureHero(); schedule(); });
document.fonts?.ready.then(measureHero);

// A mouse leans the layers and slides the shadows. Touch screens get the scroll movement only.
if (!calm && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  let tx = 0, ty = 0, x = 0, y = 0, running = false;
  const root = document.documentElement;
  const step = () => {
    x += (tx - x) * 0.12; y += (ty - y) * 0.12;
    anatomy.style.setProperty('--px', x.toFixed(4)); anatomy.style.setProperty('--py', y.toFixed(4));
    for (const el of seen) el.style.setProperty('--px', x.toFixed(4));
    if (Math.abs(tx - x) + Math.abs(ty - y) > 0.002) requestAnimationFrame(step); else running = false;
  };
  addEventListener('pointermove', ev => {
    tx = (ev.clientX / root.clientWidth) * 2 - 1; ty = (ev.clientY / root.clientHeight) * 2 - 1;
    if (!running) { running = true; requestAnimationFrame(step); }
  }, { passive: true });
}

// ---- Product sheet: details, zoom into the paint, previous and next, share ----
const sheet = $('#sheet'), frame = $('#sheet-frame'), zoomBtn = $('#sheet-zoom'), toast = $('#sheet-toast');
const sheetImg = h('img', { alt: '' });
frame.append(sheetImg);
let opener = null, shown = null, zoomed = false, toastTimer = 0;
const sheetPanel = createPanel($('#sheet-panel'), { onClose: () => sheet.close() });

function setZoom(on, ev) {
  zoomed = on;
  frame.classList.toggle('is-zoom', on);
  zoomBtn.setAttribute('aria-pressed', String(on));
  if (on) aimZoom(ev);
}
function aimZoom(ev) {
  const r = frame.getBoundingClientRect();
  const x = ev && ev.clientX ? clamp((ev.clientX - r.left) / r.width, 0, 1) : 0.5;
  const y = ev && ev.clientY ? clamp((ev.clientY - r.top) / r.height, 0, 1) : 0.4;
  sheetImg.style.transformOrigin = `${(x * 100).toFixed(1)}% ${(y * 100).toFixed(1)}%`;
}
frame.addEventListener('click', ev => setZoom(!zoomed, ev));
frame.addEventListener('pointermove', ev => { if (zoomed) aimZoom(ev); });
zoomBtn.addEventListener('click', () => setZoom(!zoomed));

function openSheet(work) {
  if (!sheet.open) opener = document.activeElement;
  shown = work;
  setZoom(false);
  sheetImg.src = work.src;
  sheetImg.alt = workTitle(work);
  sheetPanel.show(work);
  const list = current().includes(work) ? current() : wallWorks;
  const i = list.indexOf(work);
  $('#sheet-prev').disabled = i <= 0;
  $('#sheet-next').disabled = i >= list.length - 1;
  history.replaceState(null, '', `?work=${work.id}`);
  if (!sheet.open) sheet.showModal();
  sheetPanel.focus();
}
function stepSheet(dir) {
  const list = current().includes(shown) ? current() : wallWorks;
  const next = list[list.indexOf(shown) + dir];
  if (next) openSheet(next);
}
$('#sheet-prev').addEventListener('click', () => stepSheet(-1));
$('#sheet-next').addEventListener('click', () => stepSheet(1));
sheet.addEventListener('keydown', ev => {
  if (ev.target.closest('input,textarea')) return;
  if (ev.key === 'ArrowLeft') stepSheet(-1); else if (ev.key === 'ArrowRight') stepSheet(1);
});
sheet.addEventListener('close', () => {
  sheetPanel.clear(); setZoom(false); shown = null;
  history.replaceState(null, '', location.pathname);
  opener?.focus?.();
  // An order sent from the sheet makes its name and contact available to the commission form.
  if (!com.done && !Object.keys(com.errors).length && !comHost.contains(document.activeElement)) renderCommission();
});
$('#sheet-share').addEventListener('click', async () => {
  const url = location.href, title = `${workTitle(shown)}, Diana Mammadova`;
  try {
    if (navigator.share) { await navigator.share({ title, url }); return; }
    await navigator.clipboard.writeText(url);
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    const ta = h('textarea'); ta.value = url; sheet.append(ta); ta.select();
    try { document.execCommand('copy'); } catch { /* nothing else to try */ }
    ta.remove();
  }
  toast.textContent = t('s.linked');
  toast.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-on'), 1800);
});

// ---- Commission request: the same hand-over as an order, without a work attached ----
const comHost = $('#commission-form');
const com = { form: null, errors: {}, done: null };
function renderCommission() {
  if (com.done) {
    const { whatsapp, email } = config.contact;
    const text = com.done.text;
    const copyBtn = h('button', { type: 'button', class: 'btn', text: t('o.copy') });
    copyBtn.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(text); } catch {
        const ta = h('textarea'); ta.value = text; document.body.append(ta); ta.select();
        try { document.execCommand('copy'); } catch { /* nothing else to try */ }
        ta.remove();
      }
      copyBtn.textContent = t('o.copied');
    });
    comHost.replaceChildren(h('div', { class: 'com__done' },
      h('p', { class: 'panel__code', text: com.done.code }),
      h('p', { text: whatsapp || email ? t('o.donelead') : t('o.donelocal') }),
      h('pre', { class: 'panel__msg', tabindex: '0', text }),
      whatsapp && h('a', { class: 'btn btn--key btn--big', target: '_blank', rel: 'noopener', href: `https://wa.me/${whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`, text: t('o.whatsapp') }),
      email && h('a', { class: 'btn', href: `mailto:${email}?subject=${encodeURIComponent(`${t('c.title')} ${com.done.code}`)}&body=${encodeURIComponent(text)}`, text: t('o.email') }),
      copyBtn,
      h('button', { type: 'button', class: 'link', text: t('c.again'), onclick: () => { com.done = null; com.form.idea = ''; renderCommission(); } })));
    return;
  }
  const last = lastContact();
  com.form ||= { name: '', contact: '', idea: '', size: '' };
  // A request sent earlier in this visit (or a previous one) fills the name and contact once, never over typing.
  com.form.name ||= last.name || '';
  com.form.contact ||= last.contact || '';
  const field = (key, label, attrs = {}) => {
    const input = h(key === 'idea' ? 'textarea' : 'input', { class: 'well', id: `c-${key}`, name: key, ...attrs, 'aria-invalid': com.errors[key] ? 'true' : null, 'aria-describedby': com.errors[key] ? `c-${key}-err` : null });
    input.value = com.form[key];
    input.addEventListener('input', () => { com.form[key] = input.value; });
    return [h('label', { class: 'field' }, h('span', { text: label }), input),
      com.errors[key] && h('p', { class: 'field__err', id: `c-${key}-err`, role: 'alert', text: com.errors[key] })];
  };
  comHost.replaceChildren(h('form', { novalidate: true, onsubmit: submitCommission },
    field('idea', t('c.idea'), { rows: '4', maxlength: '600', required: true }),
    field('size', t('c.size'), { type: 'text', maxlength: '60' }),
    field('name', t('o.name'), { type: 'text', autocomplete: 'name', maxlength: '60', required: true }),
    field('contact', t('o.contact'), { type: 'text', autocomplete: 'email', maxlength: '80', required: true }),
    h('button', { type: 'submit', class: 'btn btn--key btn--big', text: t('c.send') })));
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
  comHost.querySelector('.panel__msg')?.focus();
}

// ---- Phone tab bar: marks the section on screen ----
const tabs = [...document.querySelectorAll('#tabs a')];
const sectionWatch = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) for (const a of tabs) a.setAttribute('aria-current', String(a.hash === `#${e.target.id}`));
}, { rootMargin: '-45% 0px -50% 0px' });
for (const id of ['works', 'commission', 'artist', 'order']) sectionWatch.observe(document.getElementById(id));

// Footer
function renderFooter() {
  const { instagram, email, whatsapp } = config.contact;
  const links = [];
  if (instagram) links.push(h('li', null, h('a', { href: `https://instagram.com/${instagram.replace(/^@/, '')}`, rel: 'noopener', target: '_blank', text: 'Instagram' })));
  if (whatsapp) links.push(h('li', null, h('a', { href: `https://wa.me/${whatsapp.replace(/\D/g, '')}`, rel: 'noopener', target: '_blank', text: 'WhatsApp' })));
  if (email) links.push(h('li', null, h('a', { href: `mailto:${email}`, text: email })));
  $('#foot-links').replaceChildren(...links);
  $('#foot-note').hidden = !config.preview;
}

onLang(() => {
  markLang(); renderHero(); renderChips(); renderPlates(); renderCommission(); sheetPanel.refresh();
  if (sheet.open && shown) sheetImg.alt = workTitle(shown);
});
setLang(detectLang(), { persist: false });
renderFooter();
applyI18n();
schedule();

const wanted = workById(new URLSearchParams(location.search).get('work'));
if (wanted) openSheet(wanted);
