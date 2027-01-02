import {
  h, icon, button, empty, badge, avatar, toast, dialog, confirmBox, form, explain, friendly, table,
  two, dayText, parseDay, isoDay, saveCsv, when, clock, startOfDay, addDays, lineChart, donut, bars,
} from './ui.js';
import { store } from './store.js';
import { fashionPage } from './fashion.js';
import { staysPage } from './stays.js';
import { marketPage, marketNeedsYou } from './market.js';
import { needsYou } from './stay_bookings.js';
import { isDue } from './stay_money.js';
import { paymentsPage, recordForm, parsePrice, isPaid, payText, fromStore } from './payments.js';

const ADMIN = 'twitchempireinfo@gmail.com'; // also enforced by the database rules
const IDLE_MINUTES = 30;
const CATEGORIES = ['Cleaning', 'Laundry', 'Delivery', 'Beauty Care', 'Home Care', 'Medical', 'Non-Medical', 'Construction'];
const ROLES = ['Carer', 'Cleaner', 'Cook / Chef', 'Driver', 'Rider', 'Nurse', 'Plumber', 'Electrician', 'Builder', 'Other'];
const STATUS = {
  pending: ['Pending', 's2'], active: ['Active', 's1'], complete: ['Complete', 's3'], cancelled: ['Cancelled', 's0'],
};
const statusName = (v) => STATUS[v]?.[0] ?? (v || 'Pending');
const statusBadge = (v) => badge(statusName(v), v || 'pending');

let api, me, root, main, nav, stopPage = () => {}, stops = [], idle, idleAt;

// ── Live data shared by all pages ──
const FEEDS = {
  bookings: { order: 'createdAt' },
  clients: {},
  staff: {},
  categories: { order: 'createdAt' }, // services the admin added
  chats: { order: 'createdAt', max: 200 },
  quote_requests: { order: 'createdAt', max: 300 },
  enquiries: { order: 'createdAt', max: 300 },
  notifications: { order: 'createdAt', max: 50 },
  fashion_orders: { order: 'createdAt', max: 300 },
  fashion_vendors: {},
  market_orders: { order: 'createdAt', max: 500 },
  stay_owners: {},
  stay_properties: { order: 'createdAt' },
  stay_bookings: { order: 'createdAt', max: 500 },
  stay_payouts: {},
  stay_complaints: { order: 'createdAt', max: 300 },
  payments: { order: 'createdAt', max: 500 },
};
let S = {};
let redraw = () => {};
const rows = (feed) => S[feed]?.rows ?? [];

const NEWS = {
  bookings: (r) => r.createdBy !== 'admin' && `New booking: ${r.service || 'service'} for ${r.clientName || 'a customer'}`,
  chats: (r) => r.from === 'client' && `New message from ${r.name || 'a customer'}`,
  quote_requests: (r) => `New quote request from ${r.clientName || 'a customer'}`,
  fashion_orders: (r) => `New ${fromStore(r) ? 'store' : 'fashion'} order from ${r.customerName || 'a customer'}`,
  fashion_vendors: (r) => r.status === 'pending' && `${r.shopName} asks to sell in the fashion shop`,
  market_orders: (r) => `New ${r.kind === 'express' ? 'EXPRESS ' : ''}market order from ${r.customerName || 'a customer'}`,
  stay_owners: (r) => r.status === 'pending' && `${r.name} asks to list a property on TEHCS Stays`,
  stay_bookings: (r) => `New stay request from ${r.guestName || 'a guest'}`,
  stay_complaints: (r) => `${r.guestName || 'A guest'} has a problem at ${r.title}`,
  stay_properties: (r) => r.status === 'pending' && `New place to check: ${r.title}`,
  payments: (r) => r.provider === 'manual' ? '' : r.status === 'paid' && `Payment from ${r.customer || 'a customer'}`,
  enquiries: (r) => `New website enquiry from ${r.from_name || 'someone'}`,
  notifications: (r) => r.title && `${r.title}: ${r.body ?? ''}`,
};

function openFeeds() {
  const began = Date.now();
  for (const [name, opts] of Object.entries(FEEDS)) {
    S[name] = {};
    stops.push(api.watch(name, opts, (list) => {
      const seen = S[name].seen;
      if (seen && NEWS[name]) {
        for (const r of list) {
          // Deleting a row can pull an older one into a limited list: not news.
          const text = !seen.has(r.id) && r.createdAt > began && NEWS[name](r);
          if (text) toast(text, 'news');
        }
      }
      S[name] = { rows: list, seen: new Set([...(seen ?? []), ...list.map((r) => r.id)]) };
      refresh();
    }, (error) => { S[name] = { error: explain(error) }; refresh(); }));
  }
}

let queued = false;
function refresh() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; badges(); redraw(); });
}

/** Shows loading or the problem instead of a misleading "nothing here". */
function ready(...feeds) {
  for (const f of feeds) {
    if (S[f]?.error) return h('p', { class: 'problem', role: 'alert' }, S[f].error);
    if (!S[f]?.rows) return h('p', { class: 'empty' }, 'Loading…');
  }
  return null;
}

/** Runs a change and reports the result. Returns whether it worked. */
async function act(job, done) {
  const slow = setTimeout(() => toast('Still waiting for the internet. Keep this page open.', 'bad'), 10000);
  try { await job(); if (done) toast(done, 'good'); return true; } catch (e) { toast(explain(e), 'bad'); return false; } finally { clearTimeout(slow); }
}

const tidyEmail = (v) => (v ?? '').trim().toLowerCase();
const mail = (to, subject = '') => `mailto:${encodeURIComponent(to)}${subject && `?subject=${encodeURIComponent(subject)}`}`;
/** `text` fills in the message; `uk` says which country a local number is in. */
const contact = (email, phone, subject, text = '', uk = null) => {
  let digits = (phone ?? '').replace(/\D/g, '').replace(/^00/, '');
  if (uk != null) digits = digits.replace(/^0/, uk ? '44' : '233');
  const body = encodeURIComponent(text);
  return h('div', { class: 'contact' },
    email && h('a', { class: 'btn', href: mail(email, subject) + (text && `&body=${body}`) }, icon('enquiries'), 'Email'),
    digits && h('a', { class: 'btn', href: `tel:${phone.replace(/[^\d+]/g, '')}` }, icon('phone'), 'Call'),
    digits && text && h('a', { class: 'btn', href: `sms:${phone.replace(/[^\d+]/g, '')}?body=${body}` }, icon('messages'), 'Text'),
    digits.length > 9 && !digits.startsWith('0') && h('a', { class: 'btn', href: `https://wa.me/${digits}${text && `?text=${body}`}`, target: '_blank', rel: 'noopener' }, icon('messages'), 'WhatsApp'));
};
const facts = (list) => h('dl', {}, list.filter(([, v]) => v).map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
/** Links to the places a customer pinned on the map in the app. */
const mapLinks = (d) => {
  const link = (label, lat, lng) => Number.isFinite(lat) && Number.isFinite(lng)
    && h('a', { class: 'btn', target: '_blank', rel: 'noopener', href: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` }, label);
  const to = link('Drop-off map', d.toLat, d.toLng);
  const links = [link(to ? 'Pickup map' : 'Open map', d.lat, d.lng), to].filter(Boolean);
  return links.length ? h('div', { class: 'actions start' }, links) : null;
};
const listPhotos = (d) => {
  const urls = (Array.isArray(d.photoUrls) ? d.photoUrls : []).filter(safeUrl);
  return urls.length ? h('div', { class: 'field' }, h('span', { class: 'label' }, 'Photos of the list'), h('div', { class: 'photos' }, urls.map(photo))) : null;
};
const has = (q, ...values) => values.join(' ').toLowerCase().includes(q.trim().toLowerCase());
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A page heading, a row of controls that keeps its focus, and a live body. */
function page(title, sub, controls, draw, action) {
  const body = h('div', { class: 'body' });
  main.replaceChildren(
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, title), h('p', {}, sub)), action),
    controls.length ? h('div', { class: 'controls' }, controls) : '', body);
  redraw = () => body.replaceChildren(...[draw()].flat().filter(Boolean));
  redraw();
}
const searchBox = (label, oninput) => h('label', { class: 'search' }, icon('search'),
  h('input', { type: 'search', placeholder: label, 'aria-label': label, oninput: (e) => oninput(e.target.value) }));
const pick = (label, options, onchange, value = '') => h('select', { 'aria-label': label, onchange: (e) => onchange(e.target.value) },
  options.map(([v, t]) => h('option', { value: v, selected: v === value }, t)));

/** Extra live list used by one page only. */
function pageFeed(path, opts) {
  const key = `page:${path}`;
  S[key] = {};
  const stop = api.watch(path, opts, (list) => { S[key] = { rows: list }; refresh(); },
    (e) => { S[key] = { error: explain(e) }; refresh(); });
  const before = stopPage;
  stopPage = () => { before(); stop(); };
  return key;
}

// ── Dashboard ──
let days = 30;
function dashboard() {
  const reviews = pageFeed('reviews', { order: 'updatedAt', max: 200 });
  const controls = [h('div', { class: 'segments', role: 'group', 'aria-label': 'Period' }, [7, 30, 90].map((d) =>
    h('button', { type: 'button', 'aria-pressed': String(d === days), onclick: (e) => {
      days = d;
      e.target.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.target)));
      redraw();
    } }, `Last ${d} days`)))];
  page('Dashboard', 'How the business is doing right now', controls, () => {
    const from = addDays(startOfDay(), 1 - days), before = addDays(from, -days);
    const all = rows('bookings');
    const now = all.filter((b) => b.createdAt >= from);
    const then = all.filter((b) => b.createdAt >= before && b.createdAt < from).length;
    const diff = now.length - then;
    const today = all.filter((b) => b.date === dayText(new Date()) && b.status !== 'cancelled').length;
    const pending = all.filter((b) => (b.status || 'pending') === 'pending');
    const duty = rows('staff').filter((x) => x.clockedIn);
    const waiting = conversations().filter((c) => c.from === 'client').length;
    const value = (feed, v) => (S[feed]?.error ? '!' : S[feed]?.rows ? String(v) : '…');
    const stat = (ic, tone, label, v, note, to) => h('a', { class: 'card stat', href: `#${to}` },
      h('span', { class: `chip ${tone}` }, icon(ic)), h('span', {}, h('small', {}, label), h('strong', {}, v), h('small', {}, note)));

    // Points: one per day, or per week for 90 days.
    const per = days === 90 ? 7 : 1, points = Math.ceil(days / per);
    const first = addDays(startOfDay(), 1 - points * per);
    const labels = Array.from({ length: points }, (_, i) => addDays(first, i * per).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
    const series = (field) => {
      const out = Array(points).fill(0);
      for (const b of all) {
        if (!(b[field] instanceof Date)) continue;
        const i = Math.floor(Math.round((startOfDay(b[field]) - first) / 864e5) / per);
        if (i >= 0 && i < points) out[i]++;
      }
      return out;
    };
    const byCategory = [...CATEGORIES, 'Other'].map((c) => [c, now.filter((b) => (CATEGORIES.includes(b.category) ? b.category : 'Other') === c).length])
      .filter(([c, n]) => c !== 'Other' || n);
    const card = (title, content, to, cls = '') => h('section', { class: `card ${cls}` },
      h('header', {}, h('h2', {}, title), to && h('a', { href: `#${to}` }, 'View all')), content);
    const rs = S[reviews].rows ?? [];
    const quotes = rows('quote_requests').filter((q) => q.status === 'pending');
    const hour = new Date().getHours();

    return [
      h('section', { class: 'hero' }, h('div', {},
        h('p', {}, new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })),
        h('h2', {}, `Good ${hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}`),
        h('p', {}, ready('bookings') ? 'Loading today’s work…' : `${count(today, 'booking')} for today and ${pending.length} waiting for a decision.`)),
      h('div', { class: 'hero-actions' }, button('New booking', () => bookingForm(), { ic: 'plus' }), button('Add staff', () => staffForm(), { ic: 'staff' }), button('Announcement', announcementForm, { ic: 'announcements' }))),
      h('div', { class: 'stats' },
        stat('bookings', 't1', 'New bookings', value('bookings', now.length), diff === 0 ? 'Same as the period before' : `${Math.abs(diff)} ${diff > 0 ? 'more' : 'fewer'} than before`, 'bookings'),
        stat('schedule', 't2', 'Waiting', value('bookings', pending.length), 'Pending bookings', 'bookings/pending'),
        stat('messages', 't3', 'Need a reply', value('chats', waiting), 'Customer chats', 'messages'),
        stat('staff', 't4', 'On duty', value('staff', duty.length), `of ${count(rows('staff').length, 'staff member')}`, 'staff'),
        stat('customers', 't5', 'Customers', value('clients', rows('clients').length), `${rows('clients').filter((c) => c.createdAt >= from).length} new`, 'customers')),
      ready('bookings') ?? h('div', { class: 'grid' },
        card(per === 7 ? 'Bookings per week' : 'Bookings per day', lineChart(labels, [
          { label: 'New', cls: 's1', values: series('createdAt') },
          { label: 'Completed', cls: 's3', values: series('completedAt') }]), null, 'wide'),
        card('Bookings by status', now.length ? donut(Object.entries(STATUS).map(([k, [label, cls]]) => ({ label, cls, value: now.filter((b) => (b.status || 'pending') === k).length })), 'bookings') : empty('No bookings in this period.')),
        card('Latest bookings', bookingTable(all.slice(0, 6), true), 'bookings', 'wide'),
        card('Bookings by service', bars(byCategory)),
        card('On duty now', ready('staff') ?? (duty.length ? h('ul', { class: 'people' }, duty.map((x) => h('li', {}, avatar(x.name), h('span', {}, h('b', {}, x.name), h('small', {}, x.staffRole || 'Staff')), h('small', {}, x.onBreak ? 'On a break' : x.clockInTime ? `Since ${clock(x.clockInTime)}` : '')))) : empty('Nobody is clocked in.')), 'staff'),
        card('Quote requests', ready('quote_requests') ?? (quotes.length ? h('ul', { class: 'people' }, quotes.slice(0, 4).map((q) => h('li', {}, avatar(q.clientName), h('span', {}, h('b', {}, q.clientName || 'Customer'), h('small', { class: 'clip' }, q.description))))) : empty('No quotes waiting.')), 'quotes'),
        card('Reviews', ready(reviews) ?? (rs.length ? [h('p', { class: 'rating' }, h('strong', {}, (rs.reduce((a, r) => a + (r.rating || 0), 0) / rs.length).toFixed(1)), ` out of 5 from ${count(rs.length, 'review')}`), h('p', { class: 'clip' }, rs[0].comment ? `“${rs[0].comment}”` : '')] : empty('No reviews yet.')), 'reviews')),
    ];
  });
}

// ── Bookings ──
const bookingTable = (list, short) => table([
  ['Customer', (b) => h('span', { class: 'who' }, avatar(b.clientName), h('span', {}, h('b', {}, b.clientName || 'Customer'), h('small', {}, b.phone || b.clientEmail)))],
  ['Service', (b) => h('span', {}, b.service, h('small', {}, b.category))],
  ['When', (b) => h('span', {}, b.date, h('small', {}, b.time)), 'nowrap'],
  ...(short ? [] : [['Staff', (b) => b.assignedStaffName || h('span', { class: 'muted' }, 'Not assigned')]]),
  ['Status', (b) => statusBadge(b.status)],
], list, bookingPanel, 'No bookings here.');

function bookings(startStatus = '') {
  let q = '', status = STATUS[startStatus] ? startStatus : '', cat = '', shown = 50;
  const change = (fn) => (v) => { fn(v); shown = 50; redraw(); };
  const list = () => rows('bookings').filter((b) => (!status || (b.status || 'pending') === status) && (!cat || b.category === cat)
    && has(q, b.clientName, b.clientEmail, b.phone, b.service, b.address, b.date, b.assignedStaffName));
  page('Bookings', 'Every booking from the app, plus any you add here', [
    searchBox('Search name, phone, service or date', change((v) => { q = v; })),
    pick('Status', [['', 'Any status'], ...Object.entries(STATUS).map(([k, [t]]) => [k, t])], change((v) => { status = v; }), status),
    pick('Category', [['', 'All categories'], ...CATEGORIES.map((c) => [c, c])], change((v) => { cat = v; })),
    button('Download for Excel', () => exportCsv(list()), { ic: 'download' }),
  ], () => ready('bookings') ?? (() => {
    const all = list();
    return [h('p', { class: 'muted' }, count(all.length, 'booking')), h('div', { class: 'card flush' }, bookingTable(all.slice(0, shown))),
      all.length > shown && button('Show more', () => { shown += 50; redraw(); })];
  })(), button('New booking', () => bookingForm(), { kind: 'primary', ic: 'plus' }));
}

function exportCsv(list) {
  if (!list.length) { toast('There are no bookings to download.'); return; }
  const cols = [['Booking ID', 'id'], ['Service', 'service'], ['Category', 'category'], ['Customer', 'clientName'], ['Email', 'clientEmail'], ['Phone', 'phone'], ['Date', 'date'], ['Time', 'time'], ['Address', 'address'], ['Notes', 'notes'], ['Agreed price', 'agreedPrice'], ['Payment', 'payState'], ['Status', 'status'], ['Staff', 'assignedStaffName'], ['Booked on', 'createdAt']];
  saveCsv('tehcs-bookings', cols.map(([t, k]) => [t, (b) => (k === 'payState' ? payText(b[k]) : b[k])]), list);
}

/** Only staff who have opened the app have an account to receive jobs. */
const staffOptions = (current) => [['', 'Not assigned'], ...rows('staff').map((x) => (x.uid
  ? [x.uid, `${x.name}${x.category ? ` (${x.category})` : ''}`]
  : [`none-${x.id}`, `${x.name} (has not signed in to the app yet)`, true])),
...(current && !rows('staff').some((x) => x.uid === current.assignedStaffId) && current.assignedStaffId ? [[current.assignedStaffId, current.assignedStaffName || 'Former staff member']] : [])];

const assignment = (uid) => {
  const x = rows('staff').find((y) => y.uid === uid);
  return x && { assignedStaffId: uid, assignedStaffName: x.name ?? '', acceptedAt: api.now(), status: 'active' };
};

const CURRENCIES = [['GBP', 'Pounds (£)'], ['GHS', 'Cedis (GH₵)']];
const priceText = (amount, currency) => {
  const n = Number(amount);
  return !n ? '' : `${currency === 'GBP' ? '£' : 'GH₵ '}${Number.isInteger(n) ? n : n.toFixed(2)}`;
};
/** The price saved before, or the customer's own country. */
function currencyFor(b) {
  const country = rows('clients').find((c) => c.id === b?.uid)?.country;
  return parsePrice(b?.agreedPrice)?.currency ?? (country === 'GB' || (country !== 'GH' && /^(\+|00)?44/.test((b?.phone ?? '').replace(/\s/g, ''))) ? 'GBP' : 'GHS');
}
/** The number in a saved price; also an old '80' without a currency. */
const amountOf = (text) => {
  const p = parsePrice(text) ?? parsePrice(`£${text}`);
  return p ? p.amount / 100 : '';
};

function bookingPanel(b) {
  const setStatus = async (status, close) => {
    const data = { status };
    if (status === 'complete') data.completedAt = api.now();
    // Back to pending means open again for staff to accept.
    if (status === 'pending') Object.assign(data, { assignedStaffId: api.clear(), assignedStaffName: api.clear(), acceptedAt: api.clear() });
    if (await act(() => api.write(['update', `bookings/${b.id}`, data]), `Booking marked ${statusName(status).toLowerCase()}`)) close();
  };
  dialog(b.service || 'Booking', (close) => {
    const assign = h('select', { id: 'assign', onchange: async (e) => {
      const uid = e.target.value;
      if (!uid) { setStatus('pending', close); return; }
      const data = assignment(uid);
      if (data && await act(() => api.write(['update', `bookings/${b.id}`, data]), `Assigned to ${data.assignedStaffName}`)) close();
    } }, staffOptions(b).map(([v, t, off]) => h('option', { value: v, disabled: off, selected: v === (b.assignedStaffId ?? '') }, t)));
    const customer = b.uid && rows('clients').find((c) => c.id === b.uid);
    const price = h('input', { id: 'price', type: 'number', min: 0.01, max: 1000000, step: '0.01', value: amountOf(b.agreedPrice), placeholder: 'Amount', autocomplete: 'off' });
    const currency = pick('Currency', CURRENCIES, () => {}, currencyFor(b));
    const savePrice = async (e) => {
      e.preventDefault();
      const agreedPrice = priceText(price.value, currency.value);
      if (await act(() => api.write(['update', `bookings/${b.id}`, { agreedPrice }]), agreedPrice ? 'Price saved' : 'Price removed')) close();
    };
    return [statusBadge(b.status), facts([
      ['Customer', b.clientName], ['Phone', b.phone], ['Email', b.clientEmail], ['Date', [b.date, b.time].filter(Boolean).join(', ')],
      ['Address', b.address], ['Agreed price', b.agreedPrice || 'Not agreed yet'], ['Payment', payText(b.payState) || 'Not paid yet'], ['Notes', b.notes], ['Category', b.category], ['Staff notes', b.completionNotes], ['Booked', when(b.createdAt)]]),
    mapLinks(b), listPhotos(b),
    contact(b.clientEmail, b.phone, `Your TEHCS booking: ${b.service ?? ''}`, b.agreedPrice ? `Hello ${b.clientName}, this is TEHCS. The agreed price for ${b.service} on ${b.date} is ${b.agreedPrice}. Thank you.` : '', b.agreedPrice ? b.agreedPrice.includes('£') : null),
    isPaid(b.payState) ? null : h('form', { class: 'field', onsubmit: savePrice }, h('label', { for: 'price' }, 'Agreed price'),
      h('div', { class: 'with-button' }, currency, price, h('button', { type: 'submit', class: 'btn' }, 'Save price')),
      h('small', {}, 'Agree it with the customer first. Choose the currency and type the amount. Once it is saved, open the booking again to text it to them.')),
    h('div', { class: 'field' }, h('label', { for: 'assign' }, 'Staff member'), assign, h('small', {}, 'Choosing someone makes the booking active and shows it in their jobs.')),
    h('div', { class: 'field' }, h('span', { class: 'label' }, 'Change status'), h('div', { class: 'actions start' },
      Object.entries(STATUS).filter(([k]) => k !== (b.status || 'pending')).map(([k, [t]]) => button(t, () => setStatus(k, close))))),
    h('div', { class: 'actions start' },
      button('Edit details', () => { close(); bookingForm(b); }),
      !isPaid(b.payState) && b.status !== 'cancelled' && button('Record a payment', () => { close(); recordForm(api, 'booking', b, parsePrice(b.agreedPrice)); }),
      b.uid && button('Message customer', () => { close(); openChat(b.uid, b.clientName, b.clientEmail); }),
      customer && button('Customer record', () => { close(); customerPanel(customer); }),
      button('Delete', async () => {
        if (await confirmBox('Delete this booking?', `${b.service} for ${b.clientName} on ${b.date} will be removed for good, for the customer too. Download your bookings first if you need a record.`, 'Delete')
          && await act(() => api.write(['delete', `bookings/${b.id}`]), 'Booking deleted')) close();
      }, { kind: 'danger' }))];
  }, { side: true });
}

function bookingForm(b) {
  const day = parseDay(b?.date);
  const services = [...new Set([...rows('categories').map((x) => x.name), ...rows('bookings').map((x) => x.service)].filter(Boolean))].sort();
  const customers = [...rows('clients')].sort((x, y) => (x.name ?? '').localeCompare(y.name ?? ''));
  dialog(b ? 'Edit booking' : 'New booking', (close) => {
    const el = form([
      !b && { name: 'uid', label: 'App customer', wide: true, options: [['', 'Someone without the app'], ...customers.map((c) => [c.id, `${c.name || 'No name'}${c.email ? ` (${c.email})` : ''}`])], hint: 'Choosing a customer fills in their details and shows the booking in their app.' },
      { name: 'clientName', label: 'Customer name', value: b?.clientName, required: true, maxlength: 100 },
      { name: 'phone', label: 'Phone', type: 'tel', value: b?.phone, required: true, maxlength: 30 },
      { name: 'clientEmail', label: 'Email', type: 'email', value: b?.clientEmail },
      { name: 'category', label: 'Category', options: [...new Set([...CATEGORIES, b?.category].filter(Boolean))], value: b?.category || CATEGORIES[0], required: true },
      { name: 'service', label: 'Service', value: b?.service, required: true, list: services, maxlength: 100 },
      { name: 'date', label: 'Date', type: 'date', value: day ? isoDay(day) : '', required: true },
      { name: 'time', label: 'Time', value: b?.time, placeholder: 'For example 10:30 AM', maxlength: 30 },
      !b && { name: 'staff', label: 'Staff member', options: staffOptions(), hint: 'Leave unassigned to offer it to staff in this category.' },
      { name: 'address', label: 'Address', value: b?.address, required: true, wide: true, maxlength: 600, hint: 'For a delivery or journey, give both the pickup and the destination.' },
      !isPaid(b?.payState) && { name: 'currency', label: 'Currency', options: CURRENCIES, value: currencyFor(b), required: true },
      !isPaid(b?.payState) && { name: 'price', label: 'Agreed price', type: 'number', min: 0.01, max: 1000000, step: '0.01', value: amountOf(b?.agreedPrice), hint: 'Leave empty if it is not agreed yet.' },
      { name: 'notes', label: 'Notes', type: 'textarea', value: b?.notes, wide: true, maxlength: 2000 },
    ].filter(Boolean), b ? 'Save changes' : 'Add booking', async ({ uid, staff, price, currency, ...v }) => {
      // An old price in words stays, unless an amount is typed.
      if (currency && (price || amountOf(b?.agreedPrice) !== '')) v.agreedPrice = priceText(price, currency);
      const [y, m, d] = v.date.split('-');
      v.date = `${d}/${m}/${y}`;
      v.time ||= 'Flexible';
      // A pin the customer dropped no longer matches an address typed here.
      if (b && v.address !== b.address) for (const k of ['lat', 'lng', 'toLat', 'toLng']) if (k in b) v[k] = api.clear();
      if (b) await api.write(['update', `bookings/${b.id}`, v]);
      else await api.add('bookings', { ...v, uid, icon: '📋', status: 'pending', createdBy: 'admin', createdAt: api.now(), ...(staff && assignment(staff)) });
      toast(b ? 'Booking saved' : 'Booking added', 'good');
      close();
    });
    el.elements.uid?.addEventListener('change', (e) => {
      const c = customers.find((x) => x.id === e.target.value);
      if (c) for (const [k, val] of [['clientName', c.name], ['phone', c.phone], ['clientEmail', c.email], ['address', c.address]]) el.elements[k].value = val ?? '';
      if (c) el.elements.currency.value = currencyFor({ uid: c.id, phone: c.phone });
    });
    return el;
  });
}

// ── Schedule ──
function schedule() {
  const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));
  let start = monday(startOfDay());
  const move = (n) => () => { start = n ? addDays(start, n) : monday(startOfDay()); redraw(); };
  page('Schedule', 'The week’s bookings by day', [
    button('Previous', move(-7), { ic: 'back' }), button('This week', move(0)), button('Next', move(7), { ic: 'next' }),
  ], () => ready('bookings') ?? [
    h('p', { class: 'muted' }, `${start.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })} to ${addDays(start, 6).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`),
    h('div', { class: 'week' }, Array.from({ length: 7 }, (_, i) => {
      const d = addDays(start, i);
      const list = rows('bookings').filter((b) => b.status !== 'cancelled' && parseDay(b.date)?.getTime() === d.getTime()).sort((x, y) => minutes(x.time) - minutes(y.time));
      return h('section', { class: d.getTime() === startOfDay().getTime() ? 'day today' : 'day' },
        h('h2', {}, d.toLocaleDateString('en-GB', { weekday: 'short' }), h('b', {}, String(d.getDate()))),
        list.length ? list.map((b) => h('button', { type: 'button', class: `slot ${b.status || 'pending'}`, onclick: () => bookingPanel(b) },
          h('small', {}, b.time || 'Any time'), h('b', {}, b.service), h('small', {}, b.clientName), h('small', {}, b.assignedStaffName || 'Not assigned'))) : h('p', { class: 'muted' }, 'Nothing booked'));
    }))]);
}
/** "2:30 PM", "14:30" → minutes since midnight. Anything else goes last. */
function minutes(t) {
  const m = /(\d{1,2}):(\d{2})\s*([ap])?/i.exec(t ?? '');
  if (!m) return 9999;
  const hour = m[3] ? (+m[1] % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0) : +m[1];
  return hour * 60 + +m[2];
}

// ── Messages ──
/** Newest message per customer (chats arrive newest first). */
function conversations() {
  const seen = new Map();
  for (const m of rows('chats')) if (m.uid && !seen.has(m.uid)) seen.set(m.uid, m);
  return [...seen.values()];
}
let chatWith = null;
function openChat(uid, name, email) {
  chatWith = { uid, name: name || 'Customer', email: email || '' };
  if (location.hash === '#messages') route(); else location.hash = 'messages';
}

function chatLayout(open, list, thread) {
  return h('div', { class: open ? 'chat open' : 'chat' }, h('div', { class: 'chat-list card' }, list), h('div', { class: 'chat-thread card' }, thread));
}
const safeUrl = (u) => typeof u === 'string' && (/^https:\/\//.test(u) || /^data:image\/(jpeg|png|webp|gif);/.test(u));
function photo(url) {
  const open = () => dialog('Photo', () => h('img', { class: 'full', src: url, alt: 'Full size photo' }));
  return h('button', { type: 'button', class: 'photo', 'aria-label': 'Open photo', onclick: open }, h('img', { src: url, alt: '', loading: 'lazy' }));
}
function bubble(mine, m, text, by) {
  return h('div', { class: mine ? 'bubble mine' : 'bubble' },
    safeUrl(m.imageUrl) && photo(m.imageUrl),
    m.audioUrl?.startsWith('https://') ? h('audio', { controls: true, preload: 'none', src: m.audioUrl }) : h('p', {}, text),
    h('small', {}, [by, when(m.createdAt ?? m.timestamp)].filter(Boolean).join(' · ')));
}
/** Thread that stays scrolled to the newest message, and a reply box. */
function threadView(title, sub, key, draw, send, back) {
  const list = h('div', { class: 'bubbles', 'aria-live': 'polite' });
  const box = h('textarea', { rows: 2, maxlength: 2000, placeholder: 'Write a reply', 'aria-label': 'Write a reply' });
  const submit = async (e) => {
    e.preventDefault();
    const text = box.value.trim();
    if (!text) return;
    box.value = '';
    if (!await act(() => send(text)) && !box.value) box.value = text; // never lose what was typed
  };
  const reply = h('form', { onsubmit: submit }, box, h('button', { class: 'btn primary' }, 'Send'));
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); reply.requestSubmit(); } });
  let last;
  return {
    el: [h('header', {}, h('button', { type: 'button', class: 'icon-btn chat-back', 'aria-label': 'Back to list', onclick: back }, icon('back')),
      avatar(title), h('div', {}, h('h2', {}, title), h('small', {}, sub))), list, reply],
    draw() {
      const msgs = S[key].rows;
      if (msgs === last && msgs) return; // nothing new: leave playing voice notes alone
      last = msgs;
      const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
      list.replaceChildren(...[ready(key) ?? (msgs.length ? [...msgs].reverse().map(draw) : empty('No messages yet.'))].flat());
      if (atEnd) list.scrollTop = list.scrollHeight;
    },
  };
}

function messages() {
  let q = '';
  const with_ = chatWith;
  const list = h('div', { class: 'threads' });
  let thread = null;
  if (with_) {
    const { uid, name, email } = with_;
    const key = pageFeed('chats', { where: ['uid', uid], order: 'createdAt', max: 100 });
    thread = threadView(name, email, key, (m) => bubble(m.from !== 'client', m, m.text, m.from === 'client' ? '' : m.repliedBy), (text) =>
      api.add('chats', { uid, name, email, text, from: 'staff', repliedBy: me.email, createdAt: api.now() }), () => { chatWith = null; route(); });
  }
  main.replaceChildren(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Messages'), h('p', {}, 'Chats with customers in the app')),
    h('a', { class: 'btn', href: '#staff-messages' }, icon('staff'), 'Staff messages')),
  chatLayout(!!with_, [searchBox('Search recent chats', (v) => { q = v; redraw(); }), list], thread ? thread.el : empty('Choose a customer to read and reply.')));
  redraw = () => {
    const found = conversations().filter((c) => has(q, c.name, c.email, c.text));
    list.replaceChildren(...[ready('chats') ?? (found.length ? found.map((c) => h('button', { type: 'button', class: 'thread', 'aria-current': c.uid === with_?.uid ? 'true' : null, onclick: () => openChat(c.uid, c.name, c.email) },
      avatar(c.name), h('span', {}, h('b', {}, c.name || 'Customer'), h('small', { class: 'clip' }, `${c.from === 'client' ? '' : 'You: '}${c.text ?? ''}`)),
      h('span', { class: 'end' }, h('small', {}, when(c.createdAt)), c.from === 'client' && badge('Reply', 'pending')))) : empty(q ? 'No chats match.' : 'No messages yet.'))].flat());
    thread?.draw();
  };
  redraw();
}

function staffMessages(uid) {
  const rooms = pageFeed('staff_chats', {});
  const list = h('div', { class: 'threads' });
  const person = rows('staff').find((x) => x.uid === uid);
  let thread = null;
  if (uid) {
    const room = `staff_chats/staff_office_${uid}`;
    const key = pageFeed(`${room}/messages`, { order: 'timestamp', max: 100 });
    thread = threadView(person?.name ?? 'Staff member', person?.email ?? '', key, (m) => bubble(m.senderRole === 'admin', m, m.text, m.senderRole === 'admin' ? 'Office' : ''), (text) =>
      api.write(['add', `${room}/messages`, { senderId: me.uid, senderName: 'TEHCS office', senderRole: 'admin', text, imageUrl: '', timestamp: api.now(), read: false }],
        ['set', room, { staffId: uid, staffName: person?.name ?? '', lastMessage: text, lastAt: api.now(), unreadAdmin: 0 }]), () => { location.hash = 'staff-messages'; });
  }
  main.replaceChildren(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Staff messages'), h('p', {}, 'Messages staff send to the office')),
    h('a', { class: 'btn', href: '#messages' }, icon('messages'), 'Customer messages')),
  chatLayout(!!uid, list, thread ? thread.el : empty('Choose a staff member to read and reply.')));
  redraw = () => {
    const chats = new Map((S[rooms].rows ?? []).map((r) => [r.staffId, r]));
    const people = rows('staff').filter((x) => x.uid).sort((a, b) => (chats.get(b.uid)?.lastAt ?? 0) - (chats.get(a.uid)?.lastAt ?? 0));
    const open = uid && chats.get(uid);
    if (open?.unreadAdmin) api.write(['set', `staff_chats/staff_office_${uid}`, { unreadAdmin: 0 }]).catch(() => {});
    list.replaceChildren(...[ready('staff', rooms) ?? (people.length ? people.map((x) => h('a', { class: 'thread', href: `#staff-messages/${x.uid}`, 'aria-current': x.uid === uid ? 'true' : null },
      avatar(x.name), h('span', {}, h('b', {}, x.name), h('small', { class: 'clip' }, chats.get(x.uid)?.lastMessage ?? 'No messages yet')),
      chats.get(x.uid)?.unreadAdmin > 0 && badge(`${chats.get(x.uid).unreadAdmin} new`, 'pending'))) : empty('No staff have signed in to the app yet.'))].flat());
    thread?.draw();
  };
  redraw();
}

// ── Website enquiries ──
function enquiries() {
  let q = '', status = '';
  page('Enquiries', 'Sent from the contact form on tehcs.com', [
    searchBox('Search enquiries', (v) => { q = v; redraw(); }),
    pick('Status', [['', 'Any status'], ['new', 'New'], ['read', 'Read'], ['replied', 'Replied']], (v) => { status = v; redraw(); }),
  ], () => ready('enquiries') ?? h('div', { class: 'card flush' }, table([
    ['From', (e) => h('span', { class: 'who' }, avatar(e.from_name), h('span', {}, h('b', {}, e.from_name), h('small', {}, e.from_email)))],
    ['Service', (e) => e.service], ['Message', (e) => h('span', { class: 'clip' }, e.message)],
    ['Sent', (e) => when(e.createdAt), 'nowrap'], ['Status', (e) => badge({ read: 'Read', replied: 'Replied' }[e.status] ?? 'New', { read: 'active', replied: 'complete' }[e.status] ?? 'pending')],
  ], rows('enquiries').filter((e) => (!status || (e.status || 'new') === status) && has(q, e.from_name, e.from_email, e.phone, e.service, e.message)), enquiryPanel, 'No enquiries here.')));
}
function enquiryPanel(e) {
  if (!e.status || e.status === 'new') api.write(['update', `enquiries/${e.id}`, { status: 'read' }]).catch(() => {});
  dialog('Website enquiry', (close) => [facts([['Name', e.from_name], ['Email', e.from_email], ['Phone', e.phone], ['Country', e.country], ['Service', e.service], ['Sent', when(e.createdAt)], ['Message', e.message]]),
    contact(e.from_email, e.phone, 'Your TEHCS enquiry'),
    h('div', { class: 'actions start' },
      button('Mark as replied', async () => { if (await act(() => api.write(['update', `enquiries/${e.id}`, { status: 'replied' }]), 'Marked as replied')) close(); }, { kind: 'primary' }),
      button('Delete', async () => {
        if (await confirmBox('Delete this enquiry?', `The enquiry from ${e.from_name} will be removed for good.`, 'Delete') && await act(() => api.write(['delete', `enquiries/${e.id}`]), 'Enquiry deleted')) close();
      }, { kind: 'danger' }))], { side: true });
}

// ── Quotes ──
function quotes() {
  let show = 'pending';
  page('Quote requests', 'Construction quotes customers asked for in the app', [
    pick('Status', [['pending', 'Waiting'], ['reviewed', 'Reviewed'], ['', 'All']], (v) => { show = v; redraw(); }, show),
  ], () => ready('quote_requests') ?? (() => {
    const list = rows('quote_requests').filter((q) => !show || q.status === show);
    if (!list.length) return empty('No quote requests here.');
    return h('div', { class: 'cards' }, list.map((q) => h('section', { class: 'card' },
      h('header', {}, h('h2', {}, q.clientName || 'Customer'), badge(q.status === 'reviewed' ? 'Reviewed' : 'Waiting', q.status === 'reviewed' ? 'complete' : 'pending')),
      h('p', { class: 'text' }, q.description),
      facts([['Budget', q.budget], ['Address', q.address], ['Phone', q.clientPhone], ['Email', q.clientEmail], ['Sent', when(q.createdAt)]]),
      mapLinks(q),
      h('div', { class: 'photos' }, (q.photoUrls ?? []).filter(safeUrl).map(photo)),
      h('div', { class: 'actions start' },
        q.status !== 'reviewed' && button('Mark reviewed', () => act(() => api.write(['update', `quote_requests/${q.id}`, { status: 'reviewed' }]), 'Marked as reviewed'), { kind: 'primary' }),
        q.uid && button('Message', () => openChat(q.uid, q.clientName, q.clientEmail)),
        q.clientEmail && h('a', { class: 'btn', href: mail(q.clientEmail, 'Your TEHCS quote') }, 'Email')))));
  })());
}

// ── Customers ──
function customers() {
  let q = '', shown = 50;
  page('Customers', 'Everyone with a customer account in the app', [searchBox('Search name, email, phone or address', (v) => { q = v; shown = 50; redraw(); })],
    () => ready('clients', 'bookings') ?? (() => {
      const number = new Map();
      for (const b of rows('bookings')) number.set(b.uid, (number.get(b.uid) ?? 0) + 1);
      const list = rows('clients').filter((c) => has(q, c.name, c.email, c.phone, c.address)).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
      return [h('p', { class: 'muted' }, count(list.length, 'customer')), h('div', { class: 'card flush' }, table([
        ['Customer', (c) => h('span', { class: 'who' }, avatar(c.name), h('span', {}, h('b', {}, c.name || 'No name'), h('small', {}, c.email)))],
        ['Phone', (c) => c.phone, 'nowrap'], ['Country', (c) => ({ GH: 'Ghana', GB: 'UK' }[c.country] ?? c.country)],
        ['Bookings', (c) => String(number.get(c.id) ?? 0)], ['Joined', (c) => (c.createdAt instanceof Date ? dayText(c.createdAt) : ''), 'nowrap'],
      ], list.slice(0, shown), customerPanel, 'No customers here.')), list.length > shown && button('Show more', () => { shown += 50; redraw(); })];
    })());
}
function customerPanel(c) {
  const theirs = rows('bookings').filter((b) => b.uid === c.id);
  dialog(c.name || 'Customer', (close) => [
    facts([['Email', c.email], ['Phone', c.phone], ['Address', c.address], ['Date of birth', c.dob], ['Emergency contact', c.emergencyContact], ['Preferred time', c.preferredTime]]),
    c.medicalNotes && h('details', {}, h('summary', {}, 'Medical notes (private)'), h('p', { class: 'text' }, c.medicalNotes)),
    contact(c.email, c.phone), h('div', { class: 'actions start' }, button('Message in app', () => { close(); openChat(c.id, c.name, c.email); }, { kind: 'primary' })),
    h('h3', {}, 'Bookings'), theirs.length ? h('ul', { class: 'people' }, theirs.map((b) => h('li', {}, h('span', {}, h('b', {}, b.service), h('small', {}, b.date)), statusBadge(b.status)))) : empty('No bookings yet.')], { side: true });
}

// ── Staff ──
function staff(tab = 'team') {
  const tabs = [['team', 'Team'], ['hours', 'Hours worked'], ['leave', 'Time off']];
  const links = [h('nav', { class: 'segments', 'aria-label': 'Staff pages' }, tabs.map(([k, t]) => h('a', { href: `#staff/${k}`, 'aria-current': k === tab ? 'page' : null }, t)))];
  const add = button('Add staff', () => staffForm(), { kind: 'primary', ic: 'plus' });
  if (tab === 'hours') {
    const key = pageFeed('attendance', { order: 'clockOut', max: 200 });
    page('Staff', 'The last 200 finished shifts', links, () => ready(key) ?? h('div', { class: 'card flush' }, table([
      ['Name', (a) => h('b', {}, a.name)], ['Date', (a) => a.date, 'nowrap'], ['In', (a) => clock(a.clockIn)], ['Out', (a) => clock(a.clockOut)],
      ['Breaks', (a) => (a.breakMinutes ? `${a.breakMinutes} min` : '')], ['Worked', (a) => { const m = a.minutes ?? a.duration ?? 0; return `${Math.floor(m / 60)}h ${two(m % 60)}m`; }],
    ], S[key].rows, null, 'No finished shifts yet.')), add);
  } else if (tab === 'leave') {
    const key = pageFeed('leave_requests', { order: 'createdAt', max: 200 });
    const decide = (r, status) => act(() => api.write(['update', `leave_requests/${r.id}`, { status }]), `Time off ${status}`);
    page('Staff', 'Time off that staff asked for in the app', links, () => ready(key, 'staff') ?? h('div', { class: 'card flush' }, table([
      ['Name', (r) => h('b', {}, rows('staff').find((x) => x.uid === r.uid)?.name ?? 'Former staff member')], ['Day', (r) => r.date, 'nowrap'], ['Reason', (r) => r.reason],
      ['Status', (r) => badge({ approved: 'Approved', declined: 'Declined' }[r.status] ?? 'Waiting', { approved: 'complete', declined: 'cancelled' }[r.status] ?? 'pending')],
      ['Decision', (r) => h('span', { class: 'actions start' }, r.status !== 'approved' && button('Approve', () => decide(r, 'approved')), r.status !== 'declined' && button('Decline', () => decide(r, 'declined')))],
    ], S[key].rows, null, 'No time off requests.')), add);
  } else {
    let q = '', cat = '';
    page('Staff', 'Your team, their services and checks', [...links, searchBox('Search staff', (v) => { q = v; redraw(); }), pick('Category', [['', 'All categories'], ...CATEGORIES.map((c) => [c, c])], (v) => { cat = v; redraw(); })],
      () => ready('staff') ?? (() => {
        const list = rows('staff').filter((x) => (!cat || x.category === cat) && has(q, x.name, x.email, x.staffRole)).sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));
        if (!list.length) return empty(q || cat ? 'No staff match.' : 'No staff yet. Add your first team member.');
        return h('div', { class: 'cards' }, list.map((x) => h('section', { class: 'card person' },
          h('header', {}, avatar(x.name), h('div', {}, h('h2', {}, x.name), h('small', {}, [x.staffRole, x.category].filter(Boolean).join(' · '))), badge(x.clockedIn ? 'On duty' : 'Off duty', x.clockedIn ? 'complete' : 'cancelled')),
          facts([['Email', x.email], ['Phone', x.phone], ['DBS check', x.dbsStatus || 'Pending'], ['Jobs', String(rows('bookings').filter((b) => x.uid && b.assignedStaffId === x.uid).length)]]),
          !x.uid && h('p', { class: 'note' }, 'Has not signed in to the app yet.'),
          h('div', { class: 'actions start' }, button('Edit', () => staffForm(x)), x.uid && h('a', { class: 'btn', href: `#staff-messages/${x.uid}` }, 'Message'),
            button('Remove', async () => {
              if (await confirmBox('Remove this staff member?', `${x.name} will lose staff access. Past bookings and hours are kept.`, 'Remove')) {
                const email = tidyEmail(x.email);
                act(() => api.write(['delete', `staff/${x.id}`], ...(email ? [['delete', `staff_by_email/${email}`]] : [])), 'Staff member removed');
              }
            }, { kind: 'danger' })))));
      })(), add);
  }
}

function staffForm(x) {
  dialog(x ? 'Edit staff member' : 'Add staff member', (close) => [
    !x && h('p', { class: 'note' }, 'After you add them, they create their own account in the TEHCS app with this same email.'),
    form([
      { name: 'name', label: 'Full name', value: x?.name, required: true, maxlength: 100 },
      { name: 'email', label: 'Email', type: 'email', value: x?.email, required: true, readonly: !!x, hint: x && 'To change the email, remove this person and add them again.' },
      { name: 'phone', label: 'Phone', type: 'tel', value: x?.phone, maxlength: 30 },
      { name: 'staffRole', label: 'Job role', options: [...new Set([...ROLES, x?.staffRole].filter(Boolean))], value: x?.staffRole || 'Carer', required: true },
      { name: 'category', label: 'Service category', options: [...new Set([...CATEGORIES, x?.category].filter(Boolean))], value: x?.category || 'Non-Medical', required: true, hint: 'They are offered bookings in this category.' },
      { name: 'dbsStatus', label: 'DBS or background check', options: ['Pending', 'Verified', 'Expired'], value: x?.dbsStatus || 'Pending', required: true },
    ], x ? 'Save changes' : 'Add staff member', async (v) => {
      v.email = tidyEmail(v.email);
      if (v.email.includes('/')) throw friendly('Please check the email address.');
      if (!x) {
        if (!S.staff?.rows) throw friendly('The staff list has not loaded yet. Please try again in a moment.');
        if (rows('staff').some((y) => tidyEmail(y.email) === v.email)) throw friendly('There is already a staff member with this email.');
        const data = { ...v, role: 'staff', available: true, addedAt: api.now() };
        await api.write(['set', `staff_by_email/${v.email}`, data], ['add', 'staff', data]);
      } else {
        // The app reads the category from the email record first, so both change.
        await api.write(['update', `staff/${x.id}`, v], ...(v.email ? [['set', `staff_by_email/${v.email}`, { ...v, role: 'staff' }]] : []));
      }
      toast(x ? 'Staff member saved' : `${v.name} added`, 'good');
      close();
    })]);
}

// ── Services ──
function services() {
  let q = '', cat = '';
  page('Services', 'Services you add here show in the customer app, next to the built-in ones', [
    searchBox('Search added services', (v) => { q = v; redraw(); }),
    pick('Category', [['', 'All categories'], ...CATEGORIES.map((c) => [c, c])], (v) => { cat = v; redraw(); }),
  ], () => ready('categories') ?? (() => {
    const list = rows('categories').filter((x) => (!cat || x.division === cat) && has(q, x.name, x.desc));
    if (!list.length) return empty(q || cat ? 'No added services match.' : 'No added services yet. The built-in services are always in the app.');
    return h('div', { class: 'cards' }, list.map((x) => h('section', { class: 'card person' },
      h('header', {}, h('span', { class: 'avatar', 'aria-hidden': 'true' }, x.icon || '📋'), h('div', {}, h('h2', {}, x.name), h('small', {}, [x.division, x.duration].filter(Boolean).join(' · ')))),
      x.desc && h('p', { class: 'text' }, x.desc),
      h('div', { class: 'actions start' }, button('Edit', () => serviceForm(x)), button('Remove', async () => {
        if (await confirmBox('Remove this service?', `Customers will no longer see “${x.name}” in the app. Bookings already made are kept.`, 'Remove')) act(() => api.write(['delete', `categories/${x.id}`]), 'Service removed');
      }, { kind: 'danger' })))));
  })(), button('Add service', () => serviceForm(), { kind: 'primary', ic: 'plus' }));
}
function serviceForm(x) {
  dialog(x ? 'Edit service' : 'Add service', (close) => form([
    { name: 'name', label: 'Service name', value: x?.name, required: true, maxlength: 60 },
    { name: 'division', label: 'Category', options: CATEGORIES, value: x?.division || CATEGORIES[0], required: true, hint: 'Staff in this category are offered the bookings.' },
    { name: 'icon', label: 'Emoji', value: x?.icon, placeholder: '📋', maxlength: 12, hint: 'One picture, such as 🧺. On Windows press the Windows key and full stop.' },
    { name: 'duration', label: 'How long it takes', value: x?.duration, placeholder: 'For example 2–4 hrs', maxlength: 30 },
    { name: 'desc', label: 'Description', type: 'textarea', value: x?.desc, wide: true, maxlength: 300 },
  ], x ? 'Save changes' : 'Add service', async (v) => {
    if (/[a-z]/i.test(v.icon)) throw friendly('The emoji box is for one picture, not words.');
    if (rows('categories').some((y) => y.id !== x?.id && y.division === v.division && (y.name ?? '').toLowerCase() === v.name.toLowerCase())) throw friendly('You already added a service with this name in this category.');
    v.icon ||= '📋';
    if (x) await api.write(['update', `categories/${x.id}`, v]); else await api.add('categories', { ...v, createdAt: api.now() });
    toast(x ? 'Service saved' : 'Service added. Customers can see it now.', 'good');
    close();
  }));
}

// ── Store ──
let products = null, storeError = '';
async function loadStore() {
  storeError = '';
  try { products = await store.load(); } catch (e) { storeError = explain(e); }
  refresh();
}
const money = (p) => [p.price_ghs > 0 && `GH₵ ${p.price_ghs.toFixed(2)}`, p.price_gbp > 0 && `£${p.price_gbp.toFixed(2)}`].filter(Boolean).join(' · ') || 'No price';
function storePage() {
  let q = '', cat = '';
  const cats = h('select', { 'aria-label': 'Category', onchange: (e) => { cat = e.target.value; redraw(); } });
  const own = h('span', { class: 'actions' });
  loadStore();
  page('Store', 'Products shown in the app and on the store website. Orders from the app are under Fashion.', [searchBox('Search products', (v) => { q = v; redraw(); }), cats, own], () => {
    own.replaceChildren(...(store.signedIn
      ? [button('Sign out of store', () => { store.signOut(); redraw(); }), button('Add product', () => productForm(), { kind: 'primary', ic: 'plus' })]
      : [button('Sign in to change products', storeLogin, { kind: 'primary' })]));
    if (storeError) return h('p', { class: 'problem', role: 'alert' }, storeError);
    if (!products) return empty('Loading…');
    const names = [...new Set(products.map((p) => p.category).filter(Boolean))].sort();
    if (!names.includes(cat)) cat = '';
    cats.replaceChildren(h('option', { value: '' }, 'All categories'), ...names.map((c) => h('option', { value: c, selected: c === cat }, c)));
    const list = products.filter((p) => (!cat || p.category === cat) && has(q, p.name, p.category, p.description));
    return [h('p', { class: 'muted' }, count(list.length, 'product')), list.length ? h('div', { class: 'cards products' }, list.map((p) => h('section', { class: 'card product' },
      safeUrl(p.image_url) ? h('img', { src: p.image_url, alt: '', loading: 'lazy' }) : h('div', { class: 'no-photo' }, 'No photo'),
      h('h2', {}, p.name), h('small', {}, [p.category, p.unit].filter(Boolean).join(' · ')), h('b', {}, money(p)),
      h('small', {}, p.stock == null ? 'Stock not counted' : p.stock > 0 ? `${p.stock} in stock` : 'Sold out'),
      store.signedIn && h('div', { class: 'actions start' }, button('Edit', () => productForm(p)), button('Delete', async () => {
        if (await confirmBox('Delete this product?', `${p.name} will be removed from the app and the store website.`, 'Delete') && await act(() => store.remove(p), 'Product deleted')) loadStore();
      }, { kind: 'danger' }))))) : empty('No products match.')];
  });
}
function storeLogin() {
  dialog('Store owner sign in', (close) => [h('p', { class: 'note' }, 'The store has its own login, the same one you use on the store website.'), form([
    { name: 'email', label: 'Store email', type: 'email', required: true, autocomplete: 'off', wide: true },
    { name: 'password', label: 'Store password', type: 'password', required: true, autocomplete: 'off', wide: true },
  ], 'Sign in', async (v) => { await store.signIn(v.email, v.password); toast('Signed in to the store', 'good'); close(); redraw(); })]);
}
function productForm(p) {
  const n = (name, label, more) => ({ name, label, type: 'number', min: 0, step: '0.01', value: p?.[name] ?? '', ...more });
  dialog(p ? 'Edit product' : 'Add product', (close) => form([
    { name: 'name', label: 'Product name', value: p?.name, required: true, wide: true, maxlength: 120 },
    { name: 'category', label: 'Category', value: p?.category, required: true, list: [...new Set((products ?? []).map((x) => x.category).filter(Boolean))], maxlength: 60 },
    { name: 'unit', label: 'Size', value: p?.unit, placeholder: 'For example 500g', maxlength: 40 },
    n('price_ghs', 'Price in Ghana (GH₵)'), n('price_gbp', 'Price in the UK (£)'),
    n('was_ghs', 'Old price (GH₵)', { hint: 'Only if it is on offer.' }), n('was_gbp', 'Old price (£)', { hint: 'Only if it is on offer.' }),
    n('stock', 'Number in stock', { step: 1, hint: 'Leave empty if you do not count it.' }),
    { name: 'photo', label: p?.image_url ? 'New photo' : 'Photo', type: 'file', accept: 'image/*' },
    { name: 'description', label: 'Description', type: 'textarea', value: p?.description, wide: true, maxlength: 1000 },
  ], p ? 'Save changes' : 'Add product', async ({ photo: file, ...v }) => {
    for (const k of ['price_ghs', 'price_gbp', 'was_ghs', 'was_gbp', 'stock']) v[k] = v[k] === '' ? null : Number(v[k]);
    if (!v.price_ghs && !v.price_gbp) throw friendly('Please enter a price in GH₵, £ or both.');
    await store.save({ id: p?.id ?? '', image_url: p?.image_url ?? '', ...v }, file);
    toast(p ? 'Product saved' : 'Product added', 'good');
    close();
    loadStore();
  }));
}

// ── Announcements, reviews, sign-ins ──
function announcements() {
  const key = pageFeed('announcements', { order: 'createdAt', max: 100 });
  page('Announcements', 'These appear in every customer’s notifications', [], () => ready(key) ?? (S[key].rows.length
    ? h('div', { class: 'cards' }, S[key].rows.map((a) => h('section', { class: 'card' }, h('header', {}, h('h2', {}, a.title), h('small', {}, when(a.createdAt))), h('p', { class: 'text' }, a.body),
      h('div', { class: 'actions start' }, button('Delete', async () => {
        if (await confirmBox('Delete this announcement?', 'Customers will no longer see it.', 'Delete')) act(() => api.write(['delete', `announcements/${a.id}`]), 'Announcement deleted');
      }, { kind: 'danger' }))))) : empty('No announcements yet.')), button('New announcement', announcementForm, { kind: 'primary', ic: 'plus' }));
}
function announcementForm() {
  dialog('New announcement', (close) => form([
    { name: 'title', label: 'Title', required: true, maxlength: 80, wide: true },
    { name: 'body', label: 'Message', type: 'textarea', required: true, maxlength: 500, wide: true, hint: 'Up to 500 characters.' },
  ], 'Send to all customers', async (v) => {
    if (!await confirmBox('Send this to all customers?', `“${v.title}” will appear in every customer’s app.`, 'Send', false)) return;
    await api.add('announcements', { ...v, createdAt: api.now() });
    toast('Announcement sent', 'good');
    close();
  }));
}
function reviewsPage() {
  const key = pageFeed('reviews', { order: 'updatedAt', max: 200 });
  page('Reviews', 'What customers said about the service and the app', [], () => ready(key) ?? (S[key].rows.length
    ? h('div', { class: 'cards' }, S[key].rows.map((r) => h('section', { class: 'card' }, h('header', {}, h('h2', {}, r.name || 'Customer'), badge(`${r.rating} out of 5`, r.rating >= 4 ? 'complete' : r.rating <= 2 ? 'bad' : 'pending')),
      r.comment && h('p', { class: 'text' }, r.comment), h('small', {}, [r.service || 'App review', when(r.updatedAt)].join(' · ')),
      h('div', { class: 'actions start' }, r.uid && button('Message', () => openChat(r.uid, r.name, r.email)), button('Delete', async () => {
        if (await confirmBox('Delete this review?', `The review from ${r.name || 'this customer'} will be removed for good.`, 'Delete')) act(() => api.write(['delete', `reviews/${r.id}`]), 'Review deleted');
      }, { kind: 'danger' }))))) : empty('No reviews yet.')));
}
function signins() {
  const key = pageFeed('logins', { order: 'at', max: 200 });
  page('Sign-ins', 'The last 200 times someone opened the app signed in', [], () => ready(key) ?? h('div', { class: 'card flush' }, table([
    ['Name', (l) => h('span', {}, h('b', {}, l.name || 'No name'), h('small', {}, l.email || l.phone))], ['Type', (l) => ({ customer: 'Customer', staff: 'Staff', admin: 'Admin' }[l.role])],
    ['Phone', (l) => ({ ios: 'iPhone', android: 'Android', web: 'Web' }[l.platform] ?? l.platform)], ['Country', (l) => ({ GH: 'Ghana', GB: 'UK' }[l.country] ?? l.country)], ['When', (l) => when(l.at), 'nowrap'],
  ], S[key].rows, null, 'No sign-ins recorded yet.')));
}

// ── Frame, menu and routing ──
const PAGES = [
  ['dashboard', 'Dashboard', 'home', dashboard],
  ['bookings', 'Bookings', 'bookings', bookings, () => rows('bookings').filter((b) => (b.status || 'pending') === 'pending').length],
  ['schedule', 'Schedule', 'schedule', schedule],
  ['messages', 'Messages', 'messages', messages, () => conversations().filter((c) => c.from === 'client').length],
  ['enquiries', 'Enquiries', 'enquiries', enquiries, () => rows('enquiries').filter((e) => (e.status || 'new') === 'new').length],
  ['quotes', 'Quotes', 'quotes', quotes, () => rows('quote_requests').filter((q) => q.status === 'pending').length],
  ['customers', 'Customers', 'customers', customers],
  ['staff', 'Staff', 'staff', staff],
  ['services', 'Services', 'services', services],
  ['fashion', 'Fashion', 'fashion', (tab) => fashionPage(tab, { api, page, act, rows, ready, pageFeed, searchBox, pick, has, facts, contact, openChat, redraw: () => redraw() }),
    () => rows('fashion_orders').filter((o) => o.status === 'placed').length + rows('fashion_vendors').filter((v) => v.status === 'pending').length],
  ['payments', 'Payments', 'payments', () => paymentsPage({ api, page, act, rows, ready, pageFeed, searchBox, pick, has, facts, contact, redraw: () => redraw() }),
    () => rows('payments').filter((p) => (p.duplicate && ['paid', 'part_refunded'].includes(p.status)) || p.disputed).length],
  ['market', 'Market', 'market', (tab) => marketPage(tab, { api, page, act, rows, ready, pageFeed, searchBox, pick, has, facts, contact, openChat, mapLinks, redraw: () => redraw() }),
    () => rows('market_orders').filter(marketNeedsYou).length],
  ['stays', 'Stays', 'stays', (tab) => staysPage(tab, { api, page, act, rows, ready, pageFeed, searchBox, pick, has, facts, contact, redraw: () => redraw() }),
    () => [...rows('stay_owners'), ...rows('stay_properties')].filter((x) => x.status === 'pending').length + rows('stay_bookings').filter((b) => needsYou(b) || isDue(b, rows('stay_payouts').find((p) => p.id === b.id))).length + rows('stay_complaints').filter((c) => c.status === 'open').length],
  ['store', 'Store', 'store', storePage],
  ['announcements', 'Announcements', 'announcements', announcements],
  ['reviews', 'Reviews', 'reviews', reviewsPage],
  ['signins', 'Sign-ins', 'signins', signins],
];

function route() {
  if (!me) return;
  const [name, arg] = location.hash.slice(1).split('/');
  stopPage();
  stopPage = () => {};
  redraw = () => {};
  if (name !== 'messages') chatWith = null;
  const found = PAGES.find(([k]) => k === name) ?? PAGES[0];
  if (name === 'staff-messages') staffMessages(arg); else found[3](arg);
  const current = name === 'staff-messages' ? 'messages' : found[0];
  nav.querySelectorAll('a').forEach((a) => (a.hash === `#${current}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  document.title = `${name === 'staff-messages' ? 'Staff messages' : found[1]} · TEHCS Management`;
  root.classList.remove('menu-open');
  scrollTo(0, 0);
}

function badges() {
  for (const [name, label, , , number] of PAGES) {
    const el = nav?.querySelector(`a[href="#${name}"] .count`);
    if (!el) continue;
    const n = number();
    el.textContent = n > 99 ? '99+' : n || '';
    el.setAttribute('aria-label', n ? `${n} waiting in ${label}` : '');
  }
  const unread = rows('notifications').filter((n) => !n.read).length;
  const dot = root.querySelector('.bell .count');
  if (dot) dot.textContent = unread || '';
}

function notificationsPanel() {
  dialog('Notifications', (close) => {
    const list = rows('notifications');
    const unread = list.filter((n) => !n.read);
    return [ready('notifications') ?? (list.length ? h('ul', { class: 'people' }, list.map((n) => h('li', { class: n.read ? '' : 'unread' }, h('span', {}, h('b', {}, n.title), h('small', {}, n.body)), h('small', {}, when(n.createdAt))))) : empty('Nothing yet. You will see it here when staff accept a job or clock in.')),
      unread.length > 0 && button('Mark all as read', async () => { if (await act(() => api.write(...unread.map((n) => ['update', `notifications/${n.id}`, { read: true }])))) close(); })];
  }, { side: true });
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('tehcs-theme', theme); } catch { /* private window */ }
}

function globalSearch() {
  const results = h('div', { class: 'results card', hidden: true });
  const input = h('input', { type: 'search', placeholder: 'Search customers, bookings or staff', 'aria-label': 'Search everything' });
  const wrap = h('div', { class: 'global' }, h('label', { class: 'search' }, icon('search'), input), results);
  const close = () => { results.hidden = true; };
  input.addEventListener('input', () => {
    const q = input.value.trim();
    if (q.length < 2) { close(); return; }
    const group = (title, list, name, sub, open) => list.length > 0 && [h('h3', {}, title), list.slice(0, 5).map((r) => h('button', { type: 'button', onclick: () => { close(); input.value = ''; open(r); } }, h('b', {}, name(r)), h('small', {}, sub(r))))];
    const found = [
      group('Customers', rows('clients').filter((c) => has(q, c.name, c.email, c.phone)), (c) => c.name || 'No name', (c) => c.email || c.phone || '', customerPanel),
      group('Bookings', rows('bookings').filter((b) => has(q, b.clientName, b.service, b.phone, b.address)), (b) => `${b.service} for ${b.clientName}`, (b) => `${b.date} · ${statusName(b.status)}`, bookingPanel),
      group('Staff', rows('staff').filter((x) => has(q, x.name, x.email)), (x) => x.name, (x) => x.staffRole || '', staffForm),
    ].flat(2).filter(Boolean);
    results.replaceChildren(...(found.length ? found : [empty('Nothing found.')]));
    results.hidden = false;
  });
  wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  wrap.addEventListener('focusout', (e) => { if (!wrap.contains(e.relatedTarget)) setTimeout(() => { if (!wrap.contains(document.activeElement)) close(); }, 150); });
  return wrap;
}

function frame() {
  nav = h('nav', { 'aria-label': 'Main' }, PAGES.map(([k, label, ic, , number]) => h('a', { href: `#${k}`, title: label }, icon(ic), h('span', {}, label), number && h('em', { class: 'count' }))));
  main = h('main', { id: 'main', tabindex: -1 });
  root.className = 'frame';
  root.replaceChildren(
    h('aside', {}, h('div', { class: 'brand' }, h('img', { src: '../icon-192.png', alt: '' }), h('span', {}, h('b', {}, 'TEHCS'), h('small', {}, 'Management'))), nav,
      h('button', { type: 'button', class: 'out', title: 'Sign out', onclick: () => api.logout() }, icon('logout'), h('span', {}, 'Sign out'))),
    h('div', { class: 'shade', onclick: () => root.classList.remove('menu-open') }),
    h('div', { class: 'content' }, h('div', { class: 'topbar' },
      h('button', { type: 'button', class: 'icon-btn burger', 'aria-label': 'Menu', onclick: () => root.classList.toggle('menu-open') }, icon('menu')), globalSearch(),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Light or dark', onclick: () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark') }, icon('sun')),
      h('button', { type: 'button', class: 'icon-btn bell', 'aria-label': 'Notifications', onclick: notificationsPanel }, icon('bell'), h('em', { class: 'count' })),
      h('span', { class: 'me' }, avatar(me.email), h('span', {}, h('b', {}, 'Admin'), h('small', {}, me.email)))), main));
}

function loginPage(message = '') {
  root.className = 'login';
  const reset = async () => {
    const email = root.querySelector('#f-email').value.trim();
    if (!email) { note.textContent = 'Type your email above first.'; return; }
    try { await api.resetPassword(email); note.textContent = 'If that email has an account, a reset link is on its way.'; } catch (e) { note.textContent = explain(e); }
  };
  const note = h('p', { class: 'form-error', role: 'status' }, message);
  root.replaceChildren(h('div', { class: 'card' }, h('img', { src: '../icon-192.png', alt: 'TEHCS' }), h('h1', {}, 'TEHCS Management'), h('p', { class: 'muted' }, 'Sign in with your admin account'),
    form([{ name: 'email', label: 'Email', type: 'email', required: true, autocomplete: 'username', wide: true }, { name: 'password', label: 'Password', type: 'password', required: true, autocomplete: 'current-password', wide: true }],
      'Sign in', async (v) => { note.textContent = ''; await api.login(v.email, v.password); }), note,
    button('Forgot password?', reset, { kind: 'link' })));
}

function closeAll() {
  stopPage(); stopPage = () => {};
  stops.forEach((f) => f()); stops = [];
  clearInterval(idle);
  store.signOut();
  S = {}; me = null; chatWith = null; products = null; redraw = () => {};
  document.querySelectorAll('dialog').forEach((d) => d.close());
}

export function start(backend) {
  api = backend;
  root = document.getElementById('app');
  let theme;
  try { theme = localStorage.getItem('tehcs-theme'); } catch { /* private window */ }
  document.documentElement.dataset.theme = theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  let message = '';
  addEventListener('hashchange', route);
  const active = () => { if (Date.now() - idleAt < IDLE_MINUTES * 60000) idleAt = Date.now(); };
  for (const e of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(e, active, { passive: true });
  api.onAuth((user) => {
    closeAll();
    if (!user) { loginPage(message); message = ''; return; }
    if (tidyEmail(user.email) !== ADMIN) { message = 'This page is only for the TEHCS admin account.'; api.logout(); return; }
    me = user;
    idleAt = Date.now();
    // Uses the clock, so it also works after a laptop has been asleep.
    idle = setInterval(() => {
      if (Date.now() - idleAt > IDLE_MINUTES * 60000) { message = `You were signed out after ${IDLE_MINUTES} minutes without activity.`; api.logout(); }
    }, 15000);
    frame();
    openFeeds();
    route();
  });
}
