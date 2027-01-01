// Connects Snailmates to your own Firebase project: Google sign-in plus Firestore.
// Who may read and write is decided by firestore.rules, not by this file.
import { firebaseConfig } from './config.js';
const V = 'https://www.gstatic.com/firebasejs/12.1.0/';
const main = document.querySelector('main');
const gate = document.createElement('section');
gate.className = 'seat';
gate.style.cssText = 'max-width:460px;margin:24px auto';
const say = (title, text, label, click) => {
  const h = document.createElement('h2'), p = document.createElement('p');
  h.textContent = title; p.textContent = text; p.className = 'soft';
  gate.replaceChildren(h, p);
  if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = click; gate.append(b); }
  if (!gate.isConnected) main.prepend(gate);
};
const timed = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no({ code: 'unavailable' }), 10000))]);

async function start() {
  if (!firebaseConfig.apiKey) { say('Almost there', 'Paste your Firebase settings into config.js to switch the site on.'); return new Promise(() => {}); }
  const [{ initializeApp }, A, F] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(`${V}firebase-${m}.js`)));
  const app = initializeApp(firebaseConfig), auth = A.getAuth(app), fs = F.getFirestore(app);
  const user = await new Promise(done => {
    const signIn = () => {
      const g = new A.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' });
      A.signInWithPopup(auth, g).catch(e => {
        if (!/popup-closed|cancelled/.test(e.code || '')) say('That did not work', `Sign-in failed (${e.code || 'unknown'}). Try again.`, 'Sign in with Google', signIn);
      });
    };
    A.onAuthStateChanged(auth, async u => {
      if (!u) return say('Welcome to Snailmates', 'Sign in with your Google account to play.', 'Sign in with Google', signIn);
      try { await timed(F.getDoc(F.doc(fs, 'devices', u.uid))); gate.remove(); done(u); }
      catch (e) {
        if (e.code === 'permission-denied') say('This account is not invited', `${u.email} is not one of the two players.`, 'Use another account', () => A.signOut(auth));
        else say('Cannot reach the race', 'Check your connection and try again.', 'Try again', () => location.reload());
      }
    });
  });

  const snap = d => ({ id: d.id, exists: d.exists(), data: () => d.data(), metadata: d.metadata });
  const doc = path => {
    const r = F.doc(fs, path);
    return { id: r.id, path, get: async () => snap(await timed(F.getDoc(r))), set: d => timed(F.setDoc(r, d)), update: d => timed(F.updateDoc(r, d)), delete: () => timed(F.deleteDoc(r)) };
  };
  const db = {
    doc,
    collection: c => ({
      add: async d => { const r = F.doc(F.collection(fs, c)); await timed(F.setDoc(r, d)); return doc(r.path); },
      onSnapshot: (next, err) => F.onSnapshot(F.collection(fs, c), { includeMetadataChanges: true }, s => next({ docs: s.docs.map(snap), metadata: s.metadata }), err),
    }),
  };
  const out = document.createElement('button');
  out.className = 'q'; out.textContent = 'Sign out'; out.style.marginTop = '28px';
  out.onclick = async () => { try { localStorage.removeItem('snail-seat'); } catch {} await A.signOut(auth); location.reload(); };
  main.append(out);
  window.claude = { use: async n => n === 'db' ? db : { id: async () => user.uid, can: async () => null } };
}
start().then(window.SNAIL_GO, () => say('Cannot load', 'Check your connection and reload the page.', 'Reload', () => location.reload()));
