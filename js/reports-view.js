export function createReportsView({
  getStore,
  formatPeso,
  formatShortDate,
  monthLabel,
  todayLocalDate,
  currentYearMonth,
  currentYear,
  iconFor,
  renderEntryList,
}) {
  const reportModeInputs = Array.from(document.querySelectorAll('input[name="reportMode"]'));
  const reportDayWrap = document.getElementById("report-day-wrap");
  const reportMonthWrap = document.getElementById("report-month-wrap");
  const reportYearWrap = document.getElementById("report-year-wrap");
  const reportDayEl = document.getElementById("report-day");
  const reportMonthEl = document.getElementById("report-month");
  const reportYearEl = document.getElementById("report-year");
  const reportInEl = document.getElementById("report-in");
  const reportOutEl = document.getElementById("report-out");
  const reportNetEl = document.getElementById("report-net");
  const reportCategoriesEl = document.getElementById("report-categories");
  const reportBreakdownCard = document.getElementById("report-breakdown-card");
  const reportBreakdownTitle = document.getElementById("report-breakdown-title");
  const reportBreakdownEl = document.getElementById("report-breakdown");
  const reportListEl = document.getElementById("report-list");
  const reportCountEl = document.getElementById("report-count");

  function getReportMode() {
    const checked = reportModeInputs.find((input) => input.checked);
    return checked ? checked.value : "day";
  }

  function syncReportInputs() {
    const mode = getReportMode();
    reportDayWrap.classList.toggle("hidden", mode !== "day");
    reportMonthWrap.classList.toggle("hidden", mode !== "month");
    reportYearWrap.classList.toggle("hidden", mode !== "year");
    reportBreakdownTitle.textContent = mode === "month" ? "By day" : "By month";
  }

  function renderReportBreakdown(rows, labelFn) {
    reportBreakdownEl.innerHTML = "";
    if (!rows.length) {
      const li = document.createElement("li");
      li.className = "muted empty";
      li.textContent = "No data for this period.";
      reportBreakdownEl.appendChild(li);
      return;
    }

    const max = Math.max(...rows.map((row) => Math.max(row.inCents, row.outCents)), 1);
    for (const row of rows) {
      const li = document.createElement("li");
      li.className = "entry-row";
      const main = document.createElement("div");
      main.className = "entry-main";
      const title = document.createElement("p");
      title.className = "entry-title";
      title.textContent = labelFn(row);
      const meta = document.createElement("p");
      meta.className = "entry-meta";
      meta.textContent = `In ${formatPeso(row.inCents)} · Out ${formatPeso(row.outCents)}`;
      const bar = document.createElement("div");
      bar.className = "bar";
      const fill = document.createElement("div");
      fill.className = "bar-fill" + (row.outCents >= row.inCents ? "" : " in");
      fill.style.width = `${Math.round((Math.max(row.inCents, row.outCents) / max) * 100)}%`;
      bar.appendChild(fill);
      main.append(title, meta, bar);
      const amount = document.createElement("p");
      amount.className = "entry-amount " + (row.netCents < 0 ? "out" : "in");
      amount.textContent = `${row.netCents < 0 ? "−" : "+"}${formatPeso(Math.abs(row.netCents))}`;
      li.append(main, amount);
      reportBreakdownEl.appendChild(li);
    }
  }

  function renderCategoryTotals(items) {
    const store = getStore();
    const categories = store.getCategoryTotals(items);
    reportCategoriesEl.innerHTML = "";
    if (!categories.length) {
      const li = document.createElement("li");
      li.className = "muted empty";
      li.textContent = "No data for this period.";
      reportCategoriesEl.appendChild(li);
      return;
    }

    const max = Math.max(...categories.map((category) => Math.max(category.inCents, category.outCents)), 1);
    for (const category of categories) {
      const li = document.createElement("li");
      li.className = "entry-row";
      const main = document.createElement("div");
      main.className = "entry-main";
      const title = document.createElement("p");
      title.className = "entry-title";
      title.textContent = `${iconFor(category.category)} ${category.category}`;
      const meta = document.createElement("p");
      meta.className = "entry-meta";
      meta.textContent = `In ${formatPeso(category.inCents)} · Out ${formatPeso(category.outCents)}`;
      const bar = document.createElement("div");
      bar.className = "bar";
      const fill = document.createElement("div");
      fill.className = "bar-fill" + (category.outCents >= category.inCents ? "" : " in");
      fill.style.width = `${Math.round((Math.max(category.inCents, category.outCents) / max) * 100)}%`;
      bar.appendChild(fill);
      main.append(title, meta, bar);
      const amount = document.createElement("p");
      amount.className = "entry-amount " + (category.outCents > 0 ? "out" : "in");
      amount.textContent = `${category.outCents > 0 ? "−" : "+"}${formatPeso(Math.max(category.outCents, category.inCents))}`;
      li.append(main, amount);
      reportCategoriesEl.appendChild(li);
    }
  }

  function render() {
    const store = getStore();
    const mode = getReportMode();
    const transactions = store.loadTransactions();
    let items = [];
    let totals = { inCents: 0, outCents: 0, netCents: 0 };

    if (mode === "day") {
      const day = reportDayEl.value || todayLocalDate();
      reportDayEl.value = day;
      items = store.filterByDate(transactions, day);
      totals = store.getTotalsForDate(transactions, day);
      reportBreakdownCard.classList.add("hidden");
    } else if (mode === "month") {
      const month = reportMonthEl.value || currentYearMonth();
      reportMonthEl.value = month;
      items = store.filterByMonth(transactions, month);
      totals = store.getTotalsForMonth(transactions, month);
      reportBreakdownCard.classList.remove("hidden");
      renderReportBreakdown(store.getDailyTotals(transactions, month), (row) => formatShortDate(row.local_date));
    } else {
      const year = reportYearEl.value || currentYear();
      reportYearEl.value = year;
      items = store.filterByYear(transactions, year);
      totals = store.getTotalsForYear(transactions, year);
      reportBreakdownCard.classList.remove("hidden");
      renderReportBreakdown(store.getMonthlyTotals(transactions, year), (row) => monthLabel(row.yearMonth));
    }

    reportInEl.textContent = formatPeso(totals.inCents);
    reportOutEl.textContent = formatPeso(totals.outCents);
    reportNetEl.textContent = formatPeso(totals.netCents);
    renderCategoryTotals(items);

    renderEntryList(reportListEl, items, { emptyText: "No transactions for this period.", showDate: true, showTime: true });
    reportCountEl.textContent = `${items.length} transaction${items.length === 1 ? "" : "s"}`;
  }

  function initialize() {
    reportDayEl.value = todayLocalDate();
    reportMonthEl.value = currentYearMonth();
    reportYearEl.value = currentYear();
    syncReportInputs();
  }

  reportModeInputs.forEach((input) => input.addEventListener("change", () => {
    syncReportInputs();
    render();
  }));
  reportDayEl.addEventListener("change", render);
  reportMonthEl.addEventListener("change", render);
  reportYearEl.addEventListener("input", render);

  return { initialize, render };
}
