// The layered site: exploded-view hero, the wall of plates, product sheet and order request. No WebGL.
import './styles/site.css';
import './styles/plate.css';
import { t, setLang, getLang, detectLang, onLang, workTitle, workText, applyI18n } from './i18n.js';
import { works, seriesIds, config, money, workById } from './data.js';
import { createPanel, h } from './panel.js';

const $ = sel => document.querySelector(sel);
const state = { series: 'all' };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Language
for (const btn of document.querySelectorAll('[data-lang]')) btn.addEventListener('click', () => setLang(btn.dataset.lang));
const markLang = () => {
  for (const btn of document.querySelectorAll('[data-lang]')) btn.setAttribute('aria-pressed', String(btn.dataset.lang === getLang()));
};

// ---- The wall ----
const lowest = w => Math.min(w.original, ...(w.prints ? config.prints.map(p => p.price) : []));
const platesEl = $('#plates');
const seen = new Set();
const watcher = new IntersectionObserver(entries => {
  for (const e of entries) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); }
  schedule();
}, { rootMargin: '25% 0px' });

function renderChips() {
  $('#chips').replaceChildren(...seriesIds.map(id => h('button', {
    type: 'button', class: 'chip', 'aria-pressed': String(state.series === id), text: t('series.' + id),
    onclick: () => { state.series = id; renderChips(); renderPlates(); }
  })));
}

function renderPlates() {
  const list = works.filter(w => state.series === 'all' || w.series === state.series);
  $('#works-count').textContent = t('works.count', { n: String(list.length) });
  watcher.disconnect(); seen.clear();
  platesEl.replaceChildren(...list.map(w => {
    const img = h('img', { src: w.src, alt: '', loading: 'lazy', decoding: 'async' });
    const open = () => openSheet(w);
    const li = h('li', { class: 'plate' },
      h('span', { class: 'plate__ghost', 'aria-hidden': 'true', text: String(w.index + 1).padStart(2, '0') }),
      h('button', { type: 'button', class: 'plate__hang', 'aria-label': t('works.open', { title: workTitle(w) }), onclick: open },
        h('span', { class: 'plate__shadow' }),
        h('span', { class: `plate__frame plate__frame--${w.frame}` }, img),
        h('span', { class: 'plate__dim plate__dim--w', text: t('plate.w', { n: String(w.cm[0]) }) }),
        h('span', { class: 'plate__dim plate__dim--h', text: t('plate.h', { n: String(w.cm[1]) }) })),
      h('div', { class: 'plate__info' },
        h('p', { class: 'plate__series', text: `${t('series.' + w.series)}, ${w.year}` }),
        h('h3', { class: 'plate__title', text: workTitle(w) }),
        h('p', { class: 'plate__text', text: workText(w) }),
        h('p', { class: 'plate__price', text: t('works.from', { price: money(lowest(w), getLang()) }) }),
        h('button', { type: 'button', class: 'btn btn--key', text: t('plate.cta'), onclick: open })));
    li.style.setProperty('--ratio', String(w.ratio));
    watcher.observe(li);
    return li;
  }));
  schedule();
}

// ---- Depth: one number per plate (how far it is from the middle of the screen), read by its layers in CSS ----
const stage = $('#stage'), hero = $('#hero');
const ease = x => x * x * (3 - 2 * x);
let queued = false;
function measure() {
  queued = false;
  const vh = innerHeight;
  if (!calm) {
    const r = hero.getBoundingClientRect();
    const span = r.height - vh;
    if (r.bottom > 0) stage.style.setProperty('--p', ease(span > 0 ? clamp(-r.top / span, 0, 1) : 1).toFixed(4));
    for (const el of seen) {
      const b = el.getBoundingClientRect();
      el.style.setProperty('--d', clamp((b.top + b.height / 2 - vh / 2) / vh, -1.3, 1.3).toFixed(4));
    }
  }
}
function schedule() { if (!queued) { queued = true; requestAnimationFrame(measure); } }
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', schedule);

// A mouse leans the exploded view and slides the shadows. Touch screens get the scroll movement only.
if (!calm && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  let tx = 0, ty = 0, x = 0, y = 0, running = false;
  const root = document.documentElement;
  const step = () => {
    x += (tx - x) * 0.12; y += (ty - y) * 0.12;
    stage.style.setProperty('--px', x.toFixed(4)); stage.style.setProperty('--py', y.toFixed(4));
    for (const el of seen) el.style.setProperty('--px', x.toFixed(4));
    if (Math.abs(tx - x) + Math.abs(ty - y) > 0.002) requestAnimationFrame(step); else running = false;
  };
  addEventListener('pointermove', ev => {
    tx = (ev.clientX / root.clientWidth) * 2 - 1; ty = (ev.clientY / root.clientHeight) * 2 - 1;
    if (!running) { running = true; requestAnimationFrame(step); }
  }, { passive: true });
}

// ---- Product sheet ----
const sheet = $('#sheet');
const sheetImg = h('img', { alt: '' });
$('#sheet-frame').append(sheetImg);
let opener = null;
const sheetPanel = createPanel($('#sheet-panel'), { onClose: () => sheet.close() });
function openSheet(work) {
  opener = document.activeElement;
  sheetImg.src = work.src;
  sheetImg.alt = workTitle(work);
  sheetPanel.show(work);
  if (!sheet.open) sheet.showModal();
  sheetPanel.focus();
}
sheet.addEventListener('close', () => { sheetPanel.clear(); opener?.focus?.(); });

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

onLang(() => { markLang(); renderChips(); renderPlates(); sheetPanel.refresh(); if (sheet.open && sheetPanel.work) sheetImg.alt = workTitle(sheetPanel.work); });
setLang(detectLang(), { persist: false });
renderFooter();
applyI18n();
schedule();

const wanted = workById(new URLSearchParams(location.search).get('work'));
if (wanted) openSheet(wanted);
