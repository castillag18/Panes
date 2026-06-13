const STORAGE_KEY = "panes-app-state-v1";

const defaultState = {
  clients: [],
  breads: [],
  sales: [],
  cycles: [],
};

let state = loadState();

const money = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

const els = {
  tabs: document.querySelectorAll(".tab"),
  views: document.querySelectorAll(".view"),
  saleForm: document.getElementById("saleForm"),
  clientSelect: document.getElementById("clientSelect"),
  itemsList: document.getElementById("itemsList"),
  addBreadButton: document.getElementById("addBreadButton"),
  currentSaleTotal: document.getElementById("currentSaleTotal"),
  recentSales: document.getElementById("recentSales"),
  saleCount: document.getElementById("saleCount"),
  summaryList: document.getElementById("summaryList"),
  settleAllButton: document.getElementById("settleAllButton"),
  clientForm: document.getElementById("clientForm"),
  clientName: document.getElementById("clientName"),
  clientList: document.getElementById("clientList"),
  breadForm: document.getElementById("breadForm"),
  breadName: document.getElementById("breadName"),
  breadPrice: document.getElementById("breadPrice"),
  breadList: document.getElementById("breadList"),
  clearLastSaleButton: document.getElementById("clearLastSaleButton"),
  seedDataButton: document.getElementById("seedDataButton"),
  toast: document.getElementById("toast"),
};

function loadState() {
  try {
    return { ...defaultState, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return { ...defaultState };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function id(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => els.toast.classList.remove("show"), 2200);
}

function render() {
  renderClients();
  renderBreads();
  renderItems();
  renderRecentSales();
  renderSummary();
  updateSaleTotal();
}

function renderClients() {
  els.clientSelect.innerHTML = state.clients
    .map((client) => `<option value="${client.id}">${escapeHtml(client.name)}</option>`)
    .join("");

  els.clientList.innerHTML = state.clients.length
    ? state.clients
        .map(
          (client) => `
            <div class="chip">
              <span>${escapeHtml(client.name)}</span>
              <button class="delete-button" type="button" data-delete-client="${client.id}" title="Eliminar cliente">x</button>
            </div>
          `,
        )
        .join("")
    : `<p class="empty">Crea tus clientes para empezar.</p>`;
}

function renderBreads() {
  els.breadList.innerHTML = state.breads.length
    ? state.breads
        .map(
          (bread) => `
            <div class="data-row">
              <div>
                <span class="row-title">${escapeHtml(bread.name)}</span>
                <span class="row-subtitle">${money.format(bread.price)} cada uno</span>
              </div>
              <button class="delete-button" type="button" data-delete-bread="${bread.id}" title="Eliminar pan">x</button>
            </div>
          `,
        )
        .join("")
    : `<p class="empty">Crea los panes que vendes y su precio.</p>`;
}

function renderItems() {
  if (!els.itemsList.children.length) addItemRow();

  const breadOptions = state.breads
    .map((bread) => `<option value="${bread.id}">${escapeHtml(bread.name)} - ${money.format(bread.price)}</option>`)
    .join("");

  [...els.itemsList.querySelectorAll(".bread-select")].forEach((select) => {
    const current = select.value;
    select.innerHTML = breadOptions;
    if (state.breads.some((bread) => bread.id === current)) select.value = current;
  });
}

function addItemRow() {
  const row = document.createElement("div");
  row.className = "sale-row";
  row.innerHTML = `
    <label class="field">
      <span>Pan</span>
      <select class="bread-select" required></select>
    </label>
    <label class="field qty-field">
      <span>Cant.</span>
      <input class="qty-input" type="number" min="1" step="1" value="1" required />
    </label>
    <button class="remove-item" type="button" title="Quitar pan">x</button>
  `;

  row.querySelector(".remove-item").addEventListener("click", () => {
    if (els.itemsList.children.length === 1) {
      row.querySelector(".qty-input").value = 1;
      return;
    }
    row.remove();
    updateSaleTotal();
  });
  row.addEventListener("input", updateSaleTotal);
  row.addEventListener("change", updateSaleTotal);
  els.itemsList.appendChild(row);
  renderItems();
}

function collectItems() {
  return [...els.itemsList.querySelectorAll(".sale-row")]
    .map((row) => {
      const breadId = row.querySelector(".bread-select").value;
      const qty = Number(row.querySelector(".qty-input").value);
      const bread = state.breads.find((item) => item.id === breadId);
      return bread && qty > 0 ? { breadId, qty, price: bread.price } : null;
    })
    .filter(Boolean);
}

function updateSaleTotal() {
  const total = collectItems().reduce((sum, item) => sum + item.qty * item.price, 0);
  els.currentSaleTotal.textContent = money.format(total);
}

function renderRecentSales() {
  els.saleCount.textContent = `${state.sales.length} venta${state.sales.length === 1 ? "" : "s"}`;
  const recent = [...state.sales].slice(-5).reverse();
  els.recentSales.innerHTML = recent.length
    ? recent
        .map((sale) => {
          const client = state.clients.find((item) => item.id === sale.clientId);
          const names = sale.items.map((item) => {
            const bread = state.breads.find((breadItem) => breadItem.id === item.breadId);
            return `${item.qty} ${bread ? bread.name : "pan"}`;
          });
          return `
            <div class="recent-row">
              <div>
                <span class="row-title">${escapeHtml(client ? client.name : "Cliente eliminado")}</span>
                <span class="row-subtitle">${escapeHtml(names.join(", "))}</span>
              </div>
              <span class="row-total">${money.format(sale.total)}</span>
            </div>
          `;
        })
        .join("")
    : `<p class="empty">Aun no hay ventas guardadas.</p>`;
}

function renderSummary() {
  const totals = state.clients.map((client) => {
    const clientSales = state.sales.filter((sale) => sale.clientId === client.id);
    const total = clientSales.reduce((sum, sale) => sum + sale.total, 0);
    const breads = clientSales.reduce((sum, sale) => sum + sale.items.reduce((sub, item) => sub + item.qty, 0), 0);
    return { client, total, breads };
  });

  els.summaryList.innerHTML = totals.some((row) => row.total > 0)
    ? totals
        .filter((row) => row.total > 0)
        .sort((a, b) => b.total - a.total)
        .map(
          ({ client, total, breads }) => `
            <div class="summary-row">
              <div>
                <span class="row-title">${escapeHtml(client.name)}</span>
                <span class="row-subtitle">${breads} pan${breads === 1 ? "" : "es"} vendido${breads === 1 ? "" : "s"}</span>
              </div>
              <span class="row-total">${money.format(total)}</span>
            </div>
          `,
        )
        .join("")
    : `<p class="empty">No hay saldos pendientes en este ciclo.</p>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[char]);
}

els.tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    els.tabs.forEach((item) => item.classList.toggle("active", item === tab));
    els.views.forEach((view) => view.classList.toggle("active", view.id === tab.dataset.view));
  });
});

els.addBreadButton.addEventListener("click", addItemRow);

els.saleForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!state.clients.length || !state.breads.length) {
    showToast("Crea al menos un cliente y un pan.");
    return;
  }

  const items = collectItems();
  if (!items.length) {
    showToast("Agrega al menos un pan con cantidad.");
    return;
  }

  const total = items.reduce((sum, item) => sum + item.qty * item.price, 0);
  state.sales.push({
    id: id("sale"),
    clientId: els.clientSelect.value,
    items,
    total,
    createdAt: new Date().toISOString(),
  });
  saveState();
  els.itemsList.innerHTML = "";
  addItemRow();
  render();
  showToast("Venta guardada.");
});

els.clientForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = els.clientName.value.trim();
  if (!name) return;
  state.clients.push({ id: id("client"), name });
  els.clientName.value = "";
  saveState();
  render();
});

els.breadForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = els.breadName.value.trim();
  const price = Number(els.breadPrice.value);
  if (!name || price < 0 || Number.isNaN(price)) return;
  state.breads.push({ id: id("bread"), name, price });
  els.breadName.value = "";
  els.breadPrice.value = "";
  saveState();
  render();
});

els.clientList.addEventListener("click", (event) => {
  const idToDelete = event.target.dataset.deleteClient;
  if (!idToDelete) return;
  if (state.sales.some((sale) => sale.clientId === idToDelete)) {
    showToast("No puedes borrar clientes con ventas.");
    return;
  }
  state.clients = state.clients.filter((client) => client.id !== idToDelete);
  saveState();
  render();
});

els.breadList.addEventListener("click", (event) => {
  const idToDelete = event.target.dataset.deleteBread;
  if (!idToDelete) return;
  if (state.sales.some((sale) => sale.items.some((item) => item.breadId === idToDelete))) {
    showToast("No puedes borrar panes vendidos.");
    return;
  }
  state.breads = state.breads.filter((bread) => bread.id !== idToDelete);
  saveState();
  render();
});

els.clearLastSaleButton.addEventListener("click", () => {
  if (!state.sales.length) return;
  state.sales.pop();
  saveState();
  render();
  showToast("Ultima venta eliminada.");
});

els.settleAllButton.addEventListener("click", () => {
  if (!state.sales.length) {
    showToast("No hay ventas para cerrar.");
    return;
  }
  const total = state.sales.reduce((sum, sale) => sum + sale.total, 0);
  state.cycles.push({
    id: id("cycle"),
    total,
    sales: state.sales,
    closedAt: new Date().toISOString(),
  });
  state.sales = [];
  saveState();
  render();
  showToast("Ciclo cerrado. Todos quedan en paz y salvo.");
});

els.seedDataButton.addEventListener("click", () => {
  if (!state.clients.length) {
    state.clients = ["Maria", "Carlos", "Lucia"].map((name) => ({ id: id("client"), name }));
  }
  if (!state.breads.length) {
    state.breads = [
      { name: "Pan aliñado", price: 800 },
      { name: "Pan dulce", price: 1000 },
      { name: "Pan queso", price: 1500 },
    ].map((bread) => ({ id: id("bread"), ...bread }));
  }
  saveState();
  render();
  showToast("Datos de ejemplo listos.");
});

render();
