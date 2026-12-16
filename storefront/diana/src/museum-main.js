import './styles/site.css';
import './styles/museum.css';
import { t, setLang, getLang, detectLang, onLang, workTitle, applyI18n } from './i18n.js';
import { works, seriesIds, config, money, workById } from './data.js';
import { createPanel, h } from './panel.js';

const $ = sel => document.querySelector(sel);
const state = { series: 'all' };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Language
for (const btn of document.querySelectorAll('[data-lang]')) btn.addEventListener('click', () => setLang(btn.dataset.lang));
const markLang = () => {
  for (const btn of document.querySelectorAll('[data-lang]')) btn.setAttribute('aria-pressed', String(btn.dataset.lang === getLang()));
};

for (const img of document.querySelectorAll('[data-work-img]')) img.src = workById(img.dataset.workImg).src;

// Collection
function renderChips() {
  $('#chips').replaceChildren(...seriesIds.map(id => h('button', {
    type: 'button', class: 'chip', 'aria-pressed': String(state.series === id), text: t('series.' + id),
    onclick: () => { state.series = id; renderChips(); renderGrid(); }
  })));
}
const lowest = w => Math.min(w.original, ...(w.prints ? config.prints.map(p => p.price) : []));
function renderGrid() {
  const list = works.filter(w => state.series === 'all' || w.series === state.series);
  $('#works-count').textContent = t('works.count', { n: String(list.length) });
  $('#grid').replaceChildren(...list.map(w => h('li', null,
    h('button', { type: 'button', class: 'card', 'aria-label': t('works.open', { title: workTitle(w) }), onclick: () => openSheet(w) },
      h('span', { class: 'card__well' },
        h('span', { class: 'card__no', 'aria-hidden': 'true', text: String(w.index + 1).padStart(2, '0') }),
        h('img', { src: w.src, alt: '', loading: 'lazy' })),
      h('span', { class: 'card__name', text: workTitle(w) }),
      h('span', { class: 'card__meta', text: `${t('series.' + w.series)}, ${w.cm[0]} × ${w.cm[1]} ${t('p.cm')}` }),
      h('span', { class: 'card__price', text: t('works.from', { price: money(lowest(w), getLang()) }) })))));
}

// 2D product sheet
const sheet = $('#sheet');
const sheetImg = h('img', { alt: '' });
$('#sheet-frame').append(sheetImg);
let opener = null;
const sheetPanel = createPanel($('#sheet-panel'), {
  onClose: () => sheet.close(),
  onMuseum: work => { sheet.close(); enterMuseum(work.id); }
});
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

// Museum. The 3D scene is the hero itself: it loads right after first paint and renders behind the name.
let museum = null, booting = null, heroVisible = true;
function bootMuseum() {
  booting ||= import('./museum/app.js').then(async m => {
    museum = m.createMuseum({ canvas: $('#stage') });
    museum.setHeroVisible(heroVisible);
    if (await museum.init()) document.body.classList.add('has-3d');
    return museum;
  });
  return booting;
}
let entering = false;
async function enterMuseum(focusId) {
  if (entering) return;
  entering = true;
  document.body.setAttribute('aria-busy', 'true');
  try { await (await bootMuseum()).open({ focusId }); }
  finally { entering = false; document.body.removeAttribute('aria-busy'); }
}
for (const el of document.querySelectorAll('[data-enter]')) {
  el.addEventListener('click', () => enterMuseum());
  el.addEventListener('pointerenter', () => museum?.tease(true));
  el.addEventListener('pointerleave', () => museum?.tease(false));
  el.addEventListener('focus', () => museum?.tease(true));
  el.addEventListener('blur', () => museum?.tease(false));
}

const bar = $('#bar');
new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  bar.classList.toggle('is-solid', !heroVisible);
  museum?.setHeroVisible(heroVisible);
}, { rootMargin: '-72px 0px 0px 0px' }).observe($('#hero'));

onLang(() => { markLang(); renderChips(); renderGrid(); sheetPanel.refresh(); if (sheet.open && sheetPanel.work) sheetImg.alt = workTitle(sheetPanel.work); });
setLang(detectLang(), { persist: false });
renderFooter();
applyI18n();

const params = new URLSearchParams(location.search);
if (params.has('museum')) enterMuseum(params.get('work') || undefined);
else {
  if (workById(params.get('work'))) openSheet(workById(params.get('work')));
  if (!calm) (window.requestIdleCallback || (fn => setTimeout(fn, 200)))(() => bootMuseum());
}
