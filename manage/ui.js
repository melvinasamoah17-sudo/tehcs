// Small building blocks. Text always goes in as text, never as HTML, because
// names, notes and enquiries are typed by the public.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(3).filter((c) => c != null && c !== false));
  return el;
}

const NS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  el.append(...children.flat());
  return el;
}

const ICONS = {
  home: 'M3 11l9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6',
  bookings: 'M8 3v4M16 3v4M4 5h16v16H4zM4 10h16M9 15l2 2 4-4',
  schedule: 'M8 3v4M16 3v4M4 5h16v16H4zM4 10h16M8 14h2M14 14h2M8 18h2',
  messages: 'M4 4h16v12H9l-5 4z',
  enquiries: 'M3 5h18v14H3zM3 6l9 7 9-7',
  quotes: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  customers: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.500-6 8-6s8 2 8 6',
  payments: 'M3 6h18v12H3zM3 10h18M7 15h4',
  services: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM16.500 13.500v6M13.500 16.500h6',
  staff: 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM2 20c0-3.500 3-5.500 7-5.500s7 2 7 5.500M16 4.500a3.500 3.500 0 010 6M18.500 14.800c2.200.8 3.500 2.500 3.500 5.200',
  store: 'M4 9h16l-1 12H5zM8 9V7a4 4 0 018 0v2',
  fashion: 'M12 9V7.500a2 2 0 10-2-2M12 9l9 7.500c.6.6.3 1.500-.5 1.500h-17c-.8 0-1.100-.9-.5-1.500z',
  market: 'M3 10h18l-2 11H5zM8 10l3-7M16 10l-3-7M9 14v3M15 14v3',
  stays: 'M4 21V5l8-3v19M12 8l8 3v10M2 21h20M7 8h2M7 12h2M7 16h2M15 14h2M15 17h2',
  announcements: 'M4 10v4h3l7 5V5l-7 5zM18 9a4 4 0 010 6',
  reviews: 'M12 3l2.700 5.800 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.8z',
  signins: 'M14 4h6v16h-6M4 12h11M11 8l4 4-4 4',
  bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5',
  menu: 'M4 6h16M4 12h16M4 18h16',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  logout: 'M10 4H4v16h6M20 12H9M16 8l4 4-4 4',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  download: 'M12 4v11M7 11l5 5 5-5M4 20h16',
  phone: 'M5 4h4l2 5-2.500 1.500a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2C10 21 3 14 3 6a2 2 0 012-2z',
};
export const icon = (name) => s('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' }, s('path', { d: ICONS[name] }));

export const button = (label, onclick, { kind = '', ic, ...rest } = {}) =>
  h('button', { type: 'button', class: `btn ${kind}`, onclick, ...rest }, ic && icon(ic), label);

export const empty = (text) => h('p', { class: 'empty' }, text);

export function badge(text, tone = '') {
  return h('span', { class: `badge ${tone}` }, text);
}

export function avatar(name) {
  return h('span', { class: 'avatar', 'aria-hidden': 'true' }, (name || '?').trim().charAt(0).toUpperCase() || '?');
}

let toasts;
export function toast(text, tone = '') {
  toasts ??= document.body.appendChild(h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite', popover: 'manual' }));
  // Re-opened each time so it sits above any open dialog.
  if (toasts.matches(':popover-open')) toasts.hidePopover();
  toasts.showPopover();
  const el = h('div', { class: `toast ${tone}` }, text);
  toasts.append(el);
  while (toasts.children.length > 3) toasts.firstChild.remove();
  setTimeout(() => { el.remove(); if (!toasts.children.length && toasts.matches(':popover-open')) toasts.hidePopover(); }, 5000);
}

/** Opens a dialog. `build(close)` returns its content. */
export function dialog(title, build, { side = false } = {}) {
  const el = h('dialog', { class: side ? 'side' : '', 'aria-label': title });
  const close = () => el.close();
  el.append(
    h('header', {}, h('h2', {}, title),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', onclick: close }, icon('close'))),
    h('div', { class: 'dialog-body' }, build(close)));
  el.addEventListener('close', () => el.remove());
  document.body.append(el);
  el.showModal();
  return close;
}

export function confirmBox(title, text, action, danger = true) {
  return new Promise((done) => {
    let answer = false;
    const el = h('dialog', { class: 'confirm', 'aria-label': title },
      h('h2', {}, title), h('p', {}, text),
      h('div', { class: 'actions' },
        button('Cancel', () => el.close()),
        button(action, () => { answer = true; el.close(); }, { kind: danger ? 'danger' : 'primary' })));
    el.addEventListener('close', () => { el.remove(); done(answer); });
    document.body.append(el);
    el.showModal();
  });
}

/**
 * fields: [{ name, label, type, options, value, required, wide, hint, list, ... }]
 * onSave(values, form) may throw to show a message and keep the form open.
 */
export function form(fields, saveLabel, onSave) {
  const error = h('p', { class: 'form-error', role: 'alert' });
  const save = h('button', { type: 'submit', class: 'btn primary' }, saveLabel);
  const el = h('form', { class: 'form', novalidate: true }, fields.map((f) => {
    const { name, label, type = 'text', options, value = '', wide, hint, list, ...rest } = f;
    const id = `f-${name}`;
    const listId = list && `${id}-list`;
    const input = options
      ? h('select', { id, name, ...rest }, options.map((o) => {
        const [v, text, disabled] = Array.isArray(o) ? o : [o, o];
        return h('option', { value: v, disabled, selected: v === value }, text);
      }))
      : type === 'textarea' ? h('textarea', { id, name, rows: 4, value, ...rest })
        : h('input', { id, name, type, value: type === 'file' ? null : value, list: listId, ...rest });
    return h('div', { class: wide ? 'field wide' : 'field' },
      h('label', { for: id }, label, f.required ? '' : h('span', { class: 'optional' }, ' (optional)')),
      input, list && h('datalist', { id: listId }, list.map((v) => h('option', { value: v }))),
      hint && h('small', {}, hint));
  }), error, h('div', { class: 'actions' }, save));
  el.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    const bad = [...el.elements].find((i) => i.willValidate && (!i.checkValidity() || (i.required && !i.value.trim())));
    if (bad) {
      const label = el.querySelector(`label[for="${bad.id}"]`).firstChild.textContent;
      error.textContent = bad.value.trim() ? `Please check “${label}”. ${bad.validationMessage}` : `Please fill in “${label}”.`;
      bad.focus();
      return;
    }
    const values = {};
    for (const i of el.elements) {
      if (i.name) values[i.name] = i.type === 'file' ? i.files[0] : i.type === 'password' ? i.value : i.value.trim();
    }
    save.disabled = true;
    save.textContent = 'Please wait…';
    try { await onSave(values, el); } catch (err) { error.textContent = explain(err); }
    save.disabled = false;
    save.textContent = saveLabel;
  });
  return el;
}

export function explain(err) {
  if (err?.friendly) return err.message;
  console.error(err);
  const code = err?.code ?? '';
  if (code.includes('permission-denied')) return 'The database refused this. Publish the newest database rules in Firebase, then try again.';
  if (code.includes('unavailable') || code.includes('network')) return 'No connection. Check your internet and try again.';
  if (code.includes('not-found')) return 'This record no longer exists.';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'Wrong email or password.';
  if (code.includes('too-many-requests')) return 'Too many tries. Please wait a few minutes.';
  return 'Something went wrong. Please try again.';
}
export const friendly = (message) => Object.assign(new Error(message), { friendly: true });

/** cols: [label, row => content, className?]. Rows open with click or Enter. */
export function table(cols, rows, onRow, emptyText) {
  if (!rows.length) return empty(emptyText);
  return h('div', { class: 'table-wrap' }, h('table', {},
    h('thead', {}, h('tr', {}, cols.map(([label]) => h('th', { scope: 'col' }, label)))),
    h('tbody', {}, rows.map((r) => {
      const open = onRow && ((e) => { if (!e.target.closest('button, a, select')) onRow(r); });
      return h('tr', onRow ? { class: 'open', tabindex: 0, onclick: open, onkeydown: (e) => { if (e.key === 'Enter') open(e); } } : {},
        cols.map(([, cell, cls]) => h('td', { class: cls }, cell(r) || '—')));
    }))));
}

// ── Dates. Bookings store the day as dd/MM/yyyy text, as the app does. ──
export const two = (n) => String(n).padStart(2, '0');
export const dayText = (d) => `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;
export function parseDay(text) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text ?? '');
  return m ? new Date(+m[3], m[2] - 1, +m[1]) : null;
}
export const isoDay = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const when = (d) => (d instanceof Date ? d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
export const clock = (d) => (d instanceof Date ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');
export const startOfDay = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// ── Charts ──
let tip;
function showTip(e, title, rows) {
  tip ??= document.body.appendChild(h('div', { class: 'tip', role: 'presentation' }));
  tip.replaceChildren(h('strong', {}, title), ...rows.map(([v, label, cls]) =>
    h('div', {}, cls && h('i', { class: cls }), h('b', {}, String(v)), ` ${label}`)));
  tip.hidden = false;
  const box = e.target.getBoundingClientRect();
  const x = e.clientX || box.left + box.width / 2, y = e.clientY || box.top;
  tip.style.left = `${Math.min(x + 14, innerWidth - tip.offsetWidth - 8)}px`;
  tip.style.top = `${Math.max(8, y - tip.offsetHeight - 12)}px`;
}
const hideTip = () => { if (tip) tip.hidden = true; };

/** series: [{ label, cls, values }] */
export function lineChart(labels, series) {
  const W = 640, H = 230, L = 34, R = 12, T = 12, B = 28;
  const top = Math.max(4, ...series.flatMap((x) => x.values));
  const step = Math.ceil(top / 4), max = step * 4;
  const x = (i) => L + (i * (W - L - R)) / Math.max(1, labels.length - 1);
  const y = (v) => H - B - (v * (H - T - B)) / max;
  const cross = s('line', { class: 'cross', y1: T, y2: H - B, visibility: 'hidden' });
  const every = Math.ceil(labels.length / 7);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': series.map((q) => `${q.label}: ${q.values.reduce((a, b) => a + b, 0)}`).join(', ') },
    [0, 1, 2, 3, 4].map((i) => [
      s('line', { class: 'gridline', x1: L, x2: W - R, y1: y(i * step), y2: y(i * step) }),
      s('text', { x: L - 8, y: y(i * step) + 4, 'text-anchor': 'end' }, String(i * step))]).flat(),
    labels.map((t, i) => (i % every ? '' : s('text', { x: x(i), y: H - 8, 'text-anchor': i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle' }, t))),
    cross,
    series.map((q) => s('polyline', { class: `line ${q.cls}`, points: q.values.map((v, i) => `${x(i)},${y(v)}`).join(' ') })));
  const w = (W - L - R) / Math.max(1, labels.length - 1);
  labels.forEach((t, i) => {
    const show = (e) => {
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i));
      cross.setAttribute('visibility', 'visible');
      showTip(e, t, series.map((q) => [q.values[i], q.label, q.cls]));
    };
    svg.append(s('rect', { class: 'hit', x: x(i) - w / 2, y: 0, width: w, height: H, onpointermove: show, onpointerdown: show }));
  });
  svg.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); hideTip(); });
  return h('div', {}, legend(series), svg);
}

const legend = (series) => h('div', { class: 'legend' }, series.map((q) => h('span', {}, h('i', { class: q.cls }), q.label)));

/** parts: [{ label, cls, value }] */
export function donut(parts, centre) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  const r = 56, around = 2 * Math.PI * r;
  let at = 0;
  const shown = parts.filter((p) => p.value);
  const gap = shown.length > 1 ? 3 : 0;
  const svg = s('svg', { viewBox: '0 0 150 150', class: 'donut', role: 'img', 'aria-label': `${total} ${centre}` },
    s('circle', { class: 'ring', cx: 75, cy: 75, r }),
    shown.map((p) => {
      const len = (p.value / total) * around;
      const arc = s('circle', {
        class: `arc ${p.cls}`, cx: 75, cy: 75, r, transform: 'rotate(-90 75 75)',
        'stroke-dasharray': `${Math.max(1, len - gap)} ${around}`, 'stroke-dashoffset': -at,
        onpointermove: (e) => showTip(e, p.label, [[p.value, `(${Math.round((p.value / total) * 100)}%)`]]), onpointerleave: hideTip,
      });
      at += len;
      return arc;
    }),
    s('text', { x: 75, y: 76, class: 'big', 'text-anchor': 'middle' }, String(total)),
    s('text', { x: 75, y: 92, 'text-anchor': 'middle' }, centre));
  return h('div', { class: 'donut-row' }, svg, h('ul', {}, parts.map((p) =>
    h('li', {}, h('i', { class: p.cls }), p.label, h('b', {}, String(p.value))))));
}

export function bars(rows) {
  const max = Math.max(1, ...rows.map(([, v]) => v));
  return h('div', { class: 'bars' }, rows.map(([label, v]) => {
    const fill = h('i', { class: 's1' });
    fill.style.width = `${(v / max) * 100}%`;
    return h('div', {}, h('span', {}, label), h('span', { class: 'track' }, fill), h('b', {}, String(v)));
  }));
}

/** Saves a list as a file for Excel. cols: [title, row => value] */
export function saveCsv(name, cols, list) {
  const cell = (v) => {
    let t = v instanceof Date ? `${dayText(v)} ${clock(v)}` : String(v ?? '');
    // Stops Excel running typed text such as "=..." as a formula.
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return `"${t.replace(/"/g, '""')}"`;
  };
  const text = [cols.map(([t]) => cell(t)), ...list.map((x) => cols.map(([, get]) => cell(get(x))))].map((r) => r.join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv' }));
  h('a', { href: url, download: `${name}-${isoDay(new Date())}.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
