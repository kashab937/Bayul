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
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { auth, db } from "./firebase-config.js";

const ui = {
  authShell: document.querySelector("#seller-auth-shell"),
  authView: document.querySelector("#seller-auth-view"),
  authStatus: document.querySelector("#seller-auth-status"),
  signinTab: document.querySelector("#seller-signin-tab"),
  applyTab: document.querySelector("#seller-apply-tab"),
  signinPanel: document.querySelector("#seller-signin-panel"),
  applyPanel: document.querySelector("#seller-apply-panel"),
  signinForm: document.querySelector("#seller-signin-form"),
  applyForm: document.querySelector("#seller-apply-form"),
  holdingView: document.querySelector("#seller-holding-view"),
  holdingLogout: document.querySelector("#seller-holding-logout"),
  dashboard: document.querySelector("#seller-dashboard"),
  dashboardStatus: document.querySelector("#seller-dashboard-status"),
  dashboardProfile: document.querySelector("#seller-dashboard-profile"),
  accountEmail: document.querySelector("#seller-account-email"),
  dashboardLogout: document.querySelector("#seller-dashboard-logout"),
  tabs: [...document.querySelectorAll(".seller-tab")],
  panels: [...document.querySelectorAll("[role='tabpanel'].seller-panel")],
  kpiGross: document.querySelector("#seller-kpi-gross"),
  kpiEarnings: document.querySelector("#seller-kpi-earnings"),
  kpiFee: document.querySelector("#seller-kpi-fee"),
  kpiActive: document.querySelector("#seller-kpi-active"),
  recentOrders: document.querySelector("#seller-recent-orders"),
  addProductCta: document.querySelector("#seller-add-product-cta"),
  productForm: document.querySelector("#seller-product-form"),
  productList: document.querySelector("#seller-product-list"),
  ordersList: document.querySelector("#seller-orders-list"),
  payoutList: document.querySelector("#seller-payout-list")
};

let currentUser = null;
let currentProfile = null;
let authRequest = 0;
let deniedMessage = "";
let sellerProducts = [];
let sellerOrders = [];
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
    "auth/email-already-in-use": "An account already uses this email. Sign in instead.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/weak-password": "Choose a password with at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Wait a little and try again.",
    "auth/network-request-failed": "Network connection failed. Check your connection and try again.",
    "permission-denied": "Firebase denied this action. Check the seller account and Firestore rules."
  };
  return messages[error.code] || `Bayul could not complete that request. ${error.message || "Please try again."}`;
}

function showAuth(message, kind) {
  stopSellerData();
  currentUser = null;
  currentProfile = null;
  ui.authShell.hidden = false;
  ui.authView.hidden = false;
  ui.holdingView.hidden = true;
  ui.dashboard.hidden = true;
  setMessage(ui.authStatus, message || "", kind);
}

function showHolding() {
  stopSellerData();
  ui.authShell.hidden = true;
  ui.holdingView.hidden = false;
  ui.dashboard.hidden = true;
}

function showDashboard(user, profile) {
  currentUser = user;
  currentProfile = profile;
  ui.authShell.hidden = true;
  ui.holdingView.hidden = true;
  ui.dashboard.hidden = false;
  ui.accountEmail.textContent = user.email || "";
  ui.dashboardProfile.textContent = `${profile.businessName || profile.fullName || "Seller"} · ${profile.dzongkhag || "Bhutan"}`;
  setMessage(ui.dashboardStatus, "", "info");
  startSellerData();
}

function stopSellerData() {
  subscriptions.splice(0).forEach((unsubscribe) => unsubscribe());
}

function addSubscription(unsubscribe) {
  subscriptions.push(unsubscribe);
}

function handleDataError(error) {
  console.error("Could not load seller data.", error);
  setMessage(ui.dashboardStatus, firebaseMessage(error), "error");
}

function startSellerData() {
  stopSellerData();
  const uid = currentUser.uid;
  addSubscription(onSnapshot(
    query(collection(db, "products"), where("sellerId", "==", uid)),
    (snapshot) => {
      sellerProducts = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      renderProducts();
      renderOverview();
    },
    handleDataError
  ));
  addSubscription(onSnapshot(
    query(collection(db, "orders"), where("sellerId", "==", uid)),
    (snapshot) => {
      sellerOrders = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      sellerOrders.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      renderOverview();
      renderOrders();
      renderPayouts();
    },
    handleDataError
  ));
}

function money(value) {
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

function orderGross(order) {
  return Number(order.subtotal ?? ((order.unitPrice || 0) * (order.quantity || 0)));
}

function orderPayout(order) {
  return order.sellerPayout != null ? Number(order.sellerPayout) : orderGross(order) * 0.9;
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderOverview() {
  const gross = sellerOrders.reduce((sum, order) => sum + orderGross(order), 0);
  const earnings = sellerOrders.reduce((sum, order) => sum + orderPayout(order), 0);
  ui.kpiGross.textContent = money(gross);
  ui.kpiEarnings.textContent = money(earnings);
  ui.kpiFee.textContent = money(gross - earnings);
  ui.kpiActive.textContent = String(sellerProducts.filter((product) =>
    product.isAvailable === true || (product.isAvailable === undefined && product.status === "active")).length);

  ui.recentOrders.replaceChildren();
  if (!sellerOrders.length) {
    const row = document.createElement("tr");
    const cell = createElement("td", "seller-empty", "No orders yet.");
    cell.colSpan = 5;
    row.append(cell);
    ui.recentOrders.append(row);
    return;
  }
  sellerOrders.slice(0, 5).forEach((order) => {
    const row = document.createElement("tr");
    row.append(
      createElement("td", "", order.id.slice(0, 8)),
      createElement("td", "", order.buyerName || order.buyerEmail || "Buyer"),
      createElement("td", "", order.status || "pending"),
      createElement("td", "", money(orderGross(order))),
      createElement("td", "", money(orderPayout(order)))
    );
    ui.recentOrders.append(row);
  });
}

function renderProducts() {
  ui.productList.replaceChildren();
  if (!sellerProducts.length) {
    ui.productList.append(createElement("div", "seller-empty", "You have not added any products yet."));
    return;
  }
  sellerProducts.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  sellerProducts.forEach((product) => {
    const row = createElement("article", "seller-product-row");
    const thumb = createElement("div", "seller-product-thumb");
    if (product.imageUrl) {
      const image = document.createElement("img");
      image.src = product.imageUrl;
      image.alt = product.name || "Product";
      thumb.append(image);
    } else {
      thumb.textContent = "No photo";
    }
    const copy = createElement("div", "seller-product-copy");
    copy.append(
      createElement("h3", "", product.name || "Untitled product"),
      createElement("p", "", `${product.category || "Organic"} · ${product.originDzongkhag || "Bhutan"}`),
      createElement("p", "", `${money(product.retailPrice ?? product.price)} · ${product.stockQty ?? product.stock ?? 0} ${product.unit || ""}`)
    );
    const toggleLabel = createElement("label", "seller-toggle");
    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.checked = product.isAvailable === true ||
      (product.isAvailable === undefined && product.status === "active");
    toggleLabel.append(toggle, createElement("span", "", toggle.checked ? "Available" : "Hidden"));
    toggle.addEventListener("change", async () => {
      toggle.disabled = true;
      try {
        await updateDoc(doc(db, "products", product.id), {
          isAvailable: toggle.checked,
          status: toggle.checked ? "active" : "hidden"
        });
        toggleLabel.lastElementChild.textContent = toggle.checked ? "Available" : "Hidden";
      } catch (error) {
        console.error("Could not update product availability.", error);
        toggle.checked = !toggle.checked;
        setMessage(ui.dashboardStatus, firebaseMessage(error), "error");
      } finally {
        toggle.disabled = false;
      }
    });
    row.append(thumb, copy, toggleLabel);
    ui.productList.append(row);
  });
}

function renderOrders() {
  ui.ordersList.replaceChildren();
  if (!sellerOrders.length) {
    const row = document.createElement("tr");
    const cell = createElement("td", "seller-empty", "No incoming orders yet.");
    cell.colSpan = 5;
    row.append(cell);
    ui.ordersList.append(row);
    return;
  }
  sellerOrders.forEach((order) => {
    const row = document.createElement("tr");
    const items = order.items && Array.isArray(order.items)
      ? order.items
      : [{ productName: order.productName, quantity: order.quantity, unit: order.unit }];
    const itemsText = items.map((item) =>
      `${item.productName || item.name || "Product"} × ${item.quantity || 1}${item.unit ? ` ${item.unit}` : ""}`
    ).join(" · ");
    const statusCell = document.createElement("td");
    const select = document.createElement("select");
    const statusFlow = ["pending", "packed", "dispatched"];
    const currentStatus = statusFlow.includes(order.status) ? order.status : "pending";
    const currentIndex = statusFlow.indexOf(currentStatus);
    statusFlow.slice(0, currentIndex + 2).forEach((status) => {
      const option = createElement("option", "", status[0].toUpperCase() + status.slice(1));
      option.value = status;
      select.append(option);
    });
    select.value = currentStatus;
    select.addEventListener("change", async () => {
      select.disabled = true;
      try {
        await updateDoc(doc(db, "orders", order.id), {
          status: select.value,
          updatedAt: serverTimestamp()
        });
      } catch (error) {
        console.error("Could not update order status.", error);
        select.value = order.status || "pending";
        setMessage(ui.dashboardStatus, firebaseMessage(error), "error");
      } finally {
        select.disabled = false;
      }
    });
    statusCell.append(select);
    row.append(
      createElement("td", "", order.id.slice(0, 8)),
      createElement("td", "", order.buyerName || order.buyerEmail || "Buyer"),
      createElement("td", "", itemsText),
      createElement("td", "", money(orderGross(order))),
      statusCell
    );
    ui.ordersList.append(row);
  });
}

function renderPayouts() {
  ui.payoutList.replaceChildren();
  if (!sellerOrders.length) {
    const row = document.createElement("tr");
    const cell = createElement("td", "seller-empty", "No payout records yet.");
    cell.colSpan = 6;
    row.append(cell);
    ui.payoutList.append(row);
    return;
  }
  sellerOrders.forEach((order) => {
    const gross = orderGross(order);
    const payout = orderPayout(order);
    const row = document.createElement("tr");
    row.append(
      createElement("td", "", order.id.slice(0, 8)),
      createElement("td", "", formatDate(order.createdAt)),
      createElement("td", "", money(gross)),
      createElement("td", "", money(payout)),
      createElement("td", "", money(gross - payout)),
      createElement("td", "", order.status || "pending")
    );
    ui.payoutList.append(row);
  });
}

function activateTab(tabName) {
  ui.tabs.forEach((tab) => {
    const active = tab.dataset.tab === tabName;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  ui.panels.forEach((panel) => {
    panel.hidden = panel.id !== tabName;
  });
}

ui.signinTab.addEventListener("click", () => {
  ui.signinTab.classList.add("is-active");
  ui.applyTab.classList.remove("is-active");
  ui.signinTab.setAttribute("aria-selected", "true");
  ui.applyTab.setAttribute("aria-selected", "false");
  ui.signinPanel.hidden = false;
  ui.applyPanel.hidden = true;
});

ui.applyTab.addEventListener("click", () => {
  ui.applyTab.classList.add("is-active");
  ui.signinTab.classList.remove("is-active");
  ui.applyTab.setAttribute("aria-selected", "true");
  ui.signinTab.setAttribute("aria-selected", "false");
  ui.applyPanel.hidden = false;
  ui.signinPanel.hidden = true;
});

ui.tabs.forEach((tab) => tab.addEventListener("click", () => activateTab(tab.dataset.tab)));
ui.addProductCta.addEventListener("click", () => {
  activateTab("seller-products-panel");
  ui.productForm.querySelector("input")?.focus();
});

ui.signinForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = new FormData(ui.signinForm);
  setBusy(ui.signinForm, true);
  try {
    await signInWithEmailAndPassword(
      auth,
      String(values.get("email")).trim().toLowerCase(),
      String(values.get("password"))
    );
  } catch (error) {
    console.error("Seller sign-in failed.", error);
    setMessage(ui.authStatus, firebaseMessage(error), "error");
  } finally {
    setBusy(ui.signinForm, false);
  }
});

ui.applyForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = new FormData(ui.applyForm);
  const email = String(values.get("email")).trim().toLowerCase();
  setBusy(ui.applyForm, true);
  let credential = null;
  let profileSaved = false;
  try {
    credential = await createUserWithEmailAndPassword(auth, email, String(values.get("password")));
    const batch = writeBatch(db);
    const fullName = String(values.get("fullName")).trim();
    const businessName = String(values.get("businessName")).trim();
    const dzongkhag = String(values.get("dzongkhag")).trim();
    const phone = String(values.get("phone")).trim();
    batch.set(doc(db, "users", credential.user.uid), {
      role: "seller",
      fullName,
      email,
      phone,
      dzongkhagOrCity: dzongkhag,
      status: "active",
      createdAt: serverTimestamp()
    });
    batch.set(doc(db, "seller_profiles", credential.user.uid), {
      fullName,
      businessName,
      email,
      phone,
      dzongkhag,
      dzongkhagOrCity: dzongkhag,
      primaryFocus: String(values.get("primaryFocus")).trim(),
      bankName: String(values.get("bankName")).trim(),
      accountName: String(values.get("accountName")).trim(),
      accountNumber: String(values.get("accountNumber")).trim(),
      bankBranch: String(values.get("bankBranch")).trim(),
      status: "pending",
      isVerified: false,
      createdAt: serverTimestamp()
    });
    await batch.commit();
    profileSaved = true;
  } catch (error) {
    console.error("Seller application failed.", error);
    if (credential && !profileSaved) {
      try {
        await deleteUser(credential.user);
      } catch (cleanupError) {
        console.error("Could not remove incomplete seller account.", cleanupError);
        setMessage(ui.authStatus, "The account was created but the application could not be saved. Contact an administrator before trying again.", "error");
        setBusy(ui.applyForm, false);
        return;
      }
    }
    setMessage(ui.authStatus, firebaseMessage(error), "error");
  } finally {
    setBusy(ui.applyForm, false);
  }
});

ui.productForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = new FormData(ui.productForm);
  const stock = Number(values.get("stock"));
  setBusy(ui.productForm, true);
  try {
    await addDoc(collection(db, "products"), {
      sellerId: currentUser.uid,
      sellerName: currentProfile.businessName || currentProfile.fullName || "Seller",
      name: String(values.get("name")).trim(),
      category: String(values.get("category")).trim(),
      originDzongkhag: String(values.get("originDzongkhag")).trim(),
      unit: String(values.get("unit")).trim(),
      retailPrice: Math.round(Number(values.get("retailPrice")) * 100) / 100,
      stock,
      stockQty: stock,
      harvestTag: String(values.get("harvestTag")).trim(),
      imageUrl: String(values.get("imageUrl")).trim(),
      description: String(values.get("description")).trim(),
      isAvailable: true,
      status: "active",
      price: Math.round(Number(values.get("retailPrice")) * 100) / 100,
      createdAt: serverTimestamp()
    });
    ui.productForm.reset();
    setMessage(ui.dashboardStatus, "Product published successfully.", "info");
  } catch (error) {
    console.error("Could not add seller product.", error);
    setMessage(ui.dashboardStatus, firebaseMessage(error), "error");
  } finally {
    setBusy(ui.productForm, false);
  }
});

async function logout() {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Could not sign out.", error);
  }
}

ui.holdingLogout.addEventListener("click", logout);
ui.dashboardLogout.addEventListener("click", logout);

onAuthStateChanged(auth, async (user) => {
  const requestId = ++authRequest;
  if (!user) {
    showAuth(deniedMessage, deniedMessage ? "error" : "info");
    deniedMessage = "";
    return;
  }
  try {
    const userSnapshot = await getDoc(doc(db, "users", user.uid));
    if (requestId !== authRequest) return;
    if (!userSnapshot.exists() || userSnapshot.data().role !== "seller") {
      deniedMessage = "Access denied. A seller account is required.";
      await signOut(auth);
      return;
    }
    const profileSnapshot = await getDoc(doc(db, "seller_profiles", user.uid));
    if (requestId !== authRequest) return;
    if (!profileSnapshot.exists()) {
      deniedMessage = "Your seller profile is missing. Contact an administrator for help.";
      await signOut(auth);
      return;
    }
    const profile = profileSnapshot.data();
    if (profile.isVerified !== true) {
      currentUser = user;
      showHolding();
      return;
    }
    showDashboard(user, profile);
  } catch (error) {
    if (requestId !== authRequest) return;
    console.error("Could not verify seller access.", error);
    deniedMessage = "Access denied. Your seller profile could not be verified.";
    await signOut(auth);
  }
});
