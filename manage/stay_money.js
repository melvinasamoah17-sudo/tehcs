// TEHCS Stays: paying the owners, problems and reviews of guests, and how each
// city and country is doing. Amounts of payments are whole pence or pesewas.
// The share of the owner is worked out the same way in lib/services/stay_money.dart.
import { h, button, badge, dialog, confirmBox, form, friendly, table, toast, when, saveCsv } from './ui.js';
import { cash, isUK } from './stays.js';
import { commissionFor, done, many, nice, refundLeft, span, today } from './stay_bookings.js';
import { isPaid, sum, WAYS } from './payments.js';

/** What the guest paid and did not get back, and how it is shared. TEHCS takes
 *  its commission on finished stays only, and less of it after a part refund. */
export function shares(b, payout) {
  const got = isPaid(b.payState) ? b.payState.amount - (b.payState.refunded ?? 0) : 0;
  const commission = b.status === 'cancelled' || !(b.total > 0) ? 0
    : Math.round(Math.round(payout.base * 100) * (payout.rate / 100) * (got / Math.round(b.total * 100)));
  return { got, commission, owner: got - commission };
}
/** The stay is over, or cancelled and settled, and the owner has to be paid. */
export const isDue = (b, payout) => (payout?.status ?? 'open') === 'open' && !b.payState?.test
  && (done(b) || b.status === 'cancelled') && !refundLeft(b) && isPaid(b.payState) && b.payState.amount > (b.payState.refunded ?? 0);

const units = (n, currency) => (['GBP', 'GHS'].includes(currency) ? sum(n, currency) : `${currency} ${(n / 100).toFixed(2)}`);
const placeOf = (rows, b) => rows('stay_properties').find((p) => p.id === b.propertyId);
/** Stays confirmed before this page existed have no record of their own yet. */
const payoutOf = (rows, settings, b) => {
  const p = placeOf(rows, b);
  return rows('stay_payouts').find((x) => x.id === b.id)
    ?? { ownerId: b.ownerId ?? '', ownerName: p?.ownerName ?? '', propertyId: b.propertyId, title: b.title, ref: b.ref, city: b.city, region: p?.region ?? '', country: p?.country ?? '', currency: b.currency, checkIn: b.checkIn, checkOut: b.checkOut, nights: b.nights, total: b.total, ...commissionFor(p, settings, b.nights, b.total), status: 'open' };
};

export function payoutsTab({ api, page, act, rows, ready, pageFeed, searchBox, pick, has, facts, contact, redraw, title, links, settings, hidden, setFeed }) {
  const all = pageFeed('stay_bookings', {}), payTo = pageFeed('stay_pay_to', {});
  let q = '', filter = 'due';
  const list = () => rows(all).map((b) => ({ b, id: b.id, p: payoutOf(rows, settings(), b) })).filter(({ b, p }) => (
    filter === 'due' ? isDue(b, p) : filter === 'paid' ? p.status === 'paid' : p.status === 'open' && b.status === 'confirmed' && !done(b))
    && has(q, p.ownerName, b.title, b.ref)).sort((x, y) => (filter === 'paid' ? (y.p.paidAt ?? 0) - (x.p.paidAt ?? 0) : x.b.checkOut.localeCompare(y.b.checkOut)));
  const money = ({ b, p }) => (p.status === 'paid' ? p.amount : shares(b, p).owner);

  page(title, 'What TEHCS owes the owners, after the stay', [links, searchBox('Search owner or booking', (v) => { q = v; redraw(); }),
    pick('Show', [['due', 'To pay now'], ['later', 'Still to come'], ['paid', 'Paid']], (v) => { filter = v; redraw(); }, filter)],
  () => ready(all, 'stay_payouts', 'stay_properties', 'stay_owners', 'stay_complaints', payTo, hidden, setFeed) ?? (() => {
    const shown = list();
    const sums = [...new Set(shown.map((x) => x.b.currency))].map((c) => [c, shown.filter((x) => x.b.currency === c)]);
    return [h('p', { class: 'note' }, 'You send the money yourself, by bank or mobile money, and record it here. The owner then sees it in the app.'),
      sums.length > 0 && h('div', { class: 'stats' }, sums.map(([c, xs]) => h('section', { class: 'card stat' }, h('span', {}, h('small', {}, { due: 'To pay now', later: 'Still to come, as paid so far', paid: 'Paid to owners' }[filter]), h('strong', {}, units(xs.reduce((a, x) => a + money(x), 0), c)))))),
      h('div', { class: 'card flush' }, table([
        ['Owner', ({ p }) => h('b', {}, p.ownerName || 'Owner')],
        ['Stay', ({ b }) => h('span', {}, b.title, h('small', {}, `${span(b)} · ${b.ref}`))],
        ['Guest paid', ({ b }) => (shares(b, { base: 0, rate: 0 }).got ? units(shares(b, { base: 0, rate: 0 }).got, b.currency) : 'Not paid yet'), 'nowrap'],
        ['TEHCS keeps', ({ b, p }) => units(p.status === 'paid' ? p.commission : shares(b, p).commission, b.currency), 'nowrap'],
        ['Owner gets', (x) => h('b', {}, units(money(x), x.b.currency)), 'nowrap'],
        ['Paid on', ({ p }) => when(p.paidAt), 'nowrap'],
      ], shown, panel, filter === 'due' ? 'No owner has to be paid now.' : 'Nothing here yet.'))].filter(Boolean);
  })());

  function panel({ b, p }) {
    const s = shares(b, p), c = b.currency;
    const owner = rows('stay_owners').find((o) => o.id === b.ownerId);
    const secret = rows(hidden).find((x) => x.id === b.propertyId) ?? {};
    const to = rows(payTo).find((x) => x.id === b.ownerId);
    const problem = rows('stay_complaints').some((x) => x.bookingId === b.id && x.status === 'open');
    const isNew = to?.updatedAt instanceof Date && Date.now() - to.updatedAt < 14 * 864e5;
    const save = (make, text) => api.transact([`stay_bookings/${b.id}`, `stay_payouts/${b.id}`], ([now, old]) => {
      const was = old ?? p;
      if (!now || was.status !== p.status || now.status !== b.status || now.payState?.status !== b.payState?.status || (now.payState?.refunded ?? 0) !== (b.payState?.refunded ?? 0)) throw friendly('This has just changed. Close this and open it again.');
      const { id, ...keep } = was;
      return [['set', `stay_payouts/${b.id}`, { ...(old ? {} : { createdAt: api.now() }), ...keep, ...make }]];
    }).then(() => toast(text, 'good'));

    dialog(`${p.ownerName || 'Owner'}: ${b.ref}`, (close) => {
      const pay = () => dialog('I have paid the owner', (shut) => [
        h('p', { class: 'note' }, `Send the money first. The commission is ${units(s.commission, c)}, so the owner gets ${units(s.owner, c)}. Change the amount only if you agreed something else. Use 0 if there is nothing to pay.`),
        form([
          { name: 'amount', label: `Paid to the owner (${c})`, type: 'number', min: 0, max: s.got / 100, step: '0.01', value: (s.owner / 100).toFixed(2), required: true },
          { name: 'method', label: 'Paid with', options: WAYS.filter((w) => w !== 'Card machine'), value: 'Bank transfer', required: true },
          { name: 'note', label: 'Reference', wide: true, maxlength: 200, hint: 'For example the number of the transfer. The owner sees this.' },
        ], 'Save', async (v) => {
          const amount = Math.round(Number(v.amount) * 100);
          await save({ status: amount ? 'paid' : 'none', amount, commission: s.got - amount, received: s.got, method: v.method, note: v.note, paidAt: api.now() }, 'Saved');
          shut(); close();
        })]);
      return [
        badge(p.status === 'paid' ? 'Paid' : isDue(b, p) ? 'To pay now' : 'Not yet', p.status === 'paid' ? 'complete' : 'pending'),
        problem && p.status !== 'paid' && h('p', { class: 'problem' }, 'The guest has an open problem with this stay. Solve it before you pay the owner.'),
        p.status !== 'paid' && isNew && h('p', { class: 'problem' }, `The owner gave or changed these payment details on ${when(to.updatedAt)}. Call them on the number you know before you send money.`),
        facts([['Stay', `${b.title}, ${b.city}`], ['Dates', span(b)], ['Status', b.status === 'cancelled' ? 'Cancelled. TEHCS takes no commission on it.' : done(b) ? 'Finished' : 'Still to come'],
          ['Total', cash(b.total, c)], ['Guest paid', units(s.got, c)], ['Commission', p.status === 'paid' ? units(p.commission, c) : `${units(s.commission, c)} (${p.rate}%${p.monthly ? ' of the first month' : ''})`],
          ['Owner gets', units(p.status === 'paid' ? p.amount : s.owner, c)], ['Paid on', when(p.paidAt)], ['Paid with', p.status === 'paid' && p.method], ['Reference', p.note],
          ['Send it to', to?.text ?? (b.ownerId ? 'The owner has not filled this in yet. They do that in the app, under My earnings.' : secret.contact)]]),
        owner && contact(owner.email, owner.phone, 'Your TEHCS Stays money', `Hello ${owner.name}, this is TEHCS about your money for “${b.title}”, ${span(b)}.`, isUK(p.country)),
        h('div', { class: 'actions start' },
          isDue(b, p) && button('I have paid the owner', pay, { kind: 'primary' }),
          p.status === 'paid' && button('Entered by mistake', async () => {
            if (await confirmBox('Was this a mistake?', 'The owner goes back to not paid.', 'Yes, a mistake') && await act(() => save({ status: 'open', amount: 0, commission: 0, paidAt: null, note: '' }, 'Saved'))) close();
          }, { kind: 'danger' })),
      ].filter(Boolean);
    }, { side: true });
  }
}

export function problemsTab({ api, page, act, rows, ready, pageFeed, pick, facts, contact, redraw, title, links }) {
  const reviews = pageFeed('stay_reviews', { order: 'createdAt', max: 200 }), contacts = pageFeed('stay_contacts', {});
  let filter = 'open';
  page(title, 'Problems of guests, and what they say afterwards', [links,
    pick('Show', [['open', 'Open problems'], ['', 'All problems'], ['reviews', 'Reviews']], (v) => { filter = v; redraw(); }, filter)],
  () => ready('stay_complaints', 'stay_bookings', 'stay_properties', 'stay_owners', reviews, contacts) ?? (filter === 'reviews'
    ? h('div', { class: 'card flush' }, table([
      ['Stars', (r) => `${r.rating} of 5`, 'nowrap'], ['Place', (r) => r.title], ['Guest', (r) => r.name], ['Review', (r) => r.comment], ['Date', (r) => when(r.createdAt), 'nowrap'],
      ['', (r) => h('span', {}, r.hidden && badge('Hidden', 'cancelled'), button(r.hidden ? 'Show again' : 'Hide', () => act(() => api.write(['update', `stay_reviews/${r.id}`, { hidden: !r.hidden }]), r.hidden ? 'Customers see it again' : 'Hidden'), { kind: 'link' }))],
    ], rows(reviews), null, 'No reviews yet. Guests write them in the app after their stay.'))
    : h('div', { class: 'card flush' }, table([
      ['Problem', (c) => h('b', {}, c.kind)], ['Guest', (c) => c.guestName], ['Place', (c) => h('span', {}, c.title, h('small', {}, `${c.city} · ${c.ref}`))],
      ['Status', (c) => badge(c.status === 'open' ? 'Waiting for you' : 'Solved', c.status === 'open' ? 'pending' : 'complete')], ['Date', (c) => when(c.createdAt), 'nowrap'],
    ], rows('stay_complaints').filter((c) => !filter || c.status === filter), panel, 'No problems here.'))));

  function panel(c) {
    const b = rows('stay_bookings').find((x) => x.id === c.bookingId);
    const guest = rows(contacts).find((x) => x.id === c.bookingId) ?? {};
    const owner = rows('stay_owners').find((o) => o.id === c.ownerId);
    const uk = isUK(placeOf(rows, c)?.country);
    dialog(c.kind, (close) => [
      badge(c.status === 'open' ? 'Waiting for you' : 'Solved', c.status === 'open' ? 'pending' : 'complete'),
      h('p', { class: 'text' }, c.text),
      facts([['Guest', c.guestName], ['Stay', `${c.title}, ${c.city}`], ['Booking', c.ref], ['Dates', b && span(b)], ['Sent', when(c.createdAt)]]),
      h('div', {}, h('h3', {}, 'The guest'), contact(guest.email, guest.phone, `Your TEHCS stay ${c.ref}`, `Hello ${c.guestName}, this is TEHCS about your stay ${c.ref}.`, uk)),
      owner && h('div', {}, h('h3', {}, 'The owner'), contact(owner.email, owner.phone, `Booking ${c.ref}`, `Hello ${owner.name}, this is TEHCS about “${c.title}”.`, uk)),
      h('p', { class: 'note' }, 'To give money back, open the booking. To take the place out of the app for now, pause it under Places.'),
      form([
        { name: 'answer', label: 'Your answer. The guest sees this.', type: 'textarea', value: c.answer, required: true, wide: true, maxlength: 1000 },
        { name: 'status', label: 'Status', options: [['open', 'Still open'], ['solved', 'Solved']], value: c.status === 'open' ? 'solved' : c.status, wide: true },
      ], 'Send answer', async (v) => { await api.write(['update', `stay_complaints/${c.id}`, { ...v, answeredAt: api.now() }]); toast('Answer sent', 'good'); close(); }),
    ].filter(Boolean), { side: true });
  }
}

export function reportsTab({ page, rows, ready, pageFeed, pick, redraw, title, links, settings, setFeed }) {
  const all = pageFeed('stay_bookings', {});
  let period = 'month';
  const now = today(), year = Number(now.slice(0, 4)), month = Number(now.slice(5, 7));
  const starts = { month: now.slice(0, 7), before: month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`, year: String(year), last: String(year - 1), '': '' };

  const report = () => {
    const cities = new Map();
    for (const b of rows(all)) {
      if (!b.checkIn?.startsWith(starts[period])) continue;
      const p = payoutOf(rows, settings(), b);
      // The name a city has now, also when it was renamed after the stay.
      const { country, city } = placeOf(rows, b) ?? p;
      const key = [country, city, b.currency].join('|');
      if (!cities.has(key)) cities.set(key, { country: country || 'Not known', city, currency: b.currency, asked: 0, stays: 0, nights: 0, got: 0, commission: 0, owner: 0, cancelled: 0 });
      const c = cities.get(key);
      c.asked++;
      if (['confirmed', 'cancel_asked'].includes(b.status)) { c.stays++; c.nights += b.nights; }
      if (b.status === 'cancelled') c.cancelled++;
      if (b.payState?.test) continue;
      const s = shares(b, p);
      c.got += s.got;
      if (p.status === 'paid') { c.commission += p.commission; c.owner += p.amount; } else if (isDue(b, p)) { c.commission += s.commission; c.owner += s.owner; }
    }
    for (const c of cities.values()) {
      const rated = rows('stay_properties').filter((p) => p.country === c.country && p.city === c.city && p.reviews > 0);
      const n = rated.reduce((a, p) => a + p.reviews, 0);
      c.rating = n ? (rated.reduce((a, p) => a + p.rating * p.reviews, 0) / n).toFixed(1) : '';
    }
    return [...cities.values()].sort((a, b) => a.country.localeCompare(b.country) || a.city.localeCompare(b.city));
  };
  const count = (list, k) => list.reduce((a, c) => a + c[k], 0);

  page(title, 'How each city and country is doing', [links,
    pick('Stays that begin', [['month', 'This month'], ['before', 'Last month'], ['year', 'This year'], ['last', 'Last year'], ['', 'All time']], (v) => { period = v; redraw(); }, period)],
  () => ready(all, 'stay_payouts', 'stay_properties', setFeed) ?? (() => {
    const list = report();
    const lands = [...new Set(list.map((c) => `${c.country}|${c.currency}`))].map((k) => list.filter((c) => `${c.country}|${c.currency}` === k));
    return [h('p', { class: 'note' }, 'A stay counts in the month it begins. “Received” is what guests paid and did not get back. Commission counts once the stay is over, before the fees of Stripe or the bank.'),
      ...lands.map((cs) => h('div', { class: 'stats' }, [[cs[0].country, String(count(cs, 'stays')), `${many(count(cs, 'nights'), 'night')}, ${count(cs, 'cancelled')} cancelled`],
        ['Received', units(count(cs, 'got'), cs[0].currency), cs[0].country], ['TEHCS commission', units(count(cs, 'commission'), cs[0].currency), cs[0].country], ['Owners’ share', units(count(cs, 'owner'), cs[0].currency), 'Paid, or to pay now']]
        .map(([a, b, c], i) => h('section', { class: 'card stat' }, h('span', {}, h('small', {}, a), h('strong', {}, i ? b : `${b} ${b === '1' ? 'stay' : 'stays'}`), h('small', {}, c)))))),
      h('div', { class: 'card flush' }, table([
        ['City', (c) => h('span', {}, h('b', {}, c.city), h('small', {}, c.country))], ['Requests', (c) => String(c.asked)], ['Stays', (c) => String(c.stays)], ['Nights', (c) => String(c.nights)], ['Cancelled', (c) => String(c.cancelled)],
        ['Received', (c) => units(c.got, c.currency), 'nowrap'], ['Commission', (c) => units(c.commission, c.currency), 'nowrap'], ['Owners’ share', (c) => units(c.owner, c.currency), 'nowrap'], ['Rating', (c) => c.rating && `${c.rating} of 5`, 'nowrap'],
      ], list, null, 'No bookings in this time.'))];
  })(), button('Download for Excel', () => {
    const list = report();
    if (!list.length) { toast('There is nothing to download.'); return; }
    saveCsv('tehcs-stays', [['Country', (c) => c.country], ['City', (c) => c.city], ['Currency', (c) => c.currency], ['Requests', (c) => c.asked], ['Stays', (c) => c.stays], ['Nights', (c) => c.nights], ['Cancelled', (c) => c.cancelled], ['Received', (c) => c.got / 100], ['Commission', (c) => c.commission / 100], ['Owners share', (c) => c.owner / 100], ['Rating', (c) => c.rating]], list);
  }, { ic: 'download' }));
}
