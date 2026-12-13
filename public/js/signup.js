import {
  createUserWithEmailAndPassword,
  deleteUser
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  doc,
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { auth, db } from "../app/js/firebase-config.js";

const signupForm = document.querySelector("#signup-form");
const roleOptions = document.querySelector("#role-options");
const roleButtons = [...document.querySelectorAll(".role-option")];
const roleFields = [...document.querySelectorAll("[data-role-fields]")];
const passwordInput = document.querySelector("#password");
const passwordToggle = document.querySelector(".password-toggle");
const signupError = document.querySelector("#signup-error");
const signupSuccess = document.querySelector("#signup-success");
const signupSummary = document.querySelector("#signup-summary");

let selectedRole = "";

const roleLabels = {
  buyer: "Buyer",
  seller: "Seller / Producer",
  delivery: "Delivery Partner"
};

function clearFeedback() {
  signupError.hidden = true;
  signupSuccess.hidden = true;
  signupSummary.replaceChildren();
}

function selectRole(role) {
  selectedRole = role;
  roleOptions.removeAttribute("aria-invalid");

  roleButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.role === role));
  });

  roleFields.forEach((group) => {
    const active = group.dataset.roleFields === role;
    group.hidden = !active;
    group.querySelectorAll("input, select, textarea").forEach((field) => {
      field.disabled = !active;
      if (active) field.removeAttribute("aria-invalid");
    });
  });
  clearFeedback();
}

function appendSummaryRow(label, value) {
  if (!value) return;
  const term = document.createElement("dt");
  const description = document.createElement("dd");
  term.textContent = label;
  description.textContent = value;
  signupSummary.append(term, description);
}

function appendSignupSummary(formData) {
  appendSummaryRow("Account type", roleLabels[formData.get("role")]);
  appendSummaryRow("Full name", formData.get("fullName").trim());
  appendSummaryRow("Email address", formData.get("email").trim());
  appendSummaryRow("Phone / WhatsApp", formData.get("phone").trim());

  const roleSummary = {
    buyer: [
      ["Buyer type", "buyerType"],
      ["Company / store name", "companyName"],
      ["Country", "country"],
      ["City", "city"],
      ["Product interests", "productInterests"]
    ],
    seller: [
      ["Farm / brand / business name", "businessName"],
      ["Producer type", "producerType"],
      ["Dzongkhag", "dzongkhag"],
      ["Main product categories", "productCategories"],
      ["Supply type", "supplyType"]
    ],
    delivery: [
      ["Vehicle type", "vehicleType"],
      ["Operating dzongkhag or route", "operatingRoute"],
      ["Driving license number", "licenseNumber"]
    ]
  };

  roleSummary[selectedRole].forEach(([label, name]) => {
    const values = formData.getAll(name).map((value) => value.trim()).filter(Boolean);
    appendSummaryRow(label, values.join(", "));
  });

  signupSuccess.hidden = false;
}

roleButtons.forEach((button) => {
  button.addEventListener("click", () => selectRole(button.dataset.role));
});

const requestedRole = new URLSearchParams(window.location.search).get("role");
if (Object.prototype.hasOwnProperty.call(roleLabels, requestedRole)) selectRole(requestedRole);

passwordToggle.addEventListener("click", () => {
  const showPassword = passwordInput.type === "password";
  passwordInput.type = showPassword ? "text" : "password";
  passwordToggle.textContent = showPassword ? "Hide" : "Show";
  passwordToggle.setAttribute("aria-label", showPassword ? "Hide password" : "Show password");
  passwordToggle.setAttribute("aria-pressed", String(showPassword));
});

function handleFieldEdit(event) {
  if (event.target.matches("input, select, textarea") && event.target.validity.valid) {
    event.target.removeAttribute("aria-invalid");
  }
  clearFeedback();
}

signupForm.addEventListener("input", handleFieldEdit);
signupForm.addEventListener("change", handleFieldEdit);

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearFeedback();

  if (!selectedRole) {
    roleOptions.setAttribute("aria-invalid", "true");
    signupError.textContent = "Choose how you would like to join Bayul.";
    signupError.hidden = false;
    roleButtons[0].focus();
    return;
  }

  let firstInvalidField = null;
  signupForm.querySelectorAll("input, select, textarea").forEach((field) => {
    if (field.disabled) return;
    if (!field.checkValidity()) {
      field.setAttribute("aria-invalid", "true");
      if (!firstInvalidField) firstInvalidField = field;
    } else {
      field.removeAttribute("aria-invalid");
    }
  });

  if (firstInvalidField) {
    signupError.textContent = "Please correct the highlighted fields before continuing.";
    signupError.hidden = false;
    firstInvalidField.focus();
    firstInvalidField.reportValidity();
    return;
  }

  if (selectedRole === "delivery") {
    signupError.textContent = "Delivery Partner accounts are not enabled yet. Choose Buyer or Seller / Producer.";
    signupError.hidden = false;
    return;
  }

  const formData = new FormData(signupForm);
  formData.set("role", selectedRole);
  const email = String(formData.get("email")).trim().toLowerCase();
  const fullName = String(formData.get("fullName")).trim();
  const phone = String(formData.get("phone")).trim();
  const dzongkhagOrCity = selectedRole === "seller"
    ? String(formData.get("dzongkhag")).trim()
    : `${String(formData.get("city")).trim()}, ${String(formData.get("country")).trim()}`;
  const submitButton = signupForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;

  let credential = null;
  let profileSaved = false;

  try {
    credential = await createUserWithEmailAndPassword(
      auth,
      email,
      String(formData.get("password"))
    );

    const batch = writeBatch(db);
    batch.set(doc(db, "users", credential.user.uid), {
      role: selectedRole,
      fullName,
      email,
      phone,
      dzongkhagOrCity,
      status: "active",
      createdAt: serverTimestamp()
    });

    if (selectedRole === "seller") {
      batch.set(doc(db, "seller_profiles", credential.user.uid), {
        fullName,
        businessName: String(formData.get("businessName") || "").trim() || fullName,
        email,
        dzongkhag: String(formData.get("dzongkhag") || "").trim(),
        dzongkhagOrCity,
        isVerified: false,
        createdAt: serverTimestamp()
      });
    }

    await batch.commit();
    profileSaved = true;
    appendSignupSummary(formData);
    signupSuccess.querySelector("h2").textContent = "Account created";
    signupSuccess.querySelector("p").textContent =
      "Your account is ready. Opening your Bayul marketplace workspace...";

    window.setTimeout(() => window.location.assign("./app/index.html"), 800);
  } catch (error) {
    if (credential && !profileSaved) {
      try {
        await deleteUser(credential.user);
      } catch (cleanupError) {
        console.error("Could not roll back the incomplete account.", cleanupError);
      }
    }

    const messages = {
      "auth/email-already-in-use": "An account already uses this email. Sign in instead.",
      "auth/invalid-email": "Enter a valid email address.",
      "auth/weak-password": "Use at least 6 characters for your password.",
      "auth/network-request-failed": "Network error. Check your connection and try again.",
      "permission-denied": "The account could not be saved. Check Firestore rules and try again."
    };
    signupError.textContent = messages[error.code] || "Could not create the account. Please try again.";
    signupError.hidden = false;
  } finally {
    submitButton.disabled = false;
  }
});
