// TEHCS Fashion & Style: orders, products and sellers. Same data and rules as
// lib/services/fashion_service.dart in the mobile app: keep the two in step.
import { h, button, empty, badge, dialog, confirmBox, form, friendly, table, toast, when } from './ui.js';
import { shrink } from './store.js';

export const FASHION_CATEGORIES = [
  "Women's Fashion", "Men's Fashion", "Children's Fashion",
  'Shoes and Accessories', 'Wigs and Hair Extensions', 'Tailoring and Custom Wear',
];
const MAX_PHOTOS = 5, MAX_VARIANTS = 40;
const DELIVERY = ['placed', 'confirmed', 'packed', 'on_the_way', 'completed'];
const COLLECTION = ['placed', 'confirmed', 'ready', 'completed'];
const steps = (o) => (o.delivery ? DELIVERY : COLLECTION);
const isOpen = (o) => o.status !== 'completed' && o.status !== 'cancelled';
const stepName = (s, o) => ({
  placed: 'Order placed', confirmed: 'Confirmed', packed: 'Packed', on_the_way: 'On the way',
  ready: 'Ready to collect', completed: o.delivery ? 'Delivered' : 'Collected', cancelled: 'Cancelled',
}[s] ?? s);
const nextStep = (o) => steps(o)[steps(o).indexOf(o.status) + 1];
const tone = (s) => ({ placed: 'pending', completed: 'complete', cancelled: 'cancelled' }[s] ?? 'active');
const cash = (n, currency) => (currency === 'GBP' ? `£${n.toFixed(2)}` : `GH₵ ${n.toFixed(2)}`);
const total = (o) => o.itemsTotal + (o.deliveryFee ?? 0);
const looks = (x) => [x.size, x.colour].filter(Boolean).join(', ');
const photo = (u) => (/^https:\/\//.test(u ?? '') ? u : '');
const toOrder = (p) => p.variants.some((v) => v.qty == null);
const stock = (p) => p.variants.reduce((a, v) => a + (v.qty ?? 0), 0);

/** Moves an order on, or cancels it. Confirming takes the items out of stock;
 *  cancelling after that puts them back. All of it happens, or none of it. */
export async function setOrderStatus(api, order, status, extra = {}) {
  const ids = [...new Set(order.items.map((i) => i.productId))];
  await api.transact([`fashion_orders/${order.id}`, ...ids.map((id) => `fashion_products/${id}`)], ([now, ...found]) => {
    if (!now) throw friendly('This order no longer exists.');
    if (now.status !== order.status) throw friendly('This order has just changed. Please look at it again.');
    if (status !== nextStep(now) && !(status === 'cancelled' && isOpen(now))) throw friendly('This step is not possible now.');
    const ops = [];
    const take = status === 'confirmed';
    if (take || (status === 'cancelled' && now.history.some((x) => x.status === 'confirmed'))) {
      const products = new Map(found.filter((p) => p && p.vendorId === now.vendorId).map((p) => [p.id, p.variants.map((v) => ({ ...v }))]));
      for (const item of now.items) {
        const name = [item.name, looks(item)].filter(Boolean).join(', ');
        const v = products.get(item.productId)?.find((x) => x.size === item.size && x.colour === item.colour);
        if (!v) {
          if (!take) continue; // nothing left to give the stock back to
          throw friendly(`${name} is no longer in the shop. Cancel this order, or add the item again first.`);
        }
        if (v.qty == null) continue; // made to order
        if (take && v.qty < item.qty) throw friendly(`Not enough stock: ${v.qty} left of ${name}.`);
        v.qty += take ? -item.qty : item.qty;
      }
      for (const [id, variants] of products) ops.push(['update', `fashion_products/${id}`, { variants }]);
    }
    ops.push(['update', `fashion_orders/${order.id}`, { status, history: [...now.history, { status, at: new Date() }], updatedAt: api.now(), ...extra }]);
    return ops;
  });
}

/** Orders hold the prices the customer's phone sent, so compare them. */
function warnings(o, products) {
  const out = [];
  for (const i of o.items) {
    const p = products.find((x) => x.id === i.productId);
    const price = o.currency === 'GBP' ? p?.priceGbp : p?.priceGhs;
    if (!p) out.push(`${i.name} is no longer in the shop.`);
    else if (p.vendorId !== o.vendorId) out.push(`${i.name} belongs to another seller.`);
    else if (price == null || Math.abs(price - i.price) > .001) out.push(`${i.name} is ${cash(i.price, o.currency)} in this order, but ${price == null ? 'has no price' : `costs ${cash(price, o.currency)}`} in the shop.`);
  }
  const sum = o.items.reduce((a, i) => a + i.price * i.qty, 0);
  if (Math.abs(sum - o.itemsTotal) > .01) out.push(`The items add up to ${cash(sum, o.currency)}, not ${cash(o.itemsTotal, o.currency)}.`);
  return out;
}

export function fashionPage(tab, { api, page, act, rows, ready, pageFeed, searchBox, pick, has, facts, contact, openChat, redraw }) {
  const tabs = [['orders', 'Orders'], ['products', 'Products'], ['sellers', 'Sellers']];
  if (!tabs.some(([k]) => k === tab)) tab = 'orders';
  const products = pageFeed('fashion_products', { order: 'createdAt' });
  const links = h('nav', { class: 'segments', 'aria-label': 'Fashion pages' }, tabs.map(([k, t]) => h('a', { href: `#fashion/${k}`, 'aria-current': k === tab ? 'page' : null }, t)));
  const add = button('Add product', () => productForm(), { kind: 'primary', ic: 'plus' });
  let q = '', filter = tab === 'orders' ? 'open' : '';
  const search = (label) => searchBox(label, (v) => { q = v; redraw(); });
  const choose = (label, options) => pick(label, options, (v) => { filter = v; redraw(); }, filter);

  if (tab === 'orders') {
    page('Fashion & Style', 'Orders from the fashion shop', [links, search('Search orders'), choose('Show', [['open', 'To do'], ['', 'All orders']])], () => ready('fashion_orders') ?? h('div', { class: 'card flush' }, table([
      ['Order', (o) => h('b', {}, o.ref), 'nowrap'], ['Customer', (o) => h('span', {}, h('b', {}, o.customerName), h('small', {}, o.phone))],
      ['Items', (o) => h('span', { class: 'clip' }, o.items.map((i) => `${i.qty} × ${i.name}`).join(', '))], ['Seller', (o) => o.vendorName],
      ['Total', (o) => h('span', {}, h('b', {}, cash(total(o), o.currency)), h('small', {}, o.paid ? 'Paid' : 'Not paid')), 'nowrap'],
      ['Status', (o) => badge(stepName(o.status, o), tone(o.status))], ['Ordered', (o) => when(o.createdAt), 'nowrap'],
    ], rows('fashion_orders').filter((o) => (!filter || isOpen(o)) && has(q, o.ref, o.customerName, o.phone, o.vendorName, ...o.items.map((i) => i.name))), orderPanel, q || !filter ? 'No orders found.' : 'No orders to do right now.')), add);
  } else if (tab === 'products') {
    page('Fashion & Style', 'What customers can buy', [links, search('Search products'), choose('Category', [['', 'All categories'], ...FASHION_CATEGORIES.map((c) => [c, c])])], () => ready(products) ?? (() => {
      const list = rows(products).filter((p) => (!filter || p.category === filter) && has(q, p.name, p.category, p.vendorName));
      if (!list.length) return empty(q || filter ? 'No products match.' : 'No products yet. Add your first one.');
      return h('div', { class: 'cards products' }, list.map((p) => h('section', { class: 'card product' },
        photo(p.images[0]) ? h('img', { src: p.images[0], alt: '', loading: 'lazy' }) : h('div', { class: 'no-photo' }, 'No photo'),
        h('h2', {}, p.name), h('small', {}, `${p.category} · ${p.vendorName}`),
        h('b', {}, [p.priceGhs && cash(p.priceGhs, 'GHS'), p.priceGbp && cash(p.priceGbp, 'GBP')].filter(Boolean).join(' · ') || 'Ask for price'),
        h('small', {}, [toOrder(p) ? 'Made to order' : stock(p) ? `${stock(p)} in stock` : 'Sold out', !p.active && 'Hidden from customers'].filter(Boolean).join(' · ')),
        h('div', { class: 'actions start' }, button('Edit', () => productForm(p)),
          button(p.active ? 'Hide' : 'Show', () => act(() => api.write(['update', `fashion_products/${p.id}`, { active: !p.active }]), p.active ? 'Hidden from customers' : 'Customers can see it again')),
          button('Delete', async () => {
            if (await confirmBox('Delete this product?', `${p.name} and its photos will be gone for good. To take it out of the shop for a while, hide it instead.`, 'Delete')
              && await act(() => api.write(['delete', `fashion_products/${p.id}`]), 'Product deleted')) p.images.forEach(api.removeFile);
          }, { kind: 'danger' })))));
    })(), add);
  } else {
    page('Fashion & Style', 'People who sell in the shop, or asked to', [links, search('Search sellers')], () => ready('fashion_vendors', products) ?? (() => {
      const rank = (v) => (v.status === 'pending' ? 0 : 1);
      const list = rows('fashion_vendors').filter((v) => has(q, v.shopName, v.email, v.phone)).sort((a, b) => rank(a) - rank(b) || a.shopName.localeCompare(b.shopName));
      if (!list.length) return empty(q ? 'No sellers match.' : 'Nobody has asked to sell yet. Customers can ask under “Sell with us” in the app.');
      return h('div', { class: 'cards' }, list.map((v) => {
        const theirs = rows(products).filter((p) => p.vendorId === v.id);
        return h('section', { class: 'card' },
          h('header', {}, h('h2', {}, v.shopName), badge({ approved: 'Approved', suspended: 'Paused' }[v.status] ?? 'Waiting for you', { approved: 'complete', suspended: 'cancelled' }[v.status] ?? 'pending')),
          h('p', { class: 'text' }, v.about), facts([['Email', v.email], ['Phone', v.phone], ['Products', String(theirs.length)]]), contact(v.email, v.phone, 'Your TEHCS fashion shop'),
          h('div', { class: 'actions start' },
            v.status !== 'approved' && button('Approve', () => act(() => api.write(['update', `fashion_vendors/${v.id}`, { status: 'approved' }]), `${v.shopName} can sell now`), { kind: 'primary' }),
            v.status !== 'suspended' && button(v.status === 'pending' ? 'Decline' : 'Pause', async () => {
              if (await confirmBox(`${v.status === 'pending' ? 'Decline' : 'Pause'} this seller?`, `${v.shopName} will not be able to sell, and their products are hidden from customers.`, v.status === 'pending' ? 'Decline' : 'Pause')) {
                act(() => api.write(['update', `fashion_vendors/${v.id}`, { status: 'suspended' }], ...theirs.filter((p) => p.active).map((p) => ['update', `fashion_products/${p.id}`, { active: false }])), `${v.shopName} cannot sell now`);
              }
            }, { kind: 'danger' })));
      }));
    })(), add);
  }

  function orderPanel(o) {
    dialog(`Order ${o.ref}`, (close) => {
      const next = nextStep(o);
      const move = async (status, done) => { if (await act(() => setOrderStatus(api, o, status), done)) close(); };
      const odd = o.status === 'placed' && rows(products).length ? warnings(o, rows(products)) : [];
      return [badge(stepName(o.status, o), tone(o.status)),
        odd.length > 0 && h('div', { class: 'problem', role: 'alert' }, h('b', {}, 'Check before you confirm'), odd.map((w) => h('p', {}, w))),
        h('ul', { class: 'people' }, o.items.map((i) => h('li', {}, photo(i.image) && h('img', { class: 'thumb', src: i.image, alt: '' }),
          h('span', {}, h('b', {}, i.name), h('small', {}, [looks(i), `${i.qty} × ${cash(i.price, o.currency)}`].filter(Boolean).join(' · '))), h('b', {}, cash(i.price * i.qty, o.currency))))),
        facts([['Items', cash(o.itemsTotal, o.currency)], ['Delivery', o.delivery && (o.deliveryFee == null ? 'Added when you confirm' : cash(o.deliveryFee, o.currency))], ['Total', cash(total(o), o.currency)],
          ['Paying by', o.payment], ['Payment', o.paid ? 'Received' : 'Not received yet'], ['How to pay', o.payInfo], ['Customer', o.customerName], ['Phone', o.phone], ['Email', o.customerEmail],
          [o.delivery ? 'Address' : 'Collection', o.delivery ? o.address : 'The customer collects'], ['Note', o.note], ['Sold by', o.vendorName],
          ...o.history.map((x) => [stepName(x.status, o), when(x.at)])]),
        contact(o.customerEmail, o.phone, `Your TEHCS fashion order ${o.ref}`),
        h('div', { class: 'actions start' },
          isOpen(o) && next && button(o.status === 'placed' ? 'Confirm this order' : `Mark as ${stepName(next, o).toLowerCase()}`, () => {
            if (o.status === 'placed') { close(); confirmForm(o); } else move(next, 'Order updated');
          }, { kind: 'primary' }),
          button(o.paid ? 'Mark as not paid' : 'Mark as paid', async () => { if (await act(() => api.write(['update', `fashion_orders/${o.id}`, { paid: !o.paid, updatedAt: api.now() }]), o.paid ? 'Marked as not paid' : 'Marked as paid')) close(); }),
          button('Message customer', () => { close(); openChat(o.uid, o.customerName, o.customerEmail); }),
          isOpen(o) && button('Cancel order', async () => {
            if (await confirmBox('Cancel this order?', `The customer will see that order ${o.ref} is cancelled.${o.status === 'placed' ? '' : ' The items go back into stock.'}${o.paid ? ' It is marked as paid, so remember to give the money back.' : ''}`, 'Cancel order')) move('cancelled', 'Order cancelled');
          }, { kind: 'danger' }))];
    }, { side: true });
  }

  function confirmForm(o) {
    const byCash = o.payment.startsWith('Cash');
    const last = rows('fashion_orders').find((x) => x.vendorId === o.vendorId && x.payment === o.payment && x.payInfo)?.payInfo;
    dialog(`Confirm order ${o.ref}`, (close) => [h('p', { class: 'note' }, `The customer pays by ${o.payment}. The items come out of your stock.`), form([
      ...(o.delivery ? [{ name: 'fee', label: `Delivery cost (${o.currency === 'GBP' ? '£' : 'GH₵'})`, type: 'number', min: 0, step: '0.01', required: true, wide: true, hint: 'Type 0 if delivery is free.' }] : []),
      { name: 'payInfo', label: byCash ? 'Message to the customer' : 'How to pay', type: 'textarea', value: last ?? '', required: !byCash, wide: true, maxlength: 500, hint: byCash ? null : 'For example the mobile money number and name, or the bank details.' },
    ], 'Confirm order', async (v) => {
      await setOrderStatus(api, o, 'confirmed', { payInfo: v.payInfo, ...(o.delivery && { deliveryFee: Number(v.fee) }) });
      toast('Order confirmed', 'good');
      close();
    })]);
  }

  function productForm(p) {
    const kept = [...(p?.images ?? [])];
    const removed = [];
    let variants;
    dialog(p ? 'Edit product' : 'Add product', (close) => {
      const el = form([
        { name: 'name', label: 'Product name', value: p?.name, required: true, wide: true, maxlength: 120 },
        { name: 'category', label: 'Category', options: [['', 'Choose…', true], ...FASHION_CATEGORIES], value: p?.category ?? '', required: true, wide: true },
        { name: 'description', label: 'Description', type: 'textarea', value: p?.description, wide: true, maxlength: 2000 },
        { name: 'priceGhs', label: 'Price in Ghana (GH₵)', type: 'number', min: 0.01, step: '0.01', value: p?.priceGhs ?? '' },
        { name: 'priceGbp', label: 'Price in the UK (£)', type: 'number', min: 0.01, step: '0.01', value: p?.priceGbp ?? '', hint: 'Leave both empty and customers ask for a price.' },
        { name: 'photos', label: 'Add photos', type: 'file', accept: 'image/*', multiple: true, wide: true, hint: `Up to ${MAX_PHOTOS} photos. The first one shows in the shop.` },
        { name: 'kind', label: 'Stock', options: [['count', 'Count the stock'], ['order', 'Made to order (no stock to count)']], value: p && toOrder(p) ? 'order' : 'count', wide: true, onchange: (e) => el.classList.toggle('to-order', e.target.value === 'order') },
      ], p ? 'Save changes' : 'Add product', async (v, f) => {
        const files = [...f.elements.photos.files];
        if (kept.length + files.length > MAX_PHOTOS) throw friendly(`Please use at most ${MAX_PHOTOS} photos.`);
        if (!kept.length && !files.length) throw friendly('Please add at least one photo.');
        const made = v.kind === 'order';
        const list = [...variants.children].map((r) => {
          const [size, colour, qty] = [...r.querySelectorAll('input')].map((i) => i.value.trim());
          if (!made && !/^\d{1,6}$/.test(qty)) throw friendly('Please fill in how many you have of each size and colour.');
          return { size, colour, qty: made ? null : Number(qty) };
        });
        if (new Set(list.map((x) => looks(x).toLowerCase())).size < list.length) throw friendly('The same size and colour is listed twice.');
        const added = [];
        const data = {
          name: v.name, category: v.category, description: v.description, variants: list,
          priceGhs: v.priceGhs === '' ? null : Number(v.priceGhs), priceGbp: v.priceGbp === '' ? null : Number(v.priceGbp),
        };
        try {
          for (const file of files) added.push(await api.upload('fashion', await shrink(file)));
          data.images = [...kept, ...added];
          if (p) await api.write(['update', `fashion_products/${p.id}`, data]);
          else await api.add('fashion_products', { ...data, vendorId: '', vendorName: 'TEHCS', active: true, createdAt: api.now() });
        } catch (e) { added.forEach(api.removeFile); throw e; }
        removed.forEach(api.removeFile);
        toast(p ? 'Product saved' : 'Product added. Customers can see it now.', 'good');
        close();
      });
      const row = (v = {}) => {
        const box = (label, value, props) => h('input', { 'aria-label': label, placeholder: label, value: value ?? '', maxlength: 30, ...props });
        const r = h('div', { class: 'variant' }, box('Size', v.size), box('Colour', v.colour), box('How many', v.qty, { inputmode: 'numeric', class: 'qty' }),
          button('Remove', () => { if (variants.children.length > 1) r.remove(); else toast('Keep at least one line.'); }));
        return r;
      };
      variants = h('div', { class: 'variants' }, (p?.variants ?? [{}]).map(row));
      const thumbs = kept.length > 0 && h('div', { class: 'field wide' }, h('span', { class: 'label' }, 'Photos now'), h('div', { class: 'photos' }, kept.map((u) => {
        const t = h('div', { class: 'kept' }, h('img', { src: photo(u), alt: 'Product photo' }), button('Remove', () => { kept.splice(kept.indexOf(u), 1); removed.push(u); t.remove(); }, { kind: 'link' }));
        return t;
      })));
      if (thumbs) el.elements.photos.closest('.field').before(thumbs);
      el.classList.toggle('to-order', !!p && toOrder(p));
      el.elements.kind.closest('.field').after(h('div', { class: 'field wide' }, h('span', { class: 'label' }, 'Sizes and colours'),
        h('small', {}, 'One line for each. Leave size or colour empty if it has none.'), variants,
        button('Add another line', () => { if (variants.children.length < MAX_VARIANTS) variants.append(row()); }, { ic: 'plus' })));
      return [p?.vendorId && h('p', { class: 'note' }, `Sold by ${p.vendorName}.`), el].filter(Boolean);
    });
  }
}
