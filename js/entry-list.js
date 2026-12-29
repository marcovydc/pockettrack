export function createEntryListRenderer({
  getStore,
  formatPeso,
  formatLongDate,
  formatShortDate,
  formatTime,
  todayLocalDate,
  iconFor,
  onEdit,
  onDelete,
}) {
  return function renderEntryList(container, items, {
    emptyText,
    showDate = false,
    showTime = false,
    groupByDate = false,
  } = {}) {
    const store = getStore();
    container.innerHTML = "";
    if (!items.length) {
      const li = document.createElement("li");
      li.className = "muted empty";
      li.textContent = emptyText || "No transactions.";
      container.appendChild(li);
      return;
    }

    const sorted = store.sortTransactionsDesc(items);
    let lastDate = "";

    for (const tx of sorted) {
      if (groupByDate && tx.local_date !== lastDate) {
        lastDate = tx.local_date;
        const heading = document.createElement("li");
        heading.className = "date-heading";
        heading.textContent = tx.local_date === todayLocalDate()
          ? "Today"
          : `${formatShortDate(tx.local_date)} · ${formatLongDate(tx.local_date).split(",")[0]}`;
        container.appendChild(heading);
      }

      const li = document.createElement("li");
      li.className = "entry-row";
      const main = document.createElement("div");
      main.className = "entry-main";
      const title = document.createElement("p");
      title.className = "entry-title";
      const category = `${iconFor(tx.category)} ${tx.category || "Other"}`;
      title.textContent = tx.note ? `${category} — ${tx.note}` : category;

      const meta = document.createElement("p");
      meta.className = "entry-meta";
      const parts = [];
      if (showDate) parts.push(formatShortDate(tx.local_date));
      if (showTime) parts.push(formatTime(tx.created_at));
      parts.push(tx.source === "auto-daily" ? "auto allowance" : tx.type);
      meta.textContent = parts.join(" · ");

      const actions = document.createElement("div");
      actions.className = "entry-actions";
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn-link";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => onEdit(tx.id));
      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn-link danger";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => onDelete(tx.id));
      actions.append(editBtn, deleteBtn);
      main.append(title, meta, actions);

      const amount = document.createElement("p");
      amount.className = "entry-amount " + (tx.type === "allowance" ? "in" : "out");
      amount.textContent = `${tx.type === "allowance" ? "+" : "−"}${formatPeso(tx.amount_cents)}`;
      li.append(main, amount);
      container.appendChild(li);
    }
  };
}
