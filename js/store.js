// js/store.js
// Local data layer: saves rows and settings in localStorage on this device.
// Pure calculations live in reports.js and are re-exported here so app.js has one API.

const TX_KEY = "pockettrack.transactions.v1";
const SETTINGS_KEY = "pockettrack.settings.v1";

export * from "./reports.js";

export const DEFAULT_SETTINGS = {
  autoDailyAllowance: {
    enabled: false,
    amount_cents: 0,
    category: "Allowance",
    note: "Daily allowance",
  },
  customCategories: [],
};

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function makeId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return "tx_" + Date.now() + "_" + Math.random().toString(16).slice(2);
}

export function loadTransactions() {
  const raw = localStorage.getItem(TX_KEY);
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveTransactions(list) {
  localStorage.setItem(TX_KEY, JSON.stringify(list));
}

export function loadSettings() {
  const raw = localStorage.getItem(SETTINGS_KEY);
  if (!raw) return clone(DEFAULT_SETTINGS);
  try {
    const data = JSON.parse(raw) || {};
    return {
      autoDailyAllowance: { ...DEFAULT_SETTINGS.autoDailyAllowance, ...(data.autoDailyAllowance || {}) },
      customCategories: Array.isArray(data.customCategories) ? data.customCategories : [],
    };
  } catch {
    return clone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings) {
  const merged = {
    autoDailyAllowance: { ...DEFAULT_SETTINGS.autoDailyAllowance, ...((settings && settings.autoDailyAllowance) || {}) },
    customCategories: Array.isArray(settings && settings.customCategories) ? settings.customCategories : [],
  };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
  return merged;
}

export function addTransaction({
  type,
  amount_cents,
  category,
  note = "",
  local_date,
  source = "manual",
  id,
}) {
  const list = loadTransactions();
  const txId = id || makeId();
  const existing = list.find((t) => t.id === txId);
  if (existing) return existing; // idempotent (protects auto-daily)

  const tx = {
    id: txId,
    type,
    amount_cents,
    category,
    note: String(note || "").trim(),
    local_date,
    created_at: new Date().toISOString(),
    source,
  };
  list.push(tx);
  saveTransactions(list);
  return tx;
}

export function updateTransaction(id, updates) {
  const list = loadTransactions();
  const index = list.findIndex((tx) => tx.id === id);
  if (index === -1) return null;
  const existing = list[index];
  const next = {
    ...existing,
    ...updates,
    id: existing.id,
    created_at: existing.created_at,
    note: String((updates.note ?? existing.note) || "").trim(),
  };
  list[index] = next;
  saveTransactions(list);
  return next;
}

export function deleteTransaction(id) {
  const list = loadTransactions();
  const next = list.filter((tx) => tx.id !== id);
  saveTransactions(next);
  return next.length !== list.length;
}

export function getTransactionById(id) {
  return loadTransactions().find((tx) => tx.id === id) || null;
}

// Called on app open and when the day changes. Creates today's auto allowance once.
export function ensureAutoDailyAllowance(localDate) {
  const cfg = loadSettings().autoDailyAllowance;
  if (!cfg.enabled || !Number.isFinite(Number(cfg.amount_cents)) || Number(cfg.amount_cents) <= 0) return null;
  const id = `auto-${localDate}`;
  const existing = getTransactionById(id);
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
