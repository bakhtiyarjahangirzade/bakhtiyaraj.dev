import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { rawStrings, LANGS } from '../storefront/diana/src/i18n.js';

const root = new URL('../storefront/diana/', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
const placeholders = s => (s.match(/\{\w+\}/g) || []).sort().join(',');
const dataSrc = read('src/data.js');
const workIds = [...dataSrc.matchAll(/\{ id: '([a-z-]+)', series:/g)].map(m => m[1]);

test('every string has Azerbaijani, Turkish and English with matching placeholders', () => {
  assert.deepEqual(LANGS, ['az', 'tr', 'en']);
  for (const [key, row] of Object.entries(rawStrings)) {
    assert.equal(row.length, 3, key);
    for (const s of row) assert.ok(typeof s === 'string' && s.trim(), `${key}: empty translation`);
    assert.equal(placeholders(row[0]), placeholders(row[2]), `${key}: az placeholders`);
    assert.equal(placeholders(row[1]), placeholders(row[2]), `${key}: tr placeholders`);
  }
});

test('every key used in the page and scripts exists', () => {
  const used = new Set();
  for (const page of ['index.html', 'museum.html']) {
    const html = read(page);
    for (const m of html.matchAll(/data-i18n="([^"]+)"/g)) used.add(m[1]);
    for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g)) for (const pair of m[1].split(';')) used.add(pair.split(':')[1]);
  }
  for (const file of ['src/main.js', 'src/museum-main.js', 'src/panel.js', 'src/museum/app.js']) {
    for (const m of read(file).matchAll(/\bt\('([a-z0-9.-]+)'/g)) used.add(m[1]);
  }
  // keys ending in a dot are prefixes completed at run time (series, works)
  for (const key of used) if (!key.endsWith('.')) assert.ok(rawStrings[key], `missing string: ${key}`);
});

test('every work has an image, a title and a description', () => {
  assert.equal(workIds.length, 8);
  for (const id of workIds) {
    assert.ok(existsSync(new URL(`src/works/${id}.webp`, root)), `${id}: image`);
    assert.ok(rawStrings[`w.${id}.t`], `${id}: title`);
    assert.ok(rawStrings[`w.${id}.d`], `${id}: description`);
  }
  for (const series of new Set([...dataSrc.matchAll(/series: '([a-z]+)'/g)].map(m => m[1]))) assert.ok(rawStrings[`series.${series}`], series);
});

test('the page stays inside the site content security policy', () => {
  for (const page of ['index.html', 'museum.html', 'lab.html']) {
    const html = read(page);
    assert.doesNotMatch(html, /\sstyle="/, `${page}: inline style attribute`);
    assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)/, `${page}: inline script`);
    assert.doesNotMatch(html, /\s(?:src|href)="https?:/, `${page}: external resource`);
  }
  for (const file of ['src/styles/site.css', 'src/styles/atelier.css', 'src/styles/museum.css', 'src/styles/lab.css']) assert.doesNotMatch(read(file), /url\(['"]?https?:/, `${file}: external url`);
  for (const file of readdirSync(new URL('src/', root), { recursive: true }).filter(f => /\.js$/.test(f))) {
    assert.doesNotMatch(read(`src/${file}`), /\bstyle="|innerHTML|fetch\(['"]https?:/, `${file}: CSP-unsafe pattern`);
  }
});

test('the main page does not load the 3D museum', () => {
  const main = read('src/main.js');
  assert.doesNotMatch(main, /museum\/|three/, 'main.js must stay free of WebGL code');
  assert.match(read('index.html'), /src="\.\/src\/main\.js"/);
  assert.match(read('museum.html'), /src="\.\/src\/museum-main\.js"/);
});

test('every room has a day and a night still, their light passes and a thumbnail', () => {
  const files = readdirSync(new URL('src/rooms/', root));
  const ids = [...read('src/rooms.js').matchAll(/room\('([a-z]+)'/g)].map(m => m[1]);
  assert.equal(ids.length, 4);
  for (const id of ids) {
    for (const part of ['day', 'night', 'day_card', 'night_card', 'thumb']) assert.ok(files.includes(`${id}_${part}.webp`), `${id}_${part}.webp`);
    assert.ok(rawStrings[`r.${id}`], `r.${id}`);
  }
});

test('museum textures and fonts referenced in code are bundled', () => {
  const tex = readdirSync(new URL('src/museum/tex/', root));
  for (const set of ['floor', 'lobby', 'stone', 'wood']) for (const part of ['diff', 'nor', 'arm']) assert.ok(tex.includes(`${set}-${part}.webp`), `${set}-${part}`);
  for (const f of ['wall-diff.webp', 'wall-nor.webp', 'leather-diff.webp', 'leather-nor.webp', 'museum.hdr']) assert.ok(tex.includes(f), f);
  for (const m of read('src/styles/site.css').matchAll(/url\('\.\.\/fonts\/([^']+)'\)/g)) assert.ok(existsSync(new URL(`src/fonts/${m[1]}`, root)), m[1]);
});
