const loginForm = document.querySelector("#login-form");
const loginPassword = document.querySelector("#login-password");
const loginPasswordToggle = document.querySelector(".login-password-toggle");
const loginStatus = document.querySelector("#login-status");
const demoLoginForm = document.querySelector("#demo-login-form");
const demoRole = document.querySelector("#demo-role");
const demoRoles = new Set(["buyer", "seller", "delivery", "admin"]);

loginPasswordToggle.addEventListener("click", () => {
  const showPassword = loginPassword.type === "password";
  loginPassword.type = showPassword ? "text" : "password";
  loginPasswordToggle.textContent = showPassword ? "Hide" : "Show";
  loginPasswordToggle.setAttribute("aria-label", showPassword ? "Hide password" : "Show password");
  loginPasswordToggle.setAttribute("aria-pressed", String(showPassword));
});

loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  loginStatus.textContent = "Sign-in is not connected yet. Your credentials have not been sent or saved.";
  loginStatus.hidden = false;
});

demoLoginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!demoRoles.has(demoRole.value)) {
    loginStatus.textContent = "Choose a valid demo role.";
    loginStatus.hidden = false;
    return;
  }

  const dashboardUrl = new URL("./dashboard.html", window.location.href);
  dashboardUrl.searchParams.set("role", demoRole.value);
  window.location.assign(dashboardUrl);
});
