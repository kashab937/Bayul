const loginForm = document.querySelector("#login-form");
const loginPassword = document.querySelector("#login-password");
const loginPasswordToggle = document.querySelector(".login-password-toggle");
const loginStatus = document.querySelector("#login-status");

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
