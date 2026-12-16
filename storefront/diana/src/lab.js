// Design options for Diana's site: six elements, three directions each, plus the site map in lab.html.
// A decision page, not part of the shop. Turkish only, and nothing here is wired to ordering.
import './styles/site.css';
import './styles/plate.css';
import './styles/lab.css';
import { workById, money } from './data.js';
import { h } from './panel.js';

const TITLE = {
  sheriff: 'Şerif', gentleman: 'Beyefendi', 'clay-court': 'Toprak kort', 'nine-greens': 'Dokuz yeşil',
  'third-lane': 'Üçüncü kulvar', 'bunker-morning': 'Kum tuzağı, sabah', 'coast-hole': 'Sahildeki delik',
  'court-by-the-sea': 'Deniz kenarında kort'
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CAP = '2025. Tuval üzerine yağlı boya, 60 × 80 cm';

// ---- Small builders ----
function pic(id) {
  const w = workById(id);
  const el = h('span', { class: `frame frame--${w.frame}` }, h('img', { src: w.src, alt: TITLE[id], draggable: 'false' }));
  el.style.setProperty('--ar', String(w.ratio));
  el.style.setProperty('--cmw', String(w.cm[0]));
  el.style.setProperty('--cmh', String(w.cm[1]));
  return el;
}
const img = (id, cls) => h('img', { class: cls, src: workById(id).src, alt: TITLE[id], draggable: 'false' });
const btn = (text, soft) => h('span', { class: soft ? 'mbtn mbtn--soft' : 'mbtn', text });
const size = id => workById(id).cm.join(' × ');

// Every demo carries --d (its distance from the middle of the screen, -1..1) and --px/--py (finger or
// pointer, -1..1). When nobody touches it, a demo with `sway` drifts on its own so the depth still shows.
const demos = [];
function demo(cls, opts = {}, ...kids) {
  const el = h('div', { class: `demo ${cls}${opts.short ? ' demo--short' : ''}` }, ...kids);
  demos.push({ el, px: 0, py: 0, tx: 0, ty: 0, hot: false, held: false, seen: false, phase: demos.length * 1.7,
    sway: opts.sway || 0, turn: !!opts.turn, ry: 0, ryTo: 0, sw: 0, lastX: 0 });
  return el;
}

// ---- 1. Hero ----
const heroFoot = () => h('div', { class: 'band' },
  h('b', { text: 'Diana Mammadova' }),
  h('i', { text: 'Orijinal yağlı boya tablolar ve baskıları' }),
  h('div', { class: 'band__row' }, btn('Eserlere bak'), btn('Sipariş üzerine', true)));

const h1a = () => demo('h1a', {},
  h('span', { class: 'lt', text: 'Diana Mammadova' }),
  h('div', { class: 'row' }, ['sheriff', 'gentleman', 'clay-court', 'nine-greens', 'third-lane'].map(pic)),
  h('span', { class: 'bench' }),
  h('span', { class: 'floor' }),
  heroFoot());

const h1b = () => demo('h1b', { sway: .8 },
  h('span', { class: 'w1', text: 'Diana' }),
  h('div', { class: 'obj' }, h('span', { class: 'sh' }), pic('gentleman')),
  h('span', { class: 'tag', text: `8 eser · ${money(980)}’den` }),
  heroFoot());

const h1c = () => demo('h1c', {},
  h('b', { class: 'name', text: 'Diana Mammadova' }),
  h('div', { class: 'iso' },
    h('span', { class: 'plane' }),
    ['clay-court', 'sheriff', 'third-lane', 'nine-greens', 'court-by-the-sea'].map((id, i) => h('span', { class: `fl fl${i + 1}` }, pic(id)))),
  h('div', { class: 'band band--clear' },
    h('i', { text: 'Orijinal yağlı boya tablolar ve baskıları' }),
    h('div', { class: 'band__row' }, btn('Eserlere bak'), btn('Sipariş üzerine', true))));

// ---- 2. Work card ----
const c2a = () => demo('c2a', { sway: .35 },
  h('span', { class: 'ghost', text: '01' }),
  h('span', { class: 'sh' }),
  pic('sheriff'),
  h('span', { class: 'dim', text: 'en 60 cm' }),
  h('div', { class: 'info' },
    h('i', { class: 'tt', text: 'Şerif' }),
    h('span', { class: 'cap', text: CAP }),
    h('div', { class: 'pr' }, h('span', { text: 'Orijinal, tek nüsha' }), h('b', { text: money(1400) })),
    h('div', { class: 'pr' }, h('span', { text: 'Baskı' }), h('b', { text: `${money(120)}’den` })),
    btn('Detaylar ve sipariş')));

const tile = id => h('span', { class: 'tile' }, img(id), h('b', { text: money(workById(id).original) }), h('i', { text: TITLE[id] }), h('small', { text: `${size(id)} cm` }));
const c2b = () => demo('c2b', { sway: .6 }, h('div', { class: 'in' },
  h('div', { class: 'col col1' }, tile('sheriff'), tile('third-lane'), tile('bunker-morning')),
  h('div', { class: 'col col2' }, tile('clay-court'), tile('coast-hole'), tile('nine-greens'))));

function c2c() {
  const ids = ['gentleman', 'sheriff', 'clay-court', 'nine-greens', 'third-lane', 'court-by-the-sea'];
  const name = h('i', { class: 'tt' }), meta = h('span', { class: 'cap' }), price = h('b');
  const items = ids.map(id => h('span', { class: 'it' }, pic(id)));
  const strip = h('div', { class: 'reel' }, items);
  const el = demo('c2c', {},
    strip, h('span', { class: 'shelf' }),
    h('div', { class: 'info' }, name, meta, h('div', { class: 'pr' }, price, btn('Aç'))),
    h('span', { class: 'hint', text: 'Yana kaydırın' }));
  let shown = -1;
  const lay = () => {
    const s = strip.getBoundingClientRect(), mid = s.left + s.width / 2;
    let best = 0, bestGap = Infinity;
    items.forEach((it, i) => {
      const r = it.getBoundingClientRect();
      // offsetWidth, not the transformed box: the turn itself must not feed back into the measure
      const o = Math.max(-2, Math.min(2, (it.offsetLeft + it.offsetWidth / 2 - strip.scrollLeft - strip.clientWidth / 2) / it.offsetWidth));
      it.style.setProperty('--o', o.toFixed(3));
      it.style.setProperty('--a', Math.abs(o).toFixed(3));
      const gap = Math.abs(r.left + r.width / 2 - mid);
      if (gap < bestGap) { bestGap = gap; best = i; }
    });
    if (best !== shown) {
      shown = best;
      const id = ids[best];
      name.textContent = TITLE[id]; meta.textContent = `${size(id)} cm, yağlı boya`; price.textContent = money(workById(id).original);
    }
  };
  strip.addEventListener('scroll', lay, { passive: true });
  addEventListener('resize', lay);
  requestAnimationFrame(() => { strip.scrollLeft = items[1].offsetLeft + items[1].offsetWidth / 2 - strip.clientWidth / 2; lay(); });
  return el;
}

// ---- 3. Product preview ----
const pinfo = (extra, price = money(1400)) => h('div', { class: 'pinfo' },
  h('span', { class: 'ser', text: 'Seri: Kazlar' }),
  h('i', { class: 'tt', text: 'Şerif' }),
  h('span', { class: 'cap', text: CAP }),
  extra,
  h('div', { class: 'pr' }, price instanceof Node ? price : h('b', { text: price }), btn('Sipariş ver')));

function p3a() {
  const box = h('div', { class: 'box' },
    h('span', { class: 'face front' }, pic('sheriff'), h('span', { class: 'gl' })),
    h('span', { class: 'face back' },
      h('span', { class: 'wire' }),
      h('span', { class: 'lbl' }, h('i', { text: 'Şerif' }), h('small', { text: 'Diana Mammadova, 2025' }), h('small', { text: '60 × 80 cm, yağlı boya' }))),
    h('span', { class: 'side r' }), h('span', { class: 'side l' }), h('span', { class: 'side t' }), h('span', { class: 'side b' }));
  box.style.setProperty('--ar', String(workById('sheriff').ratio));
  return demo('p3a', { sway: 1, turn: true },
    h('div', { class: 'stg' }, h('span', { class: 'wsh' }), box, h('span', { class: 'hint', text: 'Sürükleyin, arkasını çevirin' })),
    pinfo(h('span', { class: 'cps' }, h('span', { class: 'cp is-on', text: 'Orijinal' }), h('span', { class: 'cp', text: 'Baskı 30 × 40' }), h('span', { class: 'cp', text: 'Baskı 50 × 70' }))));
}

function p3b() {
  const frame = pic('sheriff');
  const price = h('b', { text: money(1400) });
  const sizes = [['Baskı 30 × 40', 30, 40, 120], ['Baskı 50 × 70', 50, 70, 190], ['Orijinal 60 × 80', 60, 80, 1400]];
  const chips = sizes.map(([label, w, hh, cost], i) => h('button', { type: 'button', class: 'cp', 'aria-pressed': String(i === 2), text: label,
    onclick: ev => {
      for (const c of chips) c.setAttribute('aria-pressed', String(c === ev.currentTarget));
      frame.style.setProperty('--cmw', String(w)); frame.style.setProperty('--cmh', String(hh));
      price.textContent = money(cost);
    } }));
  return demo('p3b', { sway: .9 },
    h('div', { class: 'room' },
      h('div', { class: 'wl' }, h('span', { class: 'pool' }), frame),
      h('span', { class: 'floor' }),
      h('div', { class: 'mid' }, h('span', { class: 'sofa' }, h('i'), h('i')), h('span', { class: 'lamp' })),
      h('span', { class: 'jamb' }),
      h('span', { class: 'hint', text: 'Sürükleyin, odada yürüyün' })),
    pinfo(h('span', { class: 'cps' }, chips), price));
}

function p3c() {
  const el = demo('p3c', { sway: .9 },
    h('div', { class: 'thumbs' }, ['clay-court', 'nine-greens', 'third-lane'].map((id, i) => img(id, `th th${i + 2}`))),
    h('span', { class: 'night' }), h('span', { class: 'cone' }), h('span', { class: 'ttl', text: 'Şerif' }),
    h('div', { class: 'fly' }, h('div', { class: 'flip' }, h('div', { class: 'tilt' }, h('span', { class: 'sh' }), pic('sheriff')))),
    h('div', { class: 'lines' },
      h('span', { class: 'ln ser', text: 'Seri: Kazlar' }),
      h('i', { class: 'ln tt', text: 'Şerif' }),
      h('span', { class: 'ln cap', text: CAP }),
      h('div', { class: 'ln pr' }, h('b', { text: money(1400) }), btn('Sipariş ver'))),
    h('button', { type: 'button', class: 'tap', text: 'Aç / kapat' }));
  el.addEventListener('click', () => el.classList.toggle('is-open'));
  // Opens by itself the first time it is properly on screen.
  const once = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return;
    once.disconnect();
    setTimeout(() => el.classList.add('is-open'), 600);
  }, { threshold: .6 });
  once.observe(el);
  return el;
}

// ---- 4. Phone navigation ----
const fake = () => h('div', { class: 'fp' }, img('nine-greens', 'fp__img'), h('span', { class: 'fp__h' }), h('span', { class: 'fp__l' }), h('span', { class: 'fp__l fp__l--s' }));
const topbar = right => h('div', { class: 'tb' }, h('b', { text: 'Diana Mammadova' }), right);
const langs = () => h('span', { class: 'lg' }, h('span', { text: 'AZ' }), h('span', { class: 'is-on', text: 'TR' }), h('span', { text: 'EN' }));

const m4a = () => demo('m4 m4a', { short: true }, topbar(langs()), fake(),
  h('div', { class: 'tabsm' }, h('span', { class: 'is-on', text: 'Eserler' }), h('span', { text: 'Özel sipariş' }), h('span', { text: 'Sanatçı' }), h('span', { text: 'Sipariş' })));

const m4b = () => demo('m4 m4b', { short: true }, topbar(langs()), fake(),
  h('div', { class: 'pill' }, h('span', { class: 'is-on', text: 'Eserler' }), h('span', { text: 'Sanatçı' }), h('span', { class: 'pill__key', text: 'Sipariş ver' })));

function m4c() {
  const link = (n, text, id) => h('span', { class: 'big' }, h('small', { text: n }), h('b', { text }), img(id));
  const el = demo('m4 m4c is-open', { short: true },
    topbar(h('button', { type: 'button', class: 'mn', text: 'Menü' })), fake(),
    h('div', { class: 'over' },
      link('01', 'Eserler', 'sheriff'), link('02', 'Özel sipariş', 'third-lane'), link('03', 'Sanatçı', 'bunker-morning'), link('04', 'Sipariş', 'court-by-the-sea'),
      h('span', { class: 'over__foot', text: 'AZ · TR · EN · Instagram · WhatsApp' })));
  el.addEventListener('click', () => el.classList.toggle('is-open'));
  return el;
}

// ---- 5. Ordering ----
const optrow = (label, sub, price, on) => h('span', { class: `opt5${on ? ' is-on' : ''}` }, h('span', {}, h('b', { text: label }), h('small', { text: sub })), h('b', { text: price }));
const o5a = () => demo('o5 o5a', { short: true },
  img('sheriff', 'bg'),
  h('div', { class: 'draw' },
    h('span', { class: 'grip' }),
    h('span', { class: 'steps' }, h('b', { text: '1 Seçenek' }), h('span', { text: '2 İletişim' }), h('span', { text: '3 Talep' })),
    optrow('Orijinal, 60 × 80 cm', 'Tek nüsha, imzalı', money(1400), true),
    optrow('Baskı, 30 × 40 cm', 'Müze kalitesinde kâğıt', money(120)),
    optrow('Baskı, 50 × 70 cm', 'Müze kalitesinde kâğıt', money(190)),
    btn('Devam')));

const o5b = () => demo('o5 o5b', { short: true },
  img('sheriff', 'bg'),
  h('span', { class: 'bub', text: `Merhaba Diana Hanım, “Şerif” (orijinal, 60 × 80 cm, ${money(1400)}) için yazıyorum.` }),
  h('div', { class: 'stick' }, h('span', {}, h('small', { text: 'Orijinal' }), h('b', { text: money(1400) })), btn('WhatsApp’tan yaz')));

function o5c() {
  const ids = ['sheriff', 'clay-court', 'third-lane', 'coast-hole'];
  const chosen = new Set(['sheriff', 'clay-court']);
  const thumbs = h('span', { class: 'tray__th' }), sum = h('b');
  const cards = ids.map(id => h('button', { type: 'button', class: 'mini', 'aria-pressed': String(chosen.has(id)), 'aria-label': TITLE[id] }, img(id), h('span', { class: 'plus' })));
  const draw = () => {
    thumbs.replaceChildren(...[...chosen].map(id => img(id)));
    const total = [...chosen].reduce((n, id) => n + workById(id).original, 0);
    sum.textContent = chosen.size ? `${chosen.size} eser · ${money(total)}` : 'Seçki boş';
  };
  cards.forEach((card, i) => card.addEventListener('click', () => {
    const id = ids[i];
    if (chosen.has(id)) chosen.delete(id); else chosen.add(id);
    card.setAttribute('aria-pressed', String(chosen.has(id)));
    draw();
  }));
  draw();
  return demo('o5 o5c', { short: true }, h('div', { class: 'minis' }, cards), h('div', { class: 'tray' }, thumbs, sum, btn('Talebi gönder')));
}

// ---- 6. Colour and type ----
const tile6 = (cls, head, sub, swatches) => demo(`t6 ${cls}`, { short: true }, h('div', { class: 'in' },
  h('span', { class: 'blk' }),
  pic('clay-court'),
  h('b', { class: 'hd', text: head }),
  h('i', { class: 'sb', text: sub }),
  h('span', { class: 'bd', text: 'Boya bıçakla, tek oturuşta sürüldü. Her eser imzalı ve tek nüsha.' }),
  h('span', { class: 'row6' }, h('span', { class: 'bt', text: 'Sipariş ver' }), h('span', { class: 'ch', text: `${money(1250)}` })),
  h('span', { class: 'sw' }, swatches.map(c => h('span', { class: `sw--${c}` })))));
const t6a = () => tile6('t6a', 'Toprak kort', 'Yukarıdan serisi', ['a', 'b', 'c', 'd']);
const t6b = () => tile6('t6b', 'Toprak kort', 'Yukarıdan serisi', ['a', 'b', 'c', 'd']);
const t6c = () => tile6('t6c', 'Toprak kort', 'Yukarıdan serisi', ['a', 'b', 'c', 'd']);

const sections = [
  { title: 'Giriş banner’ı', ask: 'Siteye giren kişi ilk olarak ne görsün?', vars: [
    ['Duvar boyunca', 'Bugünkü yön. Eserler gerçek ölçekte tek duvarda; kaydırdıkça kamera yana yürür, yazı ve bank farklı hızda kayar.', h1a],
    ['Tek eser sahnede', 'Bir tablo ortada, dokununca eğilir; arkada dev isim, önde fiyat etiketi. Üç katman ayrı ayrı oynar.', h1b],
    ['Uçuşan tablolar', 'Perspektifsiz (izometrik) bakış: tablolar zeminin üstünde süzülür, kaydırdıkça alçalıp yükselir.', h1c]] },
  { title: 'Eser kartı', ask: 'Koleksiyonda eserler nasıl dizilsin?', vars: [
    ['Plaka', 'Bugünkü yön. Ekrana tek eser, gerçek ölçüsüyle; müze künyesi ve iki fiyat satırı.', c2a],
    ['Eğilen ızgara', 'İki sütun, bir bakışta daha çok eser. Kartlar parmağa doğru eğilir, sütunlar farklı hızda kayar.', c2b],
    ['Raf', 'Yana kaydırılan raf: ortadaki eser büyür, yandakiler dönerek geri çekilir.', c2c]] },
  { title: 'Ürün önizleme', ask: 'Esere dokununca ne açılsın? (Bugünkü pencere yerine)', vars: [
    ['Elinizde çevirin', 'Tablo kalınlığı olan gerçek bir nesne: sürükleyince döner, yan kenarı ve arkasındaki imza etiketi görünür.', p3a],
    ['Duvarda görün', 'Tablo bir odada, gerçek ölçüsünde. Sürükleyince duvar, koltuk ve ön plan ayrı hızda kayar. Boyut seçince tablo küçülür.', p3b],
    ['Sinematik açılış', 'Eser yerinden uçup dönerek öne gelir, ışık kararır, spot yanar, bilgiler sırayla belirir.', p3c]] },
  { title: 'Telefonda menü', ask: 'Telefonda gezinme nerede dursun?', vars: [
    ['Alt sekmeler', 'Bugünkü yön. Dört bölüm altta, hep görünür.', m4a],
    ['Yüzen hap', 'Altta küçük yüzen çubuk; “Sipariş ver” her zaman öne çıkar.', m4b],
    ['Tam ekran menü', 'Üstte tek “Menü” düğmesi; açılınca dev yazılı, görselli tam ekran liste. Dokunun: kapanır.', m4c]] },
  { title: 'Sipariş', ask: 'Müşteri siparişi nasıl versin?', vars: [
    ['Adım adım çekmece', 'Alttan açılan çekmece: seçenek, iletişim, talep. Bugünkü akışın sadeleşmiş hali.', o5a],
    ['Tek dokunuşla WhatsApp', 'Form yok. Hazır mesajla doğrudan Diana’ya yazılır; en hızlısı.', o5b],
    ['Seçki', 'Birden çok eser seçkiye eklenir, tek talep olarak gönderilir. Kartlara dokunun.', o5c]] },
  { title: 'Renk ve yazı', ask: 'Sitenin genel havası hangisi olsun?', vars: [
    ['Kireçtaşı ve mürekkep', 'Bugünkü yön. Açık taş zemin, mürekkep siyahı, pirinç vurgu; dar ve yüksek büyük harf.', t6a],
    ['Gece galerisi', 'Koyu duvar, tabloya düşen spot, ince italik serif başlıklar; daha sakin ve pahalı.', t6b],
    ['Kil ve petrol', 'Ana renk tablolardan gelen kil kırmızısı, tamamlayıcısı petrol yeşili; kalın çizgi, sert gölge, şablon harf. En brutal olanı.', t6c]] }
];

// ---- Render ----
const picks = (() => { try { return JSON.parse(localStorage.getItem('dm.lab') || '{}'); } catch { return {}; } })();
const codesEl = document.getElementById('pick-codes');
const showPicks = () => {
  codesEl.replaceChildren(...sections.map((_, i) => h('span', { class: picks[i + 1] ? 'is-set' : null, text: `${i + 1}${picks[i + 1] || '–'}` })));
};
const main = document.getElementById('lab');
sections.forEach((sec, si) => {
  const n = si + 1;
  const cards = sec.vars.map(([name, note, make], vi) => {
    const letter = 'ABC'[vi], code = `${n}${letter}`;
    const choose = h('button', { type: 'button', class: 'btn', 'aria-pressed': String(picks[n] === letter), text: `${code} olsun` });
    const card = h('article', { class: `lb-var${picks[n] === letter ? ' is-picked' : ''}` },
      h('div', { class: 'lb-var__head' }, h('span', { class: 'lb-var__code', text: code }), h('h3', { class: 'lb-var__name', text: name })),
      make(),
      h('p', { class: 'lb-var__note', text: note }),
      choose);
    choose.addEventListener('click', () => {
      picks[n] = picks[n] === letter ? undefined : letter;
      try { localStorage.setItem('dm.lab', JSON.stringify(picks)); } catch { /* private mode: the choice lives for this visit */ }
      cards.forEach((c, i) => {
        const on = picks[n] === 'ABC'[i];
        c.classList.toggle('is-picked', on);
        c.querySelector('.btn').setAttribute('aria-pressed', String(on));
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
  for (const e of entries) { const s = demos.find(d => d.el === e.target); if (s) s.seen = e.isIntersecting; }
}, { rootMargin: '10% 0px' });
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
  const vh = innerHeight, sec = now / 1000;
  for (const s of demos) {
    if (!s.seen) continue;
    const r = s.el.getBoundingClientRect();
    const d = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / vh));
    const swayX = calm ? 0 : Math.sin(sec * .7 + s.phase) * s.sway, swayY = calm ? 0 : Math.cos(sec * .5 + s.phase) * s.sway * .5;
    s.px += ((s.hot ? s.tx : swayX) - s.px) * .09;
    s.py += ((s.hot ? s.ty : swayY) - s.py) * .09;
    const st = s.el.style;
    st.setProperty('--d', d.toFixed(4));
    st.setProperty('--px', s.px.toFixed(4));
    st.setProperty('--py', s.py.toFixed(4));
    if (s.turn) {
      s.ry += (s.ryTo - s.ry) * .14;
      s.sw += ((s.held ? 0 : swayX) - s.sw) * .08;
      const deg = s.ry + s.sw * 26, rad = deg * Math.PI / 180;
      st.setProperty('--ry', `${deg.toFixed(2)}deg`);
      st.setProperty('--sx', Math.sin(rad).toFixed(4));
      st.setProperty('--cx', Math.abs(Math.cos(rad)).toFixed(4));
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
