// Menu options for phones: the one element of the design still open. A decision page, Turkish only,
// not part of the shop. The site map in lab.html stays as the reference for which pages exist.
import './styles/atelier.css';
import './styles/lab.css';
import { workById, money } from './data.js';

const TITLE = { sheriff: 'Şerif', gentleman: 'Beyefendi', 'clay-court': 'Toprak kort', 'nine-greens': 'Dokuz yeşil' };
const LINKS = ['Eserler', 'Özel sipariş', 'Sanatçı', 'Sipariş'];

// DOM nodes only and styles through CSSOM, as the site's CSP requires.
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}
const img = id => h('img', { src: workById(id).src, alt: TITLE[id], draggable: 'false' });
const cell = id => h('span', { class: 'pg__it' }, img(id), h('span', {}, h('b', { text: TITLE[id] }), h('span', { text: money(workById(id).original) })));
const bar = () => h('div', { class: 'pg__bar' }, h('b', { text: 'Diana Mammadova' }), h('span', { text: 'TR' }));
const page = title => h('div', { class: 'pg' }, title && h('b', { class: 'pg__t', text: title }),
  h('div', { class: 'pg__grid' }, h('div', {}, cell('sheriff'), cell('clay-court')), h('div', {}, cell('gentleman'), cell('nine-greens'))));
const phone = (cls, ...kids) => h('div', { class: `ph ${cls}` }, h('div', { class: 'ph__in' }, ...kids));
const langRow = () => h('span', { class: 'lgs' }, h('span', { text: 'AZ' }), h('b', { text: 'TR' }), h('span', { text: 'EN' }));

// A: a capsule that names where you are and opens into the menu
function capsule() {
  const el = phone('m-cap', bar(), page('Koleksiyon'),
    h('button', { type: 'button', class: 'cap', 'aria-expanded': 'false' },
      h('span', { class: 'cap__list' }, h('span', { class: 'cap__clip' }, LINKS.map((text, i) => h('span', { class: i === 0 ? 'is-on' : null, text })), h('span', { class: 'cap__foot' }, langRow(), h('span', { text: 'WhatsApp’tan yaz' })))),
      h('span', { class: 'cap__bar' }, h('i'), h('b', { text: 'Eserler' }), h('span', { class: 'cap__menu', text: 'Menü' }))));
  const cap = el.querySelector('.cap');
  cap.addEventListener('click', () => cap.setAttribute('aria-expanded', String(cap.getAttribute('aria-expanded') !== 'true')));
  return el;
}
// B: a sheet that rests at the bottom edge and is pulled up
function drawer() {
  const sheet = h('button', { type: 'button', class: 'dw', 'aria-expanded': 'false' },
    h('i', { class: 'dw__grab' }),
    h('span', { class: 'dw__peek' }, h('b', { text: 'Menü' }), h('span', { text: 'Eserler' })),
    h('span', { class: 'dw__list' }, LINKS.map((text, i) => h('span', { class: i === 0 ? 'is-on' : null, text }))),
    h('span', { class: 'dw__foot' }, langRow(), h('span', { class: 'dw__pill', text: 'WhatsApp’tan yaz' })));
  sheet.addEventListener('click', () => sheet.setAttribute('aria-expanded', String(sheet.getAttribute('aria-expanded') !== 'true')));
  return phone('m-dw', bar(), page('Koleksiyon'), sheet);
}
// C: a large title with a section picker pinned under the bar
function picker() {
  const title = h('b', { class: 'pk__t', text: LINKS[0] });
  const bodies = [
    h('div', { class: 'pg__grid' }, h('div', {}, cell('sheriff'), cell('clay-court')), h('div', {}, cell('gentleman'), cell('nine-greens'))),
    h('div', { class: 'pk__txt' }, h('p', { text: 'Konunuzu ve istediğiniz ölçüyü yazın. Diana size kendisi yanıt verir.' }), h('span', { class: 'pk__field' }), h('span', { class: 'pk__field pk__field--s' })),
    h('div', { class: 'pk__txt' }, img('gentleman'), h('p', { text: 'Diana Mammadova boyayı fırçadan çok bıçakla sürer. Kalın durur, ışık üzerinde gezinir.' })),
    h('div', { class: 'pk__txt' }, h('p', { text: '1  Eseri seçin' }), h('p', { text: '2  Talebi gönderin' }), h('p', { text: '3  Diana size yazar' }))];
  const body = h('div', { class: 'pk__body' }, bodies[0]);
  const seg = h('div', { class: 'seg pk__seg' }, LINKS.map((text, i) => h('button', { type: 'button', 'aria-pressed': String(i === 0), text,
    onclick: ev => {
      for (const b of seg.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget));
      title.textContent = text; body.replaceChildren(bodies[i]);
    } })));
  return phone('m-pk', bar(), h('div', { class: 'pk' }, title, seg, body));
}

const options = [
  ['A', 'Kapsül', 'Altta küçük bir kapsül, hangi bölümde olduğunuzu söyler. Dokununca menüye açılır: bölümler, dil, WhatsApp. Sayfa hep görünür kalır.', capsule],
  ['B', 'Çekmece', 'Alt kenarda duran, yukarı çekilen bir sayfa. Telefonlardaki harita ve müzik uygulamalarından tanıdık hareket; başparmakla ulaşılır.', drawer],
  ['C', 'Bölüm seçici', 'Büyük başlık ve hemen altında dört parçalı seçici. Menü açılıp kapanmaz, bölümler hep bir dokunuş uzakta.', picker]
];

let pick = null;
try { pick = localStorage.getItem('dm.menu'); } catch { /* private mode */ }
const status = document.getElementById('pick-codes');
const show = () => { status.textContent = pick ? `Menü: ${pick}` : 'Menü: seçilmedi'; };
const cards = options.map(([code, name, note, make]) => {
  const choose = h('button', { type: 'button', class: 'pill pill--soft lb-choose', 'aria-pressed': String(pick === code), text: `${code} seç` });
  const card = h('article', { class: `lb-var${pick === code ? ' is-picked' : ''}` },
    h('div', { class: 'lb-var__head' }, h('span', { text: code }), h('h3', { text: name })),
    make(), h('p', { class: 'lb-var__note', text: note }), choose);
  choose.addEventListener('click', () => {
    pick = pick === code ? null : code;
    try { pick ? localStorage.setItem('dm.menu', pick) : localStorage.removeItem('dm.menu'); } catch { /* the choice lives for this visit */ }
    cards.forEach((c, i) => { const on = pick === options[i][0]; c.classList.toggle('is-picked', on); c.querySelector('.lb-choose').setAttribute('aria-pressed', String(on)); });
    show();
  });
  return card;
});
document.getElementById('lab').append(h('div', { class: 'lb-trio' }, cards));
show();
const copyBtn = document.getElementById('pick-copy');
copyBtn.addEventListener('click', async () => {
  const text = pick ? `Menü ${pick}` : 'Menü ?';
  try { await navigator.clipboard.writeText(text); copyBtn.textContent = `Kopyalandı: ${text}`; } catch { copyBtn.textContent = text; }
});
