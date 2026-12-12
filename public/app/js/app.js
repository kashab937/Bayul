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
const loginPanel = document.querySelector("#login-panel");
const signupPanel = document.querySelector("#signup-panel");
const loginTab = document.querySelector("#login-tab");
const signupTab = document.querySelector("#signup-tab");

let currentUser = null;
let currentProfile = null;
let authRequest = 0;
let creatingAccount = false;
const subscriptions = [];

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

function formatDate(timestamp) {
  if (!timestamp || typeof timestamp.toDate !== "function") return "Just now";
  return timestamp.toDate().toLocaleDateString();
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
    workspaceHeading("Buyer Shop & My Orders", `Welcome, ${currentProfile.fullName}. Browse approved listings and view your orders.`)
  );
  const grid = element("div", "workspace-grid");
  const productsCard = sectionCard("Shop products", "Listings from verified Bayul sellers.", true);
  const productsList = element("div", "workspace-list");
  productsCard.append(productsList);
  const ordersCard = sectionCard("My orders", "Your recent marketplace order requests.");
  const ordersList = element("div", "workspace-list");
  ordersCard.append(ordersList);
  grid.append(productsCard, ordersCard);
  workspaceContent.append(grid);

  watch(query(collection(db, "products"), where("status", "==", "active")), (products) => {
    if (!products.length) {
      emptyMessage(productsList, "No active products are available yet.");
      return;
    }
    productsList.replaceChildren();
    products.forEach((product) => {
      const item = element("article", "workspace-item");
      const details = document.createElement("div");
      details.append(element("h3", "", product.name));
      details.append(element("p", "", `${product.description || "Bhutanese product"} · ${product.stock} in stock`));
      const meta = element("div", "item-meta");
      meta.append(element("strong", "", money(product.price)));
      const orderButton = element("button", "app-button", "Place order");
      orderButton.type = "button";
      orderButton.disabled = product.stock < 1;
      orderButton.addEventListener("click", async () => {
        orderButton.disabled = true;
        try {
          const orderRef = doc(collection(db, "orders"));
          const productRef = doc(db, "products", product.id);
          await runTransaction(db, async (transaction) => {
            const productSnapshot = await transaction.get(productRef);
            if (!productSnapshot.exists()) throw new Error("This product is no longer available.");
            const freshProduct = productSnapshot.data();
            if (freshProduct.status !== "active" || freshProduct.stock < 1) {
              throw new Error("This product is currently unavailable.");
            }
            const quantity = 1;
            const subtotal = Math.round(Number(freshProduct.price) * quantity * 100) / 100;
            const platformFee = subtotal * 0.1;
            const sellerPayout = subtotal * 0.9;
            transaction.update(productRef, {
              stock: freshProduct.stock - quantity,
              lastOrderId: orderRef.id
            });
            transaction.set(orderRef, {
              buyerId: currentUser.uid,
              productId: productSnapshot.id,
              productName: freshProduct.name,
              sellerId: freshProduct.sellerId,
              quantity,
              unitPrice: Number(freshProduct.price),
              subtotal,
              platformFee,
              sellerPayout,
              status: "pending",
              createdAt: serverTimestamp()
            });
          });
          setMessage(workspaceMessage, "Order placed. Payment processing is not enabled yet.", "info");
        } catch (error) {
          console.error("Could not place the order.", error);
          setMessage(workspaceMessage, firebaseMessage(error), "error");
        } finally {
          orderButton.disabled = false;
        }
      });
      meta.append(orderButton);
      item.append(details, meta);
      productsList.append(item);
    });
  });

  watch(query(collection(db, "orders"), where("buyerId", "==", currentUser.uid)), (orders) => {
    orders.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    if (!orders.length) {
      emptyMessage(ordersList, "You have not placed any orders yet.");
      return;
    }
    ordersList.replaceChildren(...orders.map((order) => renderOrderItem(order, {})));
  });
}

function renderSellerDashboard() {
  workspaceContent.replaceChildren(
    workspaceHeading("Seller Dashboard", `Welcome, ${currentProfile.fullName}. Manage your products and incoming orders.`)
  );
  const grid = element("div", "workspace-grid");
  const productCard = sectionCard("Add Product", currentProfile.isVerified
    ? "New listings appear in the buyer shop."
    : "Your seller account is awaiting Admin verification. You can add products after approval.", true);
  const verificationNote = productCard.querySelector("p");
  const productForm = document.createElement("form");
  productForm.className = "inline-form";
  productForm.innerHTML = `
    <div class="app-field"><label for="product-name">Product name</label><input id="product-name" name="name" maxlength="120" required></div>
    <div class="app-field"><label for="product-price">Price (BTN)</label><input id="product-price" name="price" type="number" min="0.01" step="0.01" required></div>
    <div class="app-field"><label for="product-stock">Stock</label><input id="product-stock" name="stock" type="number" min="0" step="1" required></div>
    <div class="app-field span-all"><label for="product-description">Description</label><textarea id="product-description" name="description" maxlength="1000"></textarea></div>
    <button class="app-button span-all" type="submit">Add Product</button>
  `;
  productForm.querySelectorAll("input, textarea, button").forEach((control) => {
    control.disabled = !currentProfile.isVerified;
  });
  productForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!currentProfile.isVerified) return;
    const submit = productForm.querySelector("button[type='submit']");
    const values = new FormData(productForm);
    const price = Math.round(Number(values.get("price")) * 100) / 100;
    const stock = Number(values.get("stock"));
    submit.disabled = true;
    try {
      await addDoc(collection(db, "products"), {
        sellerId: currentUser.uid,
        name: String(values.get("name")).trim(),
        description: String(values.get("description")).trim(),
        price,
        stock,
        status: "active",
        createdAt: serverTimestamp()
      });
      productForm.reset();
      setMessage(workspaceMessage, "Product added to the buyer shop.", "info");
    } catch (error) {
      console.error("Could not add the product.", error);
      setMessage(workspaceMessage, firebaseMessage(error), "error");
    } finally {
      submit.disabled = !currentProfile.isVerified;
    }
  });
  productCard.append(productForm);
  const productsCard = sectionCard("My Products", "Your current listings.");
  const productsList = element("div", "workspace-list");
  productsCard.append(productsList);
  const ordersCard = sectionCard("Incoming Orders", "Orders placed for your products.", true);
  const ordersList = element("div", "workspace-list");
  ordersCard.append(ordersList);
  grid.append(productCard, productsCard, ordersCard);
  workspaceContent.append(grid);

  const stopSellerProfile = onSnapshot(
    doc(db, "seller_profiles", currentUser.uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        setMessage(workspaceMessage, "Your seller profile is missing. Contact an administrator for help.", "error");
        return;
      }
      currentProfile.isVerified = snapshot.data().isVerified === true;
      verificationNote.textContent = currentProfile.isVerified
        ? "New listings appear in the buyer shop."
        : "Your seller account is awaiting Admin verification. You can add products after approval.";
      productForm.querySelectorAll("input, textarea, button").forEach((control) => {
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
    if (!products.length) {
      emptyMessage(productsList, "You have not added any products yet.");
      return;
    }
    productsList.replaceChildren();
    products.forEach((product) => {
      const item = element("article", "workspace-item");
      const details = document.createElement("div");
      details.append(element("h3", "", product.name));
      details.append(element("p", "", `${product.stock} in stock`));
      const meta = element("div", "item-meta");
      meta.append(element("strong", "", money(product.price)));
      meta.append(element("span", "status-label", product.status));
      item.append(details, meta);
      productsList.append(item);
    });
  });

  watch(query(collection(db, "orders"), where("sellerId", "==", currentUser.uid)), (orders) => {
    orders.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    if (!orders.length) {
      emptyMessage(ordersList, "There are no incoming orders yet.");
      return;
    }
    ordersList.replaceChildren(...orders.map((order) => renderOrderItem(order, {
      partyLabel: "Buyer",
      partyValue: order.buyerId,
      includeCommission: true,
      accept: true
    })));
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
    currentProfile.isVerified = sellerSnapshot.data().isVerified === true;
  }

  setMessage(workspaceMessage, "", "info");
  if (currentProfile.role === "buyer") renderBuyerDashboard();
  if (currentProfile.role === "seller") renderSellerDashboard();
  if (currentProfile.role === "admin") renderAdminDashboard();
}

function showSignedOut() {
  authRequest += 1;
  stopSubscriptions();
  currentUser = null;
  currentProfile = null;
  workspaceView.hidden = true;
  authView.hidden = false;
  logoutButton.hidden = true;
  accountLabel.hidden = true;
  workspaceContent.replaceChildren();
  setMessage(workspaceMessage, "", "info");
}

loginTab.addEventListener("click", () => setAuthMode("login"));
signupTab.addEventListener("click", () => setAuthMode("signup"));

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
