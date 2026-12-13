import { signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { auth } from "../app/js/firebase-config.js";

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

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = document.querySelector("#login-email").value.trim();
  const password = loginPassword.value;
  const submitButton = loginForm.querySelector('button[type="submit"]');

  submitButton.disabled = true;
  loginStatus.textContent = "Signing in...";
  loginStatus.hidden = false;

  try {
    await signInWithEmailAndPassword(auth, email, password);
    window.location.assign("./app/index.html");
  } catch (error) {
    const messages = {
      "auth/invalid-credential": "Email or password is incorrect.",
      "auth/user-disabled": "This account has been disabled.",
      "auth/too-many-requests": "Too many attempts. Please wait and try again.",
      "auth/network-request-failed": "Network error. Check your connection and try again."
    };
    loginStatus.textContent = messages[error.code] || "Could not sign in. Please try again.";
  } finally {
    submitButton.disabled = false;
  }
});
