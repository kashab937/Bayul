const signupForm = document.querySelector("#signup-form");
const roleSelect = document.querySelector("#role");
const interestsLabel = document.querySelector("#interests-label");
const interestsField = document.querySelector("#interests");
const interestsHelp = document.querySelector("#interests-help");
const signupError = document.querySelector("#signup-error");
const signupSuccess = document.querySelector("#signup-success");
const signupSummary = document.querySelector("#signup-summary");

const interestCopy = {
  seller: {
    label: "Product categories",
    placeholder: "For example: organic honey, red rice, or herbal tea",
    help: "Optional. Tell us what you produce or offer."
  },
  buyer: {
    label: "Sourcing interests",
    placeholder: "For example: organic ingredients, crafts, or wholesale products",
    help: "Optional. Tell us what products you are interested in sourcing."
  }
};

function updateInterestField() {
  const copy = interestCopy[roleSelect.value];
  interestsLabel.textContent = copy ? copy.label : "Product categories / sourcing interests";
  interestsField.placeholder = copy ? copy.placeholder : "";
  interestsHelp.textContent = copy ? copy.help : "Optional. Tell us what you produce or would like to source.";
}

function clearFeedback() {
  signupError.hidden = true;
  signupSuccess.hidden = true;
  signupSummary.replaceChildren();
}

function appendSummaryRow(label, value) {
  const term = document.createElement("dt");
  const description = document.createElement("dd");
  term.textContent = label;
  description.textContent = value;
  signupSummary.append(term, description);
}

const requestedRole = new URLSearchParams(window.location.search).get("role");
if (requestedRole === "seller" || requestedRole === "buyer") {
  roleSelect.value = requestedRole;
}
updateInterestField();

roleSelect.addEventListener("change", () => {
  updateInterestField();
  clearFeedback();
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

  const fields = signupForm.querySelectorAll("input, select, textarea");
  let firstInvalidField = null;
  fields.forEach((field) => {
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
  const roleOption = roleSelect.options[roleSelect.selectedIndex];
  appendSummaryRow("Account type", roleOption.textContent);
  appendSummaryRow("Full name", formData.get("fullName").trim());

  const businessName = formData.get("businessName").trim();
  if (businessName) appendSummaryRow("Business / Farm / Company", businessName);

  appendSummaryRow("Country", formData.get("country").trim());
  appendSummaryRow("Email", formData.get("email").trim());

  const interests = formData.get("interests").trim();
  if (interests) appendSummaryRow(interestsLabel.textContent, interests);

  signupSuccess.hidden = false;
});
