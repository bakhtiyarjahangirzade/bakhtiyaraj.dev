// Product panel: details, option picker, order request form and confirmation.
// One component, mounted in the 2D sheet and in the museum's cinematic view.
import { t, getLang, workTitle, workText } from './i18n.js';
import { config, optionsFor, priceOf, money, works } from './data.js';
import { getTicket, saveOrder, orderCode, lastContact } from './visitor.js';

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}

const closeIcon = () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', 'm6 6 12 12M18 6 6 18');
  svg.append(p);
  return svg;
};

export function createPanel(host, { onClose, onMuseum, onView } = {}) {
  const s = { work: null, option: 'original', framed: false, view: 'detail', form: null, errors: {}, order: null };

  const optionLabel = (work, opt) => {
    const base = opt.kind === 'original' ? t('p.original') : t('p.print');
    return `${base}, ${opt.size} ${t('p.cm')}`;
  };
  const current = () => optionsFor(s.work).find(o => o.id === s.option) || optionsFor(s.work)[0];
  const isFramed = () => s.framed && current().kind === 'print';
  const total = () => money(priceOf(s.work, s.option, isFramed()), getLang());

  function top(label) {
    return h('div', { class: 'panel__top' },
      h('span', { class: 'panel__series', text: label }),
      h('button', { type: 'button', class: 'knob', 'aria-label': t('p.close'), title: t('p.close'), onclick: () => onClose?.() }, closeIcon()));
  }

  function detail() {
    const w = s.work;
    const opts = optionsFor(w);
    const totalEl = h('b', { text: total() });
    const frame = h('input', { type: 'checkbox', checked: s.framed, disabled: current().kind !== 'print' });
    const frameHint = h('small', { text: current().kind === 'print' ? t('p.frameadd', { price: money(config.framePrice, getLang()) }) : t('p.frameonly') });
    const sync = () => {
      const print = current().kind === 'print';
      frame.disabled = !print;
      frameHint.textContent = print ? t('p.frameadd', { price: money(config.framePrice, getLang()) }) : t('p.frameonly');
      totalEl.textContent = total();
    };
    frame.addEventListener('change', () => { s.framed = frame.checked; sync(); });

    return h('div', { class: 'panel' },
      top(`${t('p.series')}: ${t('series.' + w.series)}`),
      h('h2', { class: 'panel__title', id: 'panel-title', tabindex: '-1', text: workTitle(w) }),
      h('p', { class: 'panel__text', text: workText(w) }),
      h('dl', { class: 'panel__facts' },
        h('div', null, h('dt', { text: t('p.medium') }), h('dd', { text: t('p.mediumv') })),
        h('div', null, h('dt', { text: t('p.size') }), h('dd', { text: `${w.cm[0]} × ${w.cm[1]} ${t('p.cm')}` })),
        h('div', null, h('dt', { text: t('p.year') }), h('dd', { text: String(w.year) }))),
      h('fieldset', { class: 'opts' },
        h('legend', { text: t('p.choose') }),
        opts.map(o => h('label', { class: 'opt' },
          h('input', { type: 'radio', name: 'opt', value: o.id, checked: o.id === s.option, disabled: o.soldOut, onchange: () => { s.option = o.id; sync(); } }),
          h('span', { class: 'opt__name', text: optionLabel(w, o) }),
          h('span', { class: 'opt__note', text: o.soldOut ? t('pl.sold') : o.kind === 'original' ? t('p.originalnote') : t('p.printnote') }),
          h('span', { class: 'opt__price', text: money(o.price, getLang()) })))),
      h('label', { class: 'switch' }, frame, h('span', { class: 'switch__track' }), h('span', null, t('p.frame'), frameHint)),
      h('div', { class: 'panel__buy' },
        h('p', { class: 'panel__total' }, h('span', { text: t('p.total') }), totalEl),
        h('button', { type: 'button', class: 'btn btn--key btn--big', text: t('p.order'), onclick: () => go('form') }),
        onMuseum && h('button', { type: 'button', class: 'btn', text: t('p.museum'), onclick: () => onMuseum(s.work) })));
  }

  function summary() {
    return h('p', { class: 'panel__sum' },
      h('b', { text: workTitle(s.work) }),
      h('span', { text: optionLabel(s.work, current()) + (isFramed() ? `, ${t('o.msg.framed')}` : '') }),
      h('b', { text: total() }));
  }

  function form() {
    const ticket = getTicket();
    const last = lastContact();
    s.form ||= { name: ticket?.name || last.name || '', contact: ticket?.email || last.contact || '', city: last.city || '', note: '' };
    const field = (key, label, attrs = {}) => {
      const tag = key === 'note' ? 'textarea' : 'input';
      const input = h(tag, { class: 'well', name: key, id: `o-${key}`, ...attrs, 'aria-invalid': s.errors[key] ? 'true' : null, 'aria-describedby': s.errors[key] ? `o-${key}-err` : null });
      input.value = s.form[key];
      input.addEventListener('input', () => { s.form[key] = input.value; });
      return [
        h('label', { class: 'field' }, h('span', { text: label }), input),
        s.errors[key] && h('p', { class: 'field__err', id: `o-${key}-err`, role: 'alert', text: s.errors[key] })
      ];
    };
    const el = h('div', { class: 'panel' },
      h('div', { class: 'panel__top' },
        h('button', { type: 'button', class: 'link', text: `‹ ${t('p.back')}`, onclick: () => { s.errors = {}; go('detail'); } }),
        h('button', { type: 'button', class: 'knob', 'aria-label': t('p.close'), title: t('p.close'), onclick: () => onClose?.() }, closeIcon())),
      h('h2', { class: 'panel__title', id: 'panel-title', tabindex: '-1', text: t('o.title') }),
      summary(),
      h('form', { novalidate: true, onsubmit: submit },
        field('name', t('o.name'), { type: 'text', autocomplete: 'name', maxlength: '60', required: true }),
        field('contact', t('o.contact'), { type: 'text', autocomplete: 'email', maxlength: '80', required: true }),
        field('city', t('o.city'), { type: 'text', autocomplete: 'address-level2', maxlength: '80', required: true }),
        field('note', t('o.note'), { maxlength: '400', rows: '3' }),
        h('button', { type: 'submit', class: 'btn btn--key btn--big', text: t('o.send') }),
        h('p', { class: 'panel__note', text: t('o.nopay') })));
    return el;
  }

  function submit(ev) {
    ev.preventDefault();
    const f = s.form;
    const errors = {};
    if (!f.name.trim()) errors.name = t('o.errname');
    const c = f.contact.trim();
    if (!(/^\S+@\S+\.\S{2,}$/.test(c) || c.replace(/\D/g, '').length >= 7)) errors.contact = t('o.errcontact');
    if (!f.city.trim()) errors.city = t('o.errcity');
    s.errors = errors;
    if (Object.keys(errors).length) {
      render();
      host.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    const code = orderCode();
    const lines = [
      t('o.msg.hello'), '',
      `${t('o.msg.work')}: ${workTitle(s.work)}`,
      `${t('o.msg.option')}: ${optionLabel(s.work, current())}${isFramed() ? `, ${t('o.msg.framed')}` : ''}`,
      `${t('o.msg.price')}: ${total()}`,
      `${t('o.name')}: ${f.name.trim()}`,
      `${t('o.contact')}: ${c}`,
      `${t('o.city')}: ${f.city.trim()}`,
      f.note.trim() ? `${t('o.note')}: ${f.note.trim()}` : null,
      `${t('o.code')}: ${code}`
    ].filter(l => l != null);
    s.order = { code, text: lines.join('\n'), work: s.work.id, option: s.option, framed: isFramed(), at: new Date().toISOString() };
    saveOrder({ ...s.order, name: f.name.trim(), contact: c, city: f.city.trim() });
    go('done');
  }

  function done() {
    const { whatsapp, email } = config.contact;
    const text = s.order.text;
    const copyBtn = h('button', { type: 'button', class: 'btn', text: t('o.copy') });
    copyBtn.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(text); } catch {
        const ta = h('textarea'); ta.value = text; document.body.append(ta); ta.select();
        try { document.execCommand('copy'); } catch { /* nothing else to try */ }
        ta.remove();
      }
      copyBtn.textContent = t('o.copied');
    });
    return h('div', { class: 'panel' },
      top(t('o.code')),
      h('h2', { class: 'panel__title', id: 'panel-title', tabindex: '-1', text: t('o.done') }),
      h('p', { class: 'panel__code', text: s.order.code }),
      h('p', { text: whatsapp || email ? t('o.donelead') : t('o.donelocal') }),
      h('pre', { class: 'panel__msg', tabindex: '0', text }),
      h('div', { class: 'panel__actions' },
        whatsapp && h('a', { class: 'btn btn--key btn--big', target: '_blank', rel: 'noopener', href: `https://wa.me/${whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`, text: t('o.whatsapp') }),
        email && h('a', { class: `btn ${whatsapp ? '' : 'btn--key btn--big'}`, href: `mailto:${email}?subject=${encodeURIComponent(`${t('o.title')} ${s.order.code}`)}&body=${encodeURIComponent(text)}`, text: t('o.email') }),
        copyBtn,
        h('button', { type: 'button', class: 'link', text: t('o.another'), onclick: () => onClose?.() })),
      h('p', { class: 'panel__note', text: t('o.nopay') }));
  }

  function render() {
    if (!s.work) return;
    host.replaceChildren(s.view === 'form' ? form() : s.view === 'done' ? done() : detail());
  }
  function go(view) {
    s.view = view;
    onView?.(view);
    render();
    host.scrollTop = 0;
    host.querySelector('#panel-title')?.focus({ preventScroll: true });
  }

  return {
    show(work) {
      const first = optionsFor(work).find(o => !o.soldOut) || optionsFor(work)[0];
      Object.assign(s, { work, option: first.id, framed: false, view: 'detail', errors: {}, order: null });
      onView?.('detail');
      render();
      host.scrollTop = 0;
    },
    refresh: render,
    focus: () => host.querySelector('#panel-title')?.focus({ preventScroll: true }),
    clear() { s.work = null; host.replaceChildren(); },
    get work() { return s.work; }
  };
}

export { works };
