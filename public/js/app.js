const products = window.BAYUL_PRODUCTS;
const cartKey = "bayul-demo-cart";
const productGrid = document.querySelector("#product-grid");
const cartItems = document.querySelector("#cart-items");
const bagBackdrop = document.querySelector("#bag-backdrop");
const bagCount = document.querySelector("#bag-count");
const subtotal = document.querySelector("#subtotal");
const toast = document.querySelector("#toast");
let activeCategory = "all";
let toastTimer;
let cart;

try {
  const savedCart = JSON.parse(localStorage.getItem(cartKey) || "{}");
  cart = savedCart && typeof savedCart === "object" && !Array.isArray(savedCart) ? savedCart : {};
} catch (error) {
  console.warn("Could not load the saved demo bag.", error);
  cart = {};
}

function formatPrice(amount) {
  return `Nu. ${amount.toLocaleString("en-IN")}`;
}

function saveCart() {
  try {
    localStorage.setItem(cartKey, JSON.stringify(cart));
  } catch (error) {
    console.warn("Could not save the demo bag.", error);
    showToast("Your bag is available for this visit, but couldn't be saved.");
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

function renderProducts() {
  const query = document.querySelector("#product-search").value.trim().toLowerCase();
  const visible = products.filter((product) =>
    (activeCategory === "all" || product.category === activeCategory) &&
    `${product.name} ${product.category} ${product.description}`.toLowerCase().includes(query)
  );

  productGrid.innerHTML = visible.length ? visible.map((product) => `
    <article class="product">
      <div class="product-art ${product.art}" role="img" aria-label="${product.name}">
        <span aria-hidden="true">${product.icon}</span>
      </div>
      <div class="product-body">
        <span class="product-category">${product.category}</span>
        <h3>${product.name}</h3>
        <p class="product-description">${product.description}</p>
        <div class="product-buy">
          <span class="price">${formatPrice(product.price)}</span>
          <button class="add-button" type="button" data-add="${product.id}" aria-label="Add ${product.name} to bag">Add to bag +</button>
        </div>
      </div>
    </article>
  `).join("") : '<p class="empty-products">No products match that search. Try another name or category.</p>';
}

function renderCart() {
  const entries = products.filter((product) => Number(cart[product.id]) > 0);
  const count = entries.reduce((sum, product) => sum + Number(cart[product.id]), 0);
  const total = entries.reduce((sum, product) => sum + product.price * Number(cart[product.id]), 0);
  bagCount.textContent = String(count);
  subtotal.textContent = formatPrice(total);
  cartItems.innerHTML = entries.length ? entries.map((product) => `
    <div class="cart-row">
      <div class="cart-icon ${product.art}" aria-hidden="true">${product.icon}</div>
      <div>
        <h3>${product.name}</h3>
        <p>${formatPrice(product.price)} each</p>
        <div class="quantity" aria-label="Quantity of ${product.name}">
          <button type="button" data-change="${product.id}" data-by="-1" aria-label="Remove one ${product.name}">−</button>
          <span>${Number(cart[product.id])}</span>
          <button type="button" data-change="${product.id}" data-by="1" aria-label="Add one ${product.name}">+</button>
        </div>
      </div>
      <span class="cart-price">${formatPrice(product.price * Number(cart[product.id]))}</span>
    </div>
  `).join("") : '<p class="cart-empty">Your bag is waiting for something good.</p>';
  document.querySelector("#checkout-button").disabled = !count;
}

function openBag() {
  renderCart();
  bagBackdrop.classList.add("is-open");
  bagBackdrop.setAttribute("aria-hidden", "false");
  document.querySelector("#close-bag").focus();
}

function closeBag() {
  bagBackdrop.classList.remove("is-open");
  bagBackdrop.setAttribute("aria-hidden", "true");
  document.querySelector("#open-bag").focus();
}

document.querySelector("#start-shopping").addEventListener("click", () => {
  document.querySelector("#shop").scrollIntoView({ behavior: "smooth" });
  document.querySelector("#shop-title").setAttribute("tabindex", "-1");
  document.querySelector("#shop-title").focus({ preventScroll: true });
});

document.querySelector(".filters").addEventListener("click", (event) => {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  activeCategory = button.dataset.category;
  document.querySelectorAll(".filter").forEach((filter) => {
    filter.setAttribute("aria-pressed", String(filter === button));
  });
  renderProducts();
});

document.querySelector("#product-search").addEventListener("input", renderProducts);

productGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-add]");
  if (!button) return;
  const id = button.dataset.add;
  cart[id] = Number(cart[id] || 0) + 1;
  saveCart();
  renderCart();
  showToast(`${products.find((product) => product.id === id).name} added to your bag.`);
});

document.querySelector("#open-bag").addEventListener("click", openBag);
document.querySelector("#close-bag").addEventListener("click", closeBag);
bagBackdrop.addEventListener("click", (event) => {
  if (event.target === bagBackdrop) closeBag();
});

cartItems.addEventListener("click", (event) => {
  const button = event.target.closest("[data-change]");
  if (!button) return;
  const id = button.dataset.change;
  cart[id] = Number(cart[id] || 0) + Number(button.dataset.by);
  if (cart[id] <= 0) delete cart[id];
  saveCart();
  renderCart();
});

document.querySelector("#checkout-button").addEventListener("click", () => {
  if (!Object.values(cart).some((quantity) => Number(quantity) > 0)) return;
  cart = {};
  saveCart();
  renderCart();
  closeBag();
  showToast("Demo checkout complete. No order or payment was submitted.");
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && bagBackdrop.classList.contains("is-open")) closeBag();
});

renderProducts();
renderCart();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.warn("Bayul offline support could not be enabled.", error);
    });
  });
}
