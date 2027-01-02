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
const authOverlay = document.querySelector("#auth-overlay");
const authCloseButton = document.querySelector("#auth-close-button");
const workspaceView = document.querySelector("#workspace-view");
const workspaceContent = document.querySelector("#workspace-content");
const authStatus = document.querySelector("#auth-status");
const workspaceMessage = document.querySelector("#workspace-message");
const logoutButton = document.querySelector("#logout-button");
const buyerCartButton = document.querySelector("#buyer-cart-button");
const buyerCartCount = document.querySelector("#buyer-cart-count");
const accountButton = document.querySelector("#account-button");
const headerOrdersButton = document.querySelector("#header-orders-button");
const headerLocationSelect = document.querySelector("#header-location-select");
const headerSearchForm = document.querySelector("#header-search-form");
const headerSearchInput = document.querySelector("#header-search-input");
const cartOverlay = document.querySelector("#cart-overlay");
const cartDrawer = document.querySelector("#cart-drawer");
const cartCloseButton = document.querySelector("#cart-close-button");
const cartItems = document.querySelector("#cart-items");
const cartCheckoutForm = document.querySelector("#cart-checkout-form");
const cartTotal = document.querySelector("#cart-total");
const cartGstTotal = document.querySelector("#cart-gst-total");
const placeOrderButton = document.querySelector("#place-order-button");
const paymentMethodInputs = document.querySelectorAll('[name="paymentMethod"]');
const bhutanQrPanel = document.querySelector("#bhutan-qr-panel");
const paymentBankInput = document.querySelector("#payment-bank");
const journalNumberInput = document.querySelector("#journal-number");
const qrOrderTotal = document.querySelector("#qr-order-total");
const copyPaymentAmountButton = document.querySelector("#copy-payment-amount");
const bhutanQrImage = document.querySelector("#bhutan-qr-image");
const bhutanQrFallback = document.querySelector("#bhutan-qr-fallback");
const paymentScreenshotInput = document.getElementById("payment-screenshot");
const paymentScreenshotStatus = document.querySelector("#payment-screenshot-status");
const paymentScreenshotPreview = document.querySelector("#payment-screenshot-preview");
const productDetailsDialog = document.querySelector("#product-details-dialog");
const productDetailsContent = document.querySelector("#product-details-content");
const productDetailsClose = document.querySelector("#product-details-close");
const loginPanel = document.querySelector("#login-panel");
const signupPanel = document.querySelector("#signup-panel");
const loginTab = document.querySelector("#login-tab");
const signupTab = document.querySelector("#signup-tab");
const mobileBottomNav = document.querySelector("#mobile-bottom-nav");
const mobileCartCount = document.querySelector("#mobile-cart-count");
const mobileCategoryDialog = document.querySelector("#mobile-category-dialog");
const mobileCategoryOptions = document.querySelector("#mobile-category-options");
const mobileCategoryClose = document.querySelector("#mobile-category-close");
const mobileAccountDialog = document.querySelector("#mobile-account-dialog");
const mobileAccountContent = document.querySelector("#mobile-account-content");
const mobileAccountClose = document.querySelector("#mobile-account-close");
const mobileAccountLogout = document.querySelector("#mobile-account-logout");
const mobileTabScreen = document.querySelector("#mobile-tab-screen");
const mobileTabTitle = document.querySelector("#mobile-tab-title");
const mobileTabBack = document.querySelector("#mobile-tab-back");
const mobileCartScreen = document.querySelector("#mobile-cart-screen");
const mobileCartItems = document.querySelector("#mobile-cart-items");
const mobileCartTotal = document.querySelector("#mobile-cart-total");
const mobileCartGrandTotal = document.querySelector("#mobile-cart-grand-total");
const mobileCartGst = document.querySelector("#mobile-cart-gst");
const mobileCartCheckout = document.querySelector("#mobile-cart-checkout");
const mobileAccountScreen = document.querySelector("#mobile-account-screen");
const mobileAccountScreenContent = document.querySelector("#mobile-account-screen-content");
const mobileAccountOrders = document.querySelector("#mobile-account-orders");
const mobileAccountOrdersList = document.querySelector("#mobile-account-orders-list");
const mobileAccountScreenLogout = document.querySelector("#mobile-account-screen-logout");
const mobileCategoryScreen = document.querySelector("#mobile-category-screen");
const mobileCategorySearch = document.querySelector("#mobile-category-search");
const mobileCategoryGrid = document.querySelector("#mobile-category-grid");
const checkoutScreen = document.querySelector("#checkout-screen");
const checkoutStep1 = document.querySelector("#checkout-step-1");
const checkoutStep2 = document.querySelector("#checkout-step-2");
const checkoutStep3 = document.querySelector("#checkout-step-3");
const checkoutStepLabel = document.querySelector("#checkout-step-label");
const checkoutProgress = document.querySelector("#checkout-progress");
const checkoutOrderTotal = document.querySelector("#checkout-order-total");
const checkoutItemsCount = document.querySelector("#checkout-items-count");
const checkoutContinue = document.querySelector("#checkout-continue");
const checkoutTransferTotal = document.querySelector("#checkout-transfer-total");
const checkoutNextDetails = document.querySelector("#checkout-next-details");
const checkoutPlaceOrder = document.querySelector("#checkout-place-order");
const checkoutBank = document.querySelector("#checkout-bank");
const checkoutJournal = document.querySelector("#checkout-journal");
const checkoutScreenshot = document.querySelector("#checkout-screenshot");
const checkoutScreenshotPreview = document.querySelector("#checkout-screenshot-preview");
const checkoutScreenshotStatus = document.querySelector("#checkout-screenshot-status");
const orderConfirmationDialog = document.querySelector("#order-confirmation-dialog");
const orderConfirmationId = document.querySelector("#order-confirmation-id");

let currentUser = null;
let currentProfile = null;
let authRequest = 0;
let creatingAccount = false;
const subscriptions = [];
let buyerCart = new Map();
let pendingAuthAction = null;
let paymentScreenshotUrl = "";
let checkoutScreenshotUrl = "";
let checkoutAmount = 0;

function setMessage(element, message, kind) {
  element.textContent = message;
  element.dataset.kind = kind || "info";
  element.hidden = !message;
}

function addProductToCart(product, requestedQuantity, orderNow = false) {
  const stock = Number(product.stockQty ?? product.stock ?? 0);
  const requested = Math.max(1, Math.min(stock, Number(requestedQuantity) || 1));
  if (!currentUser) {
    openAuthModal({
      type: orderNow ? "order" : "add",
      product,
      quantity: requested
    });
    return;
  }
  const existing = buyerCart.get(product.id);
  const nextQuantity = Math.min(stock, (existing?.quantity || 0) + requested);
  buyerCart.set(product.id, { product, quantity: nextQuantity });
  renderCart();
  openCart();
  if (orderNow) {
    requestAnimationFrame(() => cartCheckoutForm.querySelector('[name="recipientPhone"]')?.focus());
  }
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

function openProductDetails(product, seller) {
  const stock = Number(product.stockQty ?? product.stock ?? 0);
  const priceBtn = Number(product.priceBtn ?? product.retailPrice ?? product.price ?? 0);
  const mrpBtn = Number(product.mrpBtn ?? priceBtn);
  const wholesalePrice = product.wholesalePrice != null ? Number(product.wholesalePrice) : null;
  const minQty = Number(product.minWholesaleQty ?? product.minOrderQty ?? 1);
  const layout = element("div", "buyer-product-details__layout");
  const imageWrap = element("div", "buyer-product-details__image");
  if (product.imageUrl) {
    const image = document.createElement("img");
    image.src = product.imageUrl;
    image.alt = product.name || "Organic product";
    imageWrap.append(image);
  } else {
    imageWrap.append(element("span", "", "Bayul organic"));
  }
  const copy = element("div", "buyer-product-details__copy");
  copy.append(element("div", "buyer-product-badges"));
  const badges = copy.firstElementChild;
  badges.append(element("span", "buyer-origin-badge", product.originDzongkhag || "Bhutan"));
  badges.append(element("span", "buyer-tag-badge", product.harvestTag || "Organic"));
  const detailsTitle = element("h2", "", product.name || "Untitled product");
  detailsTitle.id = "product-details-title";
  copy.append(detailsTitle);
  copy.append(element("p", "buyer-product-details__seller",
    `Seller: ${seller.businessName || seller.fullName || product.sellerName || "Bayul Producer"}`));
  const price = element("div", "buyer-product-details__price");
  price.append(element("strong", "", money(priceBtn)));
  if (mrpBtn > priceBtn) price.append(element("span", "", `MRP ${money(mrpBtn)}`));
  if (wholesalePrice != null) {
    price.append(element("span", "", `Wholesale ${money(wholesalePrice)} · minimum order ${minQty}`));
  }
  copy.append(price);
  copy.append(element("p", "buyer-product-details__description",
    product.description || "A carefully selected organic product from Bhutan."));
  const meta = element("div", "buyer-product-details__meta");
  meta.append(element("span", "", `Category: ${product.category || "Other"}`));
  meta.append(element("span", "", `Origin: ${product.originDzongkhag || "Bhutan"}`));
  meta.append(element("span", "", `Unit: ${product.unit || "item"}`));
  meta.append(element("span", "", `Available: ${stock}`));
  copy.append(meta);
  const actions = element("div", "buyer-product-details__actions");
  const quantityLabel = element("label", "buyer-quantity");
  quantityLabel.append(element("span", "", "Quantity"));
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
    addProductToCart(product, quantity.value);
    productDetailsDialog.close();
  });
  const order = element("button", "app-button", "Order Now");
  order.type = "button";
  order.disabled = stock < 1;
  order.addEventListener("click", () => {
    addProductToCart(product, quantity.value, true);
    productDetailsDialog.close();
  });
  actions.append(quantityLabel, add, order);
  copy.append(actions);
  layout.append(imageWrap, copy);
  productDetailsContent.replaceChildren(layout);
  productDetailsDialog.showModal();
}

function setMobileTab(tab) {
  mobileBottomNav.querySelectorAll("[data-mobile-tab]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.mobileTab === tab);
  });
  const isHome = tab === "home";
  document.body.classList.toggle("mobile-tab-active", !isHome);
  mobileTabScreen.hidden = isHome;
  document.querySelector(".app-header").hidden = !isHome;
  document.querySelector(".app-main").hidden = !isHome;
  mobileCartScreen.hidden = tab !== "cart";
  mobileAccountScreen.hidden = tab !== "account";
  mobileCategoryScreen.hidden = tab !== "category";
  const cartCount = [...buyerCart.values()].reduce((sum, item) => sum + item.quantity, 0);
  mobileTabTitle.textContent = tab === "cart" ? `My Cart (${cartCount} items)` : tab === "account" ? "Account" : tab === "category" ? "Browse Categories" : "Home";
  if (tab === "account") renderMobileAccount();
  if (tab === "category") renderMobileCategories();
}

function openMobileCategory() {
  mobileCategoryOptions.replaceChildren();
  document.querySelectorAll(".header-category-links [data-category]").forEach((categoryButton) => {
    const button = element("button", categoryButton.classList.contains("is-active") ? "is-active" : "", categoryButton.textContent);
    button.type = "button";
    button.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("bayul-category-change", {
        detail: { category: categoryButton.dataset.category }
      }));
      document.querySelectorAll(".header-category-links [data-category]").forEach((item) => {
        item.classList.toggle("is-active", item === categoryButton);
      });
      mobileCategoryDialog.close();
    });
    mobileCategoryOptions.append(button);
  });
  mobileCategoryDialog.showModal();
}

function openMobileAccount() {
  if (!currentUser) {
    openAuthModal({ type: "account" });
    return;
  }
  const details = element("div", "mobile-account-details");
  details.append(
    element("p", "", `Name: ${currentProfile?.fullName || currentUser.email || "Bayul account"}`),
    element("p", "", `Email: ${currentProfile?.email || currentUser.email || ""}`),
    element("p", "", `Account type: ${currentProfile?.role || "buyer"}`),
    element("p", "", `Location: ${currentProfile?.dzongkhagOrCity || "Not provided"}`)
  );
  mobileAccountContent.replaceChildren(details);
  mobileAccountDialog.showModal();
}

function renderMobileAccount() {
  if (!currentUser) {
    openAuthModal({ type: "account" });
    setMobileTab("home");
    return;
  }
  const profile = element("div", "mobile-account-profile");
  const fullName = currentProfile?.fullName || currentUser.email || "Bayul";
  const initials = fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase();
  const avatar = element("div", "mobile-account-avatar", initials || "B");
  const copy = element("div");
  copy.append(
    element("strong", "", currentProfile?.fullName || currentUser.email || "Bayul account"),
    element("span", "", currentProfile?.email || currentUser.email || ""),
    element("span", "", currentProfile?.phone || "Phone not provided"),
    element("small", "", "Verified Buyer")
  );
  profile.append(avatar, copy);
  const stats = element("div", "mobile-account-stats");
  stats.append(element("div", "", "0"), element("div", "", "0"), element("div", "", "0"));
  stats.children[0].append(element("span", "", "Active Orders"));
  stats.children[1].append(element("span", "", "Past Orders"));
  stats.children[2].append(element("span", "", "Saved Items"));
  const menu = element("div", "mobile-account-menu");
  const ordersButton = element("button", "", "My Orders & Purchase History");
  ordersButton.type = "button";
  ordersButton.addEventListener("click", () => {
    mobileAccountOrders.hidden = !mobileAccountOrders.hidden;
  });
  const addressButton = element("button", "", "Delivery Addresses");
  addressButton.type = "button";
  addressButton.addEventListener("click", async () => {
    const dzongkhag = window.prompt("Default Dzongkhag", currentProfile?.dzongkhagOrCity || "");
    if (dzongkhag === null) return;
    const address = window.prompt("Default delivery address", currentProfile?.deliveryAddress || "");
    if (address === null) return;
    currentProfile.dzongkhagOrCity = dzongkhag.trim();
    currentProfile.deliveryAddress = address.trim();
    await updateDoc(doc(db, "users", currentUser.uid), {
      dzongkhagOrCity: dzongkhag.trim(),
      deliveryAddress: address.trim()
    });
    renderMobileAccount();
  });
  const paymentButton = element("button", "", "Saved Payment Methods / Banking");
  paymentButton.type = "button";
  paymentButton.addEventListener("click", () => setMobileTab("cart"));
  const sellerButton = element("button", "", "Become a Seller / Producer");
  sellerButton.type = "button";
  sellerButton.addEventListener("click", () => window.location.assign("./seller.html"));
  const helpButton = element("button", "", "Help & Support");
  helpButton.type = "button";
  helpButton.addEventListener("click", () => window.location.href = "mailto:hello@bayul.bt");
  menu.append(ordersButton, addressButton, paymentButton, sellerButton, helpButton);
  mobileAccountScreenContent.replaceChildren(profile, stats, menu);
  const activeStat = stats.children[0];
  const pastStat = stats.children[1];
  const savedStat = stats.children[2];
  watch(query(collection(db, "orders"), where("buyerId", "==", currentUser.uid)), (orders) => {
    activeStat.firstChild.textContent = String(orders.filter((order) => !["delivered", "cancelled"].includes(order.status || "pending")).length);
    pastStat.firstChild.textContent = String(orders.filter((order) => ["delivered", "cancelled"].includes(order.status || "pending")).length);
  });
  watch(query(collection(db, "saved_items"), where("buyerId", "==", currentUser.uid)), (items) => {
    savedStat.firstChild.textContent = String(items.length);
  });
}

function renderMobileCategories(search = "") {
  const categories = [...PRODUCT_CATEGORIES, "All"];
  const term = search.trim().toLowerCase();
  mobileCategoryGrid.replaceChildren();
  const counts = new Map();
  watch(collection(db, "products"), (products) => {
    counts.clear();
    products.filter((product) => product.isAvailable !== false).forEach((product) => {
      const category = product.category || "Other";
      counts.set(category, (counts.get(category) || 0) + 1);
    });
    mobileCategoryGrid.querySelectorAll(".mobile-category-card").forEach((card) => {
      const category = card.dataset.category;
      const count = category === "All" ? products.filter((product) => product.isAvailable !== false).length : counts.get(category) || 0;
      card.querySelector("small").textContent = `${count} products`;
    });
  });
  categories.filter((category) => category.toLowerCase().includes(term)).forEach((category) => {
    const button = element("button", "mobile-category-card");
    button.type = "button";
    button.dataset.category = category;
    button.append(element("span", "", category === "All" ? "All" : category.charAt(0)));
    button.append(element("strong", "", category === "All" ? "All Organic Products" : category));
    button.append(element("small", "", "Loading products..."));
    button.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("bayul-category-change", { detail: { category } }));
      document.querySelectorAll(".header-category-links [data-category]").forEach((item) => {
        item.classList.toggle("is-active", item.dataset.category === category);
      });
      setMobileTab("home");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    mobileCategoryGrid.append(button);
  });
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

function openAuthModal(action) {
  pendingAuthAction = action || { type: "cart" };
  setAuthMode("login");
  authOverlay.hidden = false;
  authView.hidden = false;
  requestAnimationFrame(() => document.querySelector("#login-email")?.focus());
}

function closeAuthModal(clearPendingAction = true) {
  authOverlay.hidden = true;
  authView.hidden = true;
  if (clearPendingAction) pendingAuthAction = null;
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
  "Organic Honey",
  "Cordyceps & Herbs",
  "Red Rice & Grains",
  "Spices & Tea",
  "Dairy & Cheese",
  "Dried Fruits & Nuts",
  "Natural Oils"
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
  const resultLabel = element("div", "buyer-result-label");
  const resultText = element("span");
  const clearButton = element("button", "", "Clear");
  clearButton.type = "button";
  resultLabel.append(resultText, clearButton);
  const productsGrid = element("div", "buyer-product-grid");
  workspaceContent.replaceChildren(resultLabel, productsGrid);

  let catalogProducts = [];
  let selectedCategory = "All";
  let selectedOrigin = "All";
  let searchTerm = "";
  const sellerProfiles = new Map();
  function updateResultLabel() {
    const query = searchTerm.trim();
    const parts = [];
    if (query) parts.push(`Showing results for "${query}" (including related items)`);
    else if (selectedCategory !== "All") parts.push(`Showing "${selectedCategory}" products`);
    else parts.push("Showing all products");
    if (selectedOrigin !== "All") parts.push(`in ${selectedOrigin}`);
    resultText.textContent = parts.join(" ");
    clearButton.hidden = !query && selectedCategory === "All" && selectedOrigin === "All";
  }
  async function renderCatalog() {
    const category = selectedCategory;
    const search = searchTerm.trim().toLowerCase();
    const words = search.split(/\s+/).filter(Boolean);
    const filtered = catalogProducts.map((product) => {
      if (category !== "All" && product.category !== category) return false;
      if (selectedOrigin !== "All" && product.originDzongkhag !== selectedOrigin) return false;
      if (!search) return { product, rank: 0 };
      const name = String(product.name || "").toLowerCase();
      const seller = sellerProfiles.get(product.sellerId) || {};
      const related = [
        product.category,
        product.originDzongkhag,
        product.harvestTag,
        product.sellerName,
        product.producerName,
        seller.businessName,
        seller.fullName,
        product.description
      ].filter(Boolean).join(" ").toLowerCase();
      const nameMatch = words.every((word) => name.includes(word));
      const relatedMatch = words.every((word) => related.includes(word));
      if (!nameMatch && !relatedMatch) return null;
      const rank = name === search ? 0 : nameMatch ? 1 : 2;
      return { product, rank };
    }).filter(Boolean).sort((a, b) => a.rank - b.rank);

    if (!filtered.length) {
      productsGrid.replaceChildren(element("p", "workspace-empty", "No products match your filters."));
      updateResultLabel();
      return;
    }
    productsGrid.replaceChildren();
    filtered.forEach(({ product }) => {
      const stock = Number(product.stockQty ?? product.stock ?? 0);
      const priceBtn = Number(product.priceBtn ?? product.retailPrice ?? product.price ?? 0);
      const mrpBtn = Number(product.mrpBtn ?? priceBtn);
      const wholesalePrice = product.wholesalePrice != null ? Number(product.wholesalePrice) : null;
      const minQty = Number(product.minWholesaleQty ?? product.minOrderQty ?? 1);
      const seller = sellerProfiles.get(product.sellerId) || {
        businessName: product.sellerName || "Bayul Producer"
      };
      const card = element("article", "buyer-product-card");
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `View details for ${product.name || "product"}`);
      card.addEventListener("click", () => openProductDetails(product, seller));
      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openProductDetails(product, seller);
        }
      });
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
      const producer = product.producerName || product.sellerName || "Bayul Official";
      body.append(element("p", "buyer-seller-name", `Producer: ${producer}`));
      const prices = element("div", "buyer-price-block");
      prices.append(element("strong", "", money(priceBtn)));
      if (mrpBtn > priceBtn) {
        const mrp = element("span", "", `MRP ${money(mrpBtn)}`);
        mrp.dataset.mrp = "true";
        prices.append(mrp);
      }
      if (wholesalePrice != null) {
        prices.append(element("span", "", `Wholesale ${money(wholesalePrice)} · min order ${minQty}`));
      }
      body.append(prices);
      body.append(element("p", "buyer-stock", `${stock} ${product.unit || "items"} available`));
      const actions = element("div", "buyer-card-actions");
      actions.addEventListener("click", (event) => event.stopPropagation());
      actions.addEventListener("keydown", (event) => event.stopPropagation());
      const add = element("button", "app-button", "Add to Cart");
      add.type = "button";
      add.disabled = stock < 1;
      add.addEventListener("click", () => {
        addProductToCart(product, 1);
      });
      actions.append(add);
      body.append(actions);
      card.append(image, body);
      productsGrid.append(card);
    });
    updateResultLabel();
  }

  clearButton.addEventListener("click", () => {
    searchTerm = "";
    selectedCategory = "All";
    selectedOrigin = "All";
    headerSearchInput.value = "";
    headerLocationSelect.value = "All";
    document.querySelectorAll(".header-category-links [data-category]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.category === "All");
    });
    renderCatalog();
  });

  window.addEventListener("bayul-category-change", (event) => {
    selectedCategory = event.detail.category;
    renderCatalog();
  });
  window.addEventListener("bayul-search-change", (event) => {
    searchTerm = event.detail.search;
    renderCatalog();
  });
  window.addEventListener("bayul-origin-change", (event) => {
    selectedOrigin = event.detail.origin;
    renderCatalog();
  });

  watch(collection(db, "products"), async (products) => {
    try {
      catalogProducts = products.filter((product) => product.isAvailable !== false);
      const sellerIds = [...new Set(catalogProducts.map((product) => product.sellerId).filter(Boolean))];
      await Promise.all(sellerIds.map(async (sellerId) => {
        if (sellerProfiles.has(sellerId)) return;
        try {
          const snapshot = await getDoc(doc(db, "seller_profiles", sellerId));
          sellerProfiles.set(sellerId, snapshot.exists() ? snapshot.data() : null);
        } catch (error) {
          console.error("Could not load the seller profile.", error);
          sellerProfiles.set(sellerId, null);
        }
      }));
      await renderCatalog();
    } catch (error) {
      console.error("Could not load Bayul products.", error);
      setMessage(workspaceMessage, firebaseMessage(error), "error");
      productsGrid.replaceChildren(element("p", "workspace-empty", "Products could not be loaded. Please try again."));
    }
  });

}

function effectiveUnitPrice(product, quantity) {
  const retail = Number(product.priceBtn ?? product.retailPrice ?? product.price ?? 0);
  const bulkMinQty = Number(product.bulkMinQty ?? 0);
  const bulkUnitPrice = product.bulkEnabled === true && quantity >= bulkMinQty
    ? Number(product.bulkUnitPriceBtn ?? 0)
    : null;
  if (bulkUnitPrice != null && bulkUnitPrice > 0) return bulkUnitPrice;
  const wholesale = product.wholesalePrice != null ? Number(product.wholesalePrice) : null;
  const minQty = Number(product.minWholesaleQty ?? product.minOrderQty ?? 1);
  if (wholesale != null && quantity >= minQty) return wholesale;
  return retail;
}

function updateBuyerCartCount() {
  const count = [...buyerCart.values()].reduce((sum, item) => sum + item.quantity, 0);
  buyerCartCount.textContent = String(count);
  mobileCartCount.textContent = String(count);
}

function openCart() {
  if (!currentUser) {
    openAuthModal({ type: "cart" });
    return;
  }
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
    const empty = element("div", "buyer-cart-empty");
    empty.append(element("p", "", "Your cart is empty."));
    const browse = element("button", "app-button", "Browse Products");
    browse.type = "button";
    browse.addEventListener("click", () => {
      setMobileTab("home");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    empty.append(browse);
    mobileCartItems.replaceChildren(empty);
  } else {
    cartItems.replaceChildren();
    mobileCartItems.replaceChildren();
  }
  let cartSubtotal = 0;
  let cartGstAmount = 0;
  let cartPayableTotal = 0;
  buyerCart.forEach((item, productId) => {
    const { product, quantity } = item;
    const unitPrice = effectiveUnitPrice(product, quantity);
    const lineTotal = Math.round(unitPrice * quantity * 100) / 100;
    cartSubtotal += lineTotal;
    const gstRate = Math.max(0, Number(product.gstRate) || 0);
    const taxIncludedInPrice = product.taxIncludedInPrice !== false;
    const itemGstAmount = Math.round(lineTotal * (taxIncludedInPrice
      ? gstRate / (100 + gstRate)
      : gstRate / 100) * 100) / 100;
    cartGstAmount += itemGstAmount;
    cartPayableTotal += taxIncludedInPrice ? lineTotal : lineTotal + itemGstAmount;
    if (!buyerCart.size) return;
    const createRow = () => {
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
    const priceBtn = Number(product.priceBtn ?? product.retailPrice ?? product.price ?? 0);
    const mrpBtn = Number(product.mrpBtn ?? priceBtn);
    const bulkApplied = product.bulkEnabled === true && quantity >= Number(product.bulkMinQty ?? 0);
    const priceCopy = element("p", "", `${money(unitPrice)} each${bulkApplied ? "" : unitPrice !== priceBtn ? " · Wholesale" : ""}`);
    if (bulkApplied) {
      priceCopy.append(element("br"), element("span", "bayul-bulk-badge", "Bulk Rate Applied"));
    }
    if (unitPrice !== priceBtn) priceCopy.append(element("br"), element("span", "", `priceBtn ${money(priceBtn)} each`));
    if (mrpBtn > priceBtn) priceCopy.append(element("br"), element("span", "", `MRP ${money(mrpBtn)}`));
    copy.append(priceCopy);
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
      return row;
    };
    cartItems.append(createRow());
    const mobileRow = element("article", "bayul-cart-item");
    const thumb = element("div");
    if (product.imageUrl) {
      const image = document.createElement("img");
      image.src = product.imageUrl;
      image.alt = product.name || "Product";
      thumb.append(image);
    } else thumb.append(element("span", "", "Bayul"));
    const copy = element("div", "bayul-cart-item-copy");
    copy.append(element("strong", "", product.name || "Product"), element("span", "", `${money(unitPrice)} each`), element("span", "", `Line total ${money(lineTotal)}`));
    if (bulkApplied) copy.append(element("span", "bayul-bulk-badge", "Bulk Rate Applied"));
    const stepper = element("div", "bayul-cart-stepper");
    const minus = element("button", "", "−"); minus.type = "button";
    const qtyText = element("b", "", String(quantity));
    const plus = element("button", "", "+"); plus.type = "button";
    const stock = Number(product.stockQty ?? product.stock ?? 1);
    minus.addEventListener("click", () => { const next = Math.max(1, quantity - 1); buyerCart.set(productId, { product, quantity: next }); renderCart(); });
    plus.addEventListener("click", () => { const next = Math.min(stock, quantity + 1); buyerCart.set(productId, { product, quantity: next }); renderCart(); });
    const remove = element("button", "bayul-cart-remove", "×"); remove.type = "button"; remove.addEventListener("click", () => { buyerCart.delete(productId); renderCart(); });
    stepper.append(minus, qtyText, plus, remove);
    copy.append(stepper);
    mobileRow.append(thumb, copy, element("strong", "", money(lineTotal)));
    mobileCartItems.append(mobileRow);
  });
  cartSubtotal = Math.round(cartSubtotal * 100) / 100;
  cartGstAmount = Math.round(cartGstAmount * 100) / 100;
  cartPayableTotal = Math.round(cartPayableTotal * 100) / 100;
  cartTotal.textContent = money(cartPayableTotal);
  cartGstTotal.textContent = money(cartGstAmount);
  mobileCartTotal.textContent = money(cartSubtotal);
  mobileCartGst.textContent = money(cartGstAmount);
  mobileCartGrandTotal.textContent = money(cartPayableTotal);
  mobileCartCheckout.disabled = buyerCart.size === 0;
  mobileCartCheckout.textContent = `Proceed to Checkout (${money(cartPayableTotal)})`;
  checkoutAmount = cartPayableTotal;
  checkoutOrderTotal.textContent = money(cartPayableTotal);
  checkoutItemsCount.textContent = String([...buyerCart.values()].reduce((sum, item) => sum + item.quantity, 0));
  checkoutContinue.textContent = `Continue to Payment • ${money(cartPayableTotal)}`;
  checkoutTransferTotal.textContent = money(cartPayableTotal);
  checkoutPlaceOrder.textContent = `Place Order & Pay ${money(cartPayableTotal)}`;
  const deliveryName = document.querySelector("#cart-delivery-name");
  const deliveryLocation = document.querySelector("#cart-delivery-location");
  if (deliveryName) deliveryName.textContent = currentProfile?.fullName || currentUser?.email || "Bayul Buyer";
  if (deliveryLocation) deliveryLocation.textContent = `${currentProfile?.dzongkhagOrCity || "Dzongkhag"} · ${currentProfile?.phone || "Phone"}`;
  const checkoutBulkBadge = document.querySelector("#checkout-bulk-badge");
  if (checkoutBulkBadge) {
    checkoutBulkBadge.hidden = ![...buyerCart.values()].some(({ product, quantity }) =>
      product.bulkEnabled === true && quantity >= Number(product.bulkMinQty ?? 0));
  }
  qrOrderTotal.textContent = money(cartPayableTotal);
  qrOrderTotal.dataset.amount = cartPayableTotal.toFixed(2);
  placeOrderButton.disabled = buyerCart.size === 0;
}

function syncPaymentMethod() {
  const selected = document.querySelector('[name="paymentMethod"]:checked');
  const isQr = selected?.value === "bhutan_qr";
  bhutanQrPanel.hidden = !isQr;
  bhutanQrPanel.setAttribute("aria-hidden", String(!isQr));
  paymentBankInput.disabled = !isQr;
  journalNumberInput.disabled = !isQr;
  paymentScreenshotInput.disabled = !isQr;
  paymentBankInput.required = isQr;
  journalNumberInput.required = isQr;
}

function configureCheckoutPaymentMethods() {
    const entries = [...buyerCart.values()].map((item) => item.product);
    const producerIds = new Set(entries.map((product) =>
      product.producerName || product.sellerName || product.sellerId || ""));
    const methods = entries.map((product) => product.paymentMethod || "bhutan_qr_cod");
    const supportsQr = methods.map((method) => method === "bhutan_qr" || method === "bhutan_qr_cod");
    const supportsCod = methods.map((method) => method === "cod" || method === "bhutan_qr_cod");
    const commonQr = supportsQr.every(Boolean);
    const commonCod = supportsCod.every(Boolean);
    const qrRadio = document.querySelector('[name="checkoutPayment"][value="bhutan_qr"]');
    const codRadio = document.querySelector('[name="checkoutPayment"][value="cod"]');
    const qrCard = qrRadio?.closest(".bayul-payment-card");
    const codCard = codRadio?.closest(".bayul-payment-card");
    const allowQr = commonQr || (!commonQr && !commonCod);
    const allowCod = commonCod;
    qrRadio.disabled = !allowQr;
    codRadio.disabled = !allowCod;
    qrCard?.classList.toggle("is-disabled", !allowQr);
    codCard?.classList.toggle("is-disabled", !allowCod);
    if (allowQr && (!qrRadio.checked && !codRadio.checked)) qrRadio.checked = true;
    if (!allowQr) codRadio.checked = true;
    if (!allowCod) qrRadio.checked = true;
    const defaultQr = "./assets/bayul-bhutan-qr.png";
    const first = entries[0];
    const qrUrl = producerIds.size > 1 ? defaultQr : (first?.paymentQrUrl || defaultQr);
    const qrImage = document.querySelector("#checkout-qr-image");
    const qrFallback = document.querySelector("#checkout-qr-fallback");
    const saveQr = document.querySelector("#checkout-save-qr");
    qrImage.hidden = false;
    qrFallback.hidden = true;
    qrImage.src = qrUrl;
    saveQr.href = qrUrl;
    saveQr.download = "bayul-bhutan-qr.png";
}

function showCheckoutStep(step) {
  checkoutStep1.hidden = step !== 1;
  checkoutStep2.hidden = step !== 2;
  checkoutStep3.hidden = step !== 3;
  checkoutStepLabel.textContent = `Step ${step} of 3`;
  checkoutProgress.textContent = step === 1 ? "● ○ ○" : step === 2 ? "● ● ○" : "● ● ●";
  if (step === 3) {
    document.querySelector("#checkout-summary-strip").textContent = `Total: ${money(checkoutAmount)} • Verified via Bhutan QR`;
  }
}

async function placeCheckoutOrder(method) {
  if (!currentUser || !buyerCart.size) return;
  const dzongkhag = currentProfile?.dzongkhagOrCity || "";
  const address = currentProfile?.deliveryAddress || "";
  const phone = currentProfile?.phone || "";
  if (!dzongkhag || !address || !phone) {
    setMessage(workspaceMessage, "Add your phone, Dzongkhag, and delivery address in the Cart delivery editor.", "error");
    return;
  }
  const bank = method === "bhutan_qr" ? checkoutBank.value.trim() : null;
  const journal = method === "bhutan_qr" ? checkoutJournal.value.trim() : null;
  if (checkoutScreenshot.validity.customError && !checkoutScreenshot.reportValidity()) return;
  if (method === "bhutan_qr" && (!bank || !journal)) {
    setMessage(workspaceMessage, "Select the bank app and enter your Journal / Reference Number.", "error");
    return;
  }
  checkoutPlaceOrder.disabled = true;
  try {
    const orderId = await runTransaction(db, async (transaction) => {
      const orderRef = doc(collection(db, "orders"));
      const orderItems = [];
      let subtotal = 0;
      let gstAmount = 0;
      let excludedGst = 0;
      let orderHasBulk = false;
      for (const item of buyerCart.values()) {
        const productRef = doc(db, "products", item.product.id);
        const snapshot = await transaction.get(productRef);
        if (!snapshot.exists()) throw new Error(`${item.product.name || "A product"} is no longer available.`);
        const fresh = snapshot.data();
        const stock = Number(fresh.stockQty ?? fresh.stock ?? 0);
        if (fresh.isAvailable !== true || stock < item.quantity) throw new Error(`${fresh.name || "A product"} does not have enough stock.`);
        const unitPrice = effectiveUnitPrice(fresh, item.quantity);
        const bulkApplied = fresh.bulkEnabled === true && item.quantity >= Number(fresh.bulkMinQty ?? 0);
        if (bulkApplied) orderHasBulk = true;
        const lineTotal = Math.round(unitPrice * item.quantity * 100) / 100;
        const priceBtn = Number(fresh.priceBtn ?? fresh.retailPrice ?? fresh.price ?? unitPrice);
        const mrpBtn = Number(fresh.mrpBtn ?? priceBtn);
        const gstRate = Math.max(0, Number(fresh.gstRate) || 0);
        const taxIncluded = fresh.taxIncludedInPrice !== false;
        const itemGst = Math.round(lineTotal * (taxIncluded ? gstRate / (100 + gstRate) : gstRate / 100) * 100) / 100;
        subtotal += lineTotal;
        gstAmount += itemGst;
        if (!taxIncluded) excludedGst += itemGst;
        transaction.update(productRef, { stock: stock - item.quantity, stockQty: stock - item.quantity, lastOrderId: orderRef.id });
        orderItems.push({
          productId: item.product.id,
          productName: fresh.name || item.product.name || "Product",
          mrpBtn,
          priceBtn,
          qty: item.quantity,
          unitPrice,
          unitPriceBtn: unitPrice,
          bulkMinQty: fresh.bulkEnabled === true ? Number(fresh.bulkMinQty ?? 0) : null,
          subtotal: lineTotal,
          sellerId: fresh.sellerId || item.product.sellerId || ""
        });
      }
      subtotal = Math.round(subtotal * 100) / 100;
      gstAmount = Math.round(gstAmount * 100) / 100;
      const total = Math.round((subtotal + excludedGst) * 100) / 100;
      const platformFee = Math.round(subtotal * 0.10 * 100) / 100;
      transaction.set(orderRef, {
        buyerId: currentUser.uid,
        buyerName: currentProfile?.fullName || currentUser.email || "",
        buyerPhone: phone,
        deliveryDzongkhag: dzongkhag,
        deliveryAddress: address,
        items: orderItems,
        orderType: orderHasBulk ? "bulk" : "retail",
        subtotalBtn: subtotal,
        deliveryFeeBtn: 0,
        gstAmountBtn: gstAmount,
        totalBtn: total,
        paymentMethod: method,
        paymentStatus: method === "bhutan_qr" ? "pending_verification" : "unpaid",
        paymentBank: bank,
        journalNumber: journal,
        commissionRate: 0.10,
        platformFeeBtn: platformFee,
        sellerPayoutBtn: Math.round((subtotal - platformFee) * 100) / 100,
        status: "pending",
        createdAt: serverTimestamp()
      });
      return orderRef.id;
    });
    buyerCart = new Map();
    renderCart();
    closeCart();
    checkoutScreen.hidden = true;
    setMobileTab("home");
    orderConfirmationId.textContent = `Order ID: ${orderId}`;
    document.querySelector("#order-confirmation-dialog p strong").textContent = method === "cod" ? "COD Unpaid" : "Awaiting Payment Verification";
    orderConfirmationDialog.showModal();
  } catch (error) {
    console.error("Could not place checkout order.", error);
    setMessage(workspaceMessage, firebaseMessage(error), "error");
  } finally {
    checkoutPlaceOrder.disabled = false;
  }
}

function showQrImageFallback() {
  bhutanQrImage.hidden = true;
  bhutanQrFallback.hidden = false;
}

function showQrImage() {
  bhutanQrImage.hidden = false;
  bhutanQrFallback.hidden = true;
}

async function placeBuyerCartOrder(event) {
  event.preventDefault();
  if (!currentUser) {
    openAuthModal({ type: "place-order" });
    return;
  }
  if (!buyerCart.size) return;
  const values = new FormData(cartCheckoutForm);
  const recipientPhone = String(values.get("recipientPhone")).trim();
  const deliveryDzongkhag = String(values.get("deliveryDzongkhag")).trim();
  const deliveryAddress = String(values.get("deliveryAddress")).trim();
  const fulfillmentMethod = String(values.get("fulfillmentMethod"));
  const paymentMethod = String(values.get("paymentMethod") || "bhutan_qr");
  const paymentBank = paymentMethod === "bhutan_qr" ? String(values.get("paymentBank")).trim() : null;
  const journalNumber = paymentMethod === "bhutan_qr" ? String(values.get("journalNumber")).trim() : null;
  if (!recipientPhone || !deliveryDzongkhag || !deliveryAddress) {
    setMessage(workspaceMessage, "Enter the recipient phone, Dzongkhag, and delivery address.", "error");
    return;
  }
  if (paymentMethod === "bhutan_qr" && (!paymentBank || !journalNumber)) {
    setMessage(workspaceMessage, "Select the bank app and enter the Journal / Transaction Reference No.", "error");
    return;
  }
  placeOrderButton.disabled = true;
  try {
    const orderIds = await runTransaction(db, async (transaction) => {
      const groups = new Map();
      const createdOrderIds = [];
      buyerCart.forEach((item) => {
        if (!groups.has(item.product.sellerId)) groups.set(item.product.sellerId, []);
        groups.get(item.product.sellerId).push(item);
      });

      for (const [sellerId, items] of groups) {
        const orderRef = doc(collection(db, "orders"));
        let subtotal = 0;
        let orderHasBulk = false;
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
          const bulkApplied = fresh.bulkEnabled === true && item.quantity >= Number(fresh.bulkMinQty ?? 0);
          if (bulkApplied) orderHasBulk = true;
          const lineTotal = Math.round(unitPrice * item.quantity * 100) / 100;
          const priceBtn = Number(fresh.priceBtn ?? fresh.retailPrice ?? fresh.price ?? unitPrice);
          const mrpBtn = Number(fresh.mrpBtn ?? priceBtn);
          const gstRate = Math.max(0, Number(fresh.gstRate) || 0);
          const taxIncludedInPrice = fresh.taxIncludedInPrice !== false;
          const gstAmountBtn = Math.round(lineTotal * (taxIncludedInPrice
            ? gstRate / (100 + gstRate)
            : gstRate / 100) * 100) / 100;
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
            unitPriceBtn: unitPrice,
            bulkMinQty: fresh.bulkEnabled === true ? Number(fresh.bulkMinQty ?? 0) : null,
            subtotal: lineTotal,
            mrpBtn,
            priceBtn,
            gstRate,
            taxIncludedInPrice,
            gstAmountBtn
          });
        }
        subtotal = Math.round(subtotal * 100) / 100;
        const orderMrpBtn = Math.round(orderItems.reduce((sum, item) =>
          sum + item.mrpBtn * item.quantity, 0) * 100) / 100;
        const orderGstAmountBtn = Math.round(orderItems.reduce((sum, item) =>
          sum + item.gstAmountBtn, 0) * 100) / 100;
        const payableTotalBtn = Math.round((subtotal + orderItems.reduce((sum, item) =>
          sum + (item.taxIncludedInPrice ? 0 : item.gstAmountBtn), 0)) * 100) / 100;
        const orderGstRate = subtotal > 0
          ? Math.round(orderItems.reduce((sum, item) =>
            sum + item.gstRate * item.subtotal, 0) / subtotal * 100) / 100
          : 0;
        transaction.set(orderRef, {
          buyerId: currentUser.uid,
          buyerName: currentProfile.fullName || "",
          buyerEmail: currentProfile.email || currentUser.email || "",
          buyerPhone: recipientPhone,
          deliveryLocation: `${deliveryAddress}, ${deliveryDzongkhag}`,
          buyerDzongkhag: deliveryDzongkhag,
          deliveryAddress,
          fulfillmentMethod,
          sellerId,
          items: orderItems,
          orderType: orderHasBulk ? "bulk" : "retail",
          quantity: orderItems.reduce((sum, item) => sum + item.quantity, 0),
          subtotal,
          payableTotalBtn,
          mrpBtn: orderMrpBtn,
          priceBtn: subtotal,
          gstRate: orderGstRate,
          gstAmountBtn: orderGstAmountBtn,
          paymentMethod,
          paymentStatus: paymentMethod === "bhutan_qr" ? "pending_verification" : "unpaid",
          paymentBank,
          journalNumber,
          commissionRate: 0.10,
          platformFeeBtn: Math.round(subtotal * 0.10 * 100) / 100,
          sellerPayoutBtn: Math.round(subtotal * 0.90 * 100) / 100,
          platformFee: Math.round(subtotal * 0.1 * 100) / 100,
          sellerPayout: Math.round(subtotal * 0.9 * 100) / 100,
          status: "pending",
          createdAt: serverTimestamp()
        });
        createdOrderIds.push(orderRef.id);
      }
      return createdOrderIds;
    });
    buyerCart = new Map();
    renderCart();
    closeCart();
    const paymentLabel = paymentMethod === "bhutan_qr" ? "Awaiting Payment Verification" : "COD Unpaid";
    setMessage(workspaceMessage, `Order placed. Order ID: ${orderIds.join(", ")} · Status: ${paymentLabel}`, "info");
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
  head.append(element("span", "status-label", status === "pending" ? "Pending" :
    status === "confirmed" ? "Confirmed" :
      status === "dispatched" ? "Dispatched" :
        status === "delivered" ? "Delivered" : "Cancelled"));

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

  const details = element("div", "buyer-order-details");
  details.textContent = `Fulfillment: ${order.fulfillmentMethod || "Seller-Arranged Delivery"} · Delivery: ${order.deliveryLocation || "Not provided"}`;

  const paymentRow = element("div", "buyer-order-payment-row");
  const paymentStatus = order.paymentStatus || (order.paymentMethod === "cod" ? "unpaid" : "pending_verification");
  const paymentStatusLabel = paymentStatus === "verified" ? "Verified" :
    paymentStatus === "unpaid" ? "COD Unpaid" : "Pending Verification";
  paymentRow.append(element("span", "payment-status-label", paymentStatusLabel));
  paymentRow.append(element("span", "buyer-order-journal", `Journal Number: ${order.journalNumber || "Not required"}`));
  details.append(paymentRow);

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
  heading.append(headingCopy);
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
  const productCard = sectionCard("Add Organic Product", "Create a complete listing for Bayul buyers.", true);
  productCard.classList.add("seller-product-form-card");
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
    control.disabled = false;
  });
  productForm.addEventListener("submit", async (event) => {
    event.preventDefault();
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
      submit.disabled = false;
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
    workspaceHeading("Admin Dashboard", `Welcome, ${currentProfile.fullName}. Monitor marketplace orders.`)
  );
  const grid = element("div", "workspace-grid");
  const productsCard = sectionCard("Products", "Add products and manage the live marketplace inventory.", true);
  productsCard.classList.add("admin-products-card");
  const productLayout = element("div", "admin-products-layout");
  const formPanel = element("section", "admin-product-form-panel");
  formPanel.append(element("h3", "", "Add New Organic Product"));
  formPanel.append(element("p", "", "Publish directly to the Bayul marketplace."));
  const productForm = document.createElement("form");
  productForm.className = "admin-product-form";
  productForm.innerHTML = `
    <div class="app-field"><label for="admin-product-name">Product Name</label><input id="admin-product-name" name="name" maxlength="120" required></div>
    <div class="app-field"><label for="admin-product-category">Category</label><select id="admin-product-category" name="category" required>${PRODUCT_CATEGORIES.map((item) => `<option value="${item}">${item}</option>`).join("")}</select></div>
    <div class="app-field"><label for="admin-product-origin">Origin Dzongkhag</label><select id="admin-product-origin" name="originDzongkhag" required>${DZONGKHAGS.map((item) => `<option value="${item}">${item}</option>`).join("")}</select></div>
    <div class="app-field"><label for="admin-product-seller">Seller / Producer</label><select id="admin-product-seller" name="sellerId" required></select></div>
    <div class="app-field"><label for="admin-product-unit">Unit</label><select id="admin-product-unit" name="unit" required>${["kg", "500g", "250g", "100g", "liter", "jar", "pack"].map((item) => `<option value="${item}">${item}</option>`).join("")}</select></div>
    <div class="app-field"><label for="admin-product-retail">Price (BTN)</label><input id="admin-product-retail" name="retailPrice" type="number" min="0.01" step="0.01" required></div>
    <div class="app-field"><label for="admin-product-wholesale">Wholesale Price <small>Optional</small></label><input id="admin-product-wholesale" name="wholesalePrice" type="number" min="0.01" step="0.01"></div>
    <div class="app-field"><label for="admin-product-min-order">Min Order Qty</label><input id="admin-product-min-order" name="minWholesaleQty" type="number" min="1" step="1" value="1"></div>
    <div class="app-field"><label for="admin-product-stock">Stock Quantity</label><input id="admin-product-stock" name="stock" type="number" min="0" step="1" required></div>
    <div class="app-field"><label for="admin-product-tag">Harvest / Organic Tag</label><input id="admin-product-tag" name="harvestTag" maxlength="80" placeholder="e.g. Wild-Harvested"></div>
    <div class="app-field admin-product-image-field"><label for="admin-product-image-url">Image URL <small>Optional</small></label><input id="admin-product-image-url" name="imageUrl" type="url" placeholder="https://..."></div>
    <div class="app-field admin-product-image-field"><label for="admin-product-image">Product Image</label><input id="admin-product-image" name="imageFile" type="file" accept="image/*"><div id="admin-product-image-preview" class="admin-product-image-preview" hidden></div></div>
    <div class="app-field admin-product-description"><label for="admin-product-description">Description</label><textarea id="admin-product-description" name="description" maxlength="1000"></textarea></div>
    <div class="admin-product-form-actions span-all">
      <button class="app-button" type="submit">Publish Product to Marketplace</button>
      <button id="admin-product-cancel-edit" class="app-button app-button--quiet" type="button" hidden>Cancel Edit</button>
    </div>
  `;
  formPanel.append(productForm);

  const inventoryPanel = element("section", "admin-inventory-panel");
  const inventoryHead = element("div", "admin-inventory-head");
  inventoryHead.append(element("h3", "", "All Products Inventory"));
  const activeCount = element("span", "admin-active-count", "0 active listings");
  inventoryHead.append(activeCount);
  const inventorySearch = element("input", "admin-inventory-search");
  inventorySearch.type = "search";
  inventorySearch.placeholder = "Search products...";
  inventorySearch.setAttribute("aria-label", "Search products");
  const tableWrap = element("div", "admin-inventory-table-wrap");
  const table = document.createElement("table");
  table.className = "admin-inventory-table";
  table.innerHTML = `
    <thead><tr><th>Product</th><th>Origin</th><th>Seller</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody></tbody>
  `;
  tableWrap.append(table);
  inventoryPanel.append(inventoryHead, inventorySearch, tableWrap);
  productLayout.append(formPanel, inventoryPanel);
  productsCard.append(productLayout);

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
  grid.append(productsCard, ordersCard);
  workspaceContent.append(grid);

  const sellerSelect = productForm.querySelector('[name="sellerId"]');
  const imageInput = productForm.querySelector('[name="imageFile"]');
  const imagePreview = productForm.querySelector("#admin-product-image-preview");
  const cancelEditButton = productForm.querySelector("#admin-product-cancel-edit");
  const submitButton = productForm.querySelector("button[type='submit']");
  let compressedImageUrl = "";
  let editingProductId = null;
  let existingImageUrl = "";
  let editingProductAvailable = true;
  let allProducts = [];
  let sellerProfiles = [];

  function setSellerOptions(profiles = []) {
    sellerProfiles = profiles;
    const currentValue = sellerSelect.value || currentUser.uid;
    const options = [{
      id: currentUser.uid,
      name: currentProfile.fullName || "Bayul Admin"
    }, ...profiles.map((profile) => ({
      id: profile.id,
      name: profile.businessName || profile.fullName || "Bayul Seller"
    }))];
    sellerSelect.replaceChildren();
    options.forEach((seller) => {
      const option = document.createElement("option");
      option.value = seller.id;
      option.textContent = seller.name;
      option.dataset.name = seller.name;
      sellerSelect.append(option);
    });
    sellerSelect.value = options.some((seller) => seller.id === currentValue) ? currentValue : currentUser.uid;
  }

  function resetProductForm() {
    editingProductId = null;
    existingImageUrl = "";
    editingProductAvailable = true;
    compressedImageUrl = "";
    productForm.reset();
    setSellerOptions(sellerProfiles);
    submitButton.textContent = "Publish Product to Marketplace";
    cancelEditButton.hidden = true;
    imagePreview.hidden = true;
    imagePreview.replaceChildren();
  }

  function populateEditForm(product) {
    editingProductId = product.id;
    existingImageUrl = product.imageUrl || "";
    editingProductAvailable = product.isAvailable !== false && product.status !== "hidden";
    productForm.elements.name.value = product.name || "";
    productForm.elements.category.value = product.category || PRODUCT_CATEGORIES[0];
    productForm.elements.originDzongkhag.value = product.originDzongkhag || DZONGKHAGS[0];
    const sellerId = product.sellerId || currentUser.uid;
    const sellerOptionExists = [...sellerSelect.options].some((option) => option.value === sellerId);
    if (!sellerOptionExists) {
      const option = document.createElement("option");
      option.value = sellerId;
      option.textContent = product.sellerName || "Bayul Producer";
      option.dataset.name = product.sellerName || "Bayul Producer";
      sellerSelect.append(option);
    }
    productForm.elements.sellerId.value = sellerId;
    productForm.elements.unit.value = product.unit || "kg";
    productForm.elements.retailPrice.value = product.retailPrice ?? product.price ?? "";
    productForm.elements.wholesalePrice.value = product.wholesalePrice ?? "";
    productForm.elements.minWholesaleQty.value = product.minWholesaleQty ?? product.minOrderQty ?? 1;
    productForm.elements.stock.value = product.stockQty ?? product.stock ?? 0;
    productForm.elements.harvestTag.value = product.harvestTag || "";
    productForm.elements.imageUrl.value = product.imageUrl || "";
    productForm.elements.description.value = product.description || "";
    submitButton.textContent = "Update Product";
    cancelEditButton.hidden = false;
    if (product.imageUrl) {
      const preview = document.createElement("img");
      preview.src = product.imageUrl;
      preview.alt = product.name || "Product preview";
      imagePreview.replaceChildren(preview);
      imagePreview.hidden = false;
    }
    formPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  imageInput.addEventListener("change", async () => {
    const file = imageInput.files?.[0];
    if (!file) {
      compressedImageUrl = "";
      imagePreview.hidden = true;
      return;
    }
    try {
      compressedImageUrl = await compressImageFile(file);
      const preview = document.createElement("img");
      preview.src = compressedImageUrl;
      preview.alt = "Product preview";
      imagePreview.replaceChildren(preview);
      imagePreview.hidden = false;
    } catch (error) {
      console.error("Could not prepare the product image.", error);
      setMessage(workspaceMessage, "The selected image could not be processed.", "error");
      compressedImageUrl = "";
    }
  });

  cancelEditButton.addEventListener("click", resetProductForm);
  productForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = new FormData(productForm);
    const retailPrice = Math.round(Number(values.get("retailPrice")) * 100) / 100;
    const wholesaleRaw = String(values.get("wholesalePrice")).trim();
    const wholesalePrice = wholesaleRaw ? Math.round(Number(wholesaleRaw) * 100) / 100 : null;
    const stock = Number(values.get("stock"));
    const sellerId = String(values.get("sellerId"));
    const sellerName = sellerSelect.selectedOptions[0]?.dataset.name || "Bayul Producer";
    const productData = {
      sellerId,
      sellerName,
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
      imageUrl: compressedImageUrl || String(values.get("imageUrl")).trim() || existingImageUrl,
      description: String(values.get("description")).trim(),
      isAvailable: editingProductId ? editingProductAvailable : true,
      status: editingProductId && !editingProductAvailable ? "hidden" : "active",
      price: retailPrice,
      updatedAt: serverTimestamp()
    };
    setFormBusy(productForm, true);
    try {
      if (editingProductId) {
        await updateDoc(doc(db, "products", editingProductId), productData);
        setMessage(workspaceMessage, "Product updated.", "info");
      } else {
        await addDoc(collection(db, "products"), {
          ...productData,
          createdAt: serverTimestamp()
        });
        setMessage(workspaceMessage, "Product published to the marketplace.", "info");
      }
      resetProductForm();
    } catch (error) {
      console.error("Could not save the admin product.", error);
      setMessage(workspaceMessage, firebaseMessage(error), "error");
    } finally {
      setFormBusy(productForm, false);
    }
  });

  const tableBody = table.querySelector("tbody");
  function renderInventory() {
    const search = inventorySearch.value.trim().toLowerCase();
    const filtered = allProducts.filter((product) => {
      if (!search) return true;
      return `${product.name || ""} ${product.category || ""} ${product.originDzongkhag || ""} ${product.sellerName || ""}`.toLowerCase().includes(search);
    });
    activeCount.textContent = `${allProducts.filter((product) =>
      product.isAvailable !== false && product.status !== "hidden").length} active listings`;
    tableBody.replaceChildren();
    if (!filtered.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 7;
      cell.className = "admin-inventory-empty";
      cell.textContent = allProducts.length ? "No products match your search." : "No products have been added yet.";
      row.append(cell);
      tableBody.append(row);
      return;
    }
    filtered.forEach((product) => {
      const available = product.isAvailable !== false && product.status !== "hidden";
      const row = document.createElement("tr");
      const productCell = document.createElement("td");
      productCell.className = "admin-inventory-product";
      const thumb = element("div", "admin-inventory-thumb");
      if (product.imageUrl) {
        const image = document.createElement("img");
        image.src = product.imageUrl;
        image.alt = product.name || "Product";
        thumb.append(image);
      } else {
        thumb.append(element("span", "", "Bayul"));
      }
      const productCopy = element("div");
      productCopy.append(element("strong", "", product.name || "Untitled product"));
      productCopy.append(element("small", "", product.category || "Organic product"));
      productCell.append(thumb, productCopy);
      const originCell = document.createElement("td");
      originCell.textContent = product.originDzongkhag || "Bhutan";
      const sellerCell = document.createElement("td");
      sellerCell.textContent = product.sellerName || "Bayul Producer";
      const priceCell = document.createElement("td");
      priceCell.textContent = money(product.retailPrice ?? product.price);
      const stockCell = document.createElement("td");
      stockCell.textContent = `${product.stockQty ?? product.stock ?? 0} ${product.unit || ""}`.trim();
      const statusCell = document.createElement("td");
      const toggle = document.createElement("input");
      toggle.type = "checkbox";
      toggle.checked = available;
      toggle.className = "admin-inventory-toggle";
      toggle.setAttribute("aria-label", `${available ? "Hide" : "Show"} ${product.name || "product"}`);
      toggle.addEventListener("change", async () => {
        toggle.disabled = true;
        try {
          await updateDoc(doc(db, "products", product.id), {
            isAvailable: toggle.checked,
            status: toggle.checked ? "active" : "hidden",
            updatedAt: serverTimestamp()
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
      statusCell.append(toggle, element("span", "admin-inventory-status", available ? "Active" : "Hidden"));
      const actionsCell = document.createElement("td");
      actionsCell.className = "admin-inventory-actions";
      const edit = element("button", "admin-inventory-action", "Edit");
      edit.type = "button";
      edit.addEventListener("click", () => populateEditForm(product));
      const remove = element("button", "admin-inventory-action admin-inventory-delete", "Delete");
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
      actionsCell.append(edit, remove);
      row.append(productCell, originCell, sellerCell, priceCell, stockCell, statusCell, actionsCell);
      tableBody.append(row);
    });
  }

  inventorySearch.addEventListener("input", renderInventory);
  setSellerOptions();
  watch(collection(db, "seller_profiles"), (profiles) => setSellerOptions(profiles));
  watch(collection(db, "products"), (products) => {
    allProducts = products.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    renderInventory();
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
  closeAuthModal(false);
  workspaceView.hidden = false;
  logoutButton.hidden = false;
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
  accountButton.querySelector("small").textContent = "Signed in";
  accountButton.querySelector("strong").textContent = profile.fullName || user.email || "Account";
  if (profile.role === "seller") {
    const sellerSnapshot = await getDoc(doc(db, "seller_profiles", user.uid));
    if (requestId !== authRequest || currentUser?.uid !== user.uid) return;
    if (!sellerSnapshot.exists()) {
      setMessage(workspaceMessage, "Your seller profile is missing. Contact an administrator for help.", "error");
      return;
    }
    currentProfile.sellerProfile = sellerSnapshot.data();
    currentProfile.isVerified = true;
  }

  setMessage(workspaceMessage, "", "info");
  if (currentProfile.role === "buyer") {
    buyerCartButton.hidden = false;
    buyerCart = new Map();
    renderCart();
    if (cartCheckoutForm) {
      const phoneInput = cartCheckoutForm.querySelector('[name="recipientPhone"]');
      const dzongkhagInput = cartCheckoutForm.querySelector('[name="deliveryDzongkhag"]');
      const addressInput = cartCheckoutForm.querySelector('[name="deliveryAddress"]');
      if (phoneInput) phoneInput.value = currentProfile.phone || "";
      if (dzongkhagInput) dzongkhagInput.value = currentProfile.dzongkhagOrCity || "";
      if (addressInput) addressInput.value = "";
    }
    renderBuyerDashboard();
    watch(query(collection(db, "orders"), where("buyerId", "==", user.uid)), (orders) => {
      orders.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      mobileAccountOrdersList.replaceChildren();
      if (!orders.length) {
        mobileAccountOrdersList.append(element("p", "workspace-empty", "You have no purchase history yet."));
        return;
      }
      orders.forEach((order) => renderBuyerOrder(order, mobileAccountOrdersList));
    });
  } else {
    closeCart();
  }
  if (currentProfile.role === "seller") renderSellerDashboard();
  if (currentProfile.role === "admin") renderAdminDashboard();
  resumePendingAuthAction();
}

function resumePendingAuthAction() {
  const action = pendingAuthAction;
  pendingAuthAction = null;
  if (!action) return;
  if (action.type === "add" || action.type === "order") {
    addProductToCart(action.product, action.quantity, action.type === "order");
  } else if (action.type === "orders") {
    document.querySelector(".buyer-orders-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (action.type === "account") {
    document.querySelector(".app-header")?.scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (action.type === "place-order") {
    openCart();
    requestAnimationFrame(() => placeOrderButton.focus());
  } else {
    openCart();
  }
}

function showSignedOut() {
  authRequest += 1;
  stopSubscriptions();
  currentUser = null;
  currentProfile = null;
  buyerCart = new Map();
  closeCart();
  workspaceView.hidden = false;
  closeAuthModal();
  logoutButton.hidden = true;
  accountButton.querySelector("small").textContent = "Hello, sign in";
  accountButton.querySelector("strong").textContent = "Account";
  workspaceContent.replaceChildren();
  setMessage(workspaceMessage, "", "info");
  renderBuyerDashboard();
}

loginTab.addEventListener("click", () => setAuthMode("login"));
signupTab.addEventListener("click", () => setAuthMode("signup"));
authCloseButton.addEventListener("click", () => closeAuthModal());
buyerCartButton.addEventListener("click", openCart);
accountButton.addEventListener("click", () => {
  if (!currentUser) openAuthModal({ type: "account" });
});
headerOrdersButton.addEventListener("click", () => {
  if (!currentUser) openAuthModal({ type: "orders" });
  else document.querySelector(".buyer-orders-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
});
headerLocationSelect.addEventListener("change", () => {
  window.dispatchEvent(new CustomEvent("bayul-origin-change", { detail: { origin: headerLocationSelect.value } }));
});
headerSearchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  window.dispatchEvent(new CustomEvent("bayul-search-change", { detail: { search: headerSearchInput.value } }));
  document.querySelector(".buyer-product-grid")?.scrollIntoView({ behavior: "smooth", block: "start" });
});
let searchDebounceTimer;
headerSearchInput.addEventListener("input", () => {
  window.clearTimeout(searchDebounceTimer);
  searchDebounceTimer = window.setTimeout(() => {
    window.dispatchEvent(new CustomEvent("bayul-search-change", { detail: { search: headerSearchInput.value } }));
  }, 300);
});
document.querySelectorAll(".header-category-links [data-category]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".header-category-links [data-category]").forEach((item) => item.classList.toggle("is-active", item === button));
    window.dispatchEvent(new CustomEvent("bayul-category-change", { detail: { category: button.dataset.category } }));
  });
});

mobileBottomNav.addEventListener("click", (event) => {
  const button = event.target.closest("[data-mobile-tab]");
  if (!button) return;
  const tab = button.dataset.mobileTab;
  setMobileTab(tab);
  if (tab === "home") {
    document.querySelector(".buyer-result-label button")?.click();
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else if (tab === "cart") {
    if (!currentUser) openAuthModal({ type: "cart" });
    else renderCart();
  } else if (tab === "account") {
    if (currentUser) renderMobileAccount();
  } else if (tab === "category") {
    renderMobileCategories();
  }
});
mobileTabBack.addEventListener("click", () => setMobileTab("home"));
mobileTabBack.addEventListener("click", () => {
  if (!checkoutScreen.hidden) {
    checkoutScreen.hidden = true;
    setMobileTab("cart");
  }
});
mobileCartCheckout.addEventListener("click", () => {
  if (!buyerCart.size) return;
  setMobileTab("home");
  document.body.classList.add("mobile-tab-active");
  mobileTabScreen.hidden = false;
  document.querySelector(".app-header").hidden = true;
  document.querySelector(".app-main").hidden = true;
  mobileCartScreen.hidden = true;
  mobileAccountScreen.hidden = true;
  mobileCategoryScreen.hidden = true;
  checkoutScreen.hidden = false;
  mobileTabTitle.textContent = "Secure Checkout";
  mobileTabBack.setAttribute("aria-label", "Back to Cart");
  configureCheckoutPaymentMethods();
  showCheckoutStep(1);
});
document.querySelector("#cart-delivery-edit").addEventListener("click", () => {
  const editor = document.querySelector("#cart-delivery-editor");
  editor.hidden = !editor.hidden;
  document.querySelector("#cart-delivery-dzongkhag").value = currentProfile?.dzongkhagOrCity || "";
  document.querySelector("#cart-delivery-address").value = currentProfile?.deliveryAddress || "";
  document.querySelector("#cart-delivery-phone").value = currentProfile?.phone || "";
});
document.querySelector("#cart-delivery-save").addEventListener("click", async () => {
  const dzongkhag = document.querySelector("#cart-delivery-dzongkhag").value.trim();
  const address = document.querySelector("#cart-delivery-address").value.trim();
  const phone = document.querySelector("#cart-delivery-phone").value.trim();
  if (!dzongkhag || !address || !phone) {
    setMessage(workspaceMessage, "Enter the Dzongkhag, delivery address, and phone.", "error");
    return;
  }
  currentProfile.dzongkhagOrCity = dzongkhag;
  currentProfile.deliveryAddress = address;
  currentProfile.phone = phone;
  await updateDoc(doc(db, "users", currentUser.uid), {
    dzongkhagOrCity: dzongkhag,
    deliveryAddress: address,
    phone
  });
  document.querySelector("#cart-delivery-editor").hidden = true;
  renderCart();
});
checkoutContinue.addEventListener("click", () => {
  const method = document.querySelector('[name="checkoutPayment"]:checked')?.value || "bhutan_qr";
  if (method === "cod") placeCheckoutOrder("cod");
  else showCheckoutStep(2);
});
checkoutNextDetails.addEventListener("click", () => showCheckoutStep(3));
checkoutPlaceOrder.addEventListener("click", () => placeCheckoutOrder("bhutan_qr"));
document.querySelector("#checkout-copy-amount").addEventListener("click", async () => {
  await navigator.clipboard.writeText(checkoutAmount.toFixed(2));
  document.querySelector("#checkout-copy-amount").textContent = "Copied";
});
document.querySelector("#checkout-qr-image").addEventListener("error", () => {
  document.querySelector("#checkout-qr-image").hidden = true;
  document.querySelector("#checkout-qr-fallback").hidden = false;
});
checkoutScreenshot.addEventListener("change", () => {
  const file = checkoutScreenshot.files?.[0];
  if (checkoutScreenshotUrl) URL.revokeObjectURL(checkoutScreenshotUrl);
  checkoutScreenshotUrl = "";
  checkoutScreenshotPreview.hidden = true;
  checkoutScreenshotStatus.textContent = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    checkoutScreenshot.setCustomValidity("Please select an image file.");
    checkoutScreenshotStatus.textContent = "Please select an image file.";
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    checkoutScreenshot.setCustomValidity("The screenshot must be under 2MB.");
    checkoutScreenshotStatus.textContent = "The screenshot must be under 2MB.";
    return;
  }
  checkoutScreenshot.setCustomValidity("");
  checkoutScreenshotUrl = URL.createObjectURL(file);
  checkoutScreenshotPreview.src = checkoutScreenshotUrl;
  checkoutScreenshotPreview.hidden = false;
  checkoutScreenshotStatus.textContent = `${file.name} · ${(file.size / 1024).toFixed(1)} KB`;
});
document.querySelector("#order-confirmation-close").addEventListener("click", () => orderConfirmationDialog.close());
mobileCategorySearch.addEventListener("input", () => renderMobileCategories(mobileCategorySearch.value));
mobileAccountScreenLogout.addEventListener("click", () => {
  setMobileTab("home");
  logoutButton.click();
});
mobileCategoryClose.addEventListener("click", () => mobileCategoryDialog.close());
mobileAccountClose.addEventListener("click", () => mobileAccountDialog.close());
mobileAccountLogout.addEventListener("click", () => {
  mobileAccountDialog.close();
  logoutButton.click();
});
cartCloseButton.addEventListener("click", closeCart);
cartOverlay.addEventListener("click", closeCart);
productDetailsClose.addEventListener("click", () => productDetailsDialog.close());
productDetailsDialog.addEventListener("click", (event) => {
  if (event.target === productDetailsDialog) productDetailsDialog.close();
});
cartCheckoutForm.addEventListener("submit", placeBuyerCartOrder);
paymentMethodInputs.forEach((input) => input.addEventListener("change", syncPaymentMethod));
copyPaymentAmountButton.addEventListener("click", async () => {
  const amount = qrOrderTotal.dataset.amount || "0.00";
  try {
    await navigator.clipboard.writeText(amount);
    copyPaymentAmountButton.textContent = "Copied";
    window.setTimeout(() => {
      copyPaymentAmountButton.textContent = "Copy Amount";
    }, 1200);
  } catch (error) {
    console.error("Could not copy the payment amount.", error);
    setMessage(workspaceMessage, "Could not copy the amount. Select the amount shown and copy it manually.", "error");
  }
});
bhutanQrImage.addEventListener("load", showQrImage);
bhutanQrImage.addEventListener("error", showQrImageFallback);
paymentScreenshotInput.addEventListener("change", () => {
  const file = paymentScreenshotInput.files?.[0];
  if (paymentScreenshotUrl) URL.revokeObjectURL(paymentScreenshotUrl);
  paymentScreenshotUrl = "";
  paymentScreenshotPreview.hidden = true;
  if (!file) {
    paymentScreenshotInput.setCustomValidity("");
    paymentScreenshotStatus.textContent = "";
    return;
  }
  if (!file.type.startsWith("image/")) {
    paymentScreenshotInput.setCustomValidity("Please select an image file.");
    paymentScreenshotStatus.dataset.kind = "error";
    paymentScreenshotStatus.textContent = "Please select an image file.";
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    paymentScreenshotInput.setCustomValidity("The payment screenshot must be under 2MB.");
    paymentScreenshotStatus.dataset.kind = "error";
    paymentScreenshotStatus.textContent = "The payment screenshot must be under 2MB.";
    return;
  }
  paymentScreenshotInput.setCustomValidity("");
  paymentScreenshotStatus.dataset.kind = "info";
  paymentScreenshotStatus.textContent = "Screenshot ready.";
  paymentScreenshotUrl = URL.createObjectURL(file);
  paymentScreenshotPreview.src = paymentScreenshotUrl;
  paymentScreenshotPreview.hidden = false;
});
syncPaymentMethod();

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

showSignedOut();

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
