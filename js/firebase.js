// js/firebase.js
// Cloud data layer: Firebase Auth + Firestore with built-in offline cache.
// Mirrors store.js's API so app.js doesn't care whether data is local or cloud.

import { firebaseConfig, hasFirebaseConfig } from "./firebase-config.js";
import { DEFAULT_SETTINGS } from "./store.js";
export * from "./reports.js";

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  initializeFirestore,
  persistentLocalCache,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

let auth = null;
let db = null;
let uid = null;
let transactions = [];
let settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
let unsubTx = null;
let unsubSettings = null;
let onChangeCallback = () => {};
let transactionsError = null;
let settingsError = null;
let transactionWriteError = null;
let settingsWriteError = null;
let authError = "";
let settingsLoaded = false;

function emit() {
  const errors = [transactionsError, settingsError, transactionWriteError, settingsWriteError].filter(Boolean);
  onChangeCallback({
    user: uid ? { uid, email: auth && auth.currentUser ? auth.currentUser.email : "" } : null,
    settings,
    error: errors.length ? errors.join(" ") : "",
    authError,
    settingsLoaded,
  });
}

function trackWrite(promise, target, fallbackMessage) {
  promise.then(
    () => {
      if (target === "transactions") transactionWriteError = null;
      else settingsWriteError = null;
      emit();
    },
    (err) => {
      console.error(`Firestore ${target} write error:`, err);
      const message = (err && err.message) || fallbackMessage;
      if (target === "transactions") transactionWriteError = message;
      else settingsWriteError = message;
      emit();
    }
  );
}

function requireUid() {
  if (!uid) throw new Error("Please sign in first.");
  return uid;
}

function makeId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return "tx_" + Date.now() + "_" + Math.random().toString(16).slice(2);
}

export async function initFirebase(onChange) {
  if (!hasFirebaseConfig) {
    throw new Error("Firebase is not configured in js/firebase-config.js.");
  }
  onChangeCallback = onChange || (() => {});

  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = initializeFirestore(app, { localCache: persistentLocalCache() });

  // Saved login ticket: sign in once, stay signed in offline afterwards.
  try {
    await setPersistence(auth, browserLocalPersistence);
  } catch (err) {
    console.warn("Auth persistence warning:", err);
  }

  // Finish a Google redirect sign-in if we just returned from Google.
  try {
    await getRedirectResult(auth);
  } catch (err) {
    authError = err.message || "Google sign-in failed.";
    console.error("Google redirect result error:", err);
  }

  // Report online/offline changes to the UI.
  window.addEventListener("online", emit);
  window.addEventListener("offline", emit);

  onAuthStateChanged(auth, (user) => {
    if (unsubTx) { unsubTx(); unsubTx = null; }
    if (unsubSettings) { unsubSettings(); unsubSettings = null; }

    uid = user ? user.uid : null;
    transactions = [];
    settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    transactionsError = null;
    settingsError = null;
    transactionWriteError = null;
    settingsWriteError = null;
    settingsLoaded = false;

    emit();
    if (!user) {
      return;
    }

    // NOTE: no composite orderBy query here (avoids needing a Firestore index).
    // We sort locally with calc.sortTransactionsDesc().
    const txCol = collection(db, "users", user.uid, "transactions");
    unsubTx = onSnapshot(txCol, (snap) => {
      transactions = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      transactionsError = null;
      emit();
    }, (err) => {
      console.error("Firestore transactions error:", err);
      transactionsError = err.message || "Could not sync with Firestore. Check your rules and internet.";
      emit();
    });

    const settingsRef = doc(db, "users", user.uid, "settings", "pockettrack");
    unsubSettings = onSnapshot(settingsRef, { includeMetadataChanges: true }, (snap) => {
      const data = snap.data() || {};
      settings = {
        autoDailyAllowance: {
          ...DEFAULT_SETTINGS.autoDailyAllowance,
          ...(data.autoDailyAllowance || {}),
        },
        customCategories: Array.isArray(data.customCategories) ? data.customCategories : [],
      };
      settingsLoaded = !snap.metadata.fromCache || snap.exists();
      settingsError = null;
      emit();
    }, (err) => {
      console.error("Firestore settings error:", err);
      settingsError = err.message || "Could not sync settings. Check your rules and internet.";
      emit();
    });
  });
}

export async function signIn(email, password) {
  if (!auth) throw new Error("Firebase not initialized.");
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signUp(email, password) {
  if (!auth) throw new Error("Firebase not initialized.");
  return createUserWithEmailAndPassword(auth, email, password);
}

function isIosStandalone() {
  const standalone = navigator.standalone === true ||
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  return standalone && /iPad|iPhone|iPod/.test(navigator.userAgent);
}

export async function signInWithGoogle() {
  if (!auth) throw new Error("Firebase not initialized.");
  authError = "";
  const provider = new GoogleAuthProvider();
  // iOS Home Screen web apps block popups; redirect is the reliable path there.
  if (isIosStandalone()) {
    await signInWithRedirect(auth, provider);
    return null;
  }
  try {
    return await signInWithPopup(auth, provider);
  } catch (err) {
    const code = err && err.code ? err.code : "";
    if (
      code === "auth/popup-blocked" ||
      code === "auth/operation-not-supported-in-this-environment" ||
      code === "auth/cancelled-popup-request"
    ) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw err;
  }
}

export async function logOut() {
  if (!auth) return;
  return signOut(auth);
}

export function loadTransactions() {
  return transactions;
}

export function loadSettings() {
  return JSON.parse(JSON.stringify(settings));
}

export async function saveSettings(nextSettings) {
  const userUid = requireUid();
  const merged = {
    autoDailyAllowance: {
      ...DEFAULT_SETTINGS.autoDailyAllowance,
      ...((nextSettings && nextSettings.autoDailyAllowance) || {}),
    },
    customCategories: Array.isArray(nextSettings && nextSettings.customCategories) ? nextSettings.customCategories : [],
  };
  const write = setDoc(doc(db, "users", userUid, "settings", "pockettrack"), merged, { merge: true });
  settings = merged; // optimistic local update (works offline)
  emit();
  trackWrite(write, "settings", "Could not save settings. Check your internet and Firestore rules.");
  return merged;
}

export async function addTransaction({
  type,
  amount_cents,
  category,
  note = "",
  local_date,
  source = "manual",
  id,
  created_at,
}) {
  const userUid = requireUid();
  const txId = id || makeId();
  const existing = transactions.find((t) => t.id === txId);
  if (existing) return existing; // idempotent auto-daily

  const tx = {
    type,
    amount_cents,
    category,
    note: String(note || "").trim(),
    local_date,
    created_at: created_at || new Date().toISOString(),
    source,
    uid: userUid,
    updated_at: serverTimestamp(),
  };
  const write = setDoc(doc(db, "users", userUid, "transactions", txId), tx, { merge: false });
  // Firestore SDK queues this locally when offline and syncs on reconnect.
  const saved = { id: txId, ...tx };
  transactions = [...transactions, saved]; // optimistic local update
  emit();
  trackWrite(write, "transactions", "Could not save transaction. Check your internet and Firestore rules.");
  return saved;
}

export async function updateTransaction(id, updates) {
  const userUid = requireUid();
  const existing = transactions.find((t) => t.id === id);
  if (!existing) return null;
  const next = {
    type: updates.type ?? existing.type,
    amount_cents: updates.amount_cents ?? existing.amount_cents,
    category: updates.category ?? existing.category,
    note: String((updates.note ?? existing.note) || "").trim(),
    local_date: updates.local_date ?? existing.local_date,
    created_at: existing.created_at,
    source: existing.source || "manual",
    uid: userUid,
    updated_at: serverTimestamp(),
  };
  const write = setDoc(doc(db, "users", userUid, "transactions", id), next, { merge: true });
  const saved = { id, ...next };
  transactions = transactions.map((t) => (t.id === id ? saved : t));
  emit();
  trackWrite(write, "transactions", "Could not update transaction. Check your internet and Firestore rules.");
  return saved;
}

export async function deleteTransaction(id) {
  const userUid = requireUid();
  const write = deleteDoc(doc(db, "users", userUid, "transactions", id));
  transactions = transactions.filter((t) => t.id !== id);
  emit();
  trackWrite(write, "transactions", "Could not delete transaction. Check your internet and Firestore rules.");
  return true;
}

export function getTransactionById(id) {
  return transactions.find((tx) => tx.id === id) || null;
}

export async function ensureAutoDailyAllowance(localDate) {
  if (!uid) return null;
  const cfg = settings.autoDailyAllowance;
  if (!cfg.enabled || !Number.isFinite(Number(cfg.amount_cents)) || Number(cfg.amount_cents) <= 0) return null;
  const id = `auto-${localDate}`;
  const existing = transactions.find((t) => t.id === id);
  if (existing) return existing;
  return addTransaction({
    id,
    type: "allowance",
    amount_cents: Number(cfg.amount_cents),
    category: cfg.category || "Allowance",
    note: cfg.note || "Daily allowance",
    local_date: localDate,
    source: "auto-daily",
  });
}
