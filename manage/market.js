// Twitch African Market: orders, products, areas and fees. TEHCS's own team
// does the shopping. Same lists and sums as lib/services/market_service.dart
// in the mobile app: keep the two in step.
import { h, button, empty, badge, dialog, confirmBox, form, friendly, table, toast, when, saveCsv } from './ui.js';
import { shrink } from './store.js';
import { isPaid, payText, recordForm, refundForm, sum } from './payments.js';

// Key, name, and products to start with: the admin adds units and prices.
const CATEGORIES = [
  ['vegetables', 'Fresh vegetables', ['Tomatoes', 'Onions', 'Fresh pepper', 'Garden eggs', 'Okra']],
  ['fish', 'Fish and seafood', ['Dry fish', 'Smoked fish', 'Kobi (salted tilapia)', 'Herrings', 'Prawns']],
  ['staples', 'African staples', ['Yam', 'Plantain', 'Cassava', 'Cocoyam', 'Gari']],
  ['spices', 'Spices and ingredients', ['Ginger', 'Garlic', 'Dawadawa', 'Prekese']],
  ['pantry', 'Pantry', ['Palm oil', 'Groundnut oil', 'Beans', 'Maize']],
  ['traditional', 'Traditional products', ['Shito', 'Sobolo', 'Tom brown']],
];
const categoryName = (k) => CATEGORIES.find(([x]) => x === k)?.[1] ?? k;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const DEFAULTS = { open: false, expressOn: false, feePercent: 10, feeMin: 20, expressFee: 0, expressUntil: '15:00', expressHours: 4, slots: [], closedDays: [], scheduleDays: 7, prebookDays: 30, payInfo: '' };

const STEPS = ['placed', 'confirmed', 'shopping', 'packed', 'on_the_way', 'completed'];
const NAMES = { placed: 'New', confirmed: 'Confirmed', shopping: 'Shopping', packed: 'Bought and packed', on_the_way: 'On the way', completed: 'Delivered', cancelled: 'Cancelled' };
const KINDS = { express: 'Express', scheduled: 'Scheduled', prebooked: 'Pre-booked' };
const cash = (n) => `GH₵ ${n.toFixed(2)}`;
const round = (n) => Math.round(n * 100) / 100;
// Ghana has the time of UTC all year.
const today = (ahead = 0) => new Date(Date.now() + ahead * 864e5).toISOString().slice(0, 10);
const nice = (iso) => { const d = new Date(`${iso}T00:00:00Z`); return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); };
const isOpen = (o) => !['completed', 'cancelled'].includes(o.status);
/** Paid, but cancelled: the money goes back. */
const refundLeft = (o) => (o.status === 'cancelled' && isPaid(o.payState) ? o.payState.amount - (o.payState.refunded ?? 0) : 0);
export const marketNeedsYou = (o) => o.status === 'placed' || refundLeft(o) > 0 || (o.status === 'confirmed' && isPaid(o.payState) && o.day <= today());
const stateOf = (o) => (refundLeft(o) ? ['Give money back', 'pending'] : o.status === 'confirmed' ? (isPaid(o.payState) ? ['Paid, to shop', 'active'] : ['Waiting for payment', 'pending'])
  : [NAMES[o.status] ?? o.status, { placed: 'pending', completed: 'complete', cancelled: 'cancelled' }[o.status] ?? 'active']);
const when2 = (o) => `${nice(o.day)}${o.slot ? `, ${o.slot}` : ''}`;
const shoppingFee = (s, items) => round(Math.max(s.feeMin, items * s.feePercent / 100));
const photo = (u) => (/^https:\/\//.test(u ?? '') ? u : '');

/** Orders hold the prices the customer's phone sent, so compare them. */
function warnings(o, products, s) {
  const out = [];
  for (const i of o.items) {
    const p = products.find((x) => x.id === i.productId);
    if (!p) out.push(`${i.name} is no longer in your list.`);
    else if (Math.abs((p.price ?? 0) - i.price) > .001) out.push(`${i.name} is ${cash(i.price)} in this order, but ${p.price ? cash(p.price) : 'without a price'} in your list.`);
    else if (p.available === false) out.push(`${i.name} is marked as not at the market now.`);
  }
  const items = round(o.items.reduce((a, i) => a + i.price * i.qty, 0));
  if (Math.abs(items - o.itemsTotal) > .01) out.push(`The items add up to ${cash(items)}, not ${cash(o.itemsTotal)}.`);
  if (Math.abs(shoppingFee(s, items) - o.shoppingFee) > .01) out.push(`The shopping fee is ${cash(o.shoppingFee)}, but your settings give ${cash(shoppingFee(s, items))}.`);
  if (o.day < today()) out.push('The delivery day has passed.');
  return out;
}

export function marketPage(tab, { api, page, act, rows, ready, pageFeed, searchBox, pick, has, facts, contact, openChat, mapLinks, redraw }) {
  const tabs = [['orders', 'Orders'], ['products', 'Products and prices'], ['areas', 'Areas'], ['settings', 'Settings']];
  if (!tabs.some(([k]) => k === tab)) tab = 'orders';
  const links = h('nav', { class: 'segments', 'aria-label': 'Market pages' }, tabs.map(([k, t]) => h('a', { href: `#market/${k}`, 'aria-current': k === tab ? 'page' : null }, t)));
  const setFeed = pageFeed('market_settings', {}), products = pageFeed('market_products', {}), areas = pageFeed('market_areas', {});
  const settings = () => ({ ...DEFAULTS, ...rows(setFeed).find((x) => x.id === 'main') });
  const title = 'Twitch African Market';
  let q = '', filter = tab === 'orders' ? 'open' : '';
  const search = (label) => searchBox(label, (v) => { q = v; redraw(); });
  const choose = (label, options) => pick(label, options, (v) => { filter = v; redraw(); }, filter);
  const sorted = () => [...rows(products)].sort((a, b) => a.name.localeCompare(b.name));
  const sellable = (p) => p.active && p.price > 0 && !!p.unit;
  const state = () => h('p', { class: 'note' }, settings().open ? 'Customers can see the market in the app.' : 'Hidden: customers cannot see the market yet. You open it under Settings.');

  if (tab === 'orders') ordersTab();
  else if (tab === 'products') productsTab();
  else if (tab === 'areas') areasTab();
  else settingsTab();

  // ── Orders ──
  function ordersTab() {
    page(title, 'What customers ordered, by delivery day', [links, search('Search orders'),
      choose('Show', [['open', 'To do'], ['today', 'For today'], ['tomorrow', 'For tomorrow'], ['completed', 'Delivered'], ['', 'All orders']])],
    () => ready('market_orders', products, setFeed) ?? (() => {
      const all = rows('market_orders');
      const list = all.filter((o) => ({ open: isOpen(o) || refundLeft(o) > 0, today: isOpen(o) && o.day === today(), tomorrow: isOpen(o) && o.day === today(1), completed: o.status === 'completed' }[filter] ?? true)
        && has(q, o.ref, o.customerName, o.phone, o.area, ...o.items.map((i) => i.name)))
        .sort((a, b) => (filter === 'completed' || !filter ? (b.createdAt ?? 0) - (a.createdAt ?? 0) : a.day.localeCompare(b.day) || (a.kind === 'express' ? -1 : 0) - (b.kind === 'express' ? -1 : 0) || a.slot.localeCompare(b.slot)));
      const stat = (label, n, small) => h('section', { class: 'card stat' }, h('span', {}, h('small', {}, label), h('strong', {}, String(n)), h('small', {}, small)));
      const count = (f) => all.filter(f).length;
      return [state(), h('div', { class: 'stats' },
        stat('New', count((o) => o.status === 'placed'), 'Wait for you to confirm'), stat('Waiting for payment', count((o) => o.status === 'confirmed' && !isPaid(o.payState)), 'Do not shop yet'),
        stat('For today', count((o) => isOpen(o) && o.day === today()), nice(today())), stat('For tomorrow', count((o) => isOpen(o) && o.day === today(1)), nice(today(1)))),
      h('div', { class: 'card flush' }, table([
        ['Order', (o) => h('span', {}, h('b', {}, o.ref), h('small', {}, KINDS[o.kind])), 'nowrap'], ['Customer', (o) => h('span', {}, h('b', {}, o.customerName), h('small', {}, o.phone))],
        ['Delivery', (o) => h('span', {}, when2(o), h('small', {}, o.area))], ['Items', (o) => h('span', { class: 'clip' }, o.items.map((i) => `${i.qty} × ${i.name}`).join(', '))],
        ['Total', (o) => h('span', {}, h('b', {}, cash(o.total)), h('small', {}, isPaid(o.payState) ? 'Paid' : 'Not paid')), 'nowrap'], ['Status', (o) => badge(...stateOf(o))],
      ], list, orderPanel, filter === 'open' && !q ? 'No orders to do right now.' : 'No orders found.'))];
    })(), button('Download for Excel', () => {
      const list = rows('market_orders');
      if (!list.length) { toast('There are no orders to download.'); return; }
      saveCsv('tehcs-market', [['Order', (o) => o.ref], ['Customer', (o) => o.customerName], ['Phone', (o) => o.phone], ['Day', (o) => o.day], ['Time', (o) => o.slot || 'Express'], ['Area', (o) => o.area], ['Address', (o) => o.address],
        ['Items', (o) => o.items.map((i) => `${i.qty} x ${i.name} (${i.unit})`).join('; ')], ['Items total', (o) => o.itemsTotal], ['Shopping fee', (o) => o.shoppingFee], ['Delivery', (o) => o.deliveryFee], ['Express', (o) => o.expressFee], ['Total', (o) => o.total], ['Payment', (o) => payText(o.payState)], ['Status', (o) => NAMES[o.status]], ['Ordered', (o) => o.createdAt]], list);
    }, { ic: 'download' }));
  }

  /** Moves an order on, if nobody else did meanwhile. */
  const move = (o, status, extra = {}) => api.transact([`market_orders/${o.id}`], ([now]) => {
    if (!now) throw friendly('This order no longer exists.');
    if (now.status !== o.status) throw friendly('This order has just changed. Close this and open it again.');
    if (status === 'shopping' && !isPaid(now.payState)) throw friendly('Record the payment first. We only shop when the money is here.');
    return [['update', `market_orders/${o.id}`, { ...extra, status, history: [...(now.history ?? []), { status, at: new Date() }], updatedAt: api.now() }]];
  });

  function orderPanel(o) {
    const s = settings(), paid = isPaid(o.payState), next = STEPS[STEPS.indexOf(o.status) + 1];
    const odd = o.status === 'placed' ? warnings(o, rows(products), s) : [];
    const hello = `Hello ${o.customerName}, this is TEHCS about your market order ${o.ref}.`;
    const tell = (text) => dialog(`Tell ${o.customerName}`, () => [h('p', { class: 'text card' }, text), contact(o.customerEmail, o.phone, `Your market order ${o.ref}`, text, false)]);
    const payment = { ...o.payState, provider: o.payState?.by, kind: 'market', recordId: o.id, customer: o.customerName };

    dialog(`Order ${o.ref}`, (close) => {
      const confirm = () => dialog('Confirm this order', (shut) => [
        h('p', { class: 'note' }, `The customer wants to pay ${cash(o.total)} by ${o.payment}.`),
        form([{ name: 'payInfo', label: 'How to pay TEHCS', type: 'textarea', value: s.payInfo, required: true, wide: true, maxlength: 500, hint: 'The customer sees this in the app. You keep the standard text under Settings.' }], 'Confirm order', async (v) => {
          await move(o, 'confirmed', { payInfo: v.payInfo });
          toast('Order confirmed', 'good'); shut(); close();
          tell(`${hello} It is confirmed for ${when2(o)}. The total is ${cash(o.total)}. ${v.payInfo} Please write ${o.ref} with your payment. We shop once the money is here.`);
        })]);
      const cancel = () => dialog('Cancel order', (shut) => [paid && h('p', { class: 'note' }, 'The customer has paid, so the next step is to give the money back.'),
        form([{ name: 'reason', label: 'Why? The customer sees this.', type: 'textarea', required: true, wide: true, maxlength: 500 }], 'Cancel order', async (v) => {
          await move(o, 'cancelled', { reason: v.reason, cancelledByTehcs: true });
          toast('Order cancelled', 'good'); shut(); close();
          const left = refundLeft({ ...o, status: 'cancelled' });
          tell(`${hello} It is cancelled. ${v.reason}${left ? ` You get back ${sum(left, 'GHS')}.` : ''}`);
          if (left) refundForm(api, payment);
        })].filter(Boolean));
      const step = async () => { if (await act(() => move(o, next), 'Order updated')) close(); };
      return [badge(...stateOf(o)), o.reason && h('p', { class: 'note' }, o.reason),
        odd.length > 0 && h('div', { class: 'problem', role: 'alert' }, h('b', {}, 'Check before you confirm'), odd.map((w) => h('p', {}, w))),
        refundLeft(o) > 0 && h('p', { class: 'problem' }, `Please give back ${sum(refundLeft(o), 'GHS')}.`),
        paid && isOpen(o) && o.payState.amount < Math.round(o.total * 100) && h('p', { class: 'problem' }, `The customer has paid less than the total of ${cash(o.total)}.`),
        h('ul', { class: 'people' }, o.items.map((i) => h('li', {}, h('span', {}, h('b', {}, `${i.qty} × ${i.name}`), h('small', {}, `${cash(i.price)} for ${i.unit}`)), h('b', {}, cash(i.price * i.qty))))),
        facts([['Items', cash(o.itemsTotal)], ['Shopping fee', cash(o.shoppingFee)], ['Delivery', cash(o.deliveryFee)], ['Express', o.expressFee > 0 && cash(o.expressFee)], ['Total', cash(o.total)],
          ['Paying by', o.payment], ['Payment', payText(o.payState) || 'Not received yet'], ['If something is missing', o.ask ? 'Ask the customer first' : 'Leave it out and give the money back'], ['Note', o.note],
          ['Delivery day', `${when2(o)} (${KINDS[o.kind]})`], ['Area', o.area], ['Address', o.address], ['Receives it', o.customerName], ['Phone', o.phone], ['Email', o.customerEmail], ...(o.history ?? []).map((x) => [NAMES[x.status], when(x.at)])]),
        mapLinks(o), contact(o.customerEmail, o.phone, `Your market order ${o.ref}`, hello, false),
        h('div', { class: 'actions start' },
          o.status === 'placed' && button('Confirm order', confirm, { kind: 'primary' }),
          o.status === 'confirmed' && !paid && button('Record a payment', () => { close(); recordForm(api, 'market', o, { amount: Math.round(o.total * 100), currency: 'GHS' }); }, { kind: 'primary' }),
          isOpen(o) && o.status !== 'placed' && (o.status !== 'confirmed' || paid) && button({ shopping: 'Start shopping', packed: 'All bought and packed', on_the_way: 'On the way', completed: 'Delivered' }[next], step, { kind: 'primary' }),
          isPaid(o.payState) && button('Give money back', () => { close(); refundForm(api, payment); }, refundLeft(o) ? { kind: 'primary' } : {}),
          button('Message customer', () => { close(); openChat(o.uid, o.customerName, o.customerEmail); }),
          isOpen(o) && button('Cancel order', cancel, { kind: 'danger' }))].filter(Boolean);
    }, { side: true });
  }

  // ── Products ──
  function productsTab() {
    page(title, 'What customers can order, and the estimated prices', [links, search('Search products'), choose('Category', [['', 'All categories'], ...CATEGORIES.map(([k, n]) => [k, n])])],
      () => ready(products, setFeed) ?? (() => {
        const missing = rows(products).filter((p) => p.active && !sellable(p)).length;
        const list = sorted().filter((p) => (!filter || p.category === filter) && has(q, p.name, p.description, categoryName(p.category)));
        if (!rows(products).length) {
          return h('section', { class: 'card' }, h('p', {}, `No products yet. Start with the ${CATEGORIES.flatMap((c) => c[2]).length} products from your plan: you only add the units and prices.`),
            h('div', { class: 'actions start' }, button('Add the starter list', () => act(() => api.write(...CATEGORIES.flatMap(([k, , names]) => names.map((name) => ['add', 'market_products', { name, category: k, unit: '', price: null, description: '', image: '', active: true, available: true, createdAt: api.now() }]))), 'Products added. Now set the prices.'), { kind: 'primary' })));
        }
        return [state(), missing > 0 && h('p', { class: 'note' }, `${missing} ${missing === 1 ? 'product needs' : 'products need'} a unit and a price before customers can see ${missing === 1 ? 'it' : 'them'}. Press “Change prices”.`),
          h('div', { class: 'card flush' }, table([
            ['Product', (p) => h('span', {}, h('b', {}, p.name), h('small', {}, categoryName(p.category)))], ['Unit', (p) => p.unit], ['Price', (p) => p.price > 0 && cash(p.price), 'nowrap'],
            ['Customers', (p) => (!p.active ? badge('Hidden', 'cancelled') : !sellable(p) ? badge('Needs a price', 'pending') : p.available === false ? badge('Not at the market', 'pending') : badge('Can order', 'complete'))],
            ['', (p) => button(p.available === false ? 'Back at the market' : 'Not at the market', () => act(() => api.write(['update', `market_products/${p.id}`, { available: p.available === false }]), 'Saved'), { kind: 'link' })],
          ], list, productForm, 'No products match.'))].filter(Boolean);
      })(), h('div', { class: 'actions' }, button('Change prices', pricesForm), button('Add product', () => productForm(), { kind: 'primary', ic: 'plus' })));
  }

  /** All prices of a category at once, because they move every day. */
  function pricesForm() {
    const list = sorted().filter((p) => p.active && (!filter || p.category === filter)).sort((a, b) => categoryName(a.category).localeCompare(categoryName(b.category)));
    if (!list.length) { toast('Add products first.', 'bad'); return; }
    dialog('Change prices', (close) => [h('p', { class: 'note' }, 'The unit is what the customer gets for the price, for example “1 olonka”, “3 tubers” or “1 litre”. Orders already sent keep their price.'), form(list.flatMap((p, i) => [
      { name: `unit${i}`, label: `${p.name}: unit`, value: p.unit, maxlength: 40 },
      { name: `price${i}`, label: `${p.name}: price (GH₵)`, type: 'number', min: 0.01, step: '0.01', value: p.price ?? '' },
    ]), 'Save prices', async (v) => {
      const ops = list.flatMap((p, i) => {
        const unit = v[`unit${i}`], price = v[`price${i}`] === '' ? null : Number(v[`price${i}`]);
        return unit === (p.unit ?? '') && price === (p.price ?? null) ? [] : [['update', `market_products/${p.id}`, { unit, price, pricedAt: api.now() }]];
      });
      if (ops.length) await api.write(...ops);
      toast(ops.length ? `${ops.length} ${ops.length === 1 ? 'product' : 'products'} changed` : 'Nothing changed', 'good');
      close();
    })]);
  }

  function productForm(p) {
    dialog(p ? `Edit ${p.name}` : 'Add product', (close) => [photo(p?.image) && h('div', { class: 'photos' }, h('img', { src: p.image, alt: 'Photo now' })), form([
      { name: 'name', label: 'Name', value: p?.name, required: true, maxlength: 80 },
      { name: 'category', label: 'Category', options: [['', 'Choose…', true], ...CATEGORIES.map(([k, n]) => [k, n])], value: p?.category ?? '', required: true },
      { name: 'unit', label: 'Unit', value: p?.unit, required: true, maxlength: 40, hint: 'What the customer gets for the price, for example “1 olonka”.' },
      { name: 'price', label: 'Estimated price (GH₵)', type: 'number', min: 0.01, step: '0.01', value: p?.price ?? '', required: true },
      { name: 'description', label: 'Description', value: p?.description, wide: true, maxlength: 200, hint: 'For example other names for it.' },
      { name: 'photo', label: p?.image ? 'New photo' : 'Photo', type: 'file', accept: 'image/*', wide: true, hint: 'Your own photo, never one copied from another website.' },
      { name: 'active', label: 'Customers', options: [['yes', 'Can see it'], ['no', 'Hidden']], value: p?.active === false ? 'no' : 'yes', wide: true },
    ], p ? 'Save' : 'Add product', async (v) => {
      if (rows(products).some((x) => x.id !== p?.id && x.name.toLowerCase() === v.name.toLowerCase() && x.unit === v.unit)) throw friendly('This product is already in your list with the same unit.');
      const data = { name: v.name, category: v.category, unit: v.unit, price: Number(v.price), description: v.description, active: v.active === 'yes' };
      if (v.photo) data.image = await api.upload('market', await shrink(v.photo));
      try {
        if (p) await api.write(['update', `market_products/${p.id}`, data]);
        else await api.add('market_products', { image: '', available: true, ...data, createdAt: api.now() });
      } catch (e) { if (data.image) api.removeFile(data.image); throw e; }
      if (data.image && p?.image) api.removeFile(p.image);
      toast(p ? 'Product saved' : 'Product added', 'good');
      close();
    }), p && h('div', { class: 'actions start' }, button('Delete product', async () => {
      if (await confirmBox('Delete this product?', `${p.name} is gone for good. Orders already sent keep it. To take it away for a while, hide it instead.`, 'Delete') && await act(() => api.write(['delete', `market_products/${p.id}`]), 'Deleted')) { if (p.image) api.removeFile(p.image); close(); }
    }, { kind: 'danger' }))].filter(Boolean));
  }

  // ── Areas ──
  function areasTab() {
    page(title, 'Where you deliver, and what it costs', [links], () => ready(areas) ?? (rows(areas).length
      ? h('div', { class: 'card flush' }, table([['Area', (a) => h('b', {}, a.name)], ['City', (a) => a.city], ['Delivery fee', (a) => cash(a.fee), 'nowrap'], ['Status', (a) => badge(a.active ? 'Open' : 'Closed', a.active ? 'complete' : 'cancelled')]],
        [...rows(areas)].sort((a, b) => a.name.localeCompare(b.name)), areaForm, ''))
      : empty('No areas yet. Add each part of Accra where you deliver, with its delivery fee, for example Osu or East Legon.')), button('Add an area', () => areaForm(), { kind: 'primary', ic: 'plus' }));
  }

  function areaForm(a) {
    dialog(a ? `Edit ${a.name}` : 'Add an area', (close) => form([
      { name: 'name', label: 'Area', value: a?.name, required: true, maxlength: 60 },
      { name: 'city', label: 'City', value: a?.city ?? 'Accra', required: true, maxlength: 60 },
      { name: 'fee', label: 'Delivery fee (GH₵)', type: 'number', min: 0, step: '0.01', value: a?.fee ?? '', required: true },
      { name: 'active', label: 'Status', options: [['yes', 'Open'], ['no', 'Closed: no new orders']], value: a?.active === false ? 'no' : 'yes' },
    ], a ? 'Save' : 'Add area', async (v) => {
      if (rows(areas).some((x) => x.id !== a?.id && x.name.toLowerCase() === v.name.toLowerCase() && x.city.toLowerCase() === v.city.toLowerCase())) throw friendly('This area is already in the list.');
      const data = { name: v.name, city: v.city, fee: Number(v.fee), active: v.active === 'yes' };
      if (a) await api.write(['update', `market_areas/${a.id}`, data]); else await api.add('market_areas', { ...data, createdAt: api.now() });
      toast('Area saved', 'good');
      close();
    }));
  }

  // ── Settings ──
  function settingsTab() {
    page(title, 'Opening, fees and delivery times', [links], () => ready(setFeed, products, areas) ?? (() => {
      const s = settings();
      const lacks = [!rows(products).some(sellable) && 'a product with a unit and a price', !rows(areas).some((a) => a.active) && 'an area', !s.slots.length && 'delivery times', !s.payInfo && 'how customers pay'].filter(Boolean);
      return h('div', { class: 'cards' },
        h('section', { class: 'card' }, h('header', {}, h('h2', {}, 'Customers can see the market'), badge(s.open ? 'On' : 'Off', s.open ? 'complete' : 'cancelled')),
          h('p', {}, lacks.length && !s.open ? `Before you open it, add: ${lacks.join(', ')}.` : 'Shows Twitch African Market on the home page of the app. Everyone with the app can then order.'),
          h('div', { class: 'actions start' }, button(s.open ? 'Close the market' : 'Open the market', async () => {
            if (await confirmBox(s.open ? 'Close the market?' : 'Open the market?', s.open ? 'Customers cannot order. Orders already sent stay, and customers still see them.' : 'Every customer can order from now on. Is your shopping team ready?', s.open ? 'Close' : 'Open', s.open)) await act(() => api.write(['set', 'market_settings/main', { ...DEFAULTS, ...plain(s), open: !s.open }]), s.open ? 'The market is closed' : 'The market is open');
          }, { kind: s.open ? '' : 'primary', disabled: !s.open && lacks.length > 0 }))),
        h('section', { class: 'card' }, h('header', {}, h('h2', {}, 'Fees and delivery')),
          facts([['Shopping fee', `${s.feePercent}% of the items, at least ${cash(s.feeMin)}`], ['Delivery times', s.slots.join('\n') || 'None yet'], ['No delivery on', s.closedDays.map((d) => DAYS[d - 1]).join(', ')],
            ['Express', s.expressOn ? `${cash(s.expressFee)} extra, ordered before ${s.expressUntil}, within about ${s.expressHours} hours` : 'Off'], ['Scheduled', `1 to ${s.scheduleDays} days ahead`], ['Pre-booked', `up to ${s.prebookDays} days ahead`], ['How customers pay', s.payInfo || 'Not filled in yet']]),
          h('div', { class: 'actions start' }, button('Change', settingsForm))));
    })());
  }
  const plain = ({ id, ...rest }) => rest;

  function settingsForm() {
    const s = settings();
    dialog('Fees and delivery', (close) => {
      const days = h('div', { class: 'field wide' }, h('span', { class: 'label' }, 'You deliver on'), h('div', { class: 'ticks' }, DAYS.map((d, i) => h('label', {}, h('input', { type: 'checkbox', value: String(i + 1), checked: !s.closedDays.includes(i + 1) }), d))));
      const num = (name, label, min, max, step = 1, hint = null) => ({ name, label, type: 'number', min, max, step, value: s[name], required: true, hint });
      const el = form([
        num('feePercent', 'Shopping fee (% of the items)', 0, 100, '0.1'), num('feeMin', 'Shopping fee, at least (GH₵)', 0, 10000, '0.01'),
        { name: 'slots', label: 'Delivery times', type: 'textarea', value: s.slots.join('\n'), required: true, wide: true, hint: 'One on each line, for example 09:00 to 12:00' },
        { name: 'expressOn', label: 'Express on the same day', options: [['no', 'Off'], ['yes', 'On']], value: s.expressOn ? 'yes' : 'no' }, num('expressFee', 'Extra for express (GH₵)', 0, 10000, '0.01'),
        { name: 'expressUntil', label: 'Express: order before', type: 'time', value: s.expressUntil, required: true }, num('expressHours', 'Express: hours until delivery', 1, 24),
        num('scheduleDays', 'Scheduled: days ahead', 1, 60), num('prebookDays', 'Pre-booked: days ahead', 1, 90),
        { name: 'payInfo', label: 'How customers pay TEHCS', type: 'textarea', value: s.payInfo, required: true, wide: true, maxlength: 500, hint: 'For example the mobile money number and name, and the bank details.' },
      ], 'Save', async (v) => {
        const slots = v.slots.split('\n').map((x) => x.trim()).filter(Boolean);
        for (const t of slots) {
          const m = /^([01]\d|2[0-3]):[0-5]\d to ([01]\d|2[0-3]):[0-5]\d$/.exec(t);
          if (!m || t.slice(0, 5) >= t.slice(-5)) throw friendly(`Please write “${t}” like this: 09:00 to 12:00`);
        }
        if (new Set(slots).size < slots.length) throw friendly('The same delivery time is listed twice.');
        const closedDays = [...days.querySelectorAll('input:not(:checked)')].map((i) => Number(i.value));
        if (closedDays.length === 7) throw friendly('Please tick at least one day.');
        const n = Object.fromEntries(['feePercent', 'feeMin', 'expressFee', 'expressHours', 'scheduleDays', 'prebookDays'].map((k) => [k, Number(v[k])]));
        if (n.prebookDays < n.scheduleDays) throw friendly('“Pre-booked” cannot be fewer days than “Scheduled”.');
        await api.write(['set', 'market_settings/main', { ...DEFAULTS, ...plain(s), ...n, slots, closedDays, expressOn: v.expressOn === 'yes', expressUntil: v.expressUntil, payInfo: v.payInfo }]);
        toast('Saved. The app shows it straight away.', 'good');
        close();
      });
      el.elements.expressOn.closest('.field').before(days);
      return el;
    });
  }
}
