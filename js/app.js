(function () {
  "use strict";

  const STORAGE_KEY = "licne_finansije";

  const CATEGORIES = {
    income: ["Plata", "Freelance", "Poklon", "Investicije", "Ostalo"],
    expense: ["Hrana", "Stanarina", "Transport", "Zabava", "Zdravlje", "Ostalo"],
  };

  let transactions = loadTransactions();
  let currentPeriod = "day";

  const els = {
    periodBtns: document.querySelectorAll(".period-nav__btn"),
    periodLabel: document.getElementById("periodLabel"),
    totalIncome: document.getElementById("totalIncome"),
    totalExpense: document.getElementById("totalExpense"),
    totalBalance: document.getElementById("totalBalance"),
    form: document.getElementById("transactionForm"),
    category: document.getElementById("category"),
    date: document.getElementById("date"),
    list: document.getElementById("transactionList"),
    count: document.getElementById("transactionCount"),
    empty: document.getElementById("emptyState"),
  };

  function loadTransactions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveTransactions() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  }

  function formatMoney(amount) {
    return new Intl.NumberFormat("sr-RS", {
      style: "currency",
      currency: "RSD",
      maximumFractionDigits: 0,
    }).format(amount);
  }

  function parseDate(str) {
    const [y, m, d] = str.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function toDateString(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function startOfWeek(date) {
    const d = startOfDay(date);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
  }

  function endOfWeek(start) {
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return end;
  }

  function startOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  function endOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0);
  }

  function isInPeriod(dateStr, period) {
    const txDate = parseDate(dateStr);
    const today = startOfDay(new Date());

    if (period === "day") {
      return toDateString(txDate) === toDateString(today);
    }

    if (period === "week") {
      const weekStart = startOfWeek(today);
      const weekEnd = endOfWeek(weekStart);
      return txDate >= weekStart && txDate <= weekEnd;
    }

    if (period === "month") {
      return (
        txDate.getFullYear() === today.getFullYear() &&
        txDate.getMonth() === today.getMonth()
      );
    }

    return false;
  }

  function getPeriodLabel(period) {
    const today = new Date();
    const months = [
      "januar", "februar", "mart", "april", "maj", "jun",
      "jul", "avgust", "septembar", "oktobar", "novembar", "decembar",
    ];
    const days = ["nedelja", "ponedeljak", "utorak", "sreda", "četvrtak", "petak", "subota"];

    if (period === "day") {
      const d = today.getDate();
      const m = months[today.getMonth()];
      const y = today.getFullYear();
      return `Danas — ${days[today.getDay()]}, ${d}. ${m} ${y}.`;
    }

    if (period === "week") {
      const start = startOfWeek(today);
      const end = endOfWeek(start);
      const fmt = (dt) => `${dt.getDate()}. ${months[dt.getMonth()]}`;
      return `Ova nedelja — ${fmt(start)} – ${fmt(end)} ${end.getFullYear()}.`;
    }

    if (period === "month") {
      const m = months[today.getMonth()];
      return `Ovaj mesec — ${m} ${today.getFullYear()}.`;
    }

    return "";
  }

  function getFilteredTransactions() {
    return transactions
      .filter((t) => isInPeriod(t.date, currentPeriod))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  }

  function updateCategoryOptions(type) {
    const options = CATEGORIES[type] || [];
    els.category.innerHTML =
      '<option value="">Izaberi kategoriju</option>' +
      options.map((c) => `<option value="${c}">${c}</option>`).join("");
  }

  function render() {
    const filtered = getFilteredTransactions();
    let income = 0;
    let expense = 0;

    filtered.forEach((t) => {
      if (t.type === "income") income += t.amount;
      else expense += t.amount;
    });

    els.totalIncome.textContent = formatMoney(income);
    els.totalExpense.textContent = formatMoney(expense);
    els.totalBalance.textContent = formatMoney(income - expense);
    els.periodLabel.textContent = getPeriodLabel(currentPeriod);
    els.count.textContent =
      filtered.length === 1 ? "1 stavka" : `${filtered.length} stavki`;

    els.list.innerHTML = "";

    if (filtered.length === 0) {
      els.empty.hidden = false;
      return;
    }

    els.empty.hidden = true;

    filtered.forEach((t) => {
      const li = document.createElement("li");
      li.className = "transaction-item";
      li.dataset.id = t.id;

      const sign = t.type === "income" ? "+" : "−";
      const amountClass =
        t.type === "income"
          ? "transaction-item__amount--income"
          : "transaction-item__amount--expense";

      const notePart = t.note ? ` · ${escapeHtml(t.note)}` : "";
      const dateFormatted = formatDisplayDate(t.date);

      li.innerHTML = `
        <div class="transaction-item__main">
          <span class="transaction-item__category">${escapeHtml(t.category)}</span>
          <span class="transaction-item__meta">${dateFormatted}${notePart}</span>
        </div>
        <span class="transaction-item__amount ${amountClass}">${sign}${formatMoney(t.amount)}</span>
        <button type="button" class="transaction-item__delete" aria-label="Obriši transakciju">Obriši</button>
      `;

      li.querySelector(".transaction-item__delete").addEventListener("click", () => {
        deleteTransaction(t.id);
      });

      els.list.appendChild(li);
    });
  }

  function formatDisplayDate(dateStr) {
    const [y, m, d] = dateStr.split("-");
    return `${Number(d)}.${Number(m)}.${y}.`;
  }

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  function deleteTransaction(id) {
    transactions = transactions.filter((t) => t.id !== id);
    saveTransactions();
    render();
  }

  function addTransaction(data) {
    transactions.push({
      id: Date.now(),
      type: data.type,
      amount: data.amount,
      category: data.category,
      date: data.date,
      note: data.note.trim(),
    });
    saveTransactions();
    render();
  }

  els.periodBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      currentPeriod = btn.dataset.period;
      els.periodBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("period-nav__btn--active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      render();
    });
  });

  document.querySelectorAll('input[name="type"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      updateCategoryOptions(radio.value);
    });
  });

  els.form.addEventListener("submit", (e) => {
    e.preventDefault();

    const type = els.form.querySelector('input[name="type"]:checked').value;
    const amount = parseFloat(document.getElementById("amount").value);
    const category = els.category.value;
    const date = els.date.value;
    const note = document.getElementById("note").value;

    if (!amount || amount <= 0 || !category || !date) return;

    addTransaction({ type, amount, category, date, note });

    els.form.reset();
    els.date.value = toDateString(new Date());
    document.querySelector('input[name="type"][value="income"]').checked = true;
    updateCategoryOptions("income");
  });

  els.date.value = toDateString(new Date());
  updateCategoryOptions("income");
  render();
})();
