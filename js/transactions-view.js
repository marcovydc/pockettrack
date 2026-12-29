export function createTransactionsView({
  getStore,
  formatPeso,
  formatLongDate,
  todayLocalDate,
  renderEntryList,
}) {
  const todayDateEl = document.getElementById("today-date");
  const balanceEl = document.getElementById("balance-amount");
  const todayInEl = document.getElementById("today-in");
  const todayOutEl = document.getElementById("today-out");
  const todayListEl = document.getElementById("entry-list");
  const todayCountEl = document.getElementById("entry-count");
  const dateEl = document.getElementById("transactions-date");
  const clearFilterBtn = document.getElementById("transactions-clear-filter");
  const filterActionsEl = document.getElementById("transactions-filter-actions");
  const listEl = document.getElementById("transactions-list");
  const countEl = document.getElementById("transactions-count");
  const summaryEl = document.getElementById("transactions-summary");

  function renderToday() {
    const store = getStore();
    const transactions = store.loadTransactions();
    const today = todayLocalDate();

    todayDateEl.textContent = formatLongDate(today);
    balanceEl.textContent = formatPeso(store.getBalance(transactions));

    const totals = store.getTotalsForDate(transactions, today);
    todayInEl.textContent = formatPeso(totals.inCents);
    todayOutEl.textContent = formatPeso(totals.outCents);

    const todaysTransactions = store.filterByDate(transactions, today);
    renderEntryList(todayListEl, todaysTransactions, { emptyText: "No transactions yet for today." });
    todayCountEl.textContent = `${todaysTransactions.length} transaction${todaysTransactions.length === 1 ? "" : "s"}`;
  }

  function renderTransactions() {
    const store = getStore();
    const transactions = store.loadTransactions();
    const selectedDate = dateEl.value;
    filterActionsEl.classList.toggle("hidden", !selectedDate);
    const filteredTransactions = selectedDate
      ? store.filterByDate(transactions, selectedDate)
      : transactions;

    if (selectedDate) {
      const totals = store.getTotalsForDate(transactions, selectedDate);
      summaryEl.textContent = `${formatLongDate(selectedDate)} — In ${formatPeso(totals.inCents)} · Out ${formatPeso(totals.outCents)} · Net ${formatPeso(totals.netCents)}`;
    } else {
      summaryEl.textContent = "All transactions, newest first.";
    }

    renderEntryList(listEl, filteredTransactions, {
      emptyText: selectedDate ? "No transactions for this day." : "No transactions yet.",
      showTime: true,
      groupByDate: !selectedDate,
    });
    countEl.textContent = `${filteredTransactions.length} transaction${filteredTransactions.length === 1 ? "" : "s"}`;
  }

  dateEl.addEventListener("change", renderTransactions);
  clearFilterBtn.addEventListener("click", () => {
    dateEl.value = "";
    renderTransactions();
  });

  return { renderToday, renderTransactions };
}
