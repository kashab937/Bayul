import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { auth, db } from "./firebase-config.js";

const ui = {
  authView: document.querySelector("#auth-view"),
  authStatus: document.querySelector("#auth-status"),
  loginForm: document.querySelector("#admin-login-form"),
  adminPanel: document.querySelector("#admin-panel"),
  adminStatus: document.querySelector("#admin-status"),
  adminAccount: document.querySelector("#admin-account"),
  logoutButton: document.querySelector("#logout-button"),
  tabs: [...document.querySelectorAll(".admin-tab")],
  panels: [...document.querySelectorAll("[role='tabpanel']")],
  kpiGmv: document.querySelector("#kpi-gmv"),
  kpiCommission: document.querySelector("#kpi-commission"),
  kpiSellers: document.querySelector("#kpi-sellers"),
  kpiProducts: document.querySelector("#kpi-products"),
  recentOrders: document.querySelector("#recent-orders"),
  recentSellers: document.querySelector("#recent-sellers"),
  productForm: document.querySelector("#product-form"),
  categorySelect: document.querySelector("#product-category"),
  otherCategoryField: document.querySelector("#other-category-field"),
  otherCategoryInput: document.querySelector("#other-category-name"),
  sellerSelect: document.querySelector("#seller-select"),
  sellerName: document.querySelector("#seller-name"),
  productPhoto: document.querySelector("#product-photo"),
  productImageUrl: document.querySelector("#product-image-url"),
  imagePreviewWrap: document.querySelector("#product-image-preview"),
  imagePreview: document.querySelector("#product-preview-image"),
  imageCropper: document.querySelector("#product-image-cropper"),
  cropperCanvas: document.querySelector("#image-cropper-canvas"),
  cropperZoom: document.querySelector("#image-cropper-zoom"),
  cropperClose: document.querySelector("#image-cropper-close"),
  cropperCancel: document.querySelector("#image-cropper-cancel"),
  cropperApply: document.querySelector("#image-cropper-apply"),
  productList: document.querySelector("#product-list"),
  inventorySearch: document.querySelector("#admin-inventory-search"),
  activeCount: document.querySelector("#admin-active-count"),
  productFormTitle: document.querySelector("#admin-product-form-title"),
  saveProductButton: document.querySelector("#save-product-button"),
  cancelProductEdit: document.querySelector("#cancel-product-edit"),
  priceHelperLanded: document.querySelector("#price-helper-landed"),
  priceHelperLogistics: document.querySelector("#price-helper-logistics"),
  priceHelperSuggestion: document.querySelector("#price-helper-suggestion"),
  priceHelperUse: document.querySelector("#price-helper-use"),
  sellerList: document.querySelector("#seller-list"),
  orderList: document.querySelector("#order-list")
};

let currentUser = null;
let authRequest = 0;
let accessDeniedMessage = "";
let compressedPhoto = "";
let allOrders = [];
let allProducts = [];
let sellerProfiles = [];
let editingProductId = null;
let editingProductAvailable = true;
const cropState = {
  image: null,
  zoom: 1,
  x: 0,
  y: 0,
  dragging: false,
  pointerX: 0,
  pointerY: 0,
  previousPhoto: ""
};
const subscriptions = [];

function setMessage(element, message, kind) {
  element.textContent = message;
  element.dataset.kind = kind || "info";
  element.hidden = !message;
}

function setBusy(form, busy) {
  form.querySelectorAll("button, input, select, textarea").forEach((control) => {
    control.disabled = busy;
  });
}

function firebaseMessage(error) {
  const messages = {
    "auth/invalid-email": "Enter a valid email address.",
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/too-many-requests": "Too many attempts. Wait a little and try again.",
    "auth/network-request-failed": "Network connection failed. Check your connection and try again.",
    "permission-denied": "Firebase denied this action. Check your admin account and Firestore rules."
  };
  return messages[error.code] || `Bayul could not complete that request. ${error.message || "Please try again."}`;
}

function showAuth(message, kind) {
  stopAdminData();
  currentUser = null;
  ui.authView.hidden = false;
  ui.adminPanel.hidden = true;
  setMessage(ui.authStatus, message || "", kind);
}

function showAdmin(user) {
  currentUser = user;
  ui.authView.hidden = true;
  ui.adminPanel.hidden = false;
  ui.adminAccount.textContent = user.email || "";
  setMessage(ui.adminStatus, "", "info");
  startAdminData();
}

function stopAdminData() {
  subscriptions.splice(0).forEach((unsubscribe) => unsubscribe());
}

function handleSnapshotError(error) {
  console.error("Could not load admin data.", error);
  setMessage(ui.adminStatus, firebaseMessage(error), "error");
}

function addSubscription(unsubscribe) {
  subscriptions.push(unsubscribe);
}

function startAdminData() {
  stopAdminData();
  addSubscription(onSnapshot(
    query(collection(db, "orders"), orderBy("createdAt", "desc")),
    (snapshot) => {
      allOrders = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      renderOverview();
      renderOrders();
    },
    handleSnapshotError
  ));
  addSubscription(onSnapshot(
    collection(db, "products"),
    (snapshot) => {
      allProducts = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      renderOverview();
      renderProducts();
    },
    handleSnapshotError
  ));
  addSubscription(onSnapshot(
    collection(db, "seller_profiles"),
    (snapshot) => {
      sellerProfiles = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      renderOverview();
      renderSellerOptions();
      renderSellers();
      renderOrders();
    },
    handleSnapshotError
  ));
}

function formatMoney(value) {
  return `BTN ${Number(value || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatDate(timestamp) {
  const date = timestamp?.toDate ? timestamp.toDate() : timestamp ? new Date(timestamp) : null;
  if (!date || Number.isNaN(date.getTime())) return "Date unavailable";
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderOverview() {
  const gmv = allOrders.reduce((sum, order) => sum + Number(order.subtotal || 0), 0);
  ui.kpiGmv.textContent = formatMoney(gmv);
  ui.kpiCommission.textContent = formatMoney(gmv * 0.1);
  ui.kpiSellers.textContent = String(sellerProfiles.length);
  ui.kpiProducts.textContent = String(allProducts.filter((product) => product.isAvailable === true).length);

  renderRecentOrders();
  renderRecentSellers();
}

function renderRecentOrders() {
  ui.recentOrders.replaceChildren();
  if (!allOrders.length) {
    ui.recentOrders.append(createElement("div", "admin-empty", "No orders yet."));
    return;
  }
  allOrders.slice(0, 5).forEach((order) => {
    const item = createElement("article", "admin-list-item");
    const details = document.createElement("div");
    details.append(
      createElement("h3", "", `Order ${order.id.slice(0, 8)}`),
      createElement("p", "", `${order.buyerName || "Buyer"} · ${order.status || "pending"}`)
    );
    item.append(details, createElement("div", "admin-meta", formatMoney(order.subtotal || 0)));
    ui.recentOrders.append(item);
  });
}

function renderRecentSellers() {
  ui.recentSellers.replaceChildren();
  const newest = [...sellerProfiles].sort((a, b) => {
    const aTime = a.createdAt?.toMillis?.() || 0;
    const bTime = b.createdAt?.toMillis?.() || 0;
    return bTime - aTime;
  }).slice(0, 5);
  if (!newest.length) {
    ui.recentSellers.append(createElement("div", "admin-empty", "No seller sign-ups yet."));
    return;
  }
  newest.forEach((seller) => {
    const item = createElement("article", "admin-list-item");
    const details = document.createElement("div");
    details.append(
      createElement("h3", "", seller.businessName || seller.fullName || "Seller"),
      createElement("p", "", `${seller.email || ""} · ${seller.dzongkhag || seller.dzongkhagOrCity || ""}`)
    );
    item.append(details, createElement("div", "admin-meta", formatDate(seller.createdAt)));
    ui.recentSellers.append(item);
  });
}

function renderSellerOptions() {
  const selected = ui.sellerSelect.value || currentUser?.uid || "";
  ui.sellerSelect.replaceChildren();
  const official = createElement("option", "", "Bayul Official");
  official.value = currentUser?.uid || "";
  ui.sellerSelect.append(official);
  sellerProfiles.forEach((seller) => {
    if (seller.id === currentUser?.uid) return;
    const option = createElement("option", "", seller.businessName || seller.fullName || seller.email || "Seller");
    option.value = seller.id;
    ui.sellerSelect.append(option);
  });
  const optionExists = [...ui.sellerSelect.options].some((option) => option.value === selected);
  ui.sellerSelect.value = optionExists ? selected : (currentUser?.uid || "");
}

function renderProducts() {
  ui.productList.replaceChildren();
  const search = ui.inventorySearch.value.trim().toLowerCase();
  const filtered = allProducts.filter((product) => {
    if (!search) return true;
    return `${product.name || ""} ${product.category || ""} ${product.originDzongkhag || ""} ${product.sellerName || ""}`.toLowerCase().includes(search);
  });
  const activeProducts = allProducts.filter((product) =>
    product.isAvailable === true || (product.isAvailable === undefined && product.status === "active"));
  ui.activeCount.textContent = `${activeProducts.length} active listing${activeProducts.length === 1 ? "" : "s"}`;
  if (!allProducts.length) {
    const row = document.createElement("tr");
    const cell = createElement("td", "admin-empty", "No products have been added.");
    cell.colSpan = 7;
    row.append(cell);
    ui.productList.append(row);
    return;
  }
  if (!filtered.length) {
    const row = document.createElement("tr");
    const cell = createElement("td", "admin-empty", "No products match your search.");
    cell.colSpan = 7;
    row.append(cell);
    ui.productList.append(row);
    return;
  }
  filtered.forEach((product) => {
    const row = document.createElement("tr");
    const productCell = createElement("td", "admin-inventory-product");
    const thumb = createElement("div", "admin-inventory-thumb");
    if (product.imageUrl) {
      const image = document.createElement("img");
      image.src = product.imageUrl;
      image.alt = product.name || "Product";
      thumb.append(image);
    } else {
      thumb.textContent = "No photo";
    }
    const copy = document.createElement("div");
    copy.append(
      createElement("strong", "", product.name || "Untitled product"),
      createElement("small", "", product.category || "Organic product")
    );
    productCell.append(thumb, copy);
    const originCell = createElement("td", "", product.originDzongkhag || "Bhutan");
    const sellerCell = createElement("td", "", product.sellerName || "Bayul Producer");
    const priceCell = createElement("td", "", formatMoney(product.priceBtn ?? product.retailPrice ?? product.price));
    const stockCell = createElement("td", "", `${product.stockQty ?? product.stock ?? 0} ${product.unit || ""}`.trim());
    const statusCell = document.createElement("td");
    const toggleLabel = createElement("label", "admin-toggle");
    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    const available = product.isAvailable === true || (product.isAvailable === undefined && product.status === "active");
    toggle.checked = available;
    toggle.addEventListener("change", async () => {
      toggle.disabled = true;
      try {
        await updateDoc(doc(db, "products", product.id), {
          isAvailable: toggle.checked,
          status: toggle.checked ? "active" : "hidden"
        });
      } catch (error) {
        console.error("Could not update product availability.", error);
        toggle.checked = !toggle.checked;
        setMessage(ui.adminStatus, firebaseMessage(error), "error");
      } finally {
        toggle.disabled = false;
      }
    });
    toggleLabel.append(toggle, createElement("span", "", available ? "Active" : "Hidden"));
    statusCell.append(toggleLabel);
    const actions = createElement("td", "admin-inventory-actions");
    const editButton = createElement("button", "admin-inventory-action", "Edit");
    editButton.type = "button";
    editButton.addEventListener("click", () => populateProductForm(product));
    const deleteButton = createElement("button", "admin-danger", "Delete");
    deleteButton.type = "button";
    deleteButton.addEventListener("click", async () => {
      if (!window.confirm(`Delete ${product.name || "this product"}?`)) return;
      deleteButton.disabled = true;
      try {
        await deleteDoc(doc(db, "products", product.id));
      } catch (error) {
        console.error("Could not delete the product.", error);
        setMessage(ui.adminStatus, firebaseMessage(error), "error");
        deleteButton.disabled = false;
      }
    });
    actions.append(editButton, deleteButton);
    row.append(productCell, originCell, sellerCell, priceCell, stockCell, statusCell, actions);
    ui.productList.append(row);
  });
}

function resetProductForm() {
  editingProductId = null;
  editingProductAvailable = true;
  ui.productForm.reset();
  ui.productForm.elements.taxIncludedInPrice.checked = true;
  ui.productForm.elements.gstRate.value = "0";
  syncOtherCategoryField();
  compressedPhoto = "";
  showImagePreview("");
  ui.productFormTitle.textContent = "Add New Organic Product";
  ui.saveProductButton.textContent = "Publish Product to Marketplace";
  ui.cancelProductEdit.hidden = true;
}

function populateProductForm(product) {
  editingProductId = product.id;
  editingProductAvailable = product.isAvailable === true ||
    (product.isAvailable === undefined && product.status === "active");
  ui.productForm.elements.name.value = product.name || "";
  const sellerId = product.sellerId || currentUser?.uid || "";
  const sellerOptionExists = [...ui.sellerSelect.options].some((option) => option.value === sellerId);
  if (!sellerOptionExists) {
    const option = createElement("option", "", product.sellerName || "Bayul Producer");
    option.value = sellerId;
    ui.sellerSelect.append(option);
  }
  ui.productForm.elements.sellerId.value = sellerId;
  ui.productForm.elements.sellerName.value = product.sellerName || "Bayul Official";
  const category = product.category || "";
  const categoryOptionExists = [...ui.categorySelect.options]
    .some((option) => option.value === category);
  ui.categorySelect.value = categoryOptionExists ? category : category ? "Other" : "";
  ui.otherCategoryInput.value = categoryOptionExists ? "" : category;
  syncOtherCategoryField();
  ui.productForm.elements.originDzongkhag.value = product.originDzongkhag || "";
  ui.productForm.elements.unit.value = product.unit || "";
  const legacyPrice = product.retailPrice ?? product.price ?? "";
  ui.productForm.elements.priceBtn.value = product.priceBtn ?? legacyPrice;
  ui.productForm.elements.mrpBtn.value = product.mrpBtn ?? product.priceBtn ?? legacyPrice;
  ui.productForm.elements.gstRate.value = product.gstRate ?? 0;
  ui.productForm.elements.taxIncludedInPrice.checked = product.taxIncludedInPrice !== false;
  ui.productForm.elements.wholesalePrice.value = product.wholesalePrice ?? "";
  ui.productForm.elements.minWholesaleQty.value = product.minWholesaleQty ?? product.minOrderQty ?? 1;
  ui.productForm.elements.stockQty.value = product.stockQty ?? product.stock ?? 0;
  ui.productForm.elements.harvestTag.value = product.harvestTag || "";
  ui.productForm.elements.description.value = product.description || "";
  ui.productForm.elements.imageUrl.value = product.imageUrl || "";
  ui.productFormTitle.textContent = "Edit Organic Product";
  ui.saveProductButton.textContent = "Update Product";
  ui.cancelProductEdit.hidden = false;
  showImagePreview(product.imageUrl || "");
  document.querySelector("#products-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function syncOtherCategoryField() {
  const isOther = ui.categorySelect.value === "Other";
  ui.otherCategoryField.hidden = !isOther;
  ui.otherCategoryInput.required = isOther;
  if (!isOther) ui.otherCategoryInput.value = "";
}

function renderSellers() {
  ui.sellerList.replaceChildren();
  if (!sellerProfiles.length) {
    const row = document.createElement("tr");
    const cell = createElement("td", "admin-empty", "No seller profiles have been added.");
    cell.colSpan = 4;
    row.append(cell);
    ui.sellerList.append(row);
    return;
  }
  sellerProfiles.forEach((seller) => {
    const row = document.createElement("tr");
    row.append(
      createElement("td", "", seller.businessName || seller.fullName || "Seller"),
      createElement("td", "", seller.fullName || "Not provided"),
      createElement("td", "", seller.email || "Not provided"),
      createElement("td", "", seller.dzongkhag || seller.dzongkhagOrCity || "Not provided")
    );
    ui.sellerList.append(row);
  });
}

function renderOrders() {
  ui.orderList.replaceChildren();
  if (!allOrders.length) {
    const row = document.createElement("tr");
    const cell = createElement("td", "admin-empty", "No orders have been placed.");
    cell.colSpan = 8;
    row.append(cell);
    ui.orderList.append(row);
    return;
  }
  const sellerMap = new Map(sellerProfiles.map((seller) => [seller.id, seller]));
  allOrders.forEach((order) => {
    const row = document.createElement("tr");
    const subtotal = Number(order.subtotal || 0);
    const payout = order.sellerPayout != null ? Number(order.sellerPayout) : subtotal * 0.9;
    const fee = order.platformFee != null ? Number(order.platformFee) : subtotal * 0.1;
    const seller = sellerMap.get(order.sellerId);
    const sellerName = order.sellerName || seller?.businessName || seller?.fullName || order.sellerId || "Unknown";
    const orderType = order.orderType || order.pricingMode || "Retail";
    const statusSelect = document.createElement("select");
    ["pending", "confirmed", "dispatched", "delivered", "cancelled"].forEach((status) => {
      const option = createElement("option", "", status.charAt(0).toUpperCase() + status.slice(1));
      option.value = status;
      statusSelect.append(option);
    });
    statusSelect.value = order.status || "pending";
    statusSelect.addEventListener("change", async () => {
      const nextStatus = statusSelect.value;
      statusSelect.disabled = true;
      try {
        await updateDoc(doc(db, "orders", order.id), {
          status: nextStatus,
          updatedAt: serverTimestamp()
        });
      } catch (error) {
        console.error("Could not update order status.", error);
        statusSelect.value = order.status || "pending";
        setMessage(ui.adminStatus, firebaseMessage(error), "error");
      } finally {
        statusSelect.disabled = false;
      }
    });
    const cells = [
      createElement("td", "", order.id),
      createElement("td", "", order.buyerName || order.buyerEmail || order.buyerId || "Unknown"),
      createElement("td", "", sellerName),
      createElement("td", "", orderType),
      createElement("td", "", formatMoney(subtotal)),
      createElement("td", "", formatMoney(payout)),
      createElement("td", "", formatMoney(fee))
    ];
    const statusCell = document.createElement("td");
    statusCell.append(statusSelect);
    row.append(...cells, statusCell);
    ui.orderList.append(row);
  });
}

function showImagePreview(source) {
  if (!source) {
    ui.imagePreviewWrap.hidden = true;
    ui.imagePreview.removeAttribute("src");
    return;
  }
  ui.imagePreview.src = source;
  ui.imagePreviewWrap.hidden = false;
}

function getCropDimensions() {
  const canvas = ui.cropperCanvas;
  const scale = Math.max(
    canvas.width / cropState.image.naturalWidth,
    canvas.height / cropState.image.naturalHeight
  ) * cropState.zoom;
  return {
    width: cropState.image.naturalWidth * scale,
    height: cropState.image.naturalHeight * scale
  };
}

function clampCropPosition() {
  const canvas = ui.cropperCanvas;
  const dimensions = getCropDimensions();
  cropState.x = Math.min(0, Math.max(canvas.width - dimensions.width, cropState.x));
  cropState.y = Math.min(0, Math.max(canvas.height - dimensions.height, cropState.y));
}

function drawCropper() {
  if (!cropState.image) return;
  const canvas = ui.cropperCanvas;
  const context = canvas.getContext("2d");
  const dimensions = getCropDimensions();
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(
    cropState.image,
    cropState.x,
    cropState.y,
    dimensions.width,
    dimensions.height
  );
}

function resetCropPosition() {
  const canvas = ui.cropperCanvas;
  const dimensions = getCropDimensions();
  cropState.x = (canvas.width - dimensions.width) / 2;
  cropState.y = (canvas.height - dimensions.height) / 2;
  drawCropper();
}

function loadImageForCrop(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("The selected image could not be read."));
      image.onload = () => resolve(image);
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function openImageCropper(image) {
  cropState.image = image;
  cropState.zoom = 1;
  ui.cropperZoom.value = "1";
  resetCropPosition();
  ui.imageCropper.showModal();
}

function closeImageCropper(restorePreviousPhoto) {
  ui.imageCropper.close();
  cropState.image = null;
  cropState.dragging = false;
  if (restorePreviousPhoto) {
    compressedPhoto = cropState.previousPhoto;
    showImagePreview(compressedPhoto || ui.productImageUrl.value.trim());
  }
  ui.productPhoto.value = "";
}

function applyImageCrop() {
  if (!cropState.image) return;
  const output = document.createElement("canvas");
  output.width = 800;
  output.height = 800;
  const context = output.getContext("2d");
  const canvas = ui.cropperCanvas;
  const scale = output.width / canvas.width;
  const dimensions = getCropDimensions();
  context.drawImage(
    cropState.image,
    cropState.x * scale,
    cropState.y * scale,
    dimensions.width * scale,
    dimensions.height * scale
  );
  compressedPhoto = output.toDataURL("image/jpeg", 0.82);
  showImagePreview(compressedPhoto);
  closeImageCropper(false);
}

async function saveProduct(event) {
  event.preventDefault();
  const values = new FormData(ui.productForm);
  const sellerId = String(values.get("sellerId"));
  const sellerName = String(values.get("sellerName")).trim() || "Bayul Official";
  const priceBtn = Math.round(Number(values.get("priceBtn")) * 100) / 100;
  const mrpBtn = Math.round(Number(values.get("mrpBtn")) * 100) / 100;
  const gstRate = Math.round(Number(values.get("gstRate")) * 100) / 100;
  const taxIncludedInPrice = values.get("taxIncludedInPrice") === "on";
  if (!Number.isFinite(priceBtn) || priceBtn <= 0 || !Number.isFinite(mrpBtn) || mrpBtn <= 0) {
    setMessage(ui.adminStatus, "Enter valid MRP and selling price values.", "error");
    return;
  }
  if (priceBtn > mrpBtn) {
    setMessage(ui.adminStatus, "Selling price / priceBtn cannot be greater than MRP.", "error");
    return;
  }
  if (!Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100) {
    setMessage(ui.adminStatus, "GST rate must be between 0 and 100.", "error");
    return;
  }
  const stockQty = Number(values.get("stockQty"));
  const wholesaleValue = String(values.get("wholesalePrice") || "").trim();
  const minWholesaleQty = Number(values.get("minWholesaleQty"));
  const selectedCategory = String(values.get("category"));
  const category = selectedCategory === "Other"
    ? String(values.get("otherCategory")).trim()
    : selectedCategory;
  const payload = {
    name: String(values.get("name")).trim(),
    sellerId,
    sellerName,
    category,
    originDzongkhag: String(values.get("originDzongkhag")),
    unit: String(values.get("unit")),
    mrpBtn,
    priceBtn,
    gstRate,
    taxIncludedInPrice,
    retailPrice: priceBtn,
    stockQty,
    minWholesaleQty,
    harvestTag: String(values.get("harvestTag")).trim(),
    description: String(values.get("description")).trim(),
    imageUrl: compressedPhoto || String(values.get("imageUrl") || "").trim(),
    isAvailable: editingProductId ? editingProductAvailable : true,
    status: editingProductId && !editingProductAvailable ? "hidden" : "active",
    price: priceBtn,
    stock: stockQty,
    addedBy: "admin",
    wholesalePrice: wholesaleValue ? Number(wholesaleValue) : null
  };

  setBusy(ui.productForm, true);
  try {
    if (editingProductId) {
      await updateDoc(doc(db, "products", editingProductId), {
        ...payload,
        updatedAt: serverTimestamp()
      });
      setMessage(ui.adminStatus, "Product updated successfully.", "info");
    } else {
      await addDoc(collection(db, "products"), {
        ...payload,
        createdAt: serverTimestamp()
      });
      setMessage(ui.adminStatus, "Product added successfully.", "info");
    }
    resetProductForm();
  } catch (error) {
    console.error("Could not add the product.", error);
    setMessage(ui.adminStatus, firebaseMessage(error), "error");
  } finally {
    setBusy(ui.productForm, false);
  }
}

ui.loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = new FormData(ui.loginForm);
  setBusy(ui.loginForm, true);
  setMessage(ui.authStatus, "", "info");
  try {
    await signInWithEmailAndPassword(
      auth,
      String(values.get("email")).trim(),
      String(values.get("password"))
    );
  } catch (error) {
    console.error("Admin sign-in failed.", error);
    setMessage(ui.authStatus, firebaseMessage(error), "error");
  } finally {
    setBusy(ui.loginForm, false);
  }
});

ui.logoutButton.addEventListener("click", async () => {
  ui.logoutButton.disabled = true;
  accessDeniedMessage = "";
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Admin sign-out failed.", error);
    setMessage(ui.adminStatus, firebaseMessage(error), "error");
  } finally {
    ui.logoutButton.disabled = false;
  }
});

ui.tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    ui.tabs.forEach((button) => {
      const active = button === tab;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    ui.panels.forEach((panel) => {
      panel.hidden = panel.id !== tab.dataset.tab;
    });
  });
});

ui.productPhoto.addEventListener("change", async () => {
  const file = ui.productPhoto.files?.[0];
  if (!file) {
    compressedPhoto = "";
    showImagePreview(ui.productImageUrl.value.trim());
    return;
  }
  try {
    cropState.previousPhoto = compressedPhoto;
    openImageCropper(await loadImageForCrop(file));
  } catch (error) {
    console.error("Could not load the product photo.", error);
    compressedPhoto = "";
    setMessage(ui.adminStatus, "The selected photo could not be processed.", "error");
  }
});

ui.cropperZoom.addEventListener("input", () => {
  cropState.zoom = Number(ui.cropperZoom.value);
  clampCropPosition();
  drawCropper();
});

ui.cropperCanvas.addEventListener("pointerdown", (event) => {
  cropState.dragging = true;
  cropState.pointerX = event.clientX;
  cropState.pointerY = event.clientY;
  ui.cropperCanvas.setPointerCapture(event.pointerId);
});

ui.cropperCanvas.addEventListener("pointermove", (event) => {
  if (!cropState.dragging) return;
  const rect = ui.cropperCanvas.getBoundingClientRect();
  const scaleX = ui.cropperCanvas.width / rect.width;
  const scaleY = ui.cropperCanvas.height / rect.height;
  cropState.x += (event.clientX - cropState.pointerX) * scaleX;
  cropState.y += (event.clientY - cropState.pointerY) * scaleY;
  cropState.pointerX = event.clientX;
  cropState.pointerY = event.clientY;
  clampCropPosition();
  drawCropper();
});

ui.cropperCanvas.addEventListener("pointerup", () => {
  cropState.dragging = false;
});

ui.cropperCanvas.addEventListener("pointercancel", () => {
  cropState.dragging = false;
});

ui.cropperApply.addEventListener("click", applyImageCrop);
ui.cropperCancel.addEventListener("click", () => closeImageCropper(true));
ui.cropperClose.addEventListener("click", () => closeImageCropper(true));
ui.imageCropper.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeImageCropper(true);
});

ui.productImageUrl.addEventListener("input", () => {
  if (!compressedPhoto) showImagePreview(ui.productImageUrl.value.trim());
});

ui.sellerSelect.addEventListener("change", () => {
  const selected = ui.sellerSelect.options[ui.sellerSelect.selectedIndex];
  ui.sellerName.value = selected?.textContent || "Bayul Official";
});

ui.categorySelect.addEventListener("change", syncOtherCategoryField);
function updatePriceSuggestion() {
  const landed = Number(ui.priceHelperLanded.value) || 0;
  const logistics = Number(ui.priceHelperLogistics.value) || 0;
  const suggestion = Math.round((landed + logistics) * 1.10);
  ui.priceHelperSuggestion.textContent = `Nu. ${suggestion.toLocaleString("en-US")}`;
  ui.priceHelperSuggestion.dataset.value = String(suggestion);
}
ui.priceHelperLanded.addEventListener("input", updatePriceSuggestion);
ui.priceHelperLogistics.addEventListener("input", updatePriceSuggestion);
ui.priceHelperUse.addEventListener("click", () => {
  ui.productForm.elements.priceBtn.value = ui.priceHelperSuggestion.dataset.value || "0";
});
ui.productForm.addEventListener("submit", saveProduct);
ui.cancelProductEdit.addEventListener("click", resetProductForm);
ui.inventorySearch.addEventListener("input", renderProducts);

onAuthStateChanged(auth, async (user) => {
  const requestId = ++authRequest;
  if (!user) {
    showAuth(accessDeniedMessage, accessDeniedMessage ? "error" : "info");
    accessDeniedMessage = "";
    return;
  }
  try {
    const userDoc = await getDoc(doc(db, "users", user.uid));
    if (requestId !== authRequest) return;
    if (!userDoc.exists() || userDoc.data().role !== "admin") {
      accessDeniedMessage = "Access denied. Admin account required.";
      await signOut(auth);
      return;
    }
    showAdmin(user);
  } catch (error) {
    if (requestId !== authRequest) return;
    console.error("Could not verify the admin account.", error);
    accessDeniedMessage = "Access denied. Admin account required.";
    await signOut(auth);
  }
});
