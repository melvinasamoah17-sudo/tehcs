// The live TEHCS database: the same Firebase project as the mobile app.
// These keys are public by design. The database rules decide who gets in.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
  sendPasswordResetEmail, setPersistence, browserSessionPersistence,
} from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js';
import {
  getFirestore, collection, doc, query, where, orderBy, limit, onSnapshot,
  addDoc, writeBatch, serverTimestamp, deleteField, Timestamp,
} from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js';

const fb = initializeApp({
  apiKey: 'AIzaSyBg_fCZkhkzNr41f6xespzlRucs6wVk9ck',
  authDomain: 'tehcs-675c6.firebaseapp.com',
  projectId: 'tehcs-675c6',
  storageBucket: 'tehcs-675c6.firebasestorage.app',
  messagingSenderId: '428200196151',
  appId: '1:428200196151:web:2dee682eda618b2ac7e7b2',
});
const auth = getAuth(fb);
const db = getFirestore(fb);

function plain(snap) {
  const out = { id: snap.id };
  for (const [k, v] of Object.entries(snap.data({ serverTimestamps: 'estimate' }))) {
    out[k] = v instanceof Timestamp ? v.toDate() : v;
  }
  return out;
}

export const backend = {
  now: () => serverTimestamp(),
  clear: () => deleteField(),

  onAuth: (cb) => onAuthStateChanged(auth, cb),
  // Closing the browser signs out.
  async login(email, password) {
    await setPersistence(auth, browserSessionPersistence);
    return (await signInWithEmailAndPassword(auth, email, password)).user;
  },
  logout: () => signOut(auth),
  resetPassword: (email) => sendPasswordResetEmail(auth, email),

  /** Live list. `opts`: { order, max, where: [field, value] }, newest first. */
  watch(path, opts, onRows, onError) {
    const parts = [];
    if (opts.where) parts.push(where(opts.where[0], '==', opts.where[1]));
    if (opts.order) parts.push(orderBy(opts.order, 'desc'));
    if (opts.max) parts.push(limit(opts.max));
    return onSnapshot(query(collection(db, path), ...parts),
      (s) => onRows(s.docs.map(plain)), onError);
  },

  add: (path, data) => addDoc(collection(db, path), data),

  /** All writes succeed together or not at all.
   *  Each: ['add' | 'set' | 'update' | 'delete', path, data] */
  async write(...ops) {
    const batch = writeBatch(db);
    for (const [op, path, data] of ops) {
      if (op === 'add') batch.set(doc(collection(db, path)), data);
      if (op === 'set') batch.set(doc(db, path), data, { merge: true });
      if (op === 'update') batch.update(doc(db, path), data);
      if (op === 'delete') batch.delete(doc(db, path));
    }
    await batch.commit();
  },
};
