// Twitchempire Store products. The store is a separate Firebase project with
// its own owner login. Same behaviour as lib/services/store_service.dart in
// the mobile app: keep the two in step.
const KEY = 'AIzaSyC5V9Xd1Lxz5b7tS-UrZFCQYMZkWjgj2d0';
const DOCS = 'projects/twitch-empire-store/databases/(default)/documents';
const API = 'https://firestore.googleapis.com/v1/';
const FILES = 'https://firebasestorage.googleapis.com/v0/b/twitch-empire-store.firebasestorage.app/o';
const IDENTITY = 'https://identitytoolkit.googleapis.com/v1/accounts:';

let session = null; // kept in memory only

const fail = (message) => { throw Object.assign(new Error(message), { friendly: true }); };

async function send(url, options = {}, seconds = 20) {
  try {
    return await fetch(url, { ...options, signal: AbortSignal.timeout(seconds * 1000) });
  } catch {
    return fail('The store could not be reached. Check your internet and try again.');
  }
}

function check(r) {
  if (r.ok) return r;
  if (r.status === 401) { session = null; fail('Please sign in to the store again.'); }
  if (r.status === 403) fail('This account is not allowed to change the store.');
  if (r.status === 404) fail('This product no longer exists. Refresh the list.');
  return fail(`The store could not do that (error ${r.status}). Please try again.`);
}

const json = (body, token) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
  body: JSON.stringify(body),
});

const randomId = (n) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => chars[x % 62]).join('');
};

async function token() {
  if (!session) fail('Please sign in to the store again.');
  if (Date.now() < session.expires) return session.id;
  const r = await send(`https://securetoken.googleapis.com/v1/token?key=${KEY}`, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: session.refresh }),
  });
  if (!r.ok) { session = null; fail('Please sign in to the store again.'); }
  const b = await r.json();
  session = { id: b.id_token, refresh: b.refresh_token, expires: Date.now() + (b.expires_in - 120) * 1000 };
  return session.id;
}

const NUMBERS = ['price_ghs', 'price_gbp', 'was_ghs', 'was_gbp', 'stock'];
const TEXTS = ['name', 'category', 'unit', 'description'];

/** Smaller photos load faster for customers on mobile data. */
export async function shrink(file) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { fail('That file is not a photo this browser can open. Use a JPG or PNG.'); }
  const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
}

async function removePhoto(url) {
  if (!url?.startsWith(`${FILES}/product-photos%2F`)) return;
  // A failure only leaves an unused file behind.
  try {
    await send(url.split('?')[0], { method: 'DELETE', headers: { Authorization: `Firebase ${await token()}` } });
  } catch { /* ignore */ }
}

export const store = {
  get signedIn() { return !!session; },
  signOut() { session = null; },

  async signIn(email, password) {
    const r = await send(`${IDENTITY}signInWithPassword?key=${KEY}`, json({ email, password, returnSecureToken: true }));
    const b = await r.json().catch(() => ({}));
    if (!r.ok) {
      fail((b.error?.message ?? '').startsWith('TOO_MANY')
        ? 'Too many tries. Please wait a few minutes and try again.'
        : 'Wrong email or password for the store.');
    }
    // Customers can have store accounts too. Only owners may read all orders.
    const owner = await send(`${API}${DOCS}/orders?pageSize=1`, { headers: { Authorization: `Bearer ${b.idToken}` } });
    if (!owner.ok) {
      fail(owner.status === 403
        ? "This is a customer account. Use the store owner's account."
        : 'The store could not check this account. Please try again.');
    }
    session = { id: b.idToken, refresh: b.refreshToken, expires: Date.now() + (b.expiresIn - 120) * 1000 };
  },

  async load() {
    const all = [];
    let page = '';
    do {
      const r = await send(`${API}${DOCS}/products?pageSize=300&key=${KEY}${page && `&pageToken=${encodeURIComponent(page)}`}`);
      if (!r.ok) fail('The products could not be loaded. Please try again.');
      const b = await r.json();
      for (const d of b.documents ?? []) {
        const p = { id: d.name.split('/').pop() };
        const value = (k) => { const v = d.fields?.[k]; return !v || 'nullValue' in v ? null : Object.values(v)[0]; };
        for (const k of TEXTS) p[k] = String(value(k) ?? '').trim();
        for (const k of NUMBERS) {
          const v = value(k);
          p[k] = v === null || v === '' || Number.isNaN(Number(v)) ? null : Number(v);
        }
        p.image_url = String(value('image_url') ?? '');
        all.push(p);
      }
      page = b.nextPageToken ?? '';
    } while (page);
    return all.sort((a, b) => a.name.localeCompare(b.name));
  },

  /** Adds when `p.id` is empty, otherwise updates. `photo` replaces the old one. */
  async save(p, photo) {
    let url = p.image_url || null;
    if (photo) {
      const blob = await shrink(photo);
      const name = `product-photos/${randomId(24)}.jpg`;
      const r = check(await send(`${FILES}?uploadType=media&name=${encodeURIComponent(name)}`, {
        method: 'POST', body: blob,
        headers: { Authorization: `Firebase ${await token()}`, 'Content-Type': 'image/jpeg' },
      }, 90));
      const tokens = (await r.json()).downloadTokens ?? '';
      url = `${FILES}/${encodeURIComponent(name)}?alt=media&token=${tokens.split(',')[0]}`;
    }
    const fields = { image_url: url ? { stringValue: url } : { nullValue: null } };
    for (const k of TEXTS) fields[k] = { stringValue: p[k] ?? '' };
    for (const k of NUMBERS) {
      const n = p[k];
      fields[k] = n == null ? { nullValue: null }
        : Number.isInteger(n) ? { integerValue: String(n) } : { doubleValue: n };
    }
    const isNew = !p.id;
    check(await send(`${API}${DOCS}:commit`, json({
      writes: [{
        update: { name: `${DOCS}/products/${p.id || randomId(20)}`, fields },
        updateMask: { fieldPaths: Object.keys(fields) },
        currentDocument: { exists: !isNew },
        updateTransforms: ['updatedAt', ...(isNew ? ['createdAt'] : [])]
          .map((fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' })),
      }],
    }, await token())));
    if (photo) await removePhoto(p.image_url);
  },

  async remove(p) {
    check(await send(`${API}${DOCS}/products/${encodeURIComponent(p.id)}`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${await token()}` },
    }));
    await removePhoto(p.image_url);
  },
};
