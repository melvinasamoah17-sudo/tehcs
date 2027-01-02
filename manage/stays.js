// TEHCS Stays: places to stay, their owners, the cities and the switches.
// Same data as lib/services/stay_service.dart in the mobile app: keep the
// two in step.
import { h, button, empty, badge, dialog, confirmBox, form, friendly, table, toast, when, isoDay } from './ui.js';
import { shrink } from './store.js';
import { bookingsTab, placeCalendar } from './stay_bookings.js';
import { payoutsTab, problemsTab, reportsTab } from './stay_money.js';

const TYPES = ['Apartment', 'Serviced apartment', 'Studio', 'House', 'Villa', 'Guest house', 'Hotel room', 'Private room'];
const FACILITIES = ['Wi-Fi', 'Air conditioning', 'Heating', 'Kitchen', 'Hot water', 'Washing machine', 'TV', 'Workspace', 'Parking', 'Security', 'Backup power', 'Water storage', 'Lift', 'Balcony', 'Garden', 'Swimming pool', 'Gym', 'Cot', 'Step-free access', 'Smoke alarm'];
// [id, name, the price it needs]
const LENGTHS = [['short', 'Short stays', 'nightly'], ['weekly', 'Weekly stays', 'weekly'], ['extended', 'Extended stays', 'weekly'], ['monthly', 'Monthly furnished rentals', 'monthly']];
const UNITS = { nightly: 'night', weekly: 'week', monthly: 'month' };
const MAX_PHOTOS = 12;
const LAUNCH = [
  ['Accra', 'Greater Accra Region', 'Ghana', 'GHS'], ['Kumasi', 'Ashanti Region', 'Ghana', 'GHS'],
  ['Takoradi', 'Western Region', 'Ghana', 'GHS'], ['Koforidua', 'Eastern Region', 'Ghana', 'GHS'],
  ['London', 'Greater London', 'United Kingdom', 'GBP'], ['Birmingham', 'West Midlands', 'United Kingdom', 'GBP'],
  ['Manchester', 'Greater Manchester', 'United Kingdom', 'GBP'],
];
export const DEFAULTS = { open: false, ownersOpen: false, monthly: false, commissionShort: 12, commissionMonthly: 8, fullRefundDays: 7, halfRefundDays: 2 };

const cityId = (name, country) => `${country}-${name}`.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const cash = (n, currency) => {
  const t = n.toLocaleString('en-GB', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
  return { GHS: `GH₵ ${t}`, GBP: `£${t}` }[currency] ?? `${currency} ${t}`;
};
const prices = (p) => Object.keys(UNITS).filter((k) => p[k]).map((k) => `${cash(p[k], p.currency)} a ${UNITS[k]}`);
export const isUK = (country) => (country === 'United Kingdom' ? true : country === 'Ghana' ? false : null);
const safe = (u) => (/^https:\/\//.test(u ?? '') ? u : '');
const about = (x) => Math.round(x * 100) / 100;
const stateOf = (p) => {
  if (p.status === 'pending') return ['Waiting for you', 'pending'];
  if (p.status === 'rejected') return ['Not approved', 'cancelled'];
  if (p.status === 'suspended') return ['Paused by you', 'cancelled'];
  if (p.ownerOk === false) return ['Owner is paused', 'cancelled'];
  return p.active ? ['Approved', 'complete'] : ['Hidden by the owner', ''];
};
const ownerState = (o) => ({ approved: ['Approved', 'complete'], suspended: ['Paused', 'cancelled'] }[o.status] ?? ['Waiting for you', 'pending']);

export function staysPage(tab, tools) {
  const { api, page, act, rows, ready, pageFeed, searchBox, pick, has, facts, contact, redraw } = tools;
  const tabs = [['bookings', 'Bookings'], ['payouts', 'Pay owners'], ['problems', 'Problems and reviews'], ['places', 'Places'], ['owners', 'Owners'], ['cities', 'Cities'], ['reports', 'Reports'], ['settings', 'Settings']];
  if (!tabs.some(([k]) => k === tab)) tab = 'bookings';
  const cityFeed = pageFeed('stay_cities', {}), setFeed = pageFeed('stay_settings', {}), hidden = pageFeed('stay_private', {}), calendars = pageFeed('stay_calendar', {});
  const links = h('nav', { class: 'segments', 'aria-label': 'Stays pages' }, tabs.map(([k, t]) => h('a', { href: `#stays/${k}`, 'aria-current': k === tab ? 'page' : null }, t)));
  const settings = () => ({ ...DEFAULTS, ...rows(setFeed).find((x) => x.id === 'main') });
  const cities = () => [...rows(cityFeed)].sort((a, b) => a.country.localeCompare(b.country) || a.name.localeCompare(b.name));
  const places = () => rows('stay_properties');
  const owner = (p) => rows('stay_owners').find((o) => o.id === p.ownerId);
  let q = '', filter = '';
  const search = (label) => searchBox(label, (v) => { q = v; redraw(); });
  const first = (a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1);
  const title = 'TEHCS Stays';
  const state = () => h('p', { class: 'note' }, settings().open ? 'Customers can see TEHCS Stays in the app.' : 'Hidden: customers cannot see TEHCS Stays yet. You switch it on under Settings.');

  if (tab === 'bookings') {
    bookingsTab({ ...tools, title, links, settings, hidden, calendars, setFeed });
  } else if (['payouts', 'problems', 'reports'].includes(tab)) {
    ({ payouts: payoutsTab, problems: problemsTab, reports: reportsTab })[tab]({ ...tools, title, links, settings, hidden, setFeed });
  } else if (tab === 'places') {
    page(title, 'Places to stay, added by owners or by you', [links, search('Search places'),
      pick('Show', [['', 'All places'], ['pending', 'Waiting for you'], ['approved', 'Approved'], ['suspended', 'Paused'], ['rejected', 'Not approved']], (v) => { filter = v; redraw(); })],
    () => ready('stay_properties', 'stay_owners', cityFeed, setFeed, hidden) ?? [state(), sums(), h('div', { class: 'card flush' }, table([
      ['Place', (p) => h('span', {}, h('b', {}, p.title), h('small', {}, p.type))],
      ['City', (p) => h('span', {}, p.city, h('small', {}, p.country))],
      ['Owner', (p) => p.ownerName],
      ['Price', (p) => h('span', {}, prices(p)[0], h('small', {}, prices(p).slice(1).join(', ')))],
      ['Status', (p) => badge(...stateOf(p))],
      ['Added', (p) => when(p.createdAt), 'nowrap'],
    ], places().filter((p) => (!filter || p.status === filter) && has(q, p.title, p.city, p.country, p.area, p.ownerName)).sort(first), placePanel,
    q || filter ? 'No places match.' : 'No places yet. Owners add them in the app, or you add one here.'))].filter(Boolean),
    button('Add a place', () => placeForm(), { kind: 'primary', ic: 'plus' }));
  } else if (tab === 'owners') {
    page(title, 'People who let places, or asked to', [links, search('Search owners')], () => ready('stay_owners', 'stay_properties') ?? (() => {
      const list = rows('stay_owners').filter((o) => has(q, o.name, o.email, o.phone, o.based)).sort((a, b) => first(a, b) || a.name.localeCompare(b.name));
      if (!list.length) return empty(q ? 'No owners match.' : 'Nobody has asked yet. Owners ask under “List your property” in the app, once you switch that on under Settings.');
      return h('div', { class: 'cards' }, list.map((o) => h('section', { class: 'card' },
        h('header', {}, h('h2', {}, o.name), badge(...ownerState(o))),
        h('p', { class: 'text' }, o.about),
        facts([['Who', o.kind], ['Based in', o.based], ['Email', o.email], ['Phone', o.phone], ['Asked', when(o.createdAt)], ['Places', String(places().filter((p) => p.ownerId === o.id).length)]]),
        contact(o.email, o.phone, 'TEHCS Stays', o.status === 'approved' ? '' : `Hello ${o.name}, this is TEHCS about your request to list your property on TEHCS Stays.`),
        h('div', { class: 'actions start' },
          o.status !== 'approved' && button('Approve', () => setOwner(o, true), { kind: 'primary' }),
          o.status !== 'suspended' && button(o.status === 'pending' ? 'Say no' : 'Pause', () => setOwner(o, false), { kind: 'danger' })))));
    })());
  } else if (tab === 'cities') {
    page(title, 'Where customers can look for a place', [links], () => ready(cityFeed, 'stay_properties') ?? (cities().length
      ? h('div', { class: 'card flush' }, table([
        ['City', (c) => h('b', {}, c.name)], ['Region', (c) => c.region], ['Country', (c) => c.country], ['Currency', (c) => c.currency],
        ['Places', (c) => String(places().filter((p) => p.cityId === c.id).length)],
        ['Status', (c) => badge(c.active ? 'Open' : 'Closed', c.active ? 'complete' : 'cancelled')],
      ], cities(), cityForm, ''))
      : h('section', { class: 'card' }, h('p', {}, 'No cities yet. Start with your launch cities: Accra, Kumasi, Takoradi, Koforidua, London, Birmingham and Manchester.'),
        h('div', { class: 'actions start' }, button('Add the 7 launch cities', () => act(() => api.write(...LAUNCH.map(([name, region, country, currency]) => ['set', `stay_cities/${cityId(name, country)}`, { name, region, country, currency, active: true, createdAt: api.now() }])), 'Cities added'), { kind: 'primary' })))),
    button('Add a city', () => cityForm(), { kind: 'primary', ic: 'plus' }));
  } else {
    page(title, 'The switches, commission and cancellation rule', [links], () => ready(setFeed, 'stay_properties') ?? (() => {
      const s = settings();
      const line = (name, on, text, change) => h('section', { class: 'card' },
        h('header', {}, h('h2', {}, name), badge(on ? 'On' : 'Off', on ? 'complete' : 'cancelled')),
        h('p', {}, text), h('div', { class: 'actions start' }, button(on ? 'Switch off' : 'Switch on', change, { kind: on ? '' : 'primary', 'aria-label': `Switch ${on ? 'off' : 'on'}: ${name}` })));
      const ask = (key, on, question) => async () => {
        if (await confirmBox(on ? 'Switch this on?' : 'Switch this off?', question, on ? 'Switch on' : 'Switch off', !on)) await act(() => api.write(['set', 'stay_settings/main', { [key]: on }]), on ? 'Switched on' : 'Switched off');
      };
      const ok = places().filter((p) => p.status === 'approved' && p.active && p.ownerOk !== false).length;
      return h('div', { class: 'cards' },
        line('Owners can register', s.ownersOpen, 'Shows “List your property” in the app. You still approve every owner and every place.',
          ask('ownersOpen', !s.ownersOpen, s.ownersOpen ? 'New owners cannot register. Owners you approved keep their places.' : 'Everyone with the app sees “List your property” and can ask you to become an owner.')),
        line('Customers can see TEHCS Stays', s.open, 'Shows TEHCS Stays on the home page of the app. Customers ask for dates and you confirm each stay. UK guests can then pay by card in the app. In Ghana you tell them how to pay and record it here.',
          ask('open', !s.open, s.open ? 'TEHCS Stays disappears from the app for customers.' : `Every customer can see TEHCS Stays. ${ok ? `${ok} approved ${ok === 1 ? 'place is' : 'places are'} ready.` : 'There is no approved place yet, so the page would be empty.'}`)),
        line('Monthly rentals', s.monthly, 'Renting by the month can count as a tenancy, with its own laws in Ghana and the UK. Get legal advice before you switch this on.',
          ask('monthly', !s.monthly, s.monthly ? 'Monthly prices disappear from the app.' : 'Only go on if a lawyer has checked this for Ghana and the UK.')),
        h('section', { class: 'card' }, h('header', {}, h('h2', {}, 'Commission and cancelling')),
          facts([['Stays', `${s.commissionShort}%`], ['Monthly rentals', `${s.commissionMonthly}% of the first month`], ['All money back', `${s.fullRefundDays} days before check-in`], ['Half back', s.halfRefundDays < s.fullRefundDays ? `${s.halfRefundDays} days before check-in` : 'Never']]),
          h('div', { class: 'actions start' }, button('Change', ratesForm))));
    })());
  }

  function ratesForm() {
    const s = settings();
    dialog('Commission and cancelling', (close) => form([
      { name: 'commissionShort', label: 'Commission on stays (%)', type: 'number', min: 0, max: 100, step: '0.1', value: s.commissionShort, required: true },
      { name: 'commissionMonthly', label: 'Commission on the first month of a monthly rental (%)', type: 'number', min: 0, max: 100, step: '0.1', value: s.commissionMonthly, required: true },
      { name: 'fullRefundDays', label: 'All money back: days before check-in', type: 'number', min: 0, max: 90, step: 1, value: s.fullRefundDays, required: true },
      { name: 'halfRefundDays', label: 'Half back: days before check-in', type: 'number', min: 0, max: 90, step: 1, value: s.halfRefundDays, required: true, hint: 'After that there is no refund. Use the same number as above for no half refund.' },
    ], 'Save', async (v) => {
      const n = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Number(x)]));
      if (n.halfRefundDays > n.fullRefundDays) throw friendly('“Half back” cannot be more days than “All money back”.');
      await api.write(['set', 'stay_settings/main', n]);
      toast('Saved. The app shows it straight away.', 'good');
      close();
    }));
  }

  function sums() {
    const waiting = places().filter((p) => p.status === 'pending').length + rows('stay_owners').filter((o) => o.status === 'pending').length;
    return waiting > 0 && h('p', { class: 'note' }, `${waiting} ${waiting === 1 ? 'owner or place waits' : 'owners and places wait'} for your answer.`);
  }

  async function setOwner(o, yes) {
    const theirs = places().filter((p) => p.ownerId === o.id && p.ownerOk !== yes);
    const sure = await (yes
      ? confirmBox(`Approve ${o.name}?`, 'Only approve after you have seen their ID and proof that they own the property or may let it. They can then add places, and you check each one.', 'Approve', false)
      : confirmBox(o.status === 'pending' ? `Say no to ${o.name}?` : `Pause ${o.name}?`, 'They cannot add or change places, and customers cannot see the ones they have. You can approve them again later.', o.status === 'pending' ? 'Say no' : 'Pause'));
    if (sure) await act(() => api.write(['update', `stay_owners/${o.id}`, { status: yes ? 'approved' : 'suspended', checkedAt: api.now() }], ...theirs.map((p) => ['update', `stay_properties/${p.id}`, { ownerOk: yes }])), yes ? `${o.name} can add places now` : `${o.name} is paused`);
  }

  function placePanel(p) {
    const at = rows(hidden).find((x) => x.id === p.id) ?? {};
    const o = owner(p);
    dialog(p.title, (close) => {
      const tell = (text) => {
        close();
        if (o) dialog(`Tell ${o.name}`, () => [h('p', { class: 'text card' }, text), contact(o.email, o.phone, 'Your place on TEHCS Stays', text, isUK(p.country))]);
      };
      // Stops an answer about words or photos that changed while this was open.
      const answer = (data, done, text) => async () => {
        if (await act(() => api.transact([`stay_properties/${p.id}`], ([now]) => {
          if (!now) throw friendly('This place was deleted.');
          if (now.updatedAt?.getTime() !== p.updatedAt?.getTime()) throw friendly('The owner has just changed this place. Close this, open it again and look once more.');
          return [['update', `stay_properties/${p.id}`, { ...data, checkedAt: api.now() }]];
        }), done)) tell(text);
      };
      const why = (status, label, text) => dialog(label, (shut) => form([
        { name: 'reason', label: 'Why? The owner sees this.', type: 'textarea', required: true, wide: true, maxlength: 500 },
      ], label, async (v) => { shut(); await answer({ status, reason: v.reason }, 'Saved', `${text} ${v.reason}`)(); }));
      const urls = (p.images ?? []).filter(safe);
      const spot = Number.isFinite(at.lat) && Number.isFinite(at.lng);
      return [
        badge(...stateOf(p)), p.reason && h('p', { class: 'note' }, p.reason),
        h('div', { class: 'photos' }, urls.map((u) => h('a', { href: u, target: '_blank', rel: 'noopener' }, h('img', { src: u, alt: 'Photo of the place', loading: 'lazy' })))),
        h('p', { class: 'text' }, p.description),
        facts([['What', p.type], ['Where', [p.area, p.city, p.region, p.country].filter(Boolean).join(', ')],
          ['Exact address', [at.detail, at.address].filter(Boolean).join(', ') || 'Not given'], ['Prices', prices(p).join('\n')],
          ['Stays', LENGTHS.filter(([k]) => p.lengths?.includes(k)).map(([, t]) => t).join(', ')],
          ['Space', `${p.guests} guests, ${p.bedrooms} bedrooms, ${p.beds} beds, ${p.bathrooms} bathrooms`],
          ['Fewest nights', String(p.minNights ?? 1)], ['Has', (p.facilities ?? []).join(', ')], ['Check-in and out', `From ${p.checkIn}, by ${p.checkOut}`],
          ['House rules', p.houseRules], ['Owner', p.ownerName], ['Contact', at.contact], ['Changed', when(p.updatedAt)]]),
        spot && h('div', { class: 'actions start' }, h('a', { class: 'btn', target: '_blank', rel: 'noopener', href: `https://www.google.com/maps/search/?api=1&query=${at.lat},${at.lng}` }, 'Open map')),
        o && h('div', {}, h('h3', {}, 'The owner'), contact(o.email, o.phone, 'Your place on TEHCS Stays', '', isUK(p.country))),
        h('div', { class: 'actions start' },
          p.status !== 'approved' && button('Approve', answer({ status: 'approved', reason: '' }, 'Approved', `Hello ${p.ownerName}, TEHCS has approved “${p.title}”.`), { kind: 'primary' }),
          p.status === 'pending' && button('Say no', () => why('rejected', 'Say no', `Hello ${p.ownerName}, we cannot approve “${p.title}” yet.`)),
          p.status === 'approved' && button('Pause', () => why('suspended', 'Pause', `Hello ${p.ownerName}, TEHCS has paused “${p.title}”.`)),
          button('Calendar', () => placeCalendar(p, { api, act, rows, calendars })),
          button('Edit', () => { close(); placeForm(p); }),
          button('Delete', async () => {
            if (rows('stay_bookings').some((b) => b.propertyId === p.id && ['confirmed', 'cancel_asked'].includes(b.status) && b.checkOut > isoDay(new Date()))) { toast('Guests are booked here. Cancel those bookings first.', 'bad'); return; }
            if (await confirmBox('Delete this place?', `${p.title} and its photos will be gone for good. To take it away for a while, pause it instead.`, 'Delete')
              && await act(() => api.write(['delete', `stay_properties/${p.id}`], ['delete', `stay_private/${p.id}`], ['delete', `stay_calendar/${p.id}`]), 'Deleted')) { urls.forEach(api.removeFile); close(); }
          }, { kind: 'danger' })),
      ].filter(Boolean);
    }, { side: true });
  }

  function cityForm(c) {
    const used = c ? places().filter((p) => p.cityId === c.id) : [];
    const known = [...new Set(cities().map((x) => x.country))];
    dialog(c ? `Edit ${c.name}` : 'Add a city', (close) => [used.length > 0 && h('p', { class: 'note' }, `${used.length} ${used.length === 1 ? 'place is' : 'places are'} in this city, so its country and currency stay as they are.`), form([
      { name: 'name', label: 'City', value: c?.name, required: true, maxlength: 60 },
      { name: 'region', label: 'Region', value: c?.region, required: true, maxlength: 60, hint: 'For example: Ashanti Region' },
      { name: 'country', label: 'Country', value: c?.country, required: true, maxlength: 60, list: known.length ? known : ['Ghana', 'United Kingdom'], readonly: used.length > 0 },
      { name: 'currency', label: 'Currency', value: c?.currency, required: true, pattern: '[A-Za-z]{3}', maxlength: 3, list: ['GHS', 'GBP'], title: 'Three letters, such as GHS or GBP.', hint: 'Three letters. Customers can only pay in GHS and GBP for now.', readonly: used.length > 0 },
      { name: 'active', label: 'Status', options: [['yes', 'Open'], ['no', 'Closed: customers do not see it']], value: c?.active === false ? 'no' : 'yes', wide: true },
    ], c ? 'Save' : 'Add city', async (v) => {
      const country = known.find((k) => k.toLowerCase() === v.country.toLowerCase()) ?? v.country;
      const data = { name: v.name, region: v.region, country, currency: v.currency.toUpperCase(), active: v.active === 'yes' };
      if (cities().some((x) => x.id !== c?.id && x.country === country && x.name.toLowerCase() === v.name.toLowerCase())) throw friendly('This city is already in the list.');
      const clash = cities().find((x) => x.id !== c?.id && x.country === country && x.currency !== data.currency);
      if (clash) throw friendly(`The other cities in ${country} use ${clash.currency}. Please use the same currency.`);
      if (c) await api.write(['update', `stay_cities/${c.id}`, data], ...used.map((p) => ['update', `stay_properties/${p.id}`, { city: data.name, region: data.region }]));
      else await api.write(['set', `stay_cities/${cityId(v.name, country) || crypto.randomUUID()}`, { ...data, createdAt: api.now() }]);
      toast(c ? 'City saved' : 'City added', 'good');
      close();
    })].filter(Boolean));
  }

  function placeForm(p) {
    const open = cities().filter((c) => c.active || c.id === p?.cityId);
    if (!open.length) { toast('Add a city first, under Cities.', 'bad'); return; }
    const at = (p && rows(hidden).find((x) => x.id === p.id)) ?? {};
    const kept = [...(p?.images ?? [])], removed = [];
    const ticks = (name, options, chosen) => h('div', { class: 'field wide' }, h('span', { class: 'label' }, name),
      h('div', { class: 'ticks' }, options.map(([v, t]) => h('label', {}, h('input', { type: 'checkbox', value: v, checked: chosen.includes(v) }), t))));
    const ticked = (el) => [...el.querySelectorAll('input:checked')].map((i) => i.value);
    const num = (name, label, value, min = 1) => ({ name, label, type: 'number', min, max: 50, step: 1, value, required: true });
    dialog(p ? 'Edit place' : 'Add a place', (close) => {
      const lengths = ticks('Stays offered', LENGTHS.map(([k, t]) => [k, t]), p?.lengths ?? ['short']);
      const facilities = ticks('What it has', FACILITIES.map((f) => [f, f]), p?.facilities ?? []);
      const el = form([
        { name: 'title', label: 'Name of the place', value: p?.title, required: true, wide: true, maxlength: 100 },
        { name: 'type', label: 'What is it?', options: [['', 'Choose…', true], ...TYPES], value: p?.type ?? '', required: true },
        { name: 'city', label: 'City', options: [['', 'Choose…', true], ...open.map((c) => [c.id, `${c.name}, ${c.country}`])], value: p?.cityId ?? '', required: true },
        { name: 'description', label: 'Description', type: 'textarea', value: p?.description, required: true, wide: true, maxlength: 3000 },
        { name: 'area', label: 'Neighbourhood', value: p?.area, required: true, maxlength: 80, hint: 'Customers see this.' },
        { name: 'address', label: 'Exact address', value: [at.detail, at.address].filter(Boolean).join(', '), required: true, maxlength: 500, hint: 'Customers do not see this.' },
        { name: 'spot', label: 'Place on the map', value: Number.isFinite(at.lat) ? `${at.lat}, ${at.lng}` : '', required: true, wide: true, hint: 'In Google Maps, right-click the building and click the two numbers at the top to copy them. Paste them here.' },
        ...(p?.ownerId ? [] : [
          { name: 'ownerName', label: 'Owner’s name', value: p?.ownerName, required: true, maxlength: 60, hint: 'Customers see this.' },
          { name: 'contact', label: 'Owner’s phone and email', value: at.contact, required: true, maxlength: 200, hint: 'Customers do not see this.' }]),
        num('guests', 'Guests', p?.guests ?? 2), num('bedrooms', 'Bedrooms', p?.bedrooms ?? 1, 0), num('beds', 'Beds', p?.beds ?? 1), num('bathrooms', 'Bathrooms', p?.bathrooms ?? 1),
        ...Object.entries(UNITS).map(([k, t]) => ({ name: k, label: `Price a ${t}`, type: 'number', min: 0.01, step: '0.01', value: p?.[k] ?? '' })),
        num('minNights', 'Fewest nights', p?.minNights ?? 1),
        { name: 'checkIn', label: 'Check in from', type: 'time', value: p?.checkIn || '14:00', required: true },
        { name: 'checkOut', label: 'Check out by', type: 'time', value: p?.checkOut || '11:00', required: true },
        { name: 'houseRules', label: 'House rules', type: 'textarea', value: p?.houseRules, wide: true, maxlength: 1500 },
        { name: 'photos', label: 'Add photos', type: 'file', accept: 'image/*', multiple: true, wide: true, hint: `Up to ${MAX_PHOTOS}. Only the owner’s own photos, never copied from another website.` },
      ], p ? 'Save changes' : 'Add place', async (v, f) => {
        const files = [...f.elements.photos.files];
        if (kept.length + files.length > MAX_PHOTOS) throw friendly(`Please use at most ${MAX_PHOTOS} photos.`);
        if (!kept.length && !files.length) throw friendly('Please add at least one photo.');
        const spot = v.spot.match(/^\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?$/)?.slice(1).map(Number);
        if (!spot || Math.abs(spot[0]) > 90 || Math.abs(spot[1]) > 180) throw friendly('Please paste the two numbers from Google Maps, such as 5.5561, -0.1823.');
        const chosen = ticked(lengths);
        if (!chosen.length) throw friendly('Please tick at least one kind of stay.');
        for (const [k, t, need] of LENGTHS) if (chosen.includes(k) && !v[need]) throw friendly(`${t} need a price a ${UNITS[need]}.`);
        const c = open.find((x) => x.id === v.city);
        const needed = new Set(LENGTHS.filter(([k]) => chosen.includes(k)).map(([, , n]) => n));
        const data = {
          title: v.title, type: v.type, description: v.description, houseRules: v.houseRules, area: v.area,
          cityId: c.id, city: c.name, region: c.region, country: c.country, currency: c.currency,
          lat: about(spot[0]), lng: about(spot[1]), lengths: LENGTHS.map(([k]) => k).filter((k) => chosen.includes(k)), facilities: ticked(facilities),
          ...Object.fromEntries(Object.keys(UNITS).map((k) => [k, needed.has(k) ? Number(v[k]) : null])),
          ...Object.fromEntries(['guests', 'bedrooms', 'beds', 'bathrooms', 'minNights'].map((k) => [k, Number(v[k])])),
          checkIn: v.checkIn, checkOut: v.checkOut, updatedAt: api.now(),
          ...(!p?.ownerId && { ownerName: v.ownerName }),
        };
        const same = v.address === [at.detail, at.address].filter(Boolean).join(', ');
        const secret = { ownerId: p?.ownerId ?? '', ...(same ? { detail: at.detail ?? '', address: at.address ?? '' } : { detail: '', address: v.address }), lat: spot[0], lng: spot[1], ...(!p?.ownerId && { contact: v.contact }) };
        const added = [];
        const id = p?.id ?? crypto.randomUUID();
        try {
          for (const file of files) added.push(await api.upload('stays', await shrink(file)));
          data.images = [...kept, ...added];
          await api.write(p ? ['update', `stay_properties/${id}`, data]
            : ['set', `stay_properties/${id}`, { ...data, ownerId: '', ownerOk: true, active: true, status: 'approved', reason: '', createdAt: api.now() }],
          ['set', `stay_private/${id}`, secret]);
        } catch (e) { added.forEach(api.removeFile); throw e; }
        removed.forEach(api.removeFile);
        toast(p ? 'Place saved' : 'Place added and approved', 'good');
        close();
      });
      el.elements.nightly.closest('.field').before(lengths);
      el.elements.houseRules.closest('.field').before(facilities);
      if (kept.length) el.elements.photos.closest('.field').before(h('div', { class: 'field wide' }, h('span', { class: 'label' }, 'Photos now'), h('div', { class: 'photos' }, kept.map((u) => {
        const t = h('div', { class: 'kept' }, h('img', { src: safe(u), alt: 'Photo of the place' }), button('Remove', () => { kept.splice(kept.indexOf(u), 1); removed.push(u); t.remove(); }, { kind: 'link' }));
        return t;
      }))));
      return [!p && h('p', { class: 'note' }, 'For owners who do not use the app. Check their ID and proof that they may let it first: a place you add here is approved straight away.'),
        p?.ownerId && h('p', { class: 'note' }, `Added by ${p.ownerName}. Your changes do not need approval.`), el].filter(Boolean);
    });
  }
}
