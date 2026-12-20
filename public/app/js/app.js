import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  addDoc,
  collection,
  doc,
  deleteDoc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { auth, db } from "./firebase-config.js";

const authView = document.querySelector("#auth-view");
const workspaceView = document.querySelector("#workspace-view");
const workspaceContent = document.querySelector("#workspace-content");
const authStatus = document.querySelector("#auth-status");
const workspaceMessage = document.querySelector("#workspace-message");
const accountLabel = document.querySelector("#account-label");
const logoutButton = document.querySelector("#logout-button");
const buyerCartButton = document.querySelector("#buyer-cart-button");
const buyerCartCount = document.querySelector("#buyer-cart-count");
const cartOverlay = document.querySelector("#cart-overlay");
const cartDrawer = document.querySelector("#cart-drawer");
const cartCloseButton = document.querySelector("#cart-close-button");
const cartItems = document.querySelector("#cart-items");
const cartCheckoutForm = document.querySelector("#cart-checkout-form");
const cartTotal = document.querySelector("#cart-total");
const placeOrderButton = document.querySelector("#place-order-button");
const loginPanel = document.querySelector("#login-panel");
const signupPanel = document.querySelector("#signup-panel");
const loginTab = document.querySelector("#login-tab");
const signupTab = document.querySelector("#signup-tab");
const marketplaceTabs = document.querySelector("#marketplace-tabs");
const tabsCartButton = document.querySelector("#tabs-cart-button");

let currentUser = null;
let currentProfile = null;
let authRequest = 0;
let creatingAccount = false;
const subscriptions = [];
let buyerCart = new Map();
let buyerPricingMode = "retail";

function setMessage(element, message, kind) {
  element.textContent = message;
  element.dataset.kind = kind || "info";
  element.hidden = !message;
}

function firebaseMessage(error) {
  const messages = {
    "auth/email-already-in-use": "An account already uses this email. Log in instead.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/weak-password": "Choose a password with at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Wait a little and try again.",
    "auth/network-request-failed": "Network connection failed. Check your connection and try again.",
    "permission-denied": "Firebase denied this action. Check the deployed Firestore rules and your account role."
  };
  return messages[error.code] || `Bayul could not complete that request. ${error.message || "Please try again."}`;
}

function setFormBusy(form, busy) {
  form.querySelectorAll("button, input, select, textarea").forEach((control) => {
    control.disabled = busy;
  });
}

function setAuthMode(mode) {
  const isLogin = mode === "login";
  loginPanel.hidden = !isLogin;
  signupPanel.hidden = isLogin;
  loginTab.classList.toggle("is-active", isLogin);
  signupTab.classList.toggle("is-active", !isLogin);
  loginTab.setAttribute("aria-selected", String(isLogin));
  signupTab.setAttribute("aria-selected", String(!isLogin));
  setMessage(authStatus, "", "info");
}

function setActiveMarketplaceTab(tabName) {
  marketplaceTabs.querySelectorAll(".marketplace-tab").forEach((tab) => {
    tab.classList.toggle("is-active", tab.dataset.tab === tabName);
  });
}

function stopSubscriptions() {
  subscriptions.splice(0).forEach((unsubscribe) => unsubscribe());
}

function watch(queryRef, onData) {
  const unsubscribe = onSnapshot(
    queryRef,
    (snapshot) => onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))),
    (error) => {
      console.error("Could not load Bayul marketplace data.", error);
      setMessage(workspaceMessage, firebaseMessage(error), "error");
    }
  );
  subscriptions.push(unsubscribe);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function sectionCard(title, description, wide) {
  const card = element("section", `workspace-card${wide ? " workspace-card--wide" : ""}`);
  card.append(element("h2", "", title));
  if (description) card.append(element("p", "", description));
  return card;
}

function money(value) {
  const amount = Number(value);
  return `Nu. ${Number.isFinite(amount) ? amount.toFixed(2) : "0.00"}`;
}

const DZONGKHAGS = [
  "Bumthang", "Chhukha", "Dagana", "Gasa", "Haa", "Lhuentse",
  "Mongar", "Paro", "Pemagatshel", "Punakha", "Samdrup Jongkhar",
  "Samtse", "Sarpang", "Thimphu", "Trashigang", "Trashiyangtse",
  "Trongsa", "Tsirang", "Wangdue Phodrang", "Zhemgang"
];

const PRODUCT_CATEGORIES = [
  "Cordyceps & Herbs",
  "Organic Honey",
  "Red Rice & Grains",
  "Spices & Tea",
  "Dairy & Cheese",
  "Dried Fruits & Nuts",
  "Natural Oils"
];

const BUYER_CATEGORY_SHORTCUTS = [
  { label: "Fruits", icon: "🍎", category: "Fruits" },
  { label: "Vegetables", icon: "🥬", category: "Vegetables" },
  { label: "Dairy", icon: "🥛", category: "Dairy" },
  { label: "Pantry", icon: "🫙", category: "Pantry" },
  { label: "Snacks", icon: "🥜", category: "Snacks" }
];

const DUMMY_PRODUCTS = [
  {
    id: "dummy-red-apples",
    sellerId: "dummy-bayul",
    name: "Red Apples",
    description: "Fresh crisp apples from a local Bhutanese orchard.",
    category: "Fruits",
    originDzongkhag: "Paro",
    harvestTag: "Organic",
    retailPrice: 99,
    wholesalePrice: 79,
    minWholesaleQty: 5,
    stock: 24,
    unit: "kg",
    imageUrl: "https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?auto=format&fit=crop&w=800&q=80"
  },
  {
    id: "dummy-farm-eggs",
    sellerId: "dummy-bayul",
    name: "Farm Fresh Eggs",
    description: "Free-range eggs from a small family farm.",
    category: "Dairy",
    originDzongkhag: "Thimphu",
    harvestTag: "Farm Fresh",
    retailPrice: 349,
    wholesalePrice: 299,
    minWholesaleQty: 6,
    stock: 18,
    unit: "pack",
    imageUrl: "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=800&q=80"
  },
  {
    id: "dummy-mixed-vegetables",
    sellerId: "dummy-bayul",
    name: "Fresh Vegetable Basket",
    description: "A seasonal mix of leafy greens, carrots, tomatoes and peppers.",
    category: "Vegetables",
    originDzongkhag: "Punakha",
    harvestTag: "Local Harvest",
    retailPrice: 220,
    wholesalePrice: 180,
    minWholesaleQty: 4,
    stock: 15,
    unit: "basket",
    imageUrl: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80"
  },
  {
    id: "dummy-organic-honey",
    sellerId: "dummy-bayul",
    name: "Organic Mountain Honey",
    description: "Pure raw honey collected from mountain flowers.",
    category: "Pantry",
    originDzongkhag: "Bumthang",
    harvestTag: "Raw & Organic",
    retailPrice: 480,
    wholesalePrice: 420,
    minWholesaleQty: 5,
    stock: 20,
    unit: "jar",
    imageUrl: "https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=800&q=80"
  }
];

function formatDate(timestamp) {
  if (!timestamp || typeof timestamp.toDate !== "function") return "Just now";
  return timestamp.toDate().toLocaleDateString();
}

function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please select an image file."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("The image could not be read."));
      image.onload = () => {
        const maxSize = 800;
        const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function workspaceHeading(title, subtitle) {
  const heading = element("div", "workspace-heading");
  const copy = document.createElement("div");
  copy.append(element("p", "app-eyebrow", `${currentProfile.role} workspace`));
  copy.append(element("h1", "", title));
  copy.append(element("p", "", subtitle));
  heading.append(copy);
  return heading;
}

function emptyMessage(list, text) {
  list.replaceChildren(element("p", "workspace-empty", text));
}

function renderOrderItem(order, options) {
  const item = element("article", "workspace-item");
  const description = document.createElement("div");
  description.append(element("h3", "", order.productName || "Marketplace order"));
  const party = options.partyLabel ? `${options.partyLabel}: ${options.partyValue || "Account"}` : "";
  const details = [`Quantity: ${order.quantity}`, `Total: ${money(order.subtotal)}`];
  if (options.includeCommission) {
    details.push(
      `Platform fee (10%): ${money(order.platformFee)}`,
      `Seller payout (90%): ${money(order.sellerPayout)}`
    );
  }
  if (party) details.unshift(party);
  description.append(element("p", "", details.join(" · ")));
  const meta = element("div", "item-meta");
  meta.append(element("span", "status-label", order.status || "pending"));
  meta.append(element("span", "", formatDate(order.createdAt)));
  if (options.accept && order.status === "pending") {
    const accept = element("button", "app-button", "Accept order");
    accept.type = "button";
    accept.addEventListener("click", async () => {
      accept.disabled = true;
      try {
        await updateDoc(doc(db, "orders", order.id), {
          status: "accepted",
          updatedAt: serverTimestamp()
        });
        setMessage(workspaceMessage, "Order accepted.", "info");
      } catch (error) {
        console.error("Could not accept the order.", error);
        setMessage(workspaceMessage, firebaseMessage(error), "error");
        accept.disabled = false;
      }
    });
    meta.append(accept);
  }
  item.append(description, meta);
  return item;
}

function renderBuyerDashboard() {
  workspaceContent.replaceChildren(
    workspaceHeading("Buyer Shop & My Orders", `Welcome, ${currentProfile.fullName}. Discover verified organic producers across Bhutan.`)
  );

  const grid = element("div", "buyer-workspace-grid");
  const productsCard = sectionCard("Popular Products", "Fresh listings from verified Bayul producers.", true);
  productsCard.classList.add("buyer-products-card");

  const searchBar = element("div", "buyer-search-bar");
  searchBar.innerHTML = `
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg>
    <input id="buyer-product-search" type="search" placeholder="Search for fresh fruits, vegetables..." aria-label="Search products">
    <button id="buyer-mic-button" type="button" aria-label="Search by voice" title="Search by voice">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>
    </button>
  `;

  const hero = element("section", "buyer-hero");
  hero.innerHTML = `
    <div class="buyer-hero-copy">
      <span>100% Organic</span>
      <h2>Farm Fresh<br>Vegetables</h2>
      <p>Straight from local farms to your home</p>
      <button type="button">Shop Now <b aria-hidden="true">→</b></button>
    </div>
    <div class="buyer-hero-art" aria-hidden="true">
      <div class="buyer-hero-bag"><span>🥬</span><span>🥕</span><span>🍅</span></div>
    </div>
  `;
  const filterBar = element("div", "buyer-filter-bar");
  filterBar.innerHTML = `
    <div class="app-field buyer-origin-filter">
      <label for="buyer-origin-filter">Dzongkhag</label>
      <select id="buyer-origin-filter"><option value="All">All Dzongkhags</option>${DZONGKHAGS.map((item) => `<option value="${item}">${item}</option>`).join("")}</select>
    </div>
    <div class="buyer-pricing-toggle" aria-label="Pricing mode">
      <button type="button" class="is-active" data-pricing="retail">Retail</button>
      <button type="button" data-pricing="wholesale">Wholesale</button>
    </div>
  `;
  const pills = element("div", "buyer-category-shortcuts");
  const allPill = element("button", "buyer-category-shortcut is-active");
  allPill.type = "button";
  allPill.dataset.category = "All";
  allPill.innerHTML = `<span>↗</span><b>See All</b>`;
  pills.append(allPill);
  BUYER_CATEGORY_SHORTCUTS.forEach(({ label, icon, category }) => {
    const pill = element("button", "buyer-category-shortcut");
    pill.type = "button";
    pill.dataset.category = category;
    pill.innerHTML = `<span>${icon}</span><b>${label}</b>`;
    pill.addEventListener("click", () => {
      pills.querySelectorAll(".buyer-category-shortcut").forEach((item) => item.classList.remove("is-active"));
      pill.classList.add("is-active");
      renderCatalog();
    });
    pills.append(pill);
  });
  allPill.addEventListener("click", () => {
    pills.querySelectorAll(".buyer-category-shortcut").forEach((item) => item.classList.remove("is-active"));
    allPill.classList.add("is-active");
    renderCatalog();
  });
  const productsGrid = element("div", "buyer-product-grid");
  hero.querySelector("button").addEventListener("click", () => {
    productsGrid.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  productsCard.append(searchBar, hero, pills, filterBar, productsGrid);

  const ordersCard = sectionCard("My Orders", "Track fulfillment and delivery progress.");
  ordersCard.classList.add("buyer-orders-card");
  const ordersList = element("div", "buyer-orders-list");
  ordersCard.append(ordersList);
  grid.append(productsCard, ordersCard);
  workspaceContent.append(grid);

  let catalogProducts = [...DUMMY_PRODUCTS];
  const sellerProfiles = new Map();
  sellerProfiles.set("dummy-bayul", {
    businessName: "Bayul Local Farm",
    fullName: "Bayul Local Farm",
    isVerified: true
  });

  async function renderCatalog() {
    const search = searchBar.querySelector("#buyer-product-search").value.trim().toLowerCase();
    const origin = filterBar.querySelector("#buyer-origin-filter").value;
    const category = pills.querySelector(".is-active")?.dataset.category || "All";
    const categoryAliases = {
      Fruits: ["Fruits", "Dried Fruits & Nuts"],
      Vegetables: ["Vegetables"],
      Dairy: ["Dairy", "Dairy & Cheese"],
      Pantry: ["Pantry", "Cordyceps & Herbs", "Organic Honey", "Red Rice & Grains", "Spices & Tea", "Natural Oils"],
      Snacks: ["Snacks", "Dried Fruits & Nuts"]
    };
    const filtered = catalogProducts.filter((product) => {
      const seller = sellerProfiles.get(product.sellerId);
      if (!seller || seller.isVerified !== true) return false;
      if (category !== "All" && !(categoryAliases[category] || [category]).includes(product.category)) return false;
      if (origin !== "All" && product.originDzongkhag !== origin) return false;
      const haystack = `${product.name || ""} ${product.description || ""} ${product.category || ""}`.toLowerCase();
      return !search || haystack.includes(search);
    });

    if (!filtered.length) {
      productsGrid.replaceChildren(element("p", "workspace-empty", "No products match your filters."));
      return;
    }
    productsGrid.replaceChildren();
    filtered.forEach((product) => {
      const stock = Number(product.stockQty ?? product.stock ?? 0);
      const retailPrice = Number(product.retailPrice ?? product.price ?? 0);
      const wholesalePrice = product.wholesalePrice != null ? Number(product.wholesalePrice) : null;
      const minQty = Number(product.minWholesaleQty ?? product.minOrderQty ?? 1);
      const seller = sellerProfiles.get(product.sellerId);
      const card = element("article", "buyer-product-card");
      const image = element("div", "buyer-product-image");
      if (product.imageUrl) {
        const preview = document.createElement("img");
        preview.src = product.imageUrl;
        preview.alt = product.name || "Organic product";
        image.append(preview);
      } else {
        image.append(element("span", "", "Bayul organic"));
      }
      const body = element("div", "buyer-product-body");
      const badges = element("div", "buyer-product-badges");
      badges.append(element("span", "buyer-origin-badge", product.originDzongkhag || "Bhutan"));
      badges.append(element("span", "buyer-tag-badge", product.harvestTag || "Organic"));
      body.append(badges);
      body.append(element("h3", "", product.name || "Untitled product"));
      body.append(element("p", "buyer-seller-name", `Verified Producer: ${seller.businessName || seller.fullName || product.sellerName || "Bayul Producer"}`));
      const prices = element("div", "buyer-price-block");
      if (buyerPricingMode === "wholesale" && wholesalePrice != null) {
        prices.append(element("strong", "", `Wholesale ${money(wholesalePrice)}`));
        prices.append(element("span", "", `Retail ${money(retailPrice)} · min qty ${minQty}`));
      } else {
        prices.append(element("strong", "", `Retail ${money(retailPrice)}`));
        if (wholesalePrice != null) {
          prices.append(element("span", "", `Wholesale ${money(wholesalePrice)} · min ${minQty}`));
        }
      }
      body.append(prices);
      body.append(element("p", "buyer-stock", `${stock} ${product.unit || "items"} available`));
      const actions = element("div", "buyer-card-actions");
      const quantityLabel = element("label", "buyer-quantity");
      quantityLabel.append(element("span", "", "Qty"));
      const quantity = document.createElement("input");
      quantity.type = "number";
      quantity.min = "1";
      quantity.step = "1";
      quantity.max = String(Math.max(1, stock));
      quantity.value = "1";
      quantityLabel.append(quantity);
      const add = element("button", "app-button", "Add to Cart");
      add.type = "button";
      add.disabled = stock < 1;
      add.addEventListener("click", () => {
        const requested = Math.max(1, Math.min(stock, Number(quantity.value) || 1));
        const existing = buyerCart.get(product.id);
        const nextQuantity = Math.min(stock, (existing?.quantity || 0) + requested);
        buyerCart.set(product.id, { product, quantity: nextQuantity });
        renderCart();
        openCart();
      });
      actions.append(quantityLabel, add);
      body.append(actions);
      card.append(image, body);
      productsGrid.append(card);
    });
  }

  searchBar.querySelector("#buyer-product-search").addEventListener("input", renderCatalog);
  searchBar.querySelector("#buyer-mic-button").addEventListener("click", () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMessage(workspaceMessage, "Voice search is not supported by this browser.", "error");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript || "";
      const input = searchBar.querySelector("#buyer-product-search");
      input.value = transcript;
      renderCatalog();
    };
    recognition.onerror = () => setMessage(workspaceMessage, "Voice search could not start. Please try again.", "error");
    recognition.start();
  });
  filterBar.querySelector("#buyer-origin-filter").addEventListener("change", renderCatalog);
  filterBar.querySelectorAll("[data-pricing]").forEach((button) => {
    button.addEventListener("click", () => {
      buyerPricingMode = button.dataset.pricing;
      filterBar.querySelectorAll("[data-pricing]").forEach((item) => item.classList.toggle("is-active", item === button));
      renderCatalog();
    });
  });

  watch(query(collection(db, "products"), where("isAvailable", "==", true)), async (products) => {
    catalogProducts = [...DUMMY_PRODUCTS, ...products];
    const sellerIds = [...new Set(products.map((product) => product.sellerId).filter(Boolean))];
    await Promise.all(sellerIds.map(async (sellerId) => {
      if (sellerProfiles.has(sellerId)) return;
      const snapshot = await getDoc(doc(db, "seller_profiles", sellerId));
      sellerProfiles.set(sellerId, snapshot.exists() ? snapshot.data() : null);
    }));
    await renderCatalog();
  });

  watch(query(collection(db, "orders"), where("buyerId", "==", currentUser.uid)), (orders) => {
    orders.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    if (!orders.length) {
      emptyMessage(ordersList, "You have not placed any orders yet.");
      return;
    }
    ordersList.replaceChildren();
    orders.forEach((order) => renderBuyerOrder(order, ordersList));
  });
}

function effectiveUnitPrice(product, quantity) {
  const retail = Number(product.retailPrice ?? product.price ?? 0);
  const wholesale = product.wholesalePrice != null ? Number(product.wholesalePrice) : null;
  const minQty = Number(product.minWholesaleQty ?? product.minOrderQty ?? 1);
  if (wholesale != null && quantity >= minQty) return wholesale;
  return retail;
}

function updateBuyerCartCount() {
  const count = [...buyerCart.values()].reduce((sum, item) => sum + item.quantity, 0);
  buyerCartCount.textContent = String(count);
  buyerCartButton.hidden = currentProfile?.role !== "buyer";
}

function openCart() {
  cartOverlay.hidden = false;
  cartDrawer.hidden = false;
  cartDrawer.setAttribute("aria-hidden", "false");
  requestAnimationFrame(() => cartDrawer.classList.add("is-open"));
}

function closeCart() {
  cartDrawer.classList.remove("is-open");
  cartDrawer.setAttribute("aria-hidden", "true");
  cartOverlay.hidden = true;
  window.setTimeout(() => {
    if (!cartDrawer.classList.contains("is-open")) cartDrawer.hidden = true;
  }, 180);
}

function renderCart() {
  updateBuyerCartCount();
  if (!buyerCart.size) {
    cartItems.replaceChildren(element("p", "buyer-cart-empty", "Your cart is empty."));
  } else {
    cartItems.replaceChildren();
  }
  let cartSubtotal = 0;
  buyerCart.forEach((item, productId) => {
    const { product, quantity } = item;
    const unitPrice = effectiveUnitPrice(product, quantity);
    const lineTotal = Math.round(unitPrice * quantity * 100) / 100;
    cartSubtotal += lineTotal;
    if (!buyerCart.size) return;
    const row = element("article", "buyer-cart-item");
    const thumb = element("div", "buyer-cart-thumb");
    if (product.imageUrl) {
      const image = document.createElement("img");
      image.src = product.imageUrl;
      image.alt = product.name || "Product";
      thumb.append(image);
    } else {
      thumb.append(element("span", "", "Bayul"));
    }
    const copy = element("div", "buyer-cart-copy");
    copy.append(element("h4", "", product.name || "Product"));
    copy.append(element("p", "", `${money(unitPrice)} each${unitPrice !== Number(product.retailPrice ?? product.price) ? " · Wholesale" : ""}`));
    const controls = element("div", "buyer-cart-controls");
    const qty = document.createElement("input");
    qty.type = "number";
    qty.min = "1";
    qty.step = "1";
    const stock = Number(product.stockQty ?? product.stock ?? 1);
    qty.max = String(stock);
    qty.value = String(quantity);
    qty.addEventListener("change", () => {
      const nextQty = Math.max(1, Math.min(stock, Number(qty.value) || 1));
      buyerCart.set(productId, { product, quantity: nextQty });
      renderCart();
    });
    const remove = element("button", "buyer-cart-remove", "Remove");
    remove.type = "button";
    remove.addEventListener("click", () => {
      buyerCart.delete(productId);
      renderCart();
    });
    controls.append(qty, remove);
    copy.append(controls);
    row.append(thumb, copy, element("strong", "buyer-cart-line-total", money(lineTotal)));
    cartItems.append(row);
  });
  cartSubtotal = Math.round(cartSubtotal * 100) / 100;
  cartTotal.textContent = money(cartSubtotal);
  placeOrderButton.disabled = buyerCart.size === 0;
}

async function placeBuyerCartOrder(event) {
  event.preventDefault();
  if (!buyerCart.size) return;
  const values = new FormData(cartCheckoutForm);
  const recipientPhone = String(values.get("recipientPhone")).trim();
  const deliveryAddress = String(values.get("deliveryAddress")).trim();
  const fulfillmentMethod = String(values.get("fulfillmentMethod"));
  if (!recipientPhone || !deliveryAddress) {
    setMessage(workspaceMessage, "Enter the recipient phone and delivery address.", "error");
    return;
  }
  placeOrderButton.disabled = true;
  try {
    await runTransaction(db, async (transaction) => {
      const groups = new Map();
      buyerCart.forEach((item) => {
        if (!groups.has(item.product.sellerId)) groups.set(item.product.sellerId, []);
        groups.get(item.product.sellerId).push(item);
      });

      for (const [sellerId, items] of groups) {
        const orderRef = doc(collection(db, "orders"));
        let subtotal = 0;
        const orderItems = [];
        for (const item of items) {
          const productRef = doc(db, "products", item.product.id);
          const snapshot = await transaction.get(productRef);
          if (!snapshot.exists()) throw new Error(`${item.product.name || "A product"} is no longer available.`);
          const fresh = snapshot.data();
          const stock = Number(fresh.stockQty ?? fresh.stock ?? 0);
          if (fresh.isAvailable !== true || fresh.status === "hidden" || stock < item.quantity) {
            throw new Error(`${fresh.name || "A product"} does not have enough stock.`);
          }
          const unitPrice = effectiveUnitPrice(fresh, item.quantity);
          const lineTotal = Math.round(unitPrice * item.quantity * 100) / 100;
          subtotal += lineTotal;
          const nextStock = stock - item.quantity;
          transaction.update(productRef, {
            stock: nextStock,
            stockQty: nextStock,
            lastOrderId: orderRef.id
          });
          orderItems.push({
            productId: item.product.id,
            productName: fresh.name,
            quantity: item.quantity,
            unit: fresh.unit || "",
            unitPrice,
            subtotal: lineTotal
          });
        }
        subtotal = Math.round(subtotal * 100) / 100;
        transaction.set(orderRef, {
          buyerId: currentUser.uid,
          buyerName: currentProfile.fullName || "",
          buyerEmail: currentProfile.email || currentUser.email || "",
          buyerPhone: recipientPhone,
          deliveryLocation: deliveryAddress,
          buyerDzongkhag: deliveryAddress,
          fulfillmentMethod,
          sellerId,
          items: orderItems,
          quantity: orderItems.reduce((sum, item) => sum + item.quantity, 0),
          subtotal,
          platformFee: subtotal * 0.1,
          sellerPayout: subtotal * 0.9,
          status: "pending",
          createdAt: serverTimestamp()
        });
      }
    });
    buyerCart = new Map();
    renderCart();
    closeCart();
    setMessage(workspaceMessage, "Order placed successfully.", "info");
  } catch (error) {
    console.error("Could not place the cart order.", error);
    setMessage(workspaceMessage, firebaseMessage(error), "error");
  } finally {
    placeOrderButton.disabled = false;
  }
}

function renderBuyerOrder(order, list) {
  const card = element("article", "buyer-order-card");
  const status = order.status || "pending";
  const statusIndex = ["pending", "confirmed", "dispatched", "delivered"].indexOf(status);
  const head = element("div", "buyer-order-head");
  head.append(element("h3", "", `Order · ${formatDate(order.createdAt)}`));
  head.append(element("span", "status-label", status));

  const items = Array.isArray(order.items) ? order.items : [{
    productName: order.productName,
    quantity: order.quantity,
    unitPrice: order.unitPrice,
    subtotal: order.subtotal
  }];
  const summary = element("div", "buyer-order-summary");
  items.forEach((item) => {
    summary.append(element("p", "buyer-order-item", `${item.productName || "Product"} × ${item.quantity || 1}${item.unit ? ` ${item.unit}` : ""} · ${money(item.subtotal ?? (item.unitPrice || 0) * (item.quantity || 1))}`));
  });
  summary.append(element("strong", "buyer-order-total", `Total ${money(order.subtotal || 0)}`));

  const details = element("p", "buyer-order-details");
  details.textContent = `Fulfillment: ${order.fulfillmentMethod || "Seller-Arranged Delivery"} · Delivery: ${order.deliveryLocation || "Not provided"}`;

  const progress = element("div", "buyer-order-progress");
  ["Pending", "Confirmed", "Dispatched", "Delivered"].forEach((label, index) => {
    const step = element("div", `buyer-progress-step${index <= statusIndex ? " is-active" : ""}${status === "cancelled" ? " is-cancelled" : ""}`);
    step.append(element("span", "", String(index + 1)), element("small", "", label));
    progress.append(step);
  });
  if (status === "cancelled") {
    progress.append(element("span", "buyer-cancelled-label", "Cancelled"));
  }

  const actions = element("div", "buyer-order-actions");
  if (status === "pending") {
    const cancel = element("button", "buyer-cancel-button", "Cancel Order");
    cancel.type = "button";
    cancel.addEventListener("click", async () => {
      cancel.disabled = true;
      try {
        await updateDoc(doc(db, "orders", order.id), {
          status: "cancelled",
          updatedAt: serverTimestamp()
        });
        setMessage(workspaceMessage, "Order cancelled.", "info");
      } catch (error) {
        console.error("Could not cancel the order.", error);
        setMessage(workspaceMessage, firebaseMessage(error), "error");
        cancel.disabled = false;
      }
    });
    actions.append(cancel);
  }
  if (status === "dispatched") {
    const confirm = element("button", "app-button", "Confirm Delivered");
    confirm.type = "button";
    confirm.addEventListener("click", async () => {
      confirm.disabled = true;
      try {
        await updateDoc(doc(db, "orders", order.id), {
          status: "delivered",
          updatedAt: serverTimestamp()
        });
        setMessage(workspaceMessage, "Delivery confirmed.", "info");
      } catch (error) {
        console.error("Could not confirm delivery.", error);
        setMessage(workspaceMessage, firebaseMessage(error), "error");
        confirm.disabled = false;
      }
    });
    actions.append(confirm);
  }
  card.append(head, summary, details, progress, actions);
  list.append(card);
}

function renderSellerDashboard() {
  const sellerProfile = currentProfile.sellerProfile || {};
  const businessName = sellerProfile.businessName || sellerProfile.fullName || currentProfile.fullName || "Bayul Seller";
  const originDzongkhag = sellerProfile.dzongkhag || sellerProfile.dzongkhagOrCity || currentProfile.dzongkhagOrCity || "Origin not set";

  workspaceContent.replaceChildren();
  const heading = element("div", "seller-dashboard-heading");
  const headingCopy = element("div", "seller-heading-copy");
  headingCopy.append(element("p", "app-eyebrow", "Seller / Producer"));
  headingCopy.append(element("h1", "", businessName));
  headingCopy.append(element("p", "seller-origin", `Origin: ${originDzongkhag}`));
  const status = element("span", `seller-status-badge ${currentProfile.isVerified ? "is-verified" : ""}`,
    currentProfile.isVerified ? "Verified Producer" : "Awaiting Admin Approval");
  heading.append(headingCopy, status);
  workspaceContent.append(heading);

  const metrics = element("div", "seller-metrics");
  const activeMetric = element("div", "seller-metric");
  const pendingMetric = element("div", "seller-metric");
  const salesMetric = element("div", "seller-metric");
  const payoutMetric = element("div", "seller-metric");
  [activeMetric, pendingMetric, salesMetric, payoutMetric].forEach((metric, index) => {
    const labels = ["Active Products", "Pending Orders", "Total Sales (BTN)", "Net Payout (90% BTN)"];
    metric.append(element("span", "seller-metric-label", labels[index]));
  });
  const activeValue = element("strong", "", "0");
  const pendingValue = element("strong", "", "0");
  const salesValue = element("strong", "", "Nu. 0.00");
  const payoutValue = element("strong", "", "Nu. 0.00");
  activeMetric.append(activeValue);
  pendingMetric.append(pendingValue);
  salesMetric.append(salesValue);
  payoutMetric.append(payoutValue);
  metrics.append(activeMetric, pendingMetric, salesMetric, payoutMetric);
  workspaceContent.append(metrics);

  const grid = element("div", "seller-dashboard-grid");
  const productCard = sectionCard("Add Organic Product", currentProfile.isVerified
    ? "Create a complete listing for Bayul buyers."
    : "Your seller account is awaiting Admin verification. Product listing is disabled.", true);
  productCard.classList.add("seller-product-form-card");
  const verificationNote = productCard.querySelector("p");
  const productForm = document.createElement("form");
  productForm.className = "seller-product-form";
  productForm.innerHTML = `
    <div class="app-field"><label for="product-name">Product Name</label><input id="product-name" name="name" maxlength="120" required></div>
    <div class="app-field"><label for="product-category">Category</label><select id="product-category" name="category" required>${PRODUCT_CATEGORIES.map((item) => `<option value="${item}">${item}</option>`).join("")}</select></div>
    <div class="app-field"><label for="product-origin">Origin Dzongkhag</label><select id="product-origin" name="originDzongkhag" required>${DZONGKHAGS.map((item) => `<option value="${item}">${item}</option>`).join("")}</select></div>
    <div class="app-field"><label for="product-unit">Unit</label><select id="product-unit" name="unit" required>${["kg", "500g", "250g", "100g", "liter", "jar", "pack"].map((item) => `<option value="${item}">${item}</option>`).join("")}</select></div>
    <div class="app-field"><label for="product-retail">Retail Price (BTN)</label><input id="product-retail" name="retailPrice" type="number" min="0.01" step="0.01" required></div>
    <div class="app-field"><label for="product-wholesale">Wholesale Price (BTN) <small>Optional</small></label><input id="product-wholesale" name="wholesalePrice" type="number" min="0.01" step="0.01"></div>
    <div class="app-field"><label for="product-min-wholesale">Min Wholesale Qty</label><input id="product-min-wholesale" name="minWholesaleQty" type="number" min="1" step="1" value="1"></div>
    <div class="app-field"><label for="product-stock">Stock Qty</label><input id="product-stock" name="stock" type="number" min="0" step="1" required></div>
    <div class="app-field"><label for="product-tag">Harvest / Organic Tag</label><input id="product-tag" name="harvestTag" maxlength="80" placeholder="e.g. Wild-Harvested or Organic Farm"></div>
    <div class="app-field"><label for="product-image-url">Image URL <small>Optional</small></label><input id="product-image-url" name="imageUrl" type="url" placeholder="https://..."></div>
    <div class="app-field seller-image-field"><label for="product-image">Product Image</label><input id="product-image" name="imageFile" type="file" accept="image/*"><div id="product-image-preview" class="seller-image-preview" hidden></div></div>
    <div class="app-field seller-description-field"><label for="product-description">Description</label><textarea id="product-description" name="description" maxlength="1000"></textarea></div>
    <button class="app-button seller-submit span-all" type="submit">Add Organic Product</button>
  `;
  const originSelect = productForm.querySelector('[name="originDzongkhag"]');
  if (DZONGKHAGS.includes(originDzongkhag)) originSelect.value = originDzongkhag;
  const imageInput = productForm.querySelector('[name="imageFile"]');
  const imagePreview = productForm.querySelector("#product-image-preview");
  let compressedImageUrl = "";
  imageInput.addEventListener("change", async () => {
    const file = imageInput.files?.[0];
    if (!file) {
      compressedImageUrl = "";
      imagePreview.hidden = true;
      return;
    }
    try {
      compressedImageUrl = await compressImageFile(file);
      imagePreview.innerHTML = "";
      const img = document.createElement("img");
      img.src = compressedImageUrl;
      img.alt = "Compressed product preview";
      imagePreview.append(img);
      imagePreview.hidden = false;
    } catch (error) {
      console.error("Could not prepare the product image.", error);
      setMessage(workspaceMessage, "The selected image could not be processed.", "error");
      compressedImageUrl = "";
    }
  });
  productForm.querySelectorAll("input, select, textarea, button").forEach((control) => {
    control.disabled = !currentProfile.isVerified;
  });
  productForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!currentProfile.isVerified) return;
    const submit = productForm.querySelector("button[type='submit']");
    const values = new FormData(productForm);
    const retailPrice = Math.round(Number(values.get("retailPrice")) * 100) / 100;
    const wholesaleRaw = String(values.get("wholesalePrice")).trim();
    const wholesalePrice = wholesaleRaw ? Math.round(Number(wholesaleRaw) * 100) / 100 : null;
    const stock = Number(values.get("stock"));
    submit.disabled = true;
    try {
      const imageUrl = compressedImageUrl || String(values.get("imageUrl")).trim();
      await addDoc(collection(db, "products"), {
        sellerId: currentUser.uid,
        sellerName: businessName,
        name: String(values.get("name")).trim(),
        category: String(values.get("category")),
        originDzongkhag: String(values.get("originDzongkhag")),
        unit: String(values.get("unit")),
        retailPrice,
        wholesalePrice,
        minWholesaleQty: Number(values.get("minWholesaleQty")) || 1,
        stock,
        stockQty: stock,
        harvestTag: String(values.get("harvestTag")).trim(),
        imageUrl,
        description: String(values.get("description")).trim(),
        isAvailable: true,
        status: "active",
        price: retailPrice,
        createdAt: serverTimestamp()
      });
      productForm.reset();
      if (DZONGKHAGS.includes(originDzongkhag)) originSelect.value = originDzongkhag;
      compressedImageUrl = "";
      imagePreview.hidden = true;
      imagePreview.replaceChildren();
      setMessage(workspaceMessage, "Organic product added successfully.", "info");
    } catch (error) {
      console.error("Could not add the product.", error);
      setMessage(workspaceMessage, firebaseMessage(error), "error");
    } finally {
      submit.disabled = !currentProfile.isVerified;
    }
  });
  productCard.append(productForm);

  const productsCard = sectionCard("My Product Listings", "Availability, origin, pricing, and stock.");
  productsCard.classList.add("seller-products-card");
  const productsGrid = element("div", "seller-products-grid");
  productsCard.append(productsGrid);

  const ordersCard = sectionCard("Incoming Orders", "Advance each fulfilled order through delivery.", true);
  ordersCard.classList.add("seller-orders-card");
  const ordersList = element("div", "seller-orders-list");
  ordersCard.append(ordersList);
  grid.append(productCard, productsCard, ordersCard);
  workspaceContent.append(grid);

  const stopSellerProfile = onSnapshot(
    doc(db, "seller_profiles", currentUser.uid),
    (snapshot) => {
      if (!snapshot.exists()) return;
      const seller = snapshot.data();
      currentProfile.sellerProfile = seller;
      currentProfile.isVerified = seller.isVerified === true;
      const liveBusinessName = seller.businessName || seller.fullName || currentProfile.fullName || "Bayul Seller";
      const liveOrigin = seller.dzongkhag || seller.dzongkhagOrCity || currentProfile.dzongkhagOrCity || "Origin not set";
      headingCopy.replaceChildren(
        element("p", "app-eyebrow", "Seller / Producer"),
        element("h1", "", liveBusinessName),
        element("p", "seller-origin", `Origin: ${liveOrigin}`)
      );
      status.className = `seller-status-badge ${currentProfile.isVerified ? "is-verified" : ""}`;
      status.textContent = currentProfile.isVerified ? "Verified Producer" : "Awaiting Admin Approval";
      verificationNote.textContent = currentProfile.isVerified
        ? "Create a complete listing for Bayul buyers."
        : "Your seller account is awaiting Admin verification. Product listing is disabled.";
      productForm.querySelectorAll("input, select, textarea, button").forEach((control) => {
        control.disabled = !currentProfile.isVerified;
      });
    },
    (error) => {
      console.error("Could not monitor seller approval status.", error);
      setMessage(workspaceMessage, firebaseMessage(error), "error");
    }
  );
  subscriptions.push(stopSellerProfile);

  watch(query(collection(db, "products"), where("sellerId", "==", currentUser.uid)), (products) => {
    const activeCount = products.filter((product) => product.isAvailable === true ||
      (product.isAvailable === undefined && product.status === "active")).length;
    activeValue.textContent = String(activeCount);
    if (!products.length) {
      productsGrid.replaceChildren(element("p", "workspace-empty", "You have not added any products yet."));
      return;
    }
    products.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    productsGrid.replaceChildren();
    products.forEach((product) => {
      const available = product.isAvailable === true ||
        (product.isAvailable === undefined && product.status === "active");
      const card = element("article", "seller-product-card");
      const image = element("div", "seller-product-image");
      if (product.imageUrl) {
        const preview = document.createElement("img");
        preview.src = product.imageUrl;
        preview.alt = product.name || "Organic product";
        image.append(preview);
      } else {
        image.append(element("span", "", "No image"));
      }
      const body = element("div", "seller-product-body");
      body.append(element("span", "seller-origin-badge", product.originDzongkhag || originDzongkhag));
      body.append(element("h3", "", product.name || "Untitled product"));
      body.append(element("p", "seller-category", product.category || "Organic product"));
      const priceRow = element("div", "seller-price-row");
      priceRow.append(element("strong", "", `Retail ${money(product.retailPrice ?? product.price)}`));
      if (product.wholesalePrice != null) priceRow.append(element("span", "", `Wholesale ${money(product.wholesalePrice)}`));
      body.append(priceRow);
      body.append(element("p", "seller-stock", `${product.stockQty ?? product.stock ?? 0} ${product.unit || ""} in stock`.trim()));
      const controls = element("div", "seller-product-controls");
      const toggleLabel = element("label", "seller-toggle");
      const toggle = document.createElement("input");
      toggle.type = "checkbox";
      toggle.checked = available;
      toggleLabel.append(toggle, element("span", "", available ? "Available" : "Hidden"));
      toggle.addEventListener("change", async () => {
        toggle.disabled = true;
        try {
          await updateDoc(doc(db, "products", product.id), {
            isAvailable: toggle.checked,
            status: toggle.checked ? "active" : "hidden"
          });
          setMessage(workspaceMessage, toggle.checked ? "Product is available." : "Product is hidden.", "info");
        } catch (error) {
          console.error("Could not update product availability.", error);
          setMessage(workspaceMessage, firebaseMessage(error), "error");
          toggle.checked = available;
        } finally {
          toggle.disabled = false;
        }
      });
      const remove = element("button", "seller-delete-button", "Delete");
      remove.type = "button";
      remove.addEventListener("click", async () => {
        remove.disabled = true;
        try {
          await deleteDoc(doc(db, "products", product.id));
          setMessage(workspaceMessage, "Product deleted.", "info");
        } catch (error) {
          console.error("Could not delete the product.", error);
          setMessage(workspaceMessage, firebaseMessage(error), "error");
          remove.disabled = false;
        }
      });
      controls.append(toggleLabel, remove);
      body.append(controls);
      card.append(image, body);
      productsGrid.append(card);
    });
  });

  watch(query(collection(db, "orders"), where("sellerId", "==", currentUser.uid)), (orders) => {
    orders.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    pendingValue.textContent = String(orders.filter((order) => (order.status || "pending") === "pending").length);
    const sold = orders.reduce((sum, order) =>
      sum + Number(order.subtotal || ((order.unitPrice || 0) * (order.quantity || 0))), 0);
    salesValue.textContent = money(sold);
    const payoutFallback = sold * 0.9;
    const payout = orders.reduce((sum, order) =>
      sum + Number(order.sellerPayout != null ? order.sellerPayout : (order.subtotal || 0) * 0.9), 0);
    payoutValue.textContent = money(payout || payoutFallback);
    if (!orders.length) {
      emptyMessage(ordersList, "There are no incoming orders yet.");
      return;
    }
    ordersList.replaceChildren();
    orders.forEach((order) => {
      const card = element("article", "seller-order-card");
      const statusColumn = element("div", "seller-order-status");
      statusColumn.append(element("span", "status-label", order.status || "pending"));
      statusColumn.append(element("span", "seller-order-date", formatDate(order.createdAt)));
      const details = element("div", "seller-order-details");
      const buyerName = order.buyerName || order.buyerEmail || order.buyerId || "Buyer";
      details.append(element("h3", "", buyerName));
      const buyerDetails = [
        order.buyerEmail ? `Email: ${order.buyerEmail}` : "",
        order.buyerPhone ? `Phone: ${order.buyerPhone}` : "",
        `Delivery: ${order.deliveryLocation || order.buyerDzongkhag || order.deliveryAddress || "Not provided"}`
      ].filter(Boolean);
      details.append(element("p", "seller-buyer-details", buyerDetails.join(" · ")));
      const orderedItems = order.items && Array.isArray(order.items)
        ? order.items
        : [{ productName: order.productName, quantity: order.quantity, unitPrice: order.unitPrice }];
      const itemsText = orderedItems.map((item) =>
        `${item.productName || item.name || "Product"} × ${item.quantity || 1}${item.unit ? ` ${item.unit}` : ""}`
      ).join(" · ");
      details.append(element("p", "seller-ordered-items", itemsText));
      const total = Number(order.subtotal || ((order.unitPrice || 0) * (order.quantity || 0)));
      const payoutAmount = order.sellerPayout != null ? Number(order.sellerPayout) : total * 0.9;
      details.append(element("strong", "seller-order-payout", `Seller Payout: ${money(payoutAmount)}`));
      const actions = element("div", "seller-order-actions");
      const statusFlow = ["pending", "confirmed", "dispatched", "delivered"];
      const currentIndex = statusFlow.indexOf(order.status || "pending");
      if (currentIndex >= 0 && currentIndex < statusFlow.length - 1) {
        const nextStatus = statusFlow[currentIndex + 1];
        const action = element("button", "app-button", `Mark ${nextStatus}`);
        action.type = "button";
        action.addEventListener("click", async () => {
          action.disabled = true;
          try {
            await updateDoc(doc(db, "orders", order.id), {
              status: nextStatus,
              updatedAt: serverTimestamp()
            });
            setMessage(workspaceMessage, `Order marked ${nextStatus}.`, "info");
          } catch (error) {
            console.error("Could not advance the order.", error);
            setMessage(workspaceMessage, firebaseMessage(error), "error");
            action.disabled = false;
          }
        });
        actions.append(action);
      } else if (order.status === "delivered") {
        actions.append(element("span", "seller-delivered", "Delivered"));
      }
      card.append(statusColumn, details, actions);
      ordersList.append(card);
    });
  });
}

function renderAdminDashboard() {
  workspaceContent.replaceChildren(
    workspaceHeading("Admin Dashboard", `Welcome, ${currentProfile.fullName}. Review sellers and monitor marketplace orders.`)
  );
  const grid = element("div", "workspace-grid");
  const sellersCard = sectionCard("Seller approvals", "Approve Seller / Producer accounts before they can list products.", true);
  const sellersList = element("div", "workspace-list");
  sellersCard.append(sellersList);
  const ordersCard = sectionCard("Marketplace orders", "Order totals include the 10% platform commission and 90% seller payout.", true);
  const metrics = element("div", "metric-grid");
  const feeMetric = element("div", "metric");
  feeMetric.append(element("span", "", "Platform commission"));
  const feeValue = element("strong", "", money(0));
  feeMetric.append(feeValue);
  const payoutMetric = element("div", "metric");
  payoutMetric.append(element("span", "", "Seller payouts"));
  const payoutValue = element("strong", "", money(0));
  payoutMetric.append(payoutValue);
  const orderMetric = element("div", "metric");
  orderMetric.append(element("span", "", "Orders"));
  const orderCount = element("strong", "", "0");
  orderMetric.append(orderCount);
  metrics.append(feeMetric, payoutMetric, orderMetric);
  const ordersList = element("div", "workspace-list");
  ordersCard.append(metrics, ordersList);
  grid.append(sellersCard, ordersCard);
  workspaceContent.append(grid);

  watch(query(collection(db, "seller_profiles"), where("isVerified", "==", false)), (sellers) => {
    if (!sellers.length) {
      emptyMessage(sellersList, "There are no sellers waiting for approval.");
      return;
    }
    sellersList.replaceChildren();
    sellers.forEach((seller) => {
      const item = element("article", "workspace-item");
      const details = document.createElement("div");
      details.append(element("h3", "", seller.fullName || "Seller"));
      details.append(element("p", "", `${seller.email || ""} · ${seller.dzongkhagOrCity || ""}`));
      const meta = element("div", "item-meta");
      meta.append(element("span", "", `Joined ${formatDate(seller.createdAt)}`));
      const approve = element("button", "app-button", "Approve seller");
      approve.type = "button";
      approve.addEventListener("click", async () => {
        approve.disabled = true;
        try {
          await updateDoc(doc(db, "seller_profiles", seller.id), {
            isVerified: true,
            verifiedBy: currentUser.uid,
            verifiedAt: serverTimestamp()
          });
          setMessage(workspaceMessage, "Seller approved. They can now add products.", "info");
        } catch (error) {
          console.error("Could not approve the seller.", error);
          setMessage(workspaceMessage, firebaseMessage(error), "error");
          approve.disabled = false;
        }
      });
      meta.append(approve);
      item.append(details, meta);
      sellersList.append(item);
    });
  });

  watch(collection(db, "orders"), (orders) => {
    orders.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    feeValue.textContent = money(orders.reduce((sum, order) => sum + Number(order.platformFee || 0), 0));
    payoutValue.textContent = money(orders.reduce((sum, order) => sum + Number(order.sellerPayout || 0), 0));
    orderCount.textContent = String(orders.length);
    if (!orders.length) {
      emptyMessage(ordersList, "There are no marketplace orders yet.");
      return;
    }
    ordersList.replaceChildren(...orders.map((order) => renderOrderItem(order, {
      partyLabel: "Buyer",
      partyValue: order.buyerId,
      includeCommission: true
    })));
  });
}

async function showWorkspace(user, requestId) {
  stopSubscriptions();
  currentUser = user;
  currentProfile = null;
  authView.hidden = true;
  workspaceView.hidden = false;
  logoutButton.hidden = false;
  accountLabel.hidden = false;
  accountLabel.textContent = user.email || "";
  workspaceContent.replaceChildren();
  setMessage(workspaceMessage, "Loading your Bayul profile…", "info");

  const profileSnapshot = await getDoc(doc(db, "users", user.uid));
  if (requestId !== authRequest || currentUser?.uid !== user.uid) return;
  if (!profileSnapshot.exists()) {
    setMessage(workspaceMessage, "Your account is signed in, but its Bayul profile is missing. Contact an administrator for help.", "error");
    return;
  }

  const profile = profileSnapshot.data();
  if (profile.status !== "active" || !["buyer", "seller", "admin"].includes(profile.role)) {
    setMessage(workspaceMessage, "This account does not have an active Buyer, Seller, or Admin profile.", "error");
    return;
  }
  currentProfile = { ...profile, isVerified: false };
  if (profile.role === "seller") {
    const sellerSnapshot = await getDoc(doc(db, "seller_profiles", user.uid));
    if (requestId !== authRequest || currentUser?.uid !== user.uid) return;
    if (!sellerSnapshot.exists()) {
      setMessage(workspaceMessage, "Your seller profile is missing. Contact an administrator for help.", "error");
      return;
    }
    currentProfile.sellerProfile = sellerSnapshot.data();
    currentProfile.isVerified = currentProfile.sellerProfile.isVerified === true;
  }

  setMessage(workspaceMessage, "", "info");
  if (currentProfile.role === "buyer") {
    buyerCartButton.hidden = false;
    buyerCart = new Map();
    renderCart();
    if (cartCheckoutForm) {
      const phoneInput = cartCheckoutForm.querySelector('[name="recipientPhone"]');
      const addressInput = cartCheckoutForm.querySelector('[name="deliveryAddress"]');
      if (phoneInput) phoneInput.value = currentProfile.phone || "";
      if (addressInput) addressInput.value = currentProfile.dzongkhagOrCity || "";
    }
    renderBuyerDashboard();
    marketplaceTabs.hidden = false;
    setActiveMarketplaceTab("home");
  } else {
    buyerCartButton.hidden = true;
    marketplaceTabs.hidden = true;
    closeCart();
  }
  if (currentProfile.role === "seller") renderSellerDashboard();
  if (currentProfile.role === "admin") renderAdminDashboard();
}

function showSignedOut() {
  authRequest += 1;
  stopSubscriptions();
  currentUser = null;
  currentProfile = null;
  buyerCart = new Map();
  buyerCartButton.hidden = true;
  closeCart();
  workspaceView.hidden = true;
  authView.hidden = false;
  logoutButton.hidden = true;
  accountLabel.hidden = true;
  marketplaceTabs.hidden = true;
  workspaceContent.replaceChildren();
  setMessage(workspaceMessage, "", "info");
}

loginTab.addEventListener("click", () => setAuthMode("login"));
signupTab.addEventListener("click", () => setAuthMode("signup"));
buyerCartButton.addEventListener("click", openCart);
tabsCartButton.addEventListener("click", () => {
  setActiveMarketplaceTab("cart");
  openCart();
});
marketplaceTabs.addEventListener("click", (event) => {
  const tab = event.target.closest(".marketplace-tab");
  if (!tab || tab === tabsCartButton) return;
  setActiveMarketplaceTab(tab.dataset.tab);
  if (tab.dataset.tab === "home") {
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else if (tab.dataset.tab === "orders") {
    document.querySelector(".buyer-orders-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (tab.dataset.tab === "account") {
    document.querySelector(".app-header")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
});
cartCloseButton.addEventListener("click", closeCart);
cartOverlay.addEventListener("click", closeCart);
cartCheckoutForm.addEventListener("submit", placeBuyerCartOrder);

loginPanel.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage(authStatus, "", "info");
  const values = new FormData(loginPanel);
  setFormBusy(loginPanel, true);
  try {
    await signInWithEmailAndPassword(
      auth,
      String(values.get("email")).trim(),
      String(values.get("password"))
    );
  } catch (error) {
    console.error("Bayul sign-in failed.", error);
    setMessage(authStatus, firebaseMessage(error), "error");
  } finally {
    setFormBusy(loginPanel, false);
  }
});

signupPanel.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage(authStatus, "", "info");
  const values = new FormData(signupPanel);
  setFormBusy(signupPanel, true);
  creatingAccount = true;
  let credential = null;
  let profileSaved = false;
  const role = String(values.get("role"));
  const email = String(values.get("email")).trim().toLowerCase();
  const fullName = String(values.get("fullName")).trim();
  const phone = String(values.get("phone")).trim();
  const dzongkhagOrCity = String(values.get("dzongkhagOrCity")).trim();

  try {
    credential = await createUserWithEmailAndPassword(auth, email, String(values.get("password")));
    const batch = writeBatch(db);
    const profile = {
      role,
      fullName,
      email,
      phone,
      dzongkhagOrCity,
      status: "active",
      createdAt: serverTimestamp()
    };
    batch.set(doc(db, "users", credential.user.uid), profile);
    if (role === "seller") {
      batch.set(doc(db, "seller_profiles", credential.user.uid), {
        fullName,
        businessName: fullName,
        email,
        dzongkhagOrCity,
        isVerified: false,
        createdAt: serverTimestamp()
      });
    }
    await batch.commit();
    profileSaved = true;
    setMessage(authStatus, "Account created. Opening your Bayul workspace…", "info");
    try {
      await showWorkspace(credential.user, ++authRequest);
    } catch (workspaceError) {
      console.error("Could not load the new Bayul profile.", workspaceError);
      setMessage(workspaceMessage, firebaseMessage(workspaceError), "error");
    }
  } catch (error) {
    console.error("Bayul account creation failed.", error);
    if (credential && !profileSaved) {
      try {
        await deleteUser(credential.user);
      } catch (cleanupError) {
        console.error("Could not remove the incomplete Firebase Auth account.", cleanupError);
        setMessage(authStatus, "The account was created but its Bayul profile could not be saved or rolled back. Contact an administrator before trying again.", "error");
        creatingAccount = false;
        setFormBusy(signupPanel, false);
        return;
      }
    }
    setMessage(authStatus, firebaseMessage(error), "error");
  } finally {
    creatingAccount = false;
    setFormBusy(signupPanel, false);
  }
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Bayul sign-out failed.", error);
    setMessage(workspaceMessage, firebaseMessage(error), "error");
  } finally {
    logoutButton.disabled = false;
  }
});

onAuthStateChanged(auth, (user) => {
  if (creatingAccount) return;
  if (!user) {
    showSignedOut();
    return;
  }
  const requestId = ++authRequest;
  showWorkspace(user, requestId).catch((error) => {
    console.error("Could not load the Bayul account.", error);
    setMessage(workspaceMessage, firebaseMessage(error), "error");
  });
});
