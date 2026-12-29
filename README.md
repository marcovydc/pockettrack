# PocketTrack

Lightweight, private allowance and expense tracker (₱ PHP), built as an iPhone-installable PWA in plain HTML/CSS/JS. Free to run ($0), works offline, and syncs to your own Firebase account when configured.

## Features
- **Today**: all-time balance, In today / Out today, two big buttons (`Add expense`, `Add allowance`)
- **Quick add / edit bottom sheet**: amount, tap-to-pick category chips (🍔 Food, 🚌 Transport, 🧾 Bills, ☕ Snacks, 🛍️ Shopping, 📱 Load, 💊 Health, 📦 Other), optional note, date picker defaulting to **today**
- **Transactions**: all entries, date filter, grouped by date, edit/delete
- **Reports**: **Day / Month / Year** totals and category breakdowns, with optional expandable transaction details
- **Settings**: Google or email/password login, auto-daily allowance, custom categories, CSV/JSON export
- **Offline + online**: local cache + automatic Firebase sync when signed in; saved login ticket so it stays signed in offline

## Project structure
```text
pockettrack/
  index.html              UI structure (screens + bottom sheet)
  styles.css              mobile-first styles, safe areas, dark mode
  manifest.webmanifest    PWA install info
  sw.js                   offline app-shell cache
  icons/                  iPhone Home Screen icons (PNG + SVG)
  firestore.rules         per-user private Firestore security rules
  js/
    dates.js              local date and display formatting helpers
    entry-list.js         shared transaction list renderer
    constants.js          category names + icons (edit here)
    money.js              peso <-> integer centavos, ₱ formatting
    reports.js            PURE calculations (balance, totals, grouping, CSV)
    reports-view.js       Reports screen controls, summaries, and breakdown rendering
    transactions-view.js  Today dashboard and transaction history rendering
    settings-view.js      Account, allowance, category, and export controls
    store.js              local data layer (localStorage) + settings + auto-daily
    firebase.js           cloud data layer (Firestore + Auth + offline cache)
    firebase-config.js    your Firebase web config
    app.js                app startup, navigation, and quick-entry sheet
```

**Rule of thumb:** `reports.js` only calculates. `store.js` / `firebase.js` only store. Each screen module owns its rendering and controls; `app.js` connects shared state and startup.

## Run locally
Use any static server (ES modules do not work from `file://`):

```powershell
cd C:\Projects\pockettrack
npx.cmd serve .
```

Open http://localhost:3000

## Firebase setup (free Spark plan)
1. https://console.firebase.google.com → Create project (`pockettrack-app`).
2. **Authentication → Sign-in method**: enable **Email/Password** and **Google** (support email = yours).
3. **Firestore Database → Create database** (e.g. `asia-southeast1` Singapore, production mode, scheduled backups off).
4. **Firestore → Rules**: paste `firestore.rules` and **Publish**.
5. **Project settings → Your apps → Web (`</>`)**: register `PocketTrack`, copy `firebaseConfig`.
6. Paste config into `js/firebase-config.js` and set `hasFirebaseConfig = true`.
7. After deploying, **Authentication → Settings → Authorized domains**: add your Hosting domain (for example, `PROJECT_ID.web.app`) or custom domain.

Firebase writes made offline queue in the SDK's local cache and upload automatically on reconnect. Each entry has its own ID; auto-daily uses `auto-YYYY-MM-DD` so it never duplicates.

## Deploy with Firebase Hosting
From PowerShell in the project folder, sign in and initialize Hosting for the existing Firebase project:

```powershell
cd C:\Projects\pockettrack
npx.cmd firebase-tools login
npx.cmd firebase-tools init hosting
```

In the prompts, select the existing project, use `.` as the public directory, and choose **No** for the single-page-app rewrite (PocketTrack has no URL routes). If asked whether to overwrite `index.html`, choose **No**.

Deploy the site:

```powershell
npx.cmd firebase-tools deploy --only hosting
```

Open the HTTPS URL shown by the CLI, usually `https://PROJECT_ID.web.app`. Add that hostname to Firebase Authentication's **Authorized domains** if it is not already listed.

## Install on iPhone
1. Deploy with Firebase Hosting and open its HTTPS URL in Safari on the iPhone.
2. Tap Share → **Add to Home Screen**.
3. Open PocketTrack from the Home Screen icon and sign in once while online.
4. Keep using the same Hosting URL; sign-in and offline storage are associated with that origin.
