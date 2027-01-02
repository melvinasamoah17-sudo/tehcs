// TEHCS Stays: requests, bookings and the calendar of each place. Dates and
// prices follow lib/services/stay_booking.dart in the mobile app: keep the two
// in step. A night is the evening the guest sleeps there, as '2027-01-31'.
import { h, button, badge, dialog, form, friendly, table, toast, when, isoDay, two } from './ui.js';
import { cash, isUK } from './stays.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const utc = (iso) => new Date(`${iso}T00:00:00Z`);
const iso = (d) => d.toISOString().slice(0, 10);
const plus = (day, n) => iso(new Date(utc(day).getTime() + n * 864e5));
const today = () => isoDay(new Date());
export const nightsBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
const nightList = (b) => Array.from({ length: nightsBetween(b.checkIn, b.checkOut) }, (_, i) => plus(b.checkIn, i));
const nice = (day) => { const d = utc(day); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`; };
const span = (b) => `${nice(b.checkIn)} to ${nice(b.checkOut)}`;
const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** What a stay costs: the cheapest price that fits, or null. */
export function stayTotal(p, s, nights) {
  if (nights < 1 || nights > 365 || nights < (p.minNights ?? 1)) return null;
  const has = (k, price) => p.lengths?.includes(k) && p[price] > 0;
  const all = [
    has('short', 'nightly') && nights < 28 && p.nightly * nights,
    ((has('weekly', 'weekly') && nights >= 7 && nights < 28) || (has('extended', 'weekly') && nights >= 14)) && (p.weekly * nights) / 7,
    s.monthly && has('monthly', 'monthly') && nights >= 30 && (p.monthly * nights) / 30,
  ].filter(Boolean);
  return all.length ? Math.round(Math.min(...all) * 100) / 100 : null;
}

const late = (b) => b.status === 'requested' && b.checkIn < today();
const done = (b) => b.status === 'confirmed' && b.checkOut <= today();
export const needsYou = (b) => b.status === 'cancel_asked' || (b.status === 'requested' && !late(b));
const stateOf = (b) => (done(b) ? ['Finished', 'complete'] : late(b) ? ['Not answered in time', 'cancelled'] : {
  requested: ['Waiting for you', 'pending'], confirmed: ['Confirmed', 'complete'], declined: ['Not available', 'cancelled'],
  cancel_asked: ['Wants to cancel', 'pending'], cancelled: ['Cancelled', 'cancelled'],
}[b.status] ?? [b.status, '']);

/** Which refund the rule gives, counted from the moment the guest asked. */
export function refundRule(b, s, asked = new Date()) {
  const days = nightsBetween(isoDay(asked), b.checkIn);
  if (days >= s.fullRefundDays) return { part: 1, text: 'All money back' };
  if (days >= s.halfRefundDays) return { part: 0.5, text: 'Half back' };
  return { part: 0, text: 'No refund' };
}

/** The calendar record with nights added or taken out. Old nights go. */
function withNights(cal, place, booked) {
  const keep = Object.fromEntries(Object.entries(booked).filter(([d]) => d >= plus(today(), -60)));
  const last = Object.keys(keep).sort().at(-1);
  return {
    ownerId: place.ownerId ?? '', blocked: (cal?.blocked ?? []).filter((d) => d >= today()), booked: keep,
    // Until this moment the owner can't delete the place.
    bookedUntil: last ? utc(plus(last, 1)) : new Date(0),
  };
}

export function bookingsTab({ api, page, act, rows, ready, pageFeed, searchBox, pick, has, facts, contact, redraw, title, links, settings, hidden, calendars, setFeed }) {
  const contacts = pageFeed('stay_contacts', {});
  let q = '', filter = 'open';
  const wanted = (b) => (!filter ? true : filter === 'open' ? needsYou(b) : filter === 'coming' ? b.status === 'confirmed' && !done(b) : done(b));
  page(title, 'Who wants to stay, and who is coming', [links, searchBox('Search bookings', (v) => { q = v; redraw(); }),
    pick('Show', [['open', 'Waiting for you'], ['coming', 'Confirmed'], ['done', 'Finished'], ['', 'All bookings']], (v) => { filter = v; redraw(); }, filter)],
  () => ready('stay_bookings', 'stay_properties', 'stay_owners', contacts, hidden, calendars, setFeed) ?? [
    h('p', { class: 'note' }, settings().open ? 'Customers can see TEHCS Stays in the app.' : 'Hidden: customers cannot see TEHCS Stays yet. You switch it on under Settings.'),
    h('div', { class: 'card flush' }, table([
      ['Booking', (b) => h('b', {}, b.ref), 'nowrap'], ['Guest', (b) => b.guestName],
      ['Place', (b) => h('span', {}, h('b', {}, b.title), h('small', {}, b.city))],
      ['Dates', (b) => h('span', {}, span(b), h('small', {}, many(b.nights, 'night')))],
      ['Total', (b) => cash(b.total, b.currency), 'nowrap'],
      ['Owner says', (b) => ({ yes: 'Free', no: 'Not free' }[b.ownerSays] ?? (b.ownerId ? 'No answer yet' : 'Ask by phone'))],
      ['Status', (b) => badge(...stateOf(b))],
    ], rows('stay_bookings').filter((b) => wanted(b) && has(q, b.ref, b.guestName, b.title, b.city)).sort((a, b) => (filter === 'open' || filter === 'coming' ? a.checkIn.localeCompare(b.checkIn) : b.checkIn.localeCompare(a.checkIn))),
    panel, filter === 'open' && !q ? 'Nobody waits for your answer.' : 'No bookings found.'))]);

  function panel(b) {
    const s = settings();
    const place = rows('stay_properties').find((p) => p.id === b.propertyId);
    const owner = rows('stay_owners').find((o) => o.id === b.ownerId);
    const secret = rows(hidden).find((x) => x.id === b.propertyId) ?? {};
    const guest = rows(contacts).find((x) => x.id === b.id) ?? {};
    const cal = rows(calendars).find((x) => x.id === b.propertyId);
    const clash = nightList(b).filter((d) => (cal?.booked?.[d] && cal.booked[d] !== b.id) || cal?.blocked?.includes(d));
    const should = place && stayTotal(place, s, b.nights);
    const uk = isUK(place?.country);
    const paths = [`stay_bookings/${b.id}`, `stay_calendar/${b.propertyId}`];
    const same = (now, ...states) => {
      if (!now) throw friendly('This booking no longer exists.');
      if (!states.includes(now.status)) throw friendly('This booking has just changed. Close this and open it again.');
    };

    dialog(`Booking ${b.ref}`, (close) => {
      const tell = (text) => { close(); dialog(`Tell ${b.guestName}`, () => [h('p', { class: 'text card' }, text), contact(guest.email, guest.phone, `Your TEHCS stay ${b.ref}`, text, uk)]); };
      const hello = `Hello ${b.guestName}, this is TEHCS about your stay ${b.ref}: ${b.title}, ${span(b)}.`;

      const confirm = () => dialog('Confirm this stay', (shut) => [
        h('p', { class: 'note' }, 'The guest then sees the exact address. If you want the money first, agree that with the guest before you confirm.'),
        form([
          { name: 'total', label: `Total for the guest (${b.currency})`, type: 'number', min: 0.01, step: '0.01', value: b.total, required: true, wide: true },
          { name: 'payInfo', label: 'How to pay TEHCS', type: 'textarea', value: '', required: true, wide: true, maxlength: 500, hint: 'For example the mobile money number and name, or the bank details.' },
        ], 'Confirm stay', async (v) => {
          const total = Number(v.total);
          await api.transact(paths, ([now, fresh]) => {
            same(now, 'requested');
            const gone = nightList(now).filter((d) => fresh?.booked?.[d] || fresh?.blocked?.includes(d));
            if (gone.length) throw friendly(`These nights are already taken: ${gone.map(nice).join(', ')}. You cannot confirm this stay.`);
            return [
              ['update', paths[0], { status: 'confirmed', total, payInfo: v.payInfo, reason: '', address: [secret.detail, secret.address].filter(Boolean).join(', '), lat: secret.lat ?? null, lng: secret.lng ?? null, confirmedAt: api.now(), updatedAt: api.now() }],
              ['set', paths[1], withNights(fresh, b, { ...fresh?.booked, ...Object.fromEntries(nightList(now).map((d) => [d, b.id])) })],
            ];
          });
          toast('Stay confirmed', 'good');
          shut();
          tell(`${hello} It is confirmed. The total is ${cash(total, b.currency)}. ${v.payInfo}`);
        })]);

      const because = (label, text, save) => dialog(label, (shut) => form([
        { name: 'reason', label: 'Why? The guest sees this.', type: 'textarea', required: true, wide: true, maxlength: 500 },
      ], label, async (v) => { await save(v.reason); toast('Saved', 'good'); shut(); tell(`${hello} ${text} ${v.reason}`); }));
      const decline = () => because('Not available', 'We cannot confirm it.', (reason) => api.transact(paths.slice(0, 1), ([now]) => {
        same(now, 'requested');
        return [['update', paths[0], { status: 'declined', reason, updatedAt: api.now() }]];
      }));
      const cancel = () => because('Cancel stay', 'It is cancelled.', (reason) => api.transact(paths, ([now, fresh]) => {
        same(now, 'confirmed', 'cancel_asked');
        const booked = Object.fromEntries(Object.entries(fresh?.booked ?? {}).filter(([, id]) => id !== b.id));
        return [['update', paths[0], { status: 'cancelled', reason, updatedAt: api.now() }], ['set', paths[1], withNights(fresh, b, booked)]];
      }));
      const keep = () => act(() => api.transact(paths.slice(0, 1), ([now]) => {
        same(now, 'cancel_asked');
        return [['update', paths[0], { status: 'confirmed', updatedAt: api.now() }]];
      }), 'The stay goes on').then((ok) => ok && close());

      const rule = ['confirmed', 'cancel_asked'].includes(b.status) && !done(b) && refundRule(b, s, b.cancelAskedAt ?? new Date());
      return [
        badge(...stateOf(b)), b.reason && h('p', { class: 'note' }, b.reason),
        b.status === 'requested' && clash.length > 0 && h('p', { class: 'problem' }, `Already taken: ${clash.map(nice).join(', ')}.`),
        b.status === 'requested' && place && should !== b.total && h('p', { class: 'problem' }, should == null ? 'This place no longer offers a stay this long. Check the price before you confirm.' : `The guest saw ${cash(b.total, b.currency)}, but the prices now give ${cash(should, b.currency)}. Check before you confirm.`),
        !place && h('p', { class: 'problem' }, 'This place was deleted.'),
        rule && h('p', { class: 'note' }, b.status === 'cancel_asked' ? `Asked to cancel on ${when(b.cancelAskedAt)}. Your rule: ${rule.text.toLowerCase()}${rule.part && rule.part < 1 ? ` (${cash(b.total * rule.part, b.currency)})` : ''}, if the guest has paid.` : `If it is cancelled now, your rule gives: ${rule.text.toLowerCase()}.`),
        facts([['Guest', b.guestName], ['Phone', guest.phone], ['Email', guest.email], ['Place', `${b.title}, ${b.city}`], ['Dates', span(b)], ['Stay', `${many(b.nights, 'night')}, ${many(b.guests, 'guest')}`],
          ['Total', cash(b.total, b.currency)], ['Note', b.note], ['How to pay', b.payInfo], ['Address', [secret.detail, secret.address].filter(Boolean).join(', ')], ['Asked', when(b.createdAt)]]),
        h('div', {}, h('h3', {}, 'The guest'), contact(guest.email, guest.phone, `Your TEHCS stay ${b.ref}`, hello, uk)),
        h('div', {}, h('h3', {}, 'The owner'), h('p', {}, `${place?.ownerName ?? owner?.name ?? ''}: ${{ yes: 'says it is free', no: 'says it is not free' }[b.ownerSays] ?? 'no answer yet'}`),
          owner ? contact(owner.email, owner.phone, 'A guest for your place', `Hello ${owner.name}, this is TEHCS. Is “${b.title}” free from ${span(b)}?`, uk) : secret.contact && h('p', {}, secret.contact)),
        h('div', { class: 'actions start' },
          b.status === 'requested' && !late(b) && place && button('Confirm', confirm, { kind: 'primary', disabled: clash.length > 0 }),
          b.status === 'requested' && button('Not available', decline),
          b.status === 'cancel_asked' && button('Keep the stay', keep),
          ['confirmed', 'cancel_asked'].includes(b.status) && !done(b) && button('Cancel stay', cancel, { kind: 'danger' })),
      ].filter(Boolean);
    }, { side: true });
  }
}

/** Shows and changes the free nights of one place. */
export function placeCalendar(p, { api, act, rows, calendars }) {
  let first = `${today().slice(0, 7)}-01`;
  const box = h('div', {});
  const draw = () => {
    const cal = rows(calendars).find((x) => x.id === p.id);
    const d = utc(first), year = d.getUTCFullYear(), month = d.getUTCMonth();
    const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate(), gap = (d.getUTCDay() + 6) % 7;
    const move = (n) => { first = iso(new Date(Date.UTC(year, month + n, 1))); draw(); };
    box.replaceChildren(
      h('div', { class: 'month-head' }, button('Before', () => move(-1), { disabled: first <= today() }), h('b', {}, `${MONTHS[month]} ${year}`), button('Next', () => move(1))),
      h('div', { class: 'month' }, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((t) => h('small', {}, t)), Array.from({ length: gap }, () => h('span')),
        Array.from({ length: days }, (_, i) => {
          const day = `${first.slice(0, 8)}${two(i + 1)}`;
          const booked = cal?.booked?.[day], blocked = cal?.blocked?.includes(day);
          return h('button', { type: 'button', disabled: day < today() || !!booked, class: booked ? 'booked' : blocked ? 'blocked' : '', 'aria-label': `${nice(day)}: ${booked ? 'booked' : blocked ? 'closed' : 'free'}`,
            onclick: async () => {
              const ok = await act(() => api.transact([`stay_calendar/${p.id}`], ([now]) => {
                if (now?.booked?.[day]) throw friendly('This night has just been booked.');
                const list = (now?.blocked ?? []).filter((x) => x !== day);
                return [['set', `stay_calendar/${p.id}`, { ...withNights(now, p, now?.booked ?? {}), blocked: blocked ? list : [...list, day] }]];
              }));
              if (ok) setTimeout(draw, 150);
            } }, String(i + 1));
        })));
  };
  draw();
  dialog(`Calendar: ${p.title}`, () => [h('p', {}, 'Click a night to close it, and again to open it. Green nights are booked through TEHCS, orange nights are closed.'), box]);
}
