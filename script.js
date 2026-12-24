
const STORAGE_KEY = "myFinance.transactions";
const BUDGET_KEY = "myFinance.budget";

const categories = {
  expense: [
    "Food", "Transport", "Shopping", "Bills",
    "Entertainment", "Health", "Education",
    "Travel", "Other"
  ],
  income: [
    "Salary", "Freelance", "Gift",
    "Investment", "Other income"
  ]
};

const colors = [
  "#6e8eb8", "#15966a", "#d4a45f",
  "#9b82bd", "#d66c76", "#6eabb0",
  "#8794a7", "#c18d70", "#9ca3af"
];

let transactions = loadTransactions();
let budget = Number(localStorage.getItem(BUDGET_KEY)) || 3000;
let editingId = null;

const $ = id => document.getElementById(id);

function loadTransactions() {
  try {
    const data = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );

    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveData() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(transactions)
  );

  localStorage.setItem(BUDGET_KEY, budget);
}

function money(amount) {
  return new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency: "PLN"
  }).format(amount);
}

function today() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getMonthlyTransactions() {
  const month = today().slice(0, 7);

  return transactions.filter(t =>
    t.date && t.date.slice(0, 7) === month
  );
}

function updateDashboard() {
  const monthly = getMonthlyTransactions();

  let income = 0;
  let expenses = 0;

  monthly.forEach(t => {
    if (t.type === "income") {
      income += t.amount;
    } else {
      expenses += t.amount;
    }
  });

  $("balance").textContent = money(income - expenses);
  $("income").textContent = money(income);
  $("expenses").textContent = money(expenses);

  updateBudget(expenses);
  updateChart();
}

function updateBudget(expenses) {
  const percentage = budget > 0
    ? expenses / budget * 100
    : expenses > 0 ? 100 : 0;

  $("spent").textContent = money(expenses);
  $("budget-percent").textContent =
    Math.round(percentage) + "% used";

  $("remaining").textContent =
    money(Math.max(0, budget - expenses)) + " remaining";

  $("progress-bar").style.width =
    Math.min(percentage, 100) + "%";

  $("progress-bar").classList.toggle(
    "over",
    percentage > 100
  );
}

function updateChart() {
  const monthly = getMonthlyTransactions();

  const totals = {};

  monthly.filter(t => t.type === "expense").forEach(t => {
    totals[t.category] =
      (totals[t.category] || 0) + t.amount;
  });

  const entries = Object.entries(totals)
    .sort((a, b) => b[1] - a[1]);

  const total = entries.reduce(
    (sum, entry) => sum + entry[1], 0
  );

  $("chart-total").textContent = money(total);

  if (total === 0) {
    $("chart").style.background =
      "conic-gradient(#e9edf3 0 100%)";

    $("legend").textContent = "No expenses yet.";
    return;
  }

  let angle = 0;

  const segments = entries.map(([name, value], i) => {
    const start = angle;
    angle += value / total * 360;

    return `${colors[i % colors.length]} ${start}deg ${angle}deg`;
  });

  $("chart").style.background =
    `conic-gradient(${segments.join(",")})`;

  $("legend").innerHTML = "";

  entries.forEach(([name, value], i) => {
    const row = document.createElement("div");
    row.className = "legend-item";

    const dot = document.createElement("span");
    dot.className = "dot";
    dot.style.background = colors[i % colors.length];

    const label = document.createElement("span");
    label.textContent = `${name}: ${money(value)}`;

    row.append(dot, label);
    $("legend").appendChild(row);
  });
}

function updateCategories(selected = "") {
  const type = $("type").value;
  const select = $("category");

  select.innerHTML = "";

  categories[type].forEach(category => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    select.appendChild(option);
  });

  if (selected) select.value = selected;
}

function renderTransactions() {
  const body = $("transaction-list");
  body.innerHTML = "";

  const query = $("search").value.toLowerCase();

  const filtered = [...transactions]
    .filter(t =>
      `${t.description} ${t.category} ${t.type}`
        .toLowerCase().includes(query)
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  if (!filtered.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 6;
    cell.textContent = "No transactions found.";

    row.appendChild(cell);
    body.appendChild(row);
    return;
  }

  filtered.forEach(t => {
    const row = document.createElement("tr");

    const description = document.createElement("td");
    description.textContent = t.description;

    const category = document.createElement("td");
    category.textContent = t.category;

    const date = document.createElement("td");
    date.textContent = t.date;

    const type = document.createElement("td");
    type.textContent = t.type;
    type.className = t.type === "income"
      ? "type-income"
      : "type-expense";

    const amount = document.createElement("td");
    amount.textContent =
      (t.type === "income" ? "+ " : "- ") + money(t.amount);

    const actions = document.createElement("td");

    const edit = document.createElement("button");
    edit.className = "action-btn";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => editTransaction(t.id));

    const remove = document.createElement("button");
    remove.className = "action-btn";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteTransaction(t.id));

    actions.append(edit, remove);
    row.append(description, category, date, type, amount, actions);

    body.appendChild(row);
  });
}

function render() {
  updateDashboard();
  renderTransactions();
}

function openAdd() {
  editingId = null;

  $("transaction-form").reset();
  $("modal-title").textContent = "Add Transaction";
  $("date").value = today();
  $("type").value = "expense";

  updateCategories();

  $("error").textContent = "";
  $("transaction-modal").showModal();
}

function editTransaction(id) {
  const t = transactions.find(item => item.id === id);

  if (!t) return;

  editingId = id;

  $("description").value = t.description;
  $("amount").value = t.amount;
  $("type").value = t.type;
  $("date").value = t.date;

  updateCategories(t.category);

  $("modal-title").textContent = "Edit Transaction";
  $("transaction-modal").showModal();
}

function deleteTransaction(id) {
  const t = transactions.find(item => item.id === id);

  if (!t || !confirm("Delete this transaction?")) return;

  transactions = transactions.filter(
    item => item.id !== id
  );

  saveData();
  render();
}

$("add-btn").addEventListener("click", openAdd);

$("cancel").addEventListener("click", () => {
  $("transaction-modal").close();
});

$("type").addEventListener("change", () => {
  updateCategories();
});

$("transaction-form").addEventListener("submit", event => {
  event.preventDefault();

  const description = $("description").value.trim();
  const amount = Number($("amount").value);
  const type = $("type").value;
  const category = $("category").value;
  const date = $("date").value;

  if (!description || !Number.isFinite(amount) ||
      amount <= 0 || !date) {
    $("error").textContent = "Please enter valid information.";
    return;
  }

  if (editingId) {
    const index = transactions.findIndex(
      t => t.id === editingId
    );

    if (index !== -1) {
      transactions[index] = {
        ...transactions[index],
        description, amount, type, category, date
      };
    }
  } else {
    transactions.push({
      id: crypto.randomUUID(),
      description,
      amount,
      type,
      category,
      date
    });
  }

  saveData();
  render();

  $("transaction-modal").close();
});

$("edit-budget").addEventListener("click", () => {
  $("budget-input").value = budget;
  $("budget-modal").showModal();
});

$("budget-cancel").addEventListener("click", () => {
  $("budget-modal").close();
});

$("budget-form").addEventListener("submit", event => {
  event.preventDefault();

  const value = Number($("budget-input").value);

  if (!Number.isFinite(value) || value < 0) return;

  budget = value;

  saveData();
  render();

  $("budget-modal").close();
});

$("search").addEventListener("input", renderTransactions);

$("export").addEventListener("click", () => {
  const rows = [
    ["Description", "Amount", "Type", "Category", "Date"],
    ...transactions.map(t => [
      t.description, t.amount, t.type, t.category, t.date
    ])
  ];

  const csv = rows.map(row =>
    row.map(value =>
      `"${String(value).replaceAll('"', '""')}"`
    ).join(",")
  ).join("\n");

  const blob = new Blob(
    ["\uFEFF" + csv],
    { type: "text/csv;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "my-finance.csv";
  link.click();

  URL.revokeObjectURL(url);
});

render();
