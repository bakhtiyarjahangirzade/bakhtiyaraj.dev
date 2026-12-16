// The rooms a work can be seen in. Each is a still rendered offline (Blender, Cycles) with the wall left
// empty, once by day and once by night; the page hangs the painting on it. `cx`, `cy` are the centre of the
// canvas in the still (fractions from the top left) and `cm` is one centimetre on that wall as a fraction of
// the still's width, so every work hangs at its true size. The `lm` images are the same view with a white
// card where the canvas goes: multiplied over the painting, they give it the room's light.
const urls = import.meta.glob('./rooms/*.webp', { eager: true, query: '?url', import: 'default' });
const u = name => urls[`./rooms/${name}.webp`];
// `h` is the height of the canvas centre above the floor and `clear` the height the furniture under it reaches,
// both in centimetres: a tall work is hung a little higher so that its lower edge stays above the furniture.
const room = (id, cy, h, clear) => ({ id, cx: 0.5, cy, cm: 0.0025, h, clear, day: u(`${id}_day`), night: u(`${id}_night`), lmDay: u(`${id}_day_card`), lmNight: u(`${id}_night_card`), thumb: u(`${id}_thumb`) });

export const ROOMS = [room('living', 0.405, 150, 86), room('hall', 0.4, 152, 72), room('kitchen', 0.385, 158, 94), room('bedroom', 0.35, 172, 122)];
// the white card of the light pass, in centimetres
export const CARD = { w: 100, h: 140 };
