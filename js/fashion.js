/* =============================================
   TEHCS Fashion & Style — shop page.
   Shows the same products as the mobile app. They are managed in the app and
   on the management site. An order from here is sent on WhatsApp only; orders
   from the app are also saved under Fashion orders.
   Keep the wording and categories in step with the app
   (lib/screens/fashion/fashion_front.dart).
============================================= */
(function () {
  'use strict';

  /* Public web config of the TEHCS database. The rules only let visitors see
     products that are for sale. */
  var API = 'https://firestore.googleapis.com/v1/projects/tehcs-675c6/databases/(default)/documents:runQuery' +
            '?key=AIzaSyBg_fCZkhkzNr41f6xespzlRucs6wVk9ck';
  var PHONE = { GHS: '233505108071', GBP: '447448468070' };
  var CATEGORIES = [
    ["Women's Fashion", 'M8 3c.5 2 2 3 4 3s3.5-1 4-3l2 1-2 7 4 10H4l4-10-2-7z'],
    ["Men's Fashion", 'M8 3 3 7l3 4v10h12V11l3-4-5-4-4 4z'],
    ["Children's Fashion", 'M8 4 4 7l2 4h1v8h10v-8h1l2-4-4-3a4 4 0 0 1-8 0z'],
    ['Shoes and Accessories', 'M5 8h14l1 12H4zM9 8V6a3 3 0 0 1 6 0v2'],
    ['Wigs and Hair Extensions', 'M12 3a7 7 0 0 0-7 7v10h3v-9c4 0 6-1 7-3 1 2 1 3 1 3v9h3V10a7 7 0 0 0-7-7z'],
    ['Tailoring and Custom Wear', 'M6 6a2.5 2.5 0 1 0 .1 0M6 18a2.5 2.5 0 1 0 .1 0M8 8l12 10M8 16 20 6'],
  ];
  var SLIDES = [
    ['Dress with', 'Confidence.', 'Clothes for every day and every occasion.', 'Shop everything', '', '65%'],
    ['Finish the', 'Look.', 'Shoes, bags and accessories.', 'Shop accessories', 'Shoes and Accessories', '45%'],
    ['Made to', 'Fit you.', 'Tailoring and custom wear, to your measurements.', 'Shop custom wear', 'Tailoring and Custom Wear', '10%'],
  ];

  var $ = function (id) { return document.getElementById(id); };
  var search = $('fs-search'), country = $('fs-country'), dialog = $('fs-dialog');
  var products = null, failed = false, category = null, bag = [];   /* category: null = front page, '' = all */

  /* ── SMALL HELPERS ── */
  function el(tag, props, kids) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), props[k]);
      else if (k === 'text') n.textContent = props[k];
      else if (props[k] === true) n.setAttribute(k, '');
      else if (props[k] !== false && props[k] != null) n.setAttribute(k, props[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.append(c); });
    return n;
  }
  function icon(path) {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', path); s.append(p);
    return s;
  }
  function store(key, value) {
    try {
      if (value === undefined) return JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { return null; }
  }
  function money(n) { return country.value === 'GBP' ? '£' + n.toFixed(2) : 'GH₵ ' + n.toFixed(2); }
  function priceOf(p) { var n = country.value === 'GBP' ? p.priceGbp : p.priceGhs; return n > 0 ? n : null; }
  function priceText(p) { return priceOf(p) ? money(priceOf(p)) : 'Ask for price'; }
  function sold(v) { return v.qty != null && v.qty <= 0; }
  function most(v) { return v.qty == null ? 20 : Math.min(20, v.qty); }
  function soldOut(p) { return p.variants.every(sold); }
  function label(v) { return [v.size, v.colour].filter(Boolean).join(', '); }
  function unique(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  function whatsApp(text) { return 'https://wa.me/' + PHONE[country.value] + '?text=' + encodeURIComponent(text); }
  function forSale() {
    return (products || []).filter(function (p) { return priceOf(p) || !(p.priceGhs > 0 || p.priceGbp > 0); });
  }

  /* ── PRODUCTS FROM THE DATABASE ── */
  function value(v) {   /* { stringValue: "x" }, { arrayValue: { values: [...] } } ... */
    var k = Object.keys(v)[0];
    if (k === 'integerValue' || k === 'doubleValue') return Number(v[k]);
    if (k === 'nullValue') return null;
    if (k === 'arrayValue') return (v[k].values || []).map(value);
    if (k === 'mapValue') return fields(v[k].fields);
    return v[k];
  }
  function fields(f) {
    var o = {};
    Object.keys(f || {}).forEach(function (k) { o[k] = value(f[k]); });
    return o;
  }
  function load() {
    failed = false;
    return fetch(API, {
      method: 'POST',
      body: JSON.stringify({ structuredQuery: {
        from: [{ collectionId: 'fashion_products' }],
        where: { fieldFilter: { field: { fieldPath: 'active' }, op: 'EQUAL', value: { booleanValue: true } } },
      } }),
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (rows) {
      products = rows.filter(function (r) { return r.document; }).map(function (r) {
        var p = fields(r.document.fields);
        p.id = r.document.name.split('/').pop();
        p.images = (p.images || []).filter(function (u) { return /^https:\/\//.test(u); });
        p.variants = p.variants || [];
        return p;
      }).filter(function (p) { return p.name && p.variants.length; }).sort(function (a, b) {
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });
      tidyBag();
    }).catch(function (e) {
      console.error('The fashion shop failed to load', e);
      failed = true;
    }).then(render);
  }

  /* ── PAGE ── */
  function card(p) {
    var out = soldOut(p), fresh = Date.now() - new Date(p.createdAt) < 30 * 864e5;
    var tag = out ? 'Sold out' : p.best ? 'Best seller' : fresh ? 'New' : '';
    return el('button', { type: 'button', class: 'fs-card', onclick: function () { openProduct(p); } }, [
      el('span', { class: 'pic' + (out ? ' out' : '') }, [
        p.images[0] ? el('img', { src: p.images[0], alt: '', loading: 'lazy' }) : icon(CATEGORIES[1][1]),
        tag && el('span', { class: 'fs-badge' + (out ? ' off' : ''), text: tag }),
      ]),
      el('strong', { text: p.name }),
      el('small', { text: 'By ' + p.vendorName }),
      el('span', { class: 'p', text: priceText(p) }),
    ]);
  }

  function renderCats() {
    var bar = $('fs-cats');
    bar.textContent = '';
    [[null, 'Home'], ['', 'All']].concat(CATEGORIES.map(function (c) { return [c[0], c[0]]; })).forEach(function (c) {
      var on = search.value.trim() ? c[0] === (category || '') : c[0] === category;
      bar.append(el('button', { type: 'button', 'aria-pressed': String(on), text: c[1], onclick: function () { shop(c[0]); } }));
    });
    var now = bar.querySelector('[aria-pressed=true]');
    if (now) bar.scrollLeft = now.offsetLeft - bar.offsetLeft - 60;
  }

  /* c: a category, '' for everything or null for the front page. */
  function shop(c) {
    if (c === null) search.value = '';
    category = c;
    render();
    window.scrollTo({ top: 0 });
    if (c === null) $('fs-cats').querySelector('button').focus({ preventScroll: true });
    else $('fs-r-title').focus({ preventScroll: true });
  }

  function fill(box, list) {
    box.textContent = '';
    list.forEach(function (p) { box.append(card(p)); });
  }

  function say(box, list, none) {
    box.textContent = '';
    box.hidden = !!list.length;
    if (list.length) return;
    if (failed) {
      box.append('We couldn’t load the shop. ', el('button', { type: 'button', class: 'fs-link', text: 'Try again', onclick: function () { box.textContent = 'Loading the shop…'; load(); } }));
    } else box.textContent = products ? none : 'Loading the shop…';
  }

  function render() {
    var all = forSale(), words = search.value.toLowerCase().split(' ').filter(Boolean);
    var front = category === null && !words.length;
    renderCats();
    count();
    $('fs-front').hidden = !front;
    $('fs-results').hidden = front;
    $('fs-wa').href = whatsApp('Hello, I have a question about TEHCS Fashion & Style.');
    $('fs-sell').href = whatsApp('Hello, I would like to sell with TEHCS Fashion & Style.');

    if (!front) {
      var list = all.filter(function (p) {
        var text = [p.name, p.category, p.vendorName, p.description].concat(p.variants.map(label)).join(' ').toLowerCase();
        return (!category || p.category === category) && words.every(function (w) { return text.indexOf(w) > -1; });
      });
      $('fs-r-title').textContent = category || (words.length ? 'Search results' : 'All products');
      say($('fs-r-status'), list, 'Nothing here yet. Try another word or category.');
      fill($('fs-r-grid'), list);
      return;
    }

    var styles = $('fs-styles');
    styles.textContent = '';
    CATEGORIES.forEach(function (c) {
      var p = all.find(function (x) { return x.category === c[0] && x.images[0]; });
      styles.append(el('button', { type: 'button', onclick: function () { shop(c[0]); } }, [
        el('span', { class: 'pic' }, [p ? el('img', { src: p.images[0], alt: '', loading: 'lazy' }) : icon(c[1])]), c[0],
      ]));
    });

    var best = all.filter(function (p) { return p.best; });
    featured(best.concat(all).find(function (p) { return p.images[0] && !soldOut(p); }));
    $('fs-best').hidden = !best.length;
    fill($('fs-best-grid'), best.slice(0, 8));
    fill($('fs-new-grid'), all.slice(0, 8));
    $('fs-all').hidden = !all.length;
    say($('fs-status'), all, 'New clothes are on their way. Please look again soon.');
  }

  function featured(p) {
    var box = $('fs-featured');
    box.hidden = !p;
    $('fs-pair').classList.toggle('two', !!p);
    box.textContent = '';
    if (!p) return;
    var sizes = unique(p.variants.filter(function (v) { return !sold(v) && v.size; }).map(function (v) { return v.size; }));
    box.append(el('div', {}, [
      el('p', { class: 'fs-tag', text: 'Featured' }),
      el('h2', { text: p.name }),
      el('p', { class: 'fs-price', text: priceText(p) }),
      p.description && el('p', { class: 'fs-desc', text: p.description }),
      sizes.length && el('b', { text: 'Choose your size' }),
      sizes.length && el('div', { class: 'fs-sizes' }, sizes.map(function (s) {
        return el('button', { type: 'button', text: s, onclick: function () { openProduct(p, s); } });
      })),
      el('button', { type: 'button', class: 'fs-btn', text: 'See details', onclick: function () { openProduct(p); } }),
    ]), el('img', { class: 'arch', src: p.images[0], alt: p.name }));
  }

  /* ── WINDOW ── */
  function open(kids) {
    dialog.textContent = '';
    dialog.append(el('button', { type: 'button', class: 'fs-x', 'aria-label': 'Close', text: '×', onclick: function () { dialog.close(); } }));
    kids.forEach(function (k) { if (k) dialog.append(k); });
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });

  function stepper(name, n, max, change) {
    var out = el('b', { text: n, 'aria-live': 'polite' });
    function step(d) { return function () { var x = Math.max(1, Math.min(max(), n + d)); if (x !== n) { n = x; out.textContent = n; change(n); } }; }
    return el('div', { class: 'fs-qty' }, [
      el('button', { type: 'button', text: '−', 'aria-label': 'One fewer ' + name, onclick: step(-1) }), out,
      el('button', { type: 'button', text: '+', 'aria-label': 'One more ' + name, onclick: step(1) }),
    ]);
  }

  function openProduct(p, size) {
    var sizes = unique(p.variants.map(function (v) { return v.size; })), colours = unique(p.variants.map(function (v) { return v.colour; }));
    var pick = { size: sizes.length === 1 ? sizes[0] : size, colour: colours.length === 1 ? colours[0] : undefined };
    var qty = 1, priced = priceOf(p), out = soldOut(p);
    var chosen = function () { return p.variants.find(function (v) { return v.size === pick.size && v.colour === pick.colour; }); };
    var error = el('p', { class: 'fs-err', role: 'alert' }), choices = el('div');

    function choose(title, key, other, all) {
      if (all.length === 1 && !all[0]) return null;
      return el('div', {}, [el('b', { class: 'fs-lbl', text: title }), el('div', { class: 'fs-sizes' }, all.map(function (x) {
        var can = p.variants.some(function (v) { return v[key] === x && !sold(v) && (pick[other] === undefined || v[other] === pick[other]); });
        return el('button', { type: 'button', text: x || 'Standard', 'aria-pressed': String(pick[key] === x), disabled: !can && pick[key] !== x,
          onclick: function () { pick[key] = pick[key] === x && all.length > 1 ? undefined : x; error.textContent = ''; draw(key, x); } });
      }))]);
    }
    function draw(key, x) {
      choices.textContent = '';
      choices.append.apply(choices, [choose('Size', 'size', 'colour', sizes), choose('Colour', 'colour', 'size', colours)].filter(Boolean));
      if (key) [].forEach.call(choices.querySelectorAll('button'), function (b) { if (b.textContent === (x || 'Standard')) b.focus(); });
    }
    draw();

    var big = p.images[0] && el('img', { class: 'big', src: p.images[0], alt: p.name });
    var thumbs = p.images.length > 1 && el('div', { class: 'fs-thumbs' }, p.images.map(function (u, i) {
      return el('button', { type: 'button', 'aria-label': 'Photo ' + (i + 1), 'aria-pressed': String(!i), onclick: function (e) {
        big.src = u;
        [].forEach.call(thumbs.children, function (b) { b.setAttribute('aria-pressed', String(b === e.currentTarget)); });
      } }, [el('img', { src: u, alt: '' })]);
    }));
    var ask = whatsApp(priced ? 'Hello, I have a question about ' + p.name + ' in TEHCS Fashion & Style.'
      : 'Hello, what is the price of ' + p.name + ' in TEHCS Fashion & Style?');

    open([el('div', { class: 'fs-item' }, [
      el('div', {}, [big || el('div', { class: 'big' }), thumbs]),
      el('div', {}, [
        el('h2', { text: p.name }),
        el('p', { text: 'Sold by ' + p.vendorName }),
        el('p', { class: 'fs-price', text: priceText(p) }),
        choices,
        out ? el('p', { class: 'fs-err', text: 'Sold out' })
          : p.variants.some(function (v) { return v.qty == null; }) && el('p', { class: 'fs-note', text: 'Made to order. Tell us your measurements when you order.' }),
        priced && !out && el('div', { class: 'fs-row' }, [
          stepper(p.name, 1, function () { var v = chosen(); return v ? most(v) : 20; }, function (n) { qty = n; }),
          el('button', { type: 'button', class: 'fs-btn', text: 'Add to cart', onclick: function () {
            var v = chosen(), need = [pick.size === undefined && 'a size', pick.colour === undefined && 'a colour'].filter(Boolean);
            if (need.length) { error.textContent = 'Please choose ' + need.join(' and ') + '.'; return; }
            if (!v || sold(v)) { error.textContent = 'This size and colour is sold out.'; return; }
            add(p, v, qty);
            openCart();
          } }),
        ]),
        error,
        el('div', { class: 'fs-row' }, [el('a', { class: 'fs-btn fs-line', href: ask, target: '_blank', rel: 'noopener', text: priced ? 'Ask on WhatsApp' : 'Ask for the price on WhatsApp' })]),
        p.description && el('p', { class: 'fs-full', text: p.description }),
      ]),
    ])]);
  }

  /* ── CART ── */
  function count() {
    var n = lines().reduce(function (a, l) { return a + l.qty; }, 0);
    $('fs-count').textContent = n;
    $('fs-count').hidden = !n;
  }
  function save() { store('tehcs-fashion-cart', bag); count(); }
  /* Products can sell out or go away while they wait in the cart. */
  function tidyBag() {
    bag = bag.map(function (b) {
      var p = products.find(function (x) { return x.id === b.id; });
      var v = p && p.variants.find(function (x) { return x.size === b.size && x.colour === b.colour; });
      return v && { id: b.id, size: b.size, colour: b.colour, qty: Math.min(b.qty, most(v)) };
    }).filter(function (b) { return b && b.qty > 0; });
    save();
  }
  function lines() {
    return bag.map(function (b) {
      var p = (products || []).find(function (x) { return x.id === b.id; });
      return p && priceOf(p) && { b: b, p: p, v: p.variants.find(function (x) { return x.size === b.size && x.colour === b.colour; }), qty: b.qty };
    }).filter(Boolean);
  }
  function add(p, v, qty) {
    var b = bag.find(function (x) { return x.id === p.id && x.size === v.size && x.colour === v.colour; });
    if (!b) bag.push(b = { id: p.id, size: v.size, colour: v.colour, qty: 0 });
    b.qty = Math.min(b.qty + qty, most(v));
    save();
  }

  function payments(delivery, list) {
    var cash = list.every(function (l) { return !l.p.vendorId; });
    return (country.value === 'GBP' ? [] : ['MTN MoMo', 'Telecel Cash', 'AirtelTigo Money'])
      .concat('Bank transfer', cash ? (delivery ? 'Cash on delivery' : 'Cash on collection') : []);
  }

  var typed = {};   /* what the customer filled in, kept while the cart changes */
  function openCart() {
    var list = lines();
    if (!list.length) {
      open([el('h2', { text: 'Your cart' }), el('p', { class: 'fs-note', text: 'Your cart is empty.' }),
        el('div', { class: 'fs-row' }, [el('button', { type: 'button', class: 'fs-btn', text: 'Keep shopping', onclick: function () { dialog.close(); } })])]);
      return;
    }
    var total = el('span');
    function sum() { total.textContent = money(lines().reduce(function (a, l) { return a + priceOf(l.p) * l.b.qty; }, 0)); }
    sum();
    var field = function (name, text, tag, props, kids) {
      var i = el(tag, Object.assign({ name: name }, props), kids);
      if (typed[name] != null) i.value = typed[name];
      return el('label', { class: props.wide ? 'wide' : null }, [text, i]);
    };
    var option = function (t) { return el('option', { value: t, text: t || 'Choose' }); };
    var how = field('how', 'Delivery or collection', 'select', { onchange: function () { keep(); redraw(); } }, [option('Delivery'), option('Collection')]);
    var form = el('form', { class: 'fs-form', novalidate: true }), error = el('p', { class: 'fs-err', role: 'alert' });
    function keep() { [].forEach.call(form.elements, function (i) { if (i.name) typed[i.name] = i.value; }); }
    function redraw() {
      var delivery = how.lastChild.value === 'Delivery', pay = payments(delivery, list);
      if (pay.indexOf(typed.pay) < 0) typed.pay = /^Cash/.test(typed.pay || '') && /^Cash/.test(pay[pay.length - 1]) ? pay[pay.length - 1] : '';
      form.textContent = '';
      form.append.apply(form, [
        field('name', 'Your name', 'input', { autocomplete: 'name', maxlength: 80 }),
        field('phone', 'Phone number', 'input', { type: 'tel', autocomplete: 'tel', maxlength: 30 }),
        how,
        field('pay', 'How you would like to pay', 'select', {}, [''].concat(pay).map(option)),
        delivery && field('address', 'Delivery address', 'input', { autocomplete: 'street-address', maxlength: 200, wide: true }),
        field('note', 'Note (size help, measurements)', 'textarea', { rows: 2, maxlength: 500, wide: true }),
        el('button', { class: 'fs-btn wide', text: 'Send order on WhatsApp' }),
      ].filter(Boolean));
    }
    redraw();
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      keep();
      var delivery = typed.how !== 'Collection', now = lines();
      var bad = !typed.name.trim() ? 'Please enter your name.'
        : typed.phone.replace(/\D/g, '').length < 7 ? 'Please enter your phone number.'
          : !typed.pay ? 'Please choose how to pay.'
            : delivery && !typed.address.trim() ? 'Please enter the delivery address.' : '';
      error.textContent = bad;
      if (bad) return;
      var url = whatsApp(['New website order for TEHCS Fashion & Style', ''].concat(now.map(function (l) {
        return '• ' + l.p.name + (label(l.v) ? ' (' + label(l.v) + ')' : '') + (l.p.vendorId ? ', by ' + l.p.vendorName : '') + ' x ' + l.b.qty + ' = ' + money(priceOf(l.p) * l.b.qty);
      }), ['', 'Total: ' + total.textContent, 'Payment: ' + typed.pay, '', 'Name: ' + typed.name.trim(), 'Phone: ' + typed.phone.trim(),
        delivery ? 'Deliver to: ' + typed.address.trim() : 'I will collect it'], typed.note.trim() ? ['Note: ' + typed.note.trim()] : []).join('\n'));
      window.open(url, '_blank', 'noopener');
      open([el('h2', { text: 'Now press Send in WhatsApp' }),
        el('p', { class: 'fs-note', text: 'Your order reaches us when you send the message. We then call or text you to agree the price, the payment and the delivery.' }),
        el('div', { class: 'fs-row' }, [
          el('a', { class: 'fs-btn', href: url, target: '_blank', rel: 'noopener', text: 'Open WhatsApp again' }),
          el('button', { type: 'button', class: 'fs-btn fs-line', text: 'I sent it, empty my cart', onclick: function () { bag = []; save(); dialog.close(); } }),
        ])]);
    });

    open([
      el('h2', { text: 'Your cart' }),
      el('ul', { class: 'fs-lines' }, list.map(function (l) {
        return el('li', {}, [
          l.p.images[0] ? el('img', { src: l.p.images[0], alt: '' }) : el('span', { class: 'none' }),
          el('div', {}, [el('b', { text: l.p.name }), el('small', { text: [label(l.v), money(priceOf(l.p))].filter(Boolean).join(' · ') }),
            el('button', { type: 'button', class: 'fs-link', text: 'Remove', 'aria-label': 'Remove ' + l.p.name, onclick: function () { keep(); bag.splice(bag.indexOf(l.b), 1); save(); openCart(); } })]),
          stepper(l.p.name, l.qty, function () { return most(l.v); }, function (n) { l.b.qty = n; save(); sum(); }),
        ]);
      })),
      el('p', { class: 'fs-total' }, ['Total for items', total]),
      el('p', { class: 'fs-note', text: 'Nothing is charged now. We agree the final price, the payment and the delivery with you by phone or in person.' }),
      form, error,
    ]);
  }

  /* ── BANNER ── */
  var at = 0, timer;
  function slide(i, byHand) {
    at = (i + SLIDES.length) % SLIDES.length;
    var s = SLIDES[at];
    $('fs-h-script').textContent = s[0];
    $('fs-h-title').textContent = s[1];
    $('fs-h-text').textContent = s[2];
    $('fs-h-btn').textContent = s[3];
    document.querySelector('.fs-hero-pic').style.setProperty('--look', s[5]);
    [].forEach.call($('fs-dots').children, function (d, n) { d.setAttribute('aria-current', String(n === at)); });
    if (byHand) clearInterval(timer);
  }
  SLIDES.forEach(function (s, i) {
    $('fs-dots').append(el('button', { type: 'button', 'aria-label': 'Banner ' + (i + 1) + ' of ' + SLIDES.length, onclick: function () { slide(i, true); } }));
  });
  $('fs-h-btn').addEventListener('click', function () { shop(SLIDES[at][4]); });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    timer = setInterval(function () { if (!document.querySelector('.fs-hero:hover, .fs-hero:focus-within')) slide(at + 1); }, 7000);
  }
  slide(0);

  /* ── START ── */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-shop]');
    if (b) shop(b.dataset.shop);
  });
  document.querySelector('.fs-search').addEventListener('submit', function (e) { e.preventDefault(); if (search.value.trim()) $('fs-results').scrollIntoView(); });
  search.addEventListener('input', function () { if (!search.value.trim() && category === '') category = null; render(); });
  country.addEventListener('change', function () { store('tehcs-country', country.value); render(); });
  $('fs-bag').addEventListener('click', openCart);

  var uk = false;
  try { uk = Intl.DateTimeFormat().resolvedOptions().timeZone === 'Europe/London'; } catch (e) { /* stay on Ghana */ }
  country.value = store('tehcs-country') || (uk ? 'GBP' : 'GHS');
  if (!country.value) country.value = 'GHS';
  bag = [].concat(store('tehcs-fashion-cart') || []);
  render();
  load();
})();
