// Payments: what came in, by card (Stripe, written by the server) or by hand
// (recorded here). The record formats are the same as in functions/payments.js
// of the app; amounts are whole pence or pesewas.
import { h, button, empty, badge, dialog, confirmBox, form, table, toast, when } from './ui.js';

const PLACES = { booking: 'bookings', fashion: 'fashion_orders', stay: 'stay_bookings', market: 'market_orders' };
export const WAYS = ['Cash', 'Bank transfer', 'MTN MoMo', 'Telecel Cash', 'AirtelTigo Money', 'Card machine'];
const STATUS = {
  paid: ['Paid', 'complete'], part_refunded: ['Partly given back', 'active'], refunded: ['Given back', 'cancelled'],
  pending: ['Waiting', 'pending'], processing: ['On its way', 'pending'], expired: ['Not paid', 'cancelled'], void: ['Mistake', 'cancelled'],
};
// The choice at checkout for paying on Stripe's page; same words as in the app.
export const PAY_ONLINE = 'Pay online (card and more)';
export const PAY_ONLINE_PAID = 'Your items are paid, thank you. You can pay the delivery cost by bank transfer or when the order arrives.';
export const PAY_ONLINE_HOW = 'Open this order in the TEHCS app and tap Pay now.';
// Store orders are kept with the fashion orders; the seller's name tells them apart.
export const STORE = 'Twitchempire Store';
export const fromStore = (o) => !o.vendorId && o.vendorName === STORE;
export const sum = (n, currency) => `${currency === 'GBP' ? '£' : 'GH₵ '}${(n / 100).toFixed(2)}`;
export const isPaid = (state) => ['paid', 'part_refunded'].includes(state?.status);
export const payText = (state) => (!state ? '' : `${STATUS[state.status]?.[0] ?? 'Not paid'}: ${sum(state.amount, state.currency)}${state.refunded ? `, ${sum(state.refunded, state.currency)} given back` : ''}${state.by === 'manual' ? ' (by hand)' : ' (online)'}${state.test ? ' TEST' : ''}`);
const real = (p) => ['paid', 'part_refunded', 'refunded'].includes(p.status);
const left = (p) => p.amount - (p.refunded ?? 0);

/** '£25' → { amount: 2500, currency: 'GBP' }, or null when it is not one clear amount. */
export function parsePrice(text) {
  const m = /^(£|GBP|GH[₵¢CS])?\s*(\d{1,3}(?:,\d{3})+|\d{1,7})(?:\.(\d{1,2}))?\s*(£|GBP|GH[₵¢CS])?$/i.exec((text ?? '').trim());
  if (!m || !m[1] === !m[4]) return null;
  const amount = Number(m[2].replace(/,/g, '')) * 100 + Number((m[3] || '').padEnd(2, '0'));
  return amount ? { amount, currency: /^GH/i.test(m[1] || m[4]) ? 'GHS' : 'GBP' } : null;
}

/** Its name on the receipt, as the payment server writes it. */
const describe = (kind, r) => (kind === 'booking' ? { what: r.service ?? 'Booking', category: r.category ?? '' }
  : kind === 'market' ? { what: `Market order ${r.ref}`, category: 'Twitch African Market' }
  : kind === 'stay' ? { what: `Stay ${r.ref}`, category: 'TEHCS Stays' }
    : { what: `${fromStore(r) ? 'Store' : 'Fashion'} order ${r.ref}`, category: fromStore(r) ? STORE : 'Fashion & Style' });

/** Saves money that came in by hand, on the booking or order as well. */
export function recordPayment(api, kind, r, { amount, currency, method }) {
  const id = crypto.randomUUID();
  const short = { status: 'paid', amount, currency, refunded: 0, test: false };
  return api.write(
    ['set', `payments/${id}`, {
      ...short, provider: 'manual', method, kind, recordId: r.id, ref: id.slice(0, 8).toUpperCase(),
      uid: r.uid ?? '', customer: r.clientName ?? r.customerName ?? r.guestName ?? '', email: r.clientEmail ?? r.customerEmail ?? '',
      ...describe(kind, r), parts: [], createdAt: api.now(), paidAt: api.now(),
    }],
    ['update', `${PLACES[kind]}/${r.id}`, { payState: { ...short, id, by: 'manual' }, ...(kind === 'fashion' && { paid: true, updatedAt: api.now() }) }],
  );
}

/** Changes a payment that was recorded by hand, on the booking or order as well. */
function change(api, { id, kind, recordId, amount, currency }, status, refunded) {
  return api.write(
    ['update', `payments/${id}`, { status, refunded, updatedAt: api.now() }],
    ['update', `${PLACES[kind]}/${recordId}`, {
      payState: status === 'void' ? api.clear() : { id, by: 'manual', status, amount, currency, refunded, test: false },
      ...(kind === 'fashion' && { paid: status === 'part_refunded', updatedAt: api.now() }),
    }],
  );
}
/** The payment was never made: it was entered by mistake. */
export const undoPayment = (api, p) => change(api, p, 'void', 0);

/** Gives (part of) a payment back: through Stripe, or as a record of what you
 *  gave back yourself. `suggest` is in pence; all that is left without it. */
export function refundForm(api, p, suggest = left(p)) {
  const byHand = p.provider === 'manual';
  dialog('Give money back', (close) => [
    h('p', { class: 'note' }, byHand
      ? `Give it back to ${p.customer || 'the customer'} yourself first, for example by mobile money. This only keeps the record. At most ${sum(left(p), p.currency)}.`
      : `Stripe sends it back the way the customer paid, usually within 5 to 10 days. At most ${sum(left(p), p.currency)}. This cannot be undone.`),
    form([{ name: 'amount', label: `Amount (${p.currency === 'GBP' ? '£' : 'GH₵'})`, type: 'number', min: 0.01, step: '0.01', max: left(p) / 100, value: (Math.min(suggest, left(p)) / 100).toFixed(2), required: true, wide: true }], byHand ? 'I gave it back' : 'Give back', async (v) => {
      const amount = Math.round(Number(v.amount) * 100);
      if (!await confirmBox(byHand ? `Did you give back ${sum(amount, p.currency)}?` : `Give back ${sum(amount, p.currency)}?`, byHand ? 'The customer sees in the app that they got it back.' : `${p.customer || 'The customer'} gets this back the way they paid.`, byHand ? 'Yes, I did' : 'Give back')) return;
      if (byHand) {
        const refunded = (p.refunded ?? 0) + amount;
        await change(api, p, refunded >= p.amount ? 'refunded' : 'part_refunded', refunded);
      } else await api.call('refundPayment', { paymentId: p.id, amount });
      toast(byHand ? 'Saved' : 'The money is on its way back', 'good');
      close();
    })]);
}

export function recordForm(api, kind, r, due) {
  dialog('Record a payment', (close) => [
    h('p', { class: 'note' }, 'For money that already reached TEHCS another way, such as cash or a bank transfer. The customer sees it as paid and gets a receipt in the app.'),
    form([
      { name: 'amount', label: 'Amount', type: 'number', min: 0.01, step: '0.01', value: due ? (due.amount / 100).toFixed(2) : '', required: true },
      { name: 'currency', label: 'Currency', options: [['GBP', '£ (UK)'], ['GHS', 'GH₵ (Ghana)']], value: due?.currency ?? 'GHS', required: true },
      { name: 'method', label: 'Paid with', options: [...new Set([...WAYS, r.payment !== PAY_ONLINE && r.payment].filter(Boolean))], value: r.payment && r.payment !== PAY_ONLINE ? r.payment : WAYS[0], required: true, wide: true },
    ], 'Save payment', async (v) => {
      await recordPayment(api, kind, r, { ...v, amount: Math.round(Number(v.amount) * 100) });
      toast('Payment saved', 'good');
      close();
    })]);
}

export function paymentsPage({ api, page, act, rows, ready, pageFeed, searchBox, pick, has, facts, contact, redraw }) {
  const settings = pageFeed('payment_settings', {});
  let q = '', status = 'real', currency = '', category = '', shown = 50;
  const change = (fn) => (v) => { fn(v); shown = 50; redraw(); };
  const list = () => rows('payments').filter((p) => (status === 'real' ? real(p) : status === 'check' ? p.duplicate || p.disputed : !status || p.status === status)
    && (!currency || p.currency === currency) && (!category || p.category === category) && has(q, p.customer, p.email, p.what, p.ref));

  page('Payments', 'Money from customers, paid online or by hand', [
    searchBox('Search name, service or receipt number', change((v) => { q = v; })),
    pick('Status', [['real', 'All payments'], ['', 'Also unfinished tries'], ['check', 'To check'], ...Object.entries(STATUS).map(([k, [t]]) => [k, t])], change((v) => { status = v; }), status),
    pick('Country', [['', 'Both countries'], ['GBP', 'UK (£)'], ['GHS', 'Ghana (GH₵)']], change((v) => { currency = v; })),
    pick('Service', [['', 'All services'], ...[...new Set(rows('payments').map((p) => p.category).filter(Boolean))].sort().map((c) => [c, c])], change((v) => { category = v; })),
  ], () => {
    const wait = ready('payments', settings);
    if (wait) return wait;
    const all = list();
    const money = all.filter((p) => real(p) && !p.test);
    const check = rows('payments').filter((p) => p.duplicate && left(p) > 0 && real(p) || p.disputed).length;
    const total = (label, code) => h('section', { class: 'card stat' }, h('span', {}, h('small', {}, label),
      h('strong', {}, sum(money.filter((p) => p.currency === code).reduce((a, p) => a + left(p), 0), code)), h('small', {}, 'Received, after money given back')));
    return [switchCard(),
      check > 0 && h('p', { class: 'problem', role: 'alert' }, `${check === 1 ? 'One payment needs' : `${check} payments need`} your attention: paid twice, or the customer’s bank asks the money back. Choose “To check” above.`),
      h('div', { class: 'stats' }, total('United Kingdom', 'GBP'), total('Ghana', 'GHS')),
      h('div', { class: 'card flush' }, table([
        ['Customer', (p) => h('span', {}, h('b', {}, p.customer || 'Customer'), h('small', {}, p.email))],
        ['For', (p) => h('span', {}, p.what, h('small', {}, p.category))],
        ['Amount', (p) => h('span', {}, h('b', {}, sum(p.amount, p.currency)), p.refunded > 0 && h('small', {}, `${sum(p.refunded, p.currency)} given back`)), 'nowrap'],
        ['Paid with', (p) => p.method || (p.provider === 'stripe' ? 'Online' : '')],
        ['Status', (p) => h('span', {}, state(p), (p.duplicate || p.disputed || p.test) && h('small', {}, [p.duplicate && 'Paid twice', p.disputed && 'Bank asks it back', p.test && 'Test'].filter(Boolean).join(' · ')))],
        ['Date', (p) => when(p.paidAt ?? p.createdAt), 'nowrap'],
      ], all.slice(0, shown), panel, q || currency || category || status !== 'real' ? 'No payments match.' : 'No payments yet.')),
      all.length > shown && button('Show more', () => { shown += 50; redraw(); })];
  });

  function state(p) { const [text, tone] = STATUS[p.status] ?? ['Not paid', 'cancelled']; return badge(text, tone); }

  function switchCard() {
    const on = rows(settings).find((x) => x.id === 'main')?.GBP === true;
    return h('section', { class: 'card' }, h('header', {}, h('h2', {}, 'Paying in the app'), badge(on ? 'UK is on' : 'UK is off', on ? 'complete' : 'cancelled')),
      h('p', { class: 'text' }, on ? 'UK customers see “Pay now” in the app once their booking price is agreed in pounds, at checkout in the shops, or when you confirm a stay. Which ways to pay they can choose is set in Stripe, under Payment methods.' : 'Customers do not see “Pay now”. Switch it on after Stripe is connected and tested.'),
      h('div', { class: 'actions start' }, button(on ? 'Switch UK payments off' : 'Switch UK payments on', async () => {
        if (await confirmBox(on ? 'Switch UK payments off?' : 'Switch UK payments on?', on ? 'Customers cannot start a new payment in the app. Payments already made stay.' : 'Every UK customer with an agreed price sees “Pay now” at once. Do this only when Stripe is connected and a test payment worked.', on ? 'Switch off' : 'Switch on', on)) {
          act(() => api.write(['set', 'payment_settings/main', { GBP: !on }]), on ? 'UK payments are off' : 'UK payments are on');
        }
      })));
  }

  function panel(p) {
    dialog(`Payment ${p.ref}`, (close) => [state(p),
      p.test && h('p', { class: 'note' }, 'This was a test. No real money was taken.'),
      p.duplicate && h('p', { class: 'problem', role: 'alert' }, 'This booking or order was already paid. Please give this one back.'),
      p.disputed && h('p', { class: 'problem', role: 'alert' }, 'The customer’s bank asks this money back. Open Stripe to answer before the date it gives.'),
      facts([['Customer', p.customer], ['For', p.what], ['Service', p.category], ...(p.parts?.length > 1 ? p.parts.map((x) => [x.name, sum(x.amount, p.currency)]) : []),
        ['Amount', sum(p.amount, p.currency)], ['Given back', p.refunded > 0 && sum(p.refunded, p.currency)], ['Paid with', p.method], ['Paid on', when(p.paidAt)], ['Started', when(p.createdAt)], ['Receipt number', p.ref]]),
      contact(p.email, '', `Your TEHCS payment ${p.ref}`),
      h('div', { class: 'actions start' },
        p.provider === 'stripe' && ['pending', 'processing', 'paid', 'part_refunded'].includes(p.status) && button('Ask Stripe again', async () => {
          if (await act(() => api.call('checkPayment', { paymentId: p.id }), 'Up to date')) close();
        }),
        real(p) && left(p) > 0 && button('Give money back', () => { close(); refundForm(api, p); }, { kind: 'danger' }),
        p.provider === 'manual' && p.status === 'paid' && button('Entered by mistake', async () => {
          if (await confirmBox('Was this a mistake?', 'The booking or order goes back to not paid.', 'Yes, a mistake') && await act(() => undoPayment(api, p), 'Saved')) close();
        }, { kind: 'danger' }))], { side: true });
  }
}
