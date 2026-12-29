import { EXPENSE_CATEGORIES, ALLOWANCE_CATEGORIES, iconFor } from "./constants.js";
import { pesoToCentavos } from "./money.js";

export function createSettingsView({
  getStore,
  getCloud,
  getCurrentUser,
  isCloudEnabled,
  getCurrentSettings,
  setCurrentSettings,
  setStatus,
  updateSyncPill,
  runAutoDaily,
  renderApp,
}) {
  const authStatusEl = document.getElementById("auth-status");
  const authSyncStatusEl = document.getElementById("auth-sync-status");
  const authStateEl = document.getElementById("auth-state");
  const authFeedbackEl = document.getElementById("auth-feedback");
  const authSignedOutEl = document.getElementById("auth-signed-out");
  const authSignedInEl = document.getElementById("auth-signed-in");
  const accountSettingsCards = [
    document.getElementById("auto-settings-card"),
    document.getElementById("custom-categories-card"),
    document.getElementById("backup-storage-card"),
  ];
  const authEmailEl = document.getElementById("auth-email");
  const authPasswordEl = document.getElementById("auth-password");
  const signInBtn = document.getElementById("sign-in-btn");
  const signUpBtn = document.getElementById("sign-up-btn");
  const googleSignInBtn = document.getElementById("google-signin-btn");
  const signOutBtn = document.getElementById("sign-out-btn");
  const authUserEl = document.getElementById("auth-user");
  const autoEnabledEl = document.getElementById("auto-enabled");
  const autoAmountEl = document.getElementById("auto-amount");
  const autoNoteEl = document.getElementById("auto-note");
  const autoSaveBtn = document.getElementById("auto-save");
  const autoStatusEl = document.getElementById("auto-status");
  const customCategoryListEl = document.getElementById("custom-category-list");
  const customCategoryInputEl = document.getElementById("custom-category-input");
  const customCategoryAddBtn = document.getElementById("custom-category-add");
  const exportCsvBtn = document.getElementById("export-csv");
  const exportJsonBtn = document.getElementById("export-json");
  const settingsStatusEl = document.getElementById("settings-status");
  let settingsLoaded = false;
  let autoDailyFormDirty = false;

  function syncAutoDailyForm() {
    if (autoDailyFormDirty) return;
    const autoDaily = getCurrentSettings().autoDailyAllowance || {};
    autoEnabledEl.checked = Boolean(autoDaily.enabled);
    autoAmountEl.value = autoDaily.amount_cents ? (autoDaily.amount_cents / 100).toFixed(2) : "";
    autoNoteEl.value = autoDaily.note || "";
  }

  function updateSettingsAvailability() {
    const waitingForSettings = isCloudEnabled() && Boolean(getCurrentUser()) && !settingsLoaded;
    const canEdit = !isCloudEnabled() || (Boolean(getCurrentUser()) && settingsLoaded);
    autoEnabledEl.disabled = !canEdit;
    autoAmountEl.disabled = !canEdit;
    autoNoteEl.disabled = !canEdit;
    autoSaveBtn.disabled = !canEdit;
    customCategoryInputEl.disabled = !canEdit;
    customCategoryAddBtn.disabled = !canEdit;
    if (waitingForSettings) {
      setStatus(autoStatusEl, "Loading saved account settings...");
    } else if (autoStatusEl.textContent === "Loading saved account settings...") {
      setStatus(autoStatusEl, "");
    }
  }

  function updateAuthUI() {
    const cloudEnabled = isCloudEnabled();
    const currentUser = getCurrentUser();
    const showAccountSettings = !cloudEnabled || Boolean(currentUser);
    accountSettingsCards.forEach((card) => card.classList.toggle("hidden", !showAccountSettings));
    updateSettingsAvailability();
    if (!cloudEnabled) {
      authStateEl.textContent = "Local only";
      authStateEl.className = "account-badge local";
      authStatusEl.textContent = "Your entries are stored in this browser on this device.";
      authSignedOutEl.classList.add("hidden");
      authSignedInEl.classList.add("hidden");
    } else if (currentUser) {
      const offline = navigator.onLine === false;
      authStateEl.textContent = offline ? "Offline · saved" : "Signed in";
      authStateEl.className = `account-badge ${offline ? "offline" : "online"}`;
      authStatusEl.textContent = offline
        ? "You're offline. Your saved entries are available here and will sync when you're back online."
        : "Your entries are private to your account and sync across your devices.";
      authUserEl.textContent = currentUser.email || currentUser.uid;
      authSignedOutEl.classList.add("hidden");
      authSignedInEl.classList.remove("hidden");
    } else {
      authStateEl.textContent = "Not signed in";
      authStateEl.className = "account-badge signed-out";
      authStatusEl.textContent = "Sign in to load your private cloud entries and sync across devices.";
      authSignedOutEl.classList.remove("hidden");
      authSignedInEl.classList.add("hidden");
    }
    updateSyncPill();
  }

  async function handleSignIn() {
    const email = authEmailEl.value.trim();
    const password = authPasswordEl.value;
    if (!email || !password) {
      setStatus(authFeedbackEl, "Enter email and password.", true);
      return;
    }
    try {
      setStatus(authFeedbackEl, "Signing in...");
      await getCloud().signIn(email, password);
      authPasswordEl.value = "";
      setStatus(authFeedbackEl, "Signed in.");
    } catch (err) {
      setStatus(authFeedbackEl, err.message || "Sign-in failed.", true);
    }
  }

  async function handleSignUp() {
    const email = authEmailEl.value.trim();
    const password = authPasswordEl.value;
    if (!email || !password) {
      setStatus(authFeedbackEl, "Enter email and password.", true);
      return;
    }
    if (password.length < 6) {
      setStatus(authFeedbackEl, "Password must be at least 6 characters.", true);
      return;
    }
    try {
      setStatus(authFeedbackEl, "Creating account...");
      await getCloud().signUp(email, password);
      authPasswordEl.value = "";
      setStatus(authFeedbackEl, "Account created and signed in.");
    } catch (err) {
      setStatus(authFeedbackEl, err.message || "Could not create account.", true);
    }
  }

  async function handleGoogleSignIn() {
    try {
      setStatus(authFeedbackEl, "Opening Google sign-in...");
      await getCloud().signInWithGoogle();
      setStatus(authFeedbackEl, "");
    } catch (err) {
      setStatus(authFeedbackEl, err.message || "Google sign-in failed.", true);
    }
  }

  async function handleSignOut() {
    try {
      await getCloud().logOut();
      setStatus(authFeedbackEl, "Signed out.");
    } catch (err) {
      setStatus(authFeedbackEl, err.message || "Sign-out failed.", true);
    }
  }

  function renderCustomCategories() {
    customCategoryListEl.innerHTML = "";
    const customCategories = getCurrentSettings().customCategories || [];
    if (!customCategories.length) {
      const span = document.createElement("span");
      span.className = "muted small";
      span.textContent = "No custom categories yet.";
      customCategoryListEl.appendChild(span);
      return;
    }
    for (const name of customCategories) {
      const chip = document.createElement("span");
      chip.className = "chip removable";
      chip.textContent = `${iconFor(name)} ${name}`;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "btn-link danger chip-remove";
      remove.textContent = "✕";
      remove.setAttribute("aria-label", `Remove ${name}`);
      remove.addEventListener("click", () => {
        saveCustomCategories(customCategories.filter((category) => category !== name));
      });
      chip.appendChild(remove);
      customCategoryListEl.appendChild(chip);
    }
  }

  async function saveCustomCategories(customCategories) {
    try {
      const saved = await getStore().saveSettings({ ...getCurrentSettings(), customCategories });
      setCurrentSettings(saved);
      renderCustomCategories();
      setStatus(settingsStatusEl, "Categories updated.");
    } catch (err) {
      setStatus(settingsStatusEl, err.message || "Could not save categories.", true);
    }
  }

  function render() {
    syncAutoDailyForm();
    renderCustomCategories();
  }

  autoEnabledEl.addEventListener("change", () => { autoDailyFormDirty = true; });
  autoAmountEl.addEventListener("input", () => { autoDailyFormDirty = true; });
  autoNoteEl.addEventListener("input", () => { autoDailyFormDirty = true; });

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  signInBtn.addEventListener("click", handleSignIn);
  signUpBtn.addEventListener("click", handleSignUp);
  googleSignInBtn.addEventListener("click", handleGoogleSignIn);
  signOutBtn.addEventListener("click", handleSignOut);

  customCategoryAddBtn.addEventListener("click", async () => {
    const name = customCategoryInputEl.value.trim();
    if (!name) return;
    const existing = [
      ...EXPENSE_CATEGORIES,
      ...ALLOWANCE_CATEGORIES,
      ...(getCurrentSettings().customCategories || []),
    ];
    if (existing.some((category) => category.toLowerCase() === name.toLowerCase())) {
      setStatus(settingsStatusEl, "That category already exists.", true);
      return;
    }
    await saveCustomCategories([...(getCurrentSettings().customCategories || []), name]);
    customCategoryInputEl.value = "";
  });
  customCategoryInputEl.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      customCategoryAddBtn.click();
    }
  });

  autoSaveBtn.addEventListener("click", async () => {
    const enabled = autoEnabledEl.checked;
    let amount_cents = 0;
    if (autoAmountEl.value) {
      try {
        amount_cents = pesoToCentavos(autoAmountEl.value);
      } catch (err) {
        setStatus(autoStatusEl, err.message, true);
        return;
      }
    }
    if (enabled && amount_cents <= 0) {
      setStatus(autoStatusEl, "Enter an amount greater than 0 or turn auto-daily off.", true);
      return;
    }
    try {
      const saved = await getStore().saveSettings({
        ...getCurrentSettings(),
        autoDailyAllowance: {
          enabled,
          amount_cents,
          category: "Allowance",
          note: autoNoteEl.value.trim() || "Daily allowance",
        },
      });
      setCurrentSettings(saved);
      autoDailyFormDirty = false;
      syncAutoDailyForm();
      setStatus(autoStatusEl, "Auto-daily setting saved.");
      await runAutoDaily(true);
      renderApp();
    } catch (err) {
      setStatus(autoStatusEl, err.message || "Could not save setting.", true);
    }
  });

  exportCsvBtn.addEventListener("click", () => {
    const transactions = getStore().loadTransactions();
    downloadFile("pockettrack-export.csv", getStore().exportCSV(transactions), "text/csv;charset=utf-8");
    setStatus(settingsStatusEl, `Exported ${transactions.length} entries to CSV.`);
  });
  exportJsonBtn.addEventListener("click", () => {
    const transactions = getStore().loadTransactions();
    downloadFile("pockettrack-export.json", JSON.stringify(transactions, null, 2), "application/json");
    setStatus(settingsStatusEl, `Exported ${transactions.length} entries to JSON.`);
  });

  return {
    updateAuthUI,
    render,
    setSettingsLoaded: (loaded) => {
      if (settingsLoaded && !loaded) autoDailyFormDirty = false;
      settingsLoaded = loaded;
      updateSettingsAvailability();
    },
    setSyncFeedback: (message) => {
      setStatus(authSyncStatusEl, message ? `Sync issue: ${message}` : "", Boolean(message));
      authSyncStatusEl.classList.toggle("hidden", !message);
    },
    setAuthFeedback: (message, isError) => setStatus(authFeedbackEl, message, isError),
  };
}
