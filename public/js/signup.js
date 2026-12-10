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

function submitRegistration(formData) {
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

signupForm.addEventListener("submit", (event) => {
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

  const formData = new FormData(signupForm);
  formData.set("role", selectedRole);
  submitRegistration(formData);
});
