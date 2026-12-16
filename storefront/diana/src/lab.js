// Design options for Diana's site: six elements, three directions each, plus the site map in lab.html.
// A decision page, not part of the shop. Turkish only, and nothing here is wired to ordering.
// Second pass: quiet chrome, the paintings carry the colour. See the note at the top of lab.css.
import './styles/lab.css';
import { workById, money } from './data.js';

const TITLE = {
  sheriff: 'Şerif', gentleman: 'Beyefendi', 'clay-court': 'Toprak kort', 'nine-greens': 'Dokuz yeşil',
  'third-lane': 'Üçüncü kulvar', 'bunker-morning': 'Kum tuzağı, sabah', 'coast-hole': 'Sahildeki delik',
  'court-by-the-sea': 'Deniz kenarında kort'
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- Small builders: DOM nodes only and styles through CSSOM, as the site's CSP requires ----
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
const size = id => workById(id).cm.join(' × ');
const medium = id => `${workById(id).year}, tuval üzerine yağlı boya`;
function cv(id) {
  const w = workById(id);
  const el = h('span', { class: 'cv' }, img(id));
  el.style.setProperty('--ar', String(w.ratio));
  el.style.setProperty('--cmh', String(w.cm[1]));
  return el;
}
// A canvas with thickness: face, back with its stretcher and note, and four edges.
function box(id) {
  const el = h('div', { class: 'box' },
    h('span', { class: 'face front' }, img(id)),
    h('span', { class: 'face back' }, h('span', { class: 'note' }, h('b', { text: TITLE[id] }), h('span', { text: `Diana Mammadova, ${workById(id).year}` }), h('span', { text: `${size(id)} cm, yağlı boya` }))),
    h('span', { class: 'side r' }), h('span', { class: 'side l' }), h('span', { class: 'side t' }), h('span', { class: 'side b' }));
  el.style.setProperty('--ar', String(workById(id).ratio));
  return el;
}
const label = id => h('span', { class: 'wl' }, h('b', { text: TITLE[id] }), h('span', { text: medium(id) }), h('span', { text: `${size(id)} cm` }), h('span', { class: 'wl__p', text: money(workById(id).original) }));
const mark = (dir, text) => h('span', { class: `pm pm--${dir}` }, h('span', { text }));
const mb = (text, second) => h('span', { class: second ? 'mb mb--2' : 'mb', text });
const bar = (right = 'Menü') => h('div', { class: 'tb' }, h('b', { text: 'Diana Mammadova' }), typeof right === 'string' ? h('span', { text: right }) : right);
const heroText = () => h('div', { class: 'ht' },
  h('p', { class: 'ht__h', text: 'Kostümlü kazlar, kuşbakışı kortlar, kıyılar' }),
  h('p', { class: 'ht__s', text: `Yağlı boya orijinaller ${money(980)}’den, baskılar ${money(120)}’den` }),
  h('div', { class: 'ht__a' }, mb('Eserleri gör'), h('span', { class: 'ml', text: 'Sipariş üzerine tablo' })));

// Every demo carries --d (distance from the middle of the screen, -1..1) and --px/--py (finger, -1..1).
// Nothing loops. A demo with `nudge` moves once when it first comes on screen, to show it can be moved.
const demos = [];
function demo(cls, opts = {}, ...kids) {
  const el = h('div', { class: `demo ${cls}${opts.short ? ' demo--short' : ''}` }, ...kids);
  demos.push({ el, px: 0, py: 0, tx: 0, ty: 0, hot: false, held: false, seen: false, seenAt: 0,
    nudge: !!opts.nudge, turn: !!opts.turn, ry: 0, ryTo: 0, sw: 0, lastX: 0 });
  return el;
}

// ---- 1. Hero ----
const h1a = () => demo('h1a', {},
  bar(),
  h('div', { class: 'row' }, ['sheriff', 'gentleman', 'clay-court', 'nine-greens', 'third-lane'].map(id =>
    h('span', { class: 'hang' }, cv(id), h('span', { class: 'cap' }, h('b', { text: TITLE[id] }), h('span', { text: money(workById(id).original) }))))),
  h('span', { class: 'skirt' }),
  heroText());

const h1b = () => demo('h1b', { nudge: true },
  bar(), heroText(),
  h('span', { class: 'wsh' }), box('sheriff'), label('sheriff'));

const h1c = () => demo('h1c', {},
  bar(),
  h('div', { class: 'macro' }, img('nine-greens')),
  h('span', { class: 'mcap', text: 'Dokuz yeşil, ayrıntı' }),
  heroText());

// ---- 2. Work card ----
const c2a = () => demo('c2a', {},
  cv('sheriff'), mark('h', '60 cm'), mark('v', '80 cm'),
  h('div', { class: 'info' },
    h('b', { text: 'Şerif' }),
    h('span', { text: medium('sheriff') }),
    h('span', { class: 'plist' },
      h('span', {}, h('span', { text: 'Orijinal, tek nüsha' }), h('span', { text: money(1400) })),
      h('span', {}, h('span', { text: 'Baskı' }), h('span', { text: `${money(120)}’den` }))),
    h('span', { class: 'ml', text: 'Eseri aç' })));

const cell = id => h('span', { class: 'it' }, img(id), h('span', {}, h('b', { text: TITLE[id] }), h('span', { text: money(workById(id).original) })));
const c2b = () => demo('c2b', {}, h('div', { class: 'in' },
  h('div', { class: 'col col1' }, cell('sheriff'), cell('third-lane'), cell('bunker-morning')),
  h('div', { class: 'col col2' }, cell('clay-court'), cell('coast-hole'), cell('nine-greens'))));

function c2c() {
  const ids = ['sheriff', 'gentleman', 'clay-court', 'nine-greens', 'third-lane', 'bunker-morning', 'coast-hole'];
  const sold = 'third-lane';   // shown only to demonstrate the red dot galleries use
  const view = h('div', { class: 'view' }, cv(ids[0]));
  const rows = ids.map((id, i) => h('button', { type: 'button', class: 'r', 'aria-pressed': String(i === 0) },
    h('b', { text: TITLE[id] }), h('span', { text: size(id) }),
    id === sold ? h('span', { class: 'sold', text: 'Satıldı' }) : h('span', { text: money(workById(id).original) })));
  rows.forEach((row, i) => row.addEventListener('click', () => {
    for (const r of rows) r.setAttribute('aria-pressed', String(r === row));
    view.replaceChildren(cv(ids[i]));
  }));
  return demo('c2c', {}, view,
    h('div', { class: 'rows' }, h('span', { class: 'r r--head' }, h('span', { text: 'Eser' }), h('span', { text: 'Ölçü, cm' }), h('span', { text: 'Fiyat' })), rows));
}

// ---- 3. Product preview ----
const SIZES = [['Baskı 30 × 40', .5, 120, '30 cm'], ['Baskı 50 × 70', .85, 190, '50 cm'], ['Orijinal 60 × 80', 1, 1400, '60 cm']];
function pinfo(control, price = h('b', { text: money(1400) })) {
  return h('div', { class: 'pinfo' },
    h('b', { text: 'Şerif' }),
    h('span', { text: `${medium('sheriff')}, 60 × 80 cm` }),
    control,
    h('div', { class: 'buy' }, price, mb('Sipariş ver')));
}
// A segmented control whose choice calls back with the row from SIZES.
function sizeSeg(onPick) {
  const price = h('b', { text: money(1400) });
  const cells = SIZES.map((row, i) => h('button', { type: 'button', 'aria-pressed': String(i === 2), text: row[0],
    onclick: ev => {
      ev.stopPropagation();
      for (const c of cells) c.setAttribute('aria-pressed', String(c === ev.currentTarget));
      price.textContent = money(row[2]);
      onPick?.(row);
    } }));
  return { seg: h('div', { class: 'seg' }, cells), price };
}

function p3a() {
  const { seg, price } = sizeSeg();
  return demo('p3a', { turn: true, nudge: true },
    h('div', { class: 'stg' }, h('span', { class: 'wsh' }), box('sheriff'), h('span', { class: 'hint', text: 'Sürükleyin, arkasını çevirin' })),
    pinfo(seg, price));
}

// The room is drawn in pencil; only the painting is in colour. Returns the pieces a variant needs to move.
function room() {
  const canvas = cv('sheriff'), width = mark('h', '60 cm');
  const el = h('div', { class: 'room' },
    h('div', { class: 'wall' }, h('span', { class: 'floor' }), mark('v', '145 cm'), canvas, width),
    h('div', { class: 'fore' }, h('span', { class: 'sofa' })));
  return { el, canvas, width };
}

function p3b() {
  const r = room();
  const { seg, price } = sizeSeg(row => {
    r.canvas.style.setProperty('--k', String(row[1]));
    r.width.style.setProperty('--k', String(row[1]));
    r.width.firstChild.textContent = row[3];
  });
  return demo('p3b', { nudge: true }, r.el, h('span', { class: 'hint', text: 'Sürükleyin, yanından yürüyün' }), pinfo(seg, price));
}

function p3c() {
  const r = room();
  const stops = ['Oda', 'Duvar', 'Boya'];
  const cells = stops.map((text, i) => h('button', { type: 'button', 'aria-pressed': String(i === 0), text, onclick: ev => { ev.stopPropagation(); touched = true; go(i); } }));
  const el = demo('p3c', {}, h('div', { class: 'frame-cut' }, h('div', { class: 'pan' }, r.el)), pinfo(h('div', { class: 'seg' }, cells)));
  let z = 0, touched = false;
  function go(n) {
    z = n; el.dataset.z = String(n);
    cells.forEach((c, i) => c.setAttribute('aria-pressed', String(i === n)));
  }
  el.querySelector('.frame-cut').addEventListener('click', () => { touched = true; go((z + 1) % 3); });
  go(0);
  // Walks up to the wall by itself the first time it is properly on screen.
  if (!calm) {
    const once = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      once.disconnect();
      setTimeout(() => { if (!touched) go(1); }, 700);
    }, { threshold: .7 });
    once.observe(el);
  }
  return el;
}

// ---- 4. Phone navigation ----
const fake = () => h('div', { class: 'fp' }, img('court-by-the-sea'), h('b', { text: 'Sahil' }), h('span', { text: 'Öğle vakti, boş kortlar ve palmiyeler. Serinin en sakin işleri burada.' }));
const m4a = () => demo('m4 m4a', { short: true }, bar('TR'), fake(),
  h('div', { class: 'tabs' }, h('span', { class: 'is-on', text: 'Eserler' }), h('span', { text: 'Özel sipariş' }), h('span', { text: 'Sanatçı' }), h('span', { text: 'Sipariş' })));
const m4b = () => demo('m4 m4b', { short: true }, bar('TR'),
  h('div', { class: 'nav' }, h('span', { class: 'is-on', text: 'Eserler' }), h('span', { text: 'Özel sipariş' }), h('span', { text: 'Sanatçı' }), h('span', { text: 'İletişim' })),
  fake());
function m4c() {
  const toggle = h('span', { text: 'Kapat' });
  const el = demo('m4 m4c is-open', { short: true }, bar(toggle), fake(),
    h('div', { class: 'over' },
      h('span', { text: 'Eserler' }), h('span', { text: 'Sipariş üzerine tablo' }), h('span', { text: 'Sanatçı' }), h('span', { text: 'Sipariş ve teslimat' }),
      h('span', { class: 'over__foot' }, h('span', { text: 'AZ  TR  EN' }), h('span', { text: 'Instagram  WhatsApp' }))));
  el.addEventListener('click', () => { toggle.textContent = el.classList.toggle('is-open') ? 'Kapat' : 'Menü'; });
  return el;
}

// ---- 5. Ordering ----
const opt = (name, sub, price, on) => h('span', { class: `opt${on ? ' is-on' : ''}` }, h('span', {}, name, h('small', { text: sub })), h('span', { text: price }));
const bg = id => { const el = img(id); el.className = 'bg'; return el; };
const o5a = () => demo('o5 o5a', { short: true },
  bg('sheriff'),
  h('div', { class: 'draw' },
    h('span', { class: 'steps' }, h('b', { text: '1 Seçenek' }), h('span', { text: '2 İletişim' }), h('span', { text: '3 Talep' })),
    opt('Orijinal, 60 × 80 cm', 'Tek nüsha, imzalı', money(1400), true),
    opt('Baskı, 30 × 40 cm', 'Müze kalitesinde kâğıt', money(120)),
    opt('Baskı, 50 × 70 cm', 'Müze kalitesinde kâğıt', money(190)),
    mb('Devam')));
const o5b = () => demo('o5 o5b', { short: true },
  bg('sheriff'),
  h('div', { class: 'msg' }, h('small', { text: 'Gönderilecek mesaj' }), h('span', { text: `Merhaba Diana Hanım, “Şerif” (orijinal, 60 × 80 cm, ${money(1400)}) için yazıyorum.` })),
  h('div', { class: 'stick' }, h('b', { text: money(1400) }), mb('WhatsApp’tan yaz')));
function o5c() {
  const ids = ['sheriff', 'clay-court', 'third-lane', 'coast-hole'];
  const chosen = new Set(['sheriff', 'clay-court']);
  const thumbs = h('span', { class: 'tray__th' }), sum = h('b');
  const cards = ids.map(id => h('button', { type: 'button', class: 'mini', 'aria-pressed': String(chosen.has(id)), 'aria-label': TITLE[id] }, img(id), h('i')));
  const draw = () => {
    thumbs.replaceChildren(...[...chosen].map(img));
    const total = [...chosen].reduce((n, id) => n + workById(id).original, 0);
    sum.textContent = chosen.size ? `${chosen.size} eser, ${money(total)}` : 'Seçki boş';
  };
  cards.forEach((card, i) => card.addEventListener('click', () => {
    const id = ids[i];
    if (chosen.has(id)) chosen.delete(id); else chosen.add(id);
    card.setAttribute('aria-pressed', String(chosen.has(id)));
    draw();
  }));
  draw();
  return demo('o5 o5c', { short: true }, h('div', { class: 'minis' }, cards), h('div', { class: 'tray' }, thumbs, sum, mb('Talebi gönder')));
}

// ---- 6. Colour and type ----
const tile6 = cls => demo(`t6 ${cls}`, { short: true }, h('div', { class: 'in' },
  h('span', { class: 'field' }),
  cv('clay-court'),
  h('b', { class: 'hd', text: 'Toprak kort' }),
  h('span', { class: 'mt', text: `${medium('clay-court')}, 80 × 82 cm` }),
  h('span', { class: 'bd', text: 'Boya bıçakla, tek oturuşta sürüldü. Çizgiler en son, kuru fırçayla çekildi.' }),
  h('span', { class: 'buy' }, mb('Sipariş ver'), h('b', { text: money(1250) })),
  h('span', { class: 'sw' }, ['bg', 't1', 'raise', 'acc'].map(c => h('span', { class: `sw--${c}` })))));

const sections = [
  { title: 'Giriş', ask: 'Siteye giren kişi ilk olarak ne görsün?', vars: [
    ['Duvar', 'Eserler tek duvarda, hepsi aynı ölçekte. Kaydırdıkça kamera duvar boyunca yürür. Bugünkü yönün sadeleşmiş hali.', h1a],
    ['Tek tuval', 'Bir tuval, kalınlığıyla. Dokununca döner, kenarı görünür. Yazı duvarın boş tarafında durur.', h1b],
    ['Boya', 'Ekranı boyanın kendisi doldurur. Kaydırdıkça tuvalin üzerinde gezinirsiniz.', h1c]] },
  { title: 'Eser kartı', ask: 'Koleksiyonda eserler nasıl dizilsin?', vars: [
    ['Tek eser', 'Ekrana bir eser, kurşun kalemle ölçüleri, altında künye ve iki fiyat satırı.', c2a],
    ['İki sütun', 'Resimler kendi oranlarında, çevrelerinde hiçbir şey yok. Bir bakışta daha çok eser.', c2b],
    ['Fiyat listesi', 'Galerilerdeki liste gibi: ad, ölçü, fiyat. Satıra dokununca eser yukarıda asılır.', c2c]] },
  { title: 'Ürün önizleme', ask: 'Esere dokununca ne açılsın?', vars: [
    ['Elinizde çevirin', 'Tuval gerçek bir nesne. Sürükleyince döner, kenarı ve arkasındaki şasi ile not görünür.', p3a],
    ['Duvarda görün', 'Tuval bir odada, gerçek ölçüsünde; merkezi yerden 145 cm. Boyut seçince küçülür, sürükleyince koltuğun yanından yürürsünüz.', p3b],
    ['Odadan boyaya', 'Tek kamera hareketi: oda, duvar, boya. Dokundukça yaklaşır; en yakında sürükleyip boyada gezinirsiniz.', p3c]] },
  { title: 'Telefonda menü', ask: 'Telefonda gezinme nerede dursun?', vars: [
    ['Alt sekmeler', 'Dört bölüm altta, hep görünür. Bugünkü yön.', m4a],
    ['Üst satır', 'Bağlantılar ismin altında tek satır. Altta hiçbir şey kalmaz, resme daha çok yer açılır.', m4b],
    ['Tam ekran', 'Üstte tek “Menü”. Açılınca yalnızca büyük yazılı liste. Dokunun, kapanır.', m4c]] },
  { title: 'Sipariş', ask: 'Müşteri siparişi nasıl versin?', vars: [
    ['Adım adım', 'Alttan açılan pencere: seçenek, iletişim, talep. Bugünkü akışın sadeleşmiş hali.', o5a],
    ['Doğrudan WhatsApp', 'Form yok. Hazır mesajla Diana’ya yazılır. En hızlısı.', o5b],
    ['Seçki', 'Birkaç eser seçilir, tek talep gönderilir. Resimlere dokunun.', o5c]] },
  { title: 'Renk ve yazı', ask: 'Sitenin genel havası hangisi olsun?', vars: [
    ['Atölye duvarı', 'Astar beyazı, sıcak siyah, tek vurgu rengi kil. Başlıklar ince serif.', () => tile6('t6a')],
    ['Akşam galerisi', 'Koyu, sıcak duvar. Renk yalnızca tabloda kalır.', () => tile6('t6b')],
    ['Kil kort', 'Tablodan alınan kil rengi düz bir alan olarak, üzerinde beyaz kort çizgileri. Başlıklar serifsiz.', () => tile6('t6c')]] }
];

// ---- Render ----
const picks = (() => { try { return JSON.parse(localStorage.getItem('dm.lab2') || '{}'); } catch { return {}; } })();
const codesEl = document.getElementById('pick-codes');
const showPicks = () => {
  codesEl.replaceChildren(...sections.map((_, i) => h('span', { class: picks[i + 1] ? 'is-set' : null, text: `${i + 1}${picks[i + 1] || '–'}` })));
};
const main = document.getElementById('lab');
sections.forEach((sec, si) => {
  const n = si + 1;
  const cards = sec.vars.map(([name, note, make], vi) => {
    const letter = 'ABC'[vi], code = `${n}${letter}`;
    const choose = h('button', { type: 'button', class: 'lb-btn', 'aria-pressed': String(picks[n] === letter), text: `${code} seç` });
    const card = h('article', { class: `lb-var${picks[n] === letter ? ' is-picked' : ''}` },
      h('div', { class: 'lb-var__head' }, h('span', { class: 'lb-var__code', text: code }), h('h3', { class: 'lb-var__name', text: name })),
      make(),
      h('p', { class: 'lb-var__note', text: note }),
      choose);
    choose.addEventListener('click', () => {
      picks[n] = picks[n] === letter ? undefined : letter;
      try { localStorage.setItem('dm.lab2', JSON.stringify(picks)); } catch { /* private mode: the choice lives for this visit */ }
      cards.forEach((c, i) => {
        const on = picks[n] === 'ABC'[i];
        c.classList.toggle('is-picked', on);
        c.querySelector('.lb-btn').setAttribute('aria-pressed', String(on));
      });
      showPicks();
    });
    return card;
  });
  main.append(h('section', { class: 'lb-sec' },
    h('p', { class: 'lb-sec__n', text: `${n} / ${sections.length}` }),
    h('h2', { text: sec.title }),
    h('p', { text: sec.ask }),
    h('div', { class: 'lb-trio' }, cards)));
});
showPicks();

const copyBtn = document.getElementById('pick-copy');
copyBtn.addEventListener('click', async () => {
  const text = sections.map((_, i) => `${i + 1}${picks[i + 1] || '?'}`).join(' ');
  try { await navigator.clipboard.writeText(text); copyBtn.textContent = `Kopyalandı: ${text}`; } catch { copyBtn.textContent = text; }
});

// ---- Motion: one loop feeds every demo on screen ----
const seen = new IntersectionObserver(entries => {
  for (const e of entries) {
    const s = demos.find(d => d.el === e.target);
    if (!s) continue;
    s.seen = e.isIntersecting;
    if (e.intersectionRatio > .6 && !s.seenAt) s.seenAt = performance.now();
  }
}, { threshold: [0, .6] });
for (const s of demos) {
  seen.observe(s.el);
  const aim = ev => {
    const r = s.el.getBoundingClientRect();
    s.tx = ((ev.clientX - r.left) / r.width) * 2 - 1;
    s.ty = ((ev.clientY - r.top) / r.height) * 2 - 1;
  };
  s.el.addEventListener('pointerdown', ev => { s.held = true; s.hot = true; s.lastX = ev.clientX; aim(ev); });
  s.el.addEventListener('pointermove', ev => {
    if (ev.pointerType !== 'mouse' && !s.held) return;
    if (s.turn && s.held) { s.ryTo += (ev.clientX - s.lastX) * .8; s.lastX = ev.clientX; }
    s.hot = true; aim(ev);
  });
  const drop = () => {
    s.held = false; s.hot = false;
    if (s.turn) s.ryTo = Math.round(s.ryTo / 180) * 180;   // settles on the face or the back
  };
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) s.el.addEventListener(type, drop);
}
function tick(now) {
  const vh = innerHeight;
  for (const s of demos) {
    if (!s.seen) continue;
    const r = s.el.getBoundingClientRect();
    const d = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / vh));
    // one short move on arrival, then still
    const age = s.nudge && s.seenAt && !calm ? (now - s.seenAt) / 1600 : 1;
    const hintX = age < 1 ? Math.sin(Math.PI * age) * .8 : 0;
    s.px += ((s.hot ? s.tx : hintX) - s.px) * .1;
    s.py += ((s.hot ? s.ty : 0) - s.py) * .1;
    const st = s.el.style;
    st.setProperty('--d', d.toFixed(4));
    st.setProperty('--px', s.px.toFixed(4));
    st.setProperty('--py', s.py.toFixed(4));
    if (s.turn) {
      s.ry += (s.ryTo - s.ry) * .14;
      s.sw += ((s.held ? 0 : hintX) - s.sw) * .1;
      const deg = s.ry + s.sw * 34, rad = deg * Math.PI / 180;
      st.setProperty('--ry', `${deg.toFixed(2)}deg`);
      st.setProperty('--sx', Math.sin(rad).toFixed(4));
      st.setProperty('--cx', Math.abs(Math.cos(rad)).toFixed(4));
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
