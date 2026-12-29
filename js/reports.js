// js/reports.js
// PURE calculation functions. No DOM, no storage, no Firebase.
// Both store.js (local) and firebase.js (cloud) use these same functions,
// so Today, Transactions, and Reports always agree.

export function getBalance(list) {
  // Balance is CALCULATED from rows, never stored.
  return list.reduce((sum, tx) => {
    if (tx.type === "allowance") return sum + tx.amount_cents;
    if (tx.type === "expense") return sum - tx.amount_cents;
    return sum;
  }, 0);
}

export function filterByDate(list, localDate) {
  return list.filter((tx) => tx.local_date === localDate);
}

export function filterByMonth(list, yearMonth) {
  // yearMonth = "YYYY-MM"
  return list.filter((tx) => String(tx.local_date || "").startsWith(yearMonth));
}

export function filterByYear(list, year) {
  // year = "YYYY"
  const prefix = String(year) + "-";
  return list.filter((tx) => String(tx.local_date || "").startsWith(prefix));
}

function sumInOut(list) {
  let inCents = 0;
  let outCents = 0;
  for (const tx of list) {
    if (tx.type === "allowance") inCents += tx.amount_cents;
    else if (tx.type === "expense") outCents += tx.amount_cents;
  }
  return { inCents, outCents, netCents: inCents - outCents };
}

export function getTotalsForDate(list, localDate) {
  return sumInOut(filterByDate(list, localDate));
}

export function getTotalsForMonth(list, yearMonth) {
  return sumInOut(filterByMonth(list, yearMonth));
}

export function getTotalsForYear(list, year) {
  return sumInOut(filterByYear(list, year));
}

export function sortTransactionsDesc(list) {
  // Newest first. created_at is an ISO string, so alphabetical sort = chronological.
  return [...list].sort((a, b) => {
    const aKey = String(a.created_at || a.local_date || "");
    const bKey = String(b.created_at || b.local_date || "");
    if (bKey !== aKey) return bKey.localeCompare(aKey);
    return String(b.id || "").localeCompare(String(a.id || ""));
  });
}

export function getCategoryTotals(list) {
  // "Where did my money go?" - group rows by category.
  const map = new Map();
  for (const tx of list) {
    const key = tx.category || "Other";
    if (!map.has(key)) map.set(key, { category: key, inCents: 0, outCents: 0 });
    const item = map.get(key);
    if (tx.type === "allowance") item.inCents += tx.amount_cents;
    else if (tx.type === "expense") item.outCents += tx.amount_cents;
  }
  return [...map.values()].sort(
    (a, b) => (b.outCents - a.outCents) || (b.inCents - a.inCents) || a.category.localeCompare(b.category)
  );
}

export function getDailyTotals(list, yearMonth) {
  // For a month report: one row per day that has entries.
  const days = new Map();
  for (const tx of filterByMonth(list, yearMonth)) {
    const day = tx.local_date;
    if (!days.has(day)) days.set(day, { local_date: day, inCents: 0, outCents: 0 });
    const item = days.get(day);
    if (tx.type === "allowance") item.inCents += tx.amount_cents;
    else if (tx.type === "expense") item.outCents += tx.amount_cents;
  }
  return [...days.values()]
    .map((d) => ({ ...d, netCents: d.inCents - d.outCents }))
    .sort((a, b) => b.local_date.localeCompare(a.local_date));
}

export function getMonthlyTotals(list, year) {
  // For a year report: one row per month that has entries.
  const months = new Map();
  for (const tx of filterByYear(list, year)) {
    const month = String(tx.local_date || "").slice(0, 7);
    if (!months.has(month)) months.set(month, { yearMonth: month, inCents: 0, outCents: 0 });
    const item = months.get(month);
    if (tx.type === "allowance") item.inCents += tx.amount_cents;
    else if (tx.type === "expense") item.outCents += tx.amount_cents;
  }
  return [...months.values()]
    .map((m) => ({ ...m, netCents: m.inCents - m.outCents }))
    .sort((a, b) => b.yearMonth.localeCompare(a.yearMonth));
}

export function exportCSV(list) {
  const header = ["id", "local_date", "type", "category", "amount_cents", "note", "source", "created_at"];
  const rows = [header.join(",")];
  for (const tx of sortTransactionsDesc(list)) {
    rows.push(header.map((key) => csvCell(tx[key])).join(","));
  }
  return rows.join("\n");
}

function csvCell(value) {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
  return text;
}
