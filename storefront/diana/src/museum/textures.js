// Procedural canvas textures for the museum. No image downloads besides the paintings themselves.
import * as THREE from 'three';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

// Layered soft noise: small random grids scaled up with smoothing, summed over octaves.
function cloud(ctx, size, seed, { octaves = 5, alpha = 0.5, light = '255,255,255', dark = '0,0,0' } = {}) {
  const rand = rng(seed);
  for (let o = 0; o < octaves; o++) {
    const n = 4 << o;
    const [small, sctx] = canvas(n);
    const img = sctx.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const v = rand();
      const rgb = (v > 0.5 ? light : dark).split(',');
      img.data[i * 4] = +rgb[0]; img.data[i * 4 + 1] = +rgb[1]; img.data[i * 4 + 2] = +rgb[2];
      img.data[i * 4 + 3] = Math.abs(v - 0.5) * 2 * 255;
    }
    sctx.putImageData(img, 0, 0);
    ctx.globalAlpha = alpha / (o * 0.55 + 1);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(small, 0, 0, size, size);
  }
  ctx.globalAlpha = 1;
}

function tex(c, { repeat, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = aniso;
  return t;
}

export function concrete(repeat, seed = 7) {
  const [c, ctx] = canvas(512);
  ctx.fillStyle = '#7d817e'; ctx.fillRect(0, 0, 512, 512);
  cloud(ctx, 512, seed, { alpha: 0.16 });
  const rand = rng(seed + 1);
  // board-formed lines and tie holes
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = `rgba(20,18,15,${0.25 + rand() * 0.2})`;
    ctx.fillRect(0, y, 512, 2);
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    ctx.fillRect(0, y + 2, 512, 1);
    for (let k = 0; k < 40; k++) {
      ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '0,0,0'},${rand() * 0.05})`;
      ctx.fillRect(rand() * 512, y + 4 + rand() * 56, 30 + rand() * 160, 1);
    }
  }
  for (let x = 64; x < 512; x += 128) for (let y = 32; y < 512; y += 128) {
    ctx.fillStyle = 'rgba(15,13,11,.55)';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
  }
  return tex(c, { repeat });
}

export function plaster(repeat, base = '#1a5b4b', seed = 21) {
  const [c, ctx] = canvas(512);
  ctx.fillStyle = base; ctx.fillRect(0, 0, 512, 512);
  cloud(ctx, 512, seed, { alpha: 0.06 });
  const rand = rng(seed + 3);
  for (let k = 0; k < 600; k++) {
    ctx.strokeStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '0,0,0'},${rand() * 0.022})`;
    ctx.lineWidth = 1 + rand() * 3;
    const x = rand() * 512, y = rand() * 512, a = rand() * 6.28, l = 10 + rand() * 40;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
  }
  return tex(c, { repeat });
}

export function lacquer(seed = 5) {
  const [c, ctx] = canvas(256, 512);
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#0e332b'); g.addColorStop(0.5, '#17493d'); g.addColorStop(1, '#0d2f28');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 512);
  const rand = rng(seed);
  for (let k = 0; k < 260; k++) {
    ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '0,0,0'},${rand() * 0.05})`;
    ctx.fillRect(rand() * 256, 0, 1 + rand() * 2, 512);
  }
  return tex(c);
}

export function carpet(length) {
  const [c, ctx] = canvas(256);
  ctx.fillStyle = '#8f1712'; ctx.fillRect(0, 0, 256, 256);
  cloud(ctx, 256, 91, { alpha: 0.22, octaves: 6 });
  ctx.fillStyle = '#c79a3f';
  ctx.fillRect(14, 0, 5, 256); ctx.fillRect(237, 0, 5, 256);
  ctx.fillStyle = '#5c0d0a';
  ctx.fillRect(0, 0, 8, 256); ctx.fillRect(248, 0, 8, 256);
  ctx.fillStyle = 'rgba(199,154,63,.8)';
  for (let y = 0; y < 256; y += 32) { ctx.fillRect(26, y + 12, 6, 6); ctx.fillRect(224, y + 12, 6, 6); }
  return tex(c, { repeat: [1, length / 2.4] });
}

export function goldBump() {
  const [c, ctx] = canvas(256);
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 256, 256);
  cloud(ctx, 256, 33, { alpha: 0.5, octaves: 6 });
  return tex(c, { repeat: [3, 3], srgb: false });
}

// Soft radial falloff, used for light pools, glows and contact shadows.
export function glow(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,.35)', sx = 1, sy = 1, cy = 0.5) {
  const [c, ctx] = canvas(256);
  ctx.translate(128, 256 * cy); ctx.scale(sx, sy);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 128);
  g.addColorStop(0, inner); g.addColorStop(0.35, mid); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(-256, -256, 512, 512);
  return tex(c);
}

export function shadowBox() {
  const [c, ctx] = canvas(256);
  ctx.filter = 'blur(22px)';
  ctx.fillStyle = 'rgba(0,0,0,.95)';
  ctx.fillRect(48, 48, 160, 160);
  return tex(c, { srgb: false });
}

const FONT = '"Big Shoulders Stencil Variable", "Arial Narrow", sans-serif';

// Text on a plate (signs, plaques). `lines` is [{text, size, weight, stretch, color, italic, family}].
export function plate(lines, { w = 1024, h = 256, bg = '#e5352b', pad = 40, border, align = 'center' } = {}) {
  const [c, ctx] = canvas(w, h);
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
  if (border) { ctx.strokeStyle = border; ctx.lineWidth = 10; ctx.strokeRect(5, 5, w - 10, h - 10); }
  const total = lines.reduce((s, l) => s + l.size * 1.08, 0);
  let y = (h - total) / 2;
  for (const l of lines) {
    ctx.fillStyle = l.color || '#fbf5e6';
    ctx.textBaseline = 'top';
    ctx.textAlign = align;
    let size = l.size;
    const set = () => {
      ctx.font = `${l.italic ? 'italic ' : ''}${l.weight || 900} ${size}px ${l.family || FONT}`;
      if ('fontStretch' in ctx) ctx.fontStretch = l.stretch || 'normal';
      if ('letterSpacing' in ctx) ctx.letterSpacing = l.spacing || '0px';
    };
    set();
    while (ctx.measureText(l.text).width > w - pad * 2 && size > 12) { size -= 4; set(); }
    ctx.fillText(l.text, align === 'center' ? w / 2 : pad, y + (l.size - size) / 2);
    y += l.size * 1.08;
  }
  const t = tex(c);
  t.userData.canvas = c;
  return t;
}

export async function loadPainting(loader, url, maxAniso) {
  const t = await loader.loadAsync(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}
