const rolePreview = document.querySelector("#role-preview");
const dashboardPanels = [...document.querySelectorAll("[data-dashboard]")];
const dashboardToast = document.querySelector("#dashboard-toast");
const productDialog = document.querySelector("#product-dialog");
let toastTimer;

function showToast(message) {
  dashboardToast.textContent = message;
  dashboardToast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => dashboardToast.classList.remove("is-visible"), 2600);
}

function setDashboardRole(role, updateUrl) {
  if (!dashboardPanels.some((panel) => panel.dataset.dashboard === role)) return;

  dashboardPanels.forEach((panel) => {
    panel.hidden = panel.dataset.dashboard !== role;
  });
  rolePreview.value = role;
  document.body.dataset.dashboardRole = role;

  if (updateUrl) {
    const url = new URL(window.location.href);
    url.searchParams.set("role", role);
    window.history.replaceState(null, "", url);
  }
}

const requestedRole = new URLSearchParams(window.location.search).get("role");
setDashboardRole(requestedRole || "buyer", false);
rolePreview.addEventListener("change", () => setDashboardRole(rolePreview.value, true));

document.querySelectorAll("[data-switch-role]").forEach((button) => {
  button.addEventListener("click", () => {
    const role = button.dataset.switchRole;
    setDashboardRole(role, true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

const productCards = [...document.querySelectorAll("[data-product-category]")];
const productSearch = document.querySelector("#product-search");
let productCategory = "all";

function filterProducts() {
  const search = productSearch.value.trim().toLowerCase();
  let visibleCount = 0;

  productCards.forEach((card) => {
    const matchesCategory = productCategory === "all" || card.dataset.productCategory === productCategory;
    const matchesSearch = card.textContent.toLowerCase().includes(search);
    card.hidden = !matchesCategory || !matchesSearch;
    if (!card.hidden) visibleCount += 1;
  });

  document.querySelector("#no-products").hidden = visibleCount > 0;
}

document.querySelectorAll("[data-category-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    productCategory = button.dataset.categoryFilter;
    document.querySelectorAll("[data-category-filter]").forEach((chip) => {
      chip.classList.toggle("is-active", chip === button);
    });
    filterProducts();
  });
});
productSearch.addEventListener("input", filterProducts);

let cartCount = 0;
const cartCountLabel = document.querySelector("#cart-count");
const productList = document.querySelector("#seller-product-list");
const activeListings = document.querySelector("#active-listings");

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  switch (button.dataset.action) {
    case "add-cart":
      cartCount += 1;
      cartCountLabel.textContent = String(cartCount);
      showToast("Added to your demo cart.");
      break;
    case "view-all-products":
      productCategory = "all";
      document.querySelectorAll("[data-category-filter]").forEach((chip) => {
        chip.classList.toggle("is-active", chip.dataset.categoryFilter === "all");
      });
      productSearch.value = "";
      filterProducts();
      showToast("Showing all featured products.");
      break;
    case "open-product-dialog":
      productDialog.showModal();
      break;
    case "close-product-dialog":
      productDialog.close();
      break;
    case "accept-order":
      button.disabled = true;
      button.textContent = "Order accepted";
      button.closest(".seller-order").querySelector(".order-status").textContent = "Accepted";
      button.closest(".seller-order").querySelector(".order-status").className = "status-pill status-accepted order-status";
      document.querySelector("#seller-pending-count").textContent = `${document.querySelectorAll(".seller-order .status-pending").length} orders`;
      showToast("Order accepted in this demo.");
      break;
    case "ready-pickup":
      button.disabled = true;
      button.textContent = "Ready for pickup";
      button.closest(".seller-order").querySelector(".order-status").textContent = "Ready for pickup";
      button.closest(".seller-order").querySelector(".order-status").className = "status-pill status-live order-status";
      showToast("Order marked ready for pickup.");
      break;
    case "order-details":
      showToast("Order details are sample data.");
      break;
    case "accept-delivery": {
      const delivery = button.closest(".delivery-card");
      delivery.dataset.deliveryState = "active";
      button.textContent = "Mark delivered";
      button.dataset.action = "complete-delivery";
      applyDeliveryFilter();
      showToast("Delivery accepted. It is now in your active trips.");
      break;
    }
    case "complete-delivery": {
      const delivery = button.closest(".delivery-card");
      delivery.dataset.deliveryState = "completed";
      button.remove();
      delivery.insertAdjacentHTML("beforeend", '<span class="status-pill status-live">Completed</span>');
      applyDeliveryFilter();
      showToast("Delivery completed in this demo.");
      break;
    }
    case "approve-item":
      button.closest("[data-approval]").remove();
      updateApprovalCount();
      showToast("Item approved in this demo.");
      break;
    case "review-item":
      button.disabled = true;
      button.textContent = "Reviewed";
      showToast("Review noted. No data was saved.");
      break;
    case "view-users":
      showToast("This preview shows the latest demo users.");
      break;
  }
});

document.querySelector("#product-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;

  const formData = new FormData(form);
  const name = String(formData.get("productName")).trim();
  const price = Number(formData.get("productPrice"));
  const row = document.createElement("div");
  row.className = "seller-product-row";

  const icon = document.createElement("span");
  icon.className = "mini-product-icon art-tea";
  icon.textContent = "🌿";
  const productName = document.createElement("strong");
  productName.textContent = name;
  const productPrice = document.createElement("span");
  productPrice.textContent = `Nu. ${price.toLocaleString()}`;
  const status = document.createElement("span");
  status.className = "status-pill status-pending";
  status.textContent = "Review";
  row.append(icon, productName, productPrice, status);
  productList.prepend(row);

  const listingCount = Number.parseInt(activeListings.textContent, 10) + 1;
  activeListings.textContent = `${listingCount} products`;
  productDialog.close();
  form.reset();
  showToast("Product added to the demo list for review.");
});

const onlineToggle = document.querySelector("#online-toggle");
onlineToggle.addEventListener("click", () => {
  const online = onlineToggle.getAttribute("aria-pressed") !== "true";
  onlineToggle.setAttribute("aria-pressed", String(online));
  onlineToggle.classList.toggle("is-online", online);
  document.querySelector("#online-label").textContent = online ? "Online" : "Offline";
  showToast(online ? "You are available for deliveries." : "You are not receiving new deliveries.");
});

let deliveryFilter = "available";
function applyDeliveryFilter() {
  const deliveries = [...document.querySelectorAll(".delivery-card")];
  const counts = { available: 0, active: 0, completed: 0 };

  deliveries.forEach((delivery) => {
    counts[delivery.dataset.deliveryState] += 1;
    delivery.hidden = delivery.dataset.deliveryState !== deliveryFilter;
  });
  Object.entries(counts).forEach(([state, count]) => {
    document.querySelector(`[data-count-for="${state}"]`).textContent = String(count);
  });
  document.querySelector("#delivery-empty").hidden = counts[deliveryFilter] > 0;
}

document.querySelectorAll("[data-delivery-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    deliveryFilter = button.dataset.deliveryFilter;
    document.querySelectorAll("[data-delivery-filter]").forEach((tab) => {
      const active = tab === button;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    applyDeliveryFilter();
  });
});
applyDeliveryFilter();

function updateApprovalCount() {
  const count = document.querySelectorAll("[data-approval]").length;
  document.querySelector("#pending-approvals").textContent = String(count);
  document.querySelector("#queue-count").textContent = String(count);
}

