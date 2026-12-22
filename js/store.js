/* =============================================
   TEHCS — Store page
   Shows the live Twitchempire Store catalogue. Products and prices are managed
   in the store's own admin. Each card opens that product in the store, where
   the cart and checkout are.

   The store is linked, not put in an iframe: its checkout ends by going to
   WhatsApp, which refuses to load inside a frame.
============================================= */
(function () {
  'use strict';

  var STORE_URL = 'https://twitchempirestore.vercel.app/';
  /* Public web config, the same values the store itself serves to browsers. */
  var API = 'https://firestore.googleapis.com/v1/projects/twitch-empire-store/databases/(default)/documents/products' +
            '?pageSize=300&key=AIzaSyC5V9Xd1Lxz5b7tS-UrZFCQYMZkWjgj2d0';

  var grid = document.getElementById('store-grid');
  var cats = document.getElementById('store-cats');
  var search = document.getElementById('store-search');
  var status = document.getElementById('store-status');
  var products = [], category = '';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  /* Firestore REST wraps each value: { stringValue: "x" }, { integerValue: "5" } ... */
  function toProduct(doc) {
    var p = { id: doc.name.split('/').pop() };
    Object.keys(doc.fields || {}).forEach(function (k) {
      var v = doc.fields[k];
      p[k] = v[Object.keys(v)[0]];
    });
    return p;
  }

  function fetchAll(token) {
    return fetch(API + (token ? '&pageToken=' + encodeURIComponent(token) : '')).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      var rows = (d.documents || []).map(toProduct);
      return d.nextPageToken ? fetchAll(d.nextPageToken).then(function (more) { return rows.concat(more); }) : rows;
    });
  }

  function money(sign, n) { return Number(n) > 0 ? sign + Number(n).toFixed(2) : ''; }
  function soldOut(p) { return p.stock != null && p.stock !== '' && !(Number(p.stock) > 0); }

  function price(now, was, sign) {
    var box = el('span', 'block font-display text-xl font-extrabold text-navy', money(sign, now));
    if (Number(was) > Number(now)) box.appendChild(el('s', 'ml-2 text-sm font-semibold text-body', money(sign, was)));
    return box;
  }

  function card(p) {
    var out = soldOut(p);
    var a = el('a', 'group flex flex-col overflow-hidden rounded-2xl border border-solid border-line bg-white no-underline transition hover:-translate-y-1 hover:shadow-xl');
    a.href = STORE_URL + '#p/' + encodeURIComponent(p.id);
    a.target = '_blank';
    a.rel = 'noopener';

    var pic = el('div', 'relative aspect-square overflow-hidden bg-white');
    if (/^https:\/\//.test(p.image_url || '')) {
      var img = el('img', 'absolute inset-0 size-full object-contain p-3 transition duration-300 group-hover:scale-105' + (out ? ' opacity-50' : ''));
      img.loading = 'lazy';
      img.alt = '';
      img.src = p.image_url;
      pic.appendChild(img);
    }
    if (out) pic.appendChild(el('span', 'absolute left-3 top-3 rounded-full bg-navy px-3 py-1 text-xs font-bold text-white', 'Sold out'));
    a.appendChild(pic);

    var body = el('div', 'flex flex-1 flex-col gap-1 border-0 border-t border-solid border-line p-4');
    body.appendChild(el('h2', 'text-lg font-bold leading-tight text-navy', p.name));
    if (p.unit || p.category) body.appendChild(el('p', 'text-sm text-body', p.unit ? 'Per ' + p.unit : p.category));
    var foot = el('div', 'mt-auto pt-3');
    var ghs = Number(p.price_ghs) > 0, gbp = Number(p.price_gbp) > 0;
    if (ghs) foot.appendChild(price(p.price_ghs, p.was_ghs, 'GH₵ '));
    if (gbp) foot.appendChild(price(p.price_gbp, p.was_gbp, '£'));
    if (!ghs && !gbp) foot.appendChild(el('span', 'text-sm font-bold text-body', 'Price on request'));
    body.appendChild(foot);
    a.appendChild(body);
    return a;
  }

  function renderCats() {
    var names = products.map(function (p) { return p.category; })
      .filter(function (c, i, all) { return c && all.indexOf(c) === i; }).sort();
    cats.textContent = '';
    [''].concat(names).forEach(function (name) {
      var on = name === category;
      var b = el('button', 'cursor-pointer rounded-full border border-solid px-4 py-2 font-display text-base font-bold transition ' +
        (on ? 'border-navy bg-navy text-white' : 'border-line bg-white text-navy hover:border-gold'), name || 'All products');
      b.type = 'button';
      b.setAttribute('aria-pressed', on);
      b.addEventListener('click', function () {
        category = name;
        var i = Array.prototype.indexOf.call(cats.children, b);
        renderCats();
        cats.children[i].focus();   /* the buttons were rebuilt, so keep the keyboard position */
        renderGrid();
      });
      cats.appendChild(b);
    });
  }

  function renderGrid() {
    var q = search.value.trim().toLowerCase();
    var list = products.filter(function (p) {
      return (!category || p.category === category) &&
             (!q || (p.name + ' ' + (p.category || '')).toLowerCase().indexOf(q) > -1);
    });
    grid.textContent = '';
    list.forEach(function (p) { grid.appendChild(card(p)); });
    status.textContent = list.length ? list.length + (list.length === 1 ? ' product' : ' products')
      : 'No products match. Try another word or category.';
  }

  search.addEventListener('input', renderGrid);

  fetchAll().then(function (rows) {
    products = rows.filter(function (p) { return p.name; })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
    renderCats();
    renderGrid();
  }).catch(function (err) {
    console.error('Store catalogue failed to load', err);
    status.textContent = 'We couldn’t load the products here. ';
    var a = el('a', 'font-bold text-navy underline', 'Open the store');
    a.href = STORE_URL;
    status.appendChild(a);
  });
})();
