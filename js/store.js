// Couche de données : même API en mode Firebase (vraie soirée) et en mode local (test sur un PC).
import { FIREBASE_CONFIG, FORCE_LOCAL } from "./config.js";

const FB = "https://www.gstatic.com/firebasejs/10.12.2/";

export async function openStore() {
  if (FIREBASE_CONFIG && !FORCE_LOCAL) return firebaseStore();
  return localStore();
}

// ---------------------------------------------------------------- Firebase
async function firebaseStore() {
  const { initializeApp } = await import(FB + "firebase-app.js");
  const { getAuth, signInAnonymously } = await import(FB + "firebase-auth.js");
  const d = await import(FB + "firebase-database.js");
  const app = initializeApp(FIREBASE_CONFIG);
  const cred = await signInAnonymously(getAuth(app)); // invisible pour le joueur
  const db = d.getDatabase(app);
  let offset = 0;
  d.onValue(d.ref(db, ".info/serverTimeOffset"), (s) => (offset = s.val() || 0));
  return {
    mode: "firebase",
    uid: cred.user.uid,
    TS: d.serverTimestamp(),
    set: (p, v) => d.set(d.ref(db, p), v),
    update: (p, v) => d.update(d.ref(db, p), v),
    remove: (p) => d.remove(d.ref(db, p)),
    // lecture unique via un écouteur (plus fiable que get() sur mobile quand la connexion démarre)
    get: (p) => new Promise((res, rej) => {
      let off = null, done = false;
      const t = setTimeout(() => { if (!done) { done = true; off && off(); rej(new Error("timeout")); } }, 12000);
      off = d.onValue(d.ref(db, p), (s) => {
        if (done) return;
        done = true; clearTimeout(t); res(s.val());
        setTimeout(() => off && off(), 0);
      }, (e) => { if (!done) { done = true; clearTimeout(t); rej(e); } }, { onlyOnce: true });
    }),
    on: (p, cb) => d.onValue(d.ref(db, p), (s) => cb(s.val())),
    now: () => Date.now() + offset,
  };
}

// ---------------------------------------------------------------- Local (onglets du même navigateur)
function localStore() {
  const KEY = "sj-localdb";
  const TS = { ".sv": "timestamp" };
  let uid = sessionStorage.getItem("sj-uid");
  if (!uid) {
    uid = "u" + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("sj-uid", uid);
  }
  const read = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  };
  const parts = (p) => p.split("/").filter(Boolean);
  const at = (tree, p) => parts(p).reduce((n, k) => (n == null ? null : n[k] ?? null), tree);
  const resolve = (v) => {
    if (v && typeof v === "object") {
      if (v[".sv"] === "timestamp") return Date.now();
      const o = Array.isArray(v) ? [] : {};
      for (const k in v) o[k] = resolve(v[k]);
      return o;
    }
    return v;
  };
  const put = (tree, p, v) => {
    const ks = parts(p);
    let n = tree;
    ks.slice(0, -1).forEach((k) => { if (typeof n[k] !== "object" || n[k] === null) n[k] = {}; n = n[k]; });
    const last = ks[ks.length - 1];
    if (v === null || v === undefined) delete n[last]; else n[last] = resolve(v);
  };
  const listeners = new Set();
  const notify = () => {
    const tree = read();
    listeners.forEach((l) => {
      const v = at(tree, l.p);
      const s = JSON.stringify(v);
      if (s !== l.last) { l.last = s; l.cb(v); }
    });
  };
  const write = (fn) => { const t = read(); fn(t); localStorage.setItem(KEY, JSON.stringify(t)); notify(); };
  addEventListener("storage", (e) => { if (e.key === KEY) notify(); });
  return {
    mode: "local",
    uid,
    TS,
    set: async (p, v) => write((t) => put(t, p, v)),
    update: async (p, obj) => write((t) => { for (const k in obj) put(t, p + "/" + k, obj[k]); }),
    remove: async (p) => write((t) => put(t, p, null)),
    get: async (p) => at(read(), p),
    on: (p, cb) => {
      const l = { p, cb, last: undefined };
      listeners.add(l);
      setTimeout(notify, 0);
      return () => listeners.delete(l);
    },
    now: () => Date.now(),
  };
}
