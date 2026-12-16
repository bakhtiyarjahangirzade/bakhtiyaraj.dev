// Catalogue and shop settings for Diana Mammadova's site.
// Everything a non-developer needs to change lives here: works, sizes, prices, contact channels.
const urls = import.meta.glob('./works/*.webp', { eager: true, query: '?url', import: 'default' });
const img = name => urls[`./works/${name}.webp`];

export const config = {
  currency: 'AZN',
  // Shown in the footer while titles, sizes and prices are still stand-ins.
  preview: true,
  // Order requests are handed to these channels. Leave a value empty to hide that channel.
  contact: { whatsapp: '', email: '', instagram: '' },
  // Print editions offered for every work that has `prints: true`.
  prints: [
    { id: 'print-m', size: '30 × 40', price: 120 },
    { id: 'print-l', size: '50 × 70', price: 190 }
  ],
  framePrice: 90
};

// Add `sold: true` once an original has gone: it stays on the wall, marked as sold, and only its prints
// can be ordered.
// `cm` is width × height of the original. `side` places the work in the museum hall
// (-1 left wall, 1 right wall, 0 the end wall). The order below is the walking order.
export const works = [
  { id: 'sheriff', series: 'geese', cm: [60, 80], year: 2025, original: 1400, prints: true, side: -1, frame: 'grand' },
  { id: 'clay-court', series: 'above', cm: [80, 82], year: 2025, original: 1250, prints: true, side: 1, frame: 'slim' },
  { id: 'nine-greens', series: 'above', cm: [73, 100], year: 2024, original: 1600, prints: true, side: -1, frame: 'slim' },
  { id: 'third-lane', series: 'above', cm: [60, 90], year: 2025, original: 1150, prints: true, side: 1, frame: 'slim' },
  { id: 'bunker-morning', series: 'above', cm: [60, 80], year: 2024, original: 1300, prints: true, side: -1, frame: 'grand' },
  { id: 'coast-hole', series: 'coast', cm: [60, 90], year: 2025, original: 1200, prints: true, side: 1, frame: 'slim' },
  { id: 'court-by-the-sea', series: 'coast', cm: [60, 90], year: 2024, original: 980, prints: true, side: -1, frame: 'slim' },
  { id: 'gentleman', series: 'geese', cm: [68, 120], year: 2025, original: 2400, prints: true, side: 0, frame: 'grand' }
].map((w, i) => ({ ...w, index: i, src: img(w.id), ratio: w.cm[0] / w.cm[1] }));

export const seriesIds = ['all', 'geese', 'above', 'coast'];
export const workById = id => works.find(w => w.id === id);

export function optionsFor(work) {
  const list = [{ id: 'original', kind: 'original', size: `${work.cm[0]} × ${work.cm[1]}`, price: work.original, soldOut: !!work.sold }];
  if (work.prints) for (const p of config.prints) list.push({ ...p, kind: 'print' });
  return list;
}

export function priceOf(work, optionId, framed) {
  const opt = optionsFor(work).find(o => o.id === optionId) || optionsFor(work)[0];
  return opt.price + (framed && opt.kind === 'print' ? config.framePrice : 0);
}

// Thousands are grouped with a narrow space in every language, so a price reads the same everywhere.
export function money(value) {
  const n = String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  return config.currency === 'AZN' ? `${n}\u00a0₼` : `${n}\u00a0${config.currency}`;
}

// The page hangs the works series by series; the museum keeps its own walking order.
export const seriesOrder = ['geese', 'above', 'coast'];
export const wallWorks = [...works].sort((a, b) => seriesOrder.indexOf(a.series) - seriesOrder.indexOf(b.series) || a.index - b.index);
export const lowestPrint = work => (work.prints ? Math.min(...config.prints.map(p => p.price)) : null);
