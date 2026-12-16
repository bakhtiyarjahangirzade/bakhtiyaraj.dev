// What this device remembers about the visitor: their museum ticket and the order requests they prepared.
// Nothing here is sent anywhere.
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
};

let ticket = read('dm.ticket', null);
if (ticket && typeof ticket.name !== 'string') ticket = null;

export const getTicket = () => ticket;

export function issueTicket({ name, email }) {
  const d = new Date();
  ticket = {
    name: name.trim().replace(/\s+/g, ' ').slice(0, 28),
    email: (email || '').trim().slice(0, 80),
    no: String(Math.floor(100000 + Math.random() * 900000)),
    date: d.toISOString().slice(0, 10)
  };
  write('dm.ticket', ticket);
  return ticket;
}

export function clearTicket() {
  ticket = null;
  try { localStorage.removeItem('dm.ticket'); } catch { /* ignore */ }
}

export function saveOrder(order) {
  const list = read('dm.orders', []);
  list.push(order);
  write('dm.orders', list.slice(-30));
}

// Name, contact and city from the visitor's latest request, so a second form starts filled in.
export function lastContact() {
  const list = read('dm.orders', []);
  const o = list[list.length - 1] || {};
  return { name: o.name || '', contact: o.contact || '', city: o.city || '' };
}

export function orderCode() {
  const d = new Date();
  const stamp = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let tail = '';
  for (let i = 0; i < 4; i++) tail += abc[Math.floor(Math.random() * abc.length)];
  return `DM-${stamp}-${tail}`;
}

export const soundPref = {
  get: () => read('dm.sound', true) !== false,
  set: on => write('dm.sound', !!on)
};
