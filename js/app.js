// js/app.js
// App shell: connects shared state, navigation, and quick-entry interactions to feature views.

import { pesoToCentavos, formatPeso } from "./money.js";
import {
  EXPENSE_CATEGORIES,
  ALLOWANCE_CATEGORIES,
  iconFor,
} from "./constants.js";
import * as localStore from "./store.js";
import { hasFirebaseConfig } from "./firebase-config.js";
import {
  todayLocalDate,
  currentYearMonth,
  currentYear,
  formatLongDate,
  formatShortDate,
  formatTime,
  monthLabel,
} from "./dates.js";
import { createReportsView } from "./reports-view.js";
import { createTransactionsView } from "./transactions-view.js";
import { createSettingsView } from "./settings-view.js";
import { createEntryListRenderer } from "./entry-list.js";

let store = localStore;
let usingCloud = false;
let cloud = null;
let currentUser = null;
let currentSettings = localStore.loadSettings();
let autoDailyRunning = false;
let entrySubmitPending = false;
let lastAutoDailyDate = "";

// ---------- elements ----------
const $ = (id) => document.getElementById(id);

const screenTitleEl = $("screen-title");
const screenDateEl = $("today-date");
if (!screenDateEl) throw new Error("Missing screen date element");
const syncPillEl = $("sync-pill");
const navBtns = Array.from(document.querySelectorAll(".nav-btn"));
const screens = Array.from(document.querySelectorAll(".screen"));

const settingsStatusEl = $("settings-status");

const sheetBackdrop = $("sheet-backdrop");
const sheetCloseBtn = $("sheet-close");
const form = $("entry-form");
const formTitleEl = $("form-title");
const entryIdEl = $("entry-id");
const amountEl = $("amount");
const categoryChipsEl = $("category-chips");
const categoryEl = $("category");
const noteEl = $("note");
const dateEl = $("date");
const saveBtn = $("save-btn");
const cancelEditBtn = $("cancel-edit");
const deleteEntryBtn = $("delete-entry");
const quickExpenseBtn = $("quick-expense");
const quickAllowanceBtn = $("quick-allowance");

// ---------- status & screen switching ----------
function setStatus(el, msg, isError = false) {
  if (!el) return;
  el.textContent = msg;
  el.style.color = isError ? "var(--red)" : "";
}

function updateSyncPill() {
  if (!usingCloud) {
    syncPillEl.textContent = "Local";
    syncPillEl.className = "pill";
  } else if (!currentUser) {
    syncPillEl.textContent = "Sign in";
    syncPillEl.className = "pill";
  } else if (navigator.onLine === false) {
    syncPillEl.textContent = "Offline · saved";
    syncPillEl.className = "pill offline";
  } else {
    syncPillEl.textContent = "Synced";
    syncPillEl.className = "pill online";
  }
  syncPillEl.classList.toggle("hidden", $("screen-settings").classList.contains("active"));
  syncPillEl.disabled = !usingCloud || Boolean(currentUser);
}

const renderEntryList = createEntryListRenderer({
  getStore: () => store,
  formatPeso,
  formatLongDate,
  formatShortDate,
  formatTime,
  todayLocalDate,
  iconFor,
  onEdit: (id) => openSheet({ id }),
  onDelete: (id) => handleDelete(id),
});

const transactionsView = createTransactionsView({
  getStore: () => store,
  formatPeso,
  formatLongDate,
  todayLocalDate,
  renderEntryList,
});

const reportsView = createReportsView({
  getStore: () => store,
  formatPeso,
  formatShortDate,
  monthLabel,
  todayLocalDate,
  currentYearMonth,
  currentYear,
  iconFor,
  renderEntryList,
});

const settingsView = createSettingsView({
  getStore: () => store,
  getCloud: () => cloud,
  getCurrentUser: () => currentUser,
  isCloudEnabled: () => usingCloud,
  getCurrentSettings: () => currentSettings,
  setCurrentSettings: (settings) => { currentSettings = settings; },
  setStatus,
  updateSyncPill,
  runAutoDaily: (force) => runAutoDaily(force),
  renderApp: () => render(),
});

function showScreen(name) {
  screens.forEach((s) => s.classList.toggle("active", s.id === `screen-${name}`));
  navBtns.forEach((b) => b.classList.toggle("active", b.dataset.screen === name));
  screenTitleEl.textContent = name.charAt(0).toUpperCase() + name.slice(1);
  screenDateEl.classList.toggle("hidden", name !== "today");
  if (name === "reports") reportsView.render();
  if (name === "transactions") transactionsView.renderTransactions();
  updateSyncPill();
  window.scrollTo({ top: 0 });
}

navBtns.forEach((b) => b.addEventListener("click", () => showScreen(b.dataset.screen)));
syncPillEl.addEventListener("click", () => showScreen("settings"));

// ---------- quick-add sheet & category chips ----------
function getCategoryList(type) {
  const custom = (currentSettings.customCategories || []).filter(
    (c) => !EXPENSE_CATEGORIES.includes(c) && !ALLOWANCE_CATEGORIES.includes(c)
  );
  const base = type === "allowance" ? ALLOWANCE_CATEGORIES : [...EXPENSE_CATEGORIES, ...custom];
  return base;
}

function renderCategoryChips(type, selected) {
  const list = getCategoryList(type);
  if (!list.includes(selected)) selected = list[0];
  categoryEl.value = selected;
  categoryChipsEl.innerHTML = "";
  for (const name of list) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip" + (name === selected ? " selected" : "");
    chip.textContent = `${iconFor(name)} ${name}`;
    chip.dataset.category = name;
    chip.addEventListener("click", () => {
      categoryEl.value = name;
      categoryChipsEl.querySelectorAll(".chip").forEach((c) => c.classList.toggle("selected", c === chip));
    });
    categoryChipsEl.appendChild(chip);
  }
}

function selectedType() {
  const checked = form.querySelector('input[name="type"]:checked');
  return checked ? checked.value : "expense";
}

function setType(type) {
  const radio = form.querySelector(`input[name="type"][value="${type}"]`);
  if (radio) radio.checked = true;
  renderCategoryChips(type, categoryEl.value);
}

form.querySelectorAll('input[name="type"]').forEach((r) => {
  r.addEventListener("change", () => renderCategoryChips(selectedType(), null));
});

function openSheet({ type = "expense", id = null } = {}) {
  if (usingCloud && !currentUser) {
    settingsView.setAuthFeedback("Sign in on Settings first.", true);
    showScreen("settings");
    return;
  }
  const tx = id ? store.getTransactionById(id) : null;
  const entryType = tx ? tx.type : type;
  setType(entryType);

  entryIdEl.value = tx ? tx.id : "";
  amountEl.value = tx ? (tx.amount_cents / 100).toFixed(2) : "";
  categoryEl.value = tx ? tx.category : getCategoryList(entryType)[0];
  renderCategoryChips(entryType, categoryEl.value);
  noteEl.value = tx ? tx.note || "" : "";
  dateEl.value = tx ? tx.local_date || todayLocalDate() : todayLocalDate();

  formTitleEl.textContent = tx ? "Edit entry" : (entryType === "allowance" ? "Add allowance" : "Add expense");
  saveBtn.textContent = tx ? "Update" : "Save";
  cancelEditBtn.classList.toggle("hidden", !tx);
  deleteEntryBtn.classList.toggle("hidden", !tx);

  sheetBackdrop.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  setTimeout(() => amountEl.focus(), 80);
}

function closeSheet() {
  sheetBackdrop.classList.add("hidden");
  document.body.style.overflow = "";
}

quickExpenseBtn.addEventListener("click", () => openSheet({ type: "expense" }));
quickAllowanceBtn.addEventListener("click", () => openSheet({ type: "allowance" }));
sheetCloseBtn.addEventListener("click", closeSheet);
cancelEditBtn.addEventListener("click", closeSheet);
sheetBackdrop.addEventListener("click", (e) => { if (e.target === sheetBackdrop) closeSheet(); });
window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheet(); });

// ---------- rendering ----------
function render() {
  currentSettings = store.loadSettings();
  transactionsView.renderToday();
  transactionsView.renderTransactions();
  reportsView.render();
  settingsView.render();
  runAutoDaily();
}

async function handleDelete(id) {
  const tx = store.getTransactionById(id);
  if (!tx) return;
  if (!confirm(`Delete ${formatPeso(tx.amount_cents)} ${tx.category} (${tx.local_date})?`)) return;
  try {
    await store.deleteTransaction(id);
    if (entryIdEl.value === id) closeSheet();
    render();
  } catch (err) { alert(err.message || "Could not delete entry."); }
}

// ---------- auto-daily ----------

// Auto-daily: runs on open and when the local day changes. Never creates duplicates.
async function runAutoDaily(force = false) {
  const today = todayLocalDate();
  if (!force && lastAutoDailyDate === today) return;
  if (autoDailyRunning) return;
  autoDailyRunning = true;
  try {
    const created = await store.ensureAutoDailyAllowance(today);
    lastAutoDailyDate = today;
    if (created) render();
  } catch (err) {
    console.warn("Auto-daily allowance skipped:", err);
  } finally {
    autoDailyRunning = false;
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    updateSyncPill();
    if (todayLocalDate() !== lastAutoDailyDate) runAutoDaily(true);
  }
});
window.addEventListener("online", updateSyncPill);
window.addEventListener("offline", updateSyncPill);

// ---------- persistent storage ----------
async function requestPersistentStorage() {
  if (navigator.storage && navigator.storage.persist) {
    try { await navigator.storage.persist(); } catch { /* optional */ }
  }
}

// ---------- form submit ----------
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (entrySubmitPending) return;
  const type = selectedType();
  const editingId = entryIdEl.value;
  const local_date = dateEl.value;

  let amount_cents;
  try { amount_cents = pesoToCentavos(amountEl.value); }
  catch (err) { alert(err.message); return; }
  if (amount_cents <= 0) { alert("Amount must be more than 0."); return; }
  if (!local_date) { alert("Please pick a date."); return; }

  entrySubmitPending = true;
  saveBtn.disabled = true;
  try {
    const payload = { type, amount_cents, category: categoryEl.value, note: noteEl.value, local_date };
    if (editingId) await store.updateTransaction(editingId, payload);
    else await store.addTransaction({ ...payload, source: "manual" });
    closeSheet();
    render();
  } catch (err) {
    alert(err.message || "Could not save entry.");
  } finally {
    entrySubmitPending = false;
    saveBtn.disabled = false;
  }
});

deleteEntryBtn.addEventListener("click", () => {
  if (entryIdEl.value) handleDelete(entryIdEl.value);
});

// ---------- service worker ----------
function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((err) => console.warn("SW registration failed:", err));
    });
  }
}

// ---------- start ----------
async function init() {
  dateEl.value = todayLocalDate();
  reportsView.initialize();
  if (!hasFirebaseConfig) settingsView.updateAuthUI();
  render();
  registerServiceWorker();
  requestPersistentStorage();

  if (hasFirebaseConfig) {
    try {
      cloud = await import("./firebase.js");
      store = cloud;
      usingCloud = true;
      await cloud.initFirebase(({ user, settings, error, authError, settingsLoaded }) => {
        currentUser = user;
        currentSettings = settings || localStore.loadSettings();
        settingsView.setSettingsLoaded(settingsLoaded);
        settingsView.updateAuthUI();
        settingsView.setSyncFeedback(error);
        if (authError) settingsView.setAuthFeedback(authError, true);
        render();
      });
    } catch (err) {
      console.error("Firebase start failed:", err);
      usingCloud = false;
      store = localStore;
      settingsView.updateAuthUI();
      setStatus(settingsStatusEl, "Firebase could not start: " + (err.message || err), true);
      render();
    }
  }
}

init();
