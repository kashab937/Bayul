const installButtons = document.querySelectorAll(".install-button");
const installStatuses = document.querySelectorAll(".install-status");
const appRequired = document.querySelector("#app-required");
const signupAppContent = document.querySelector("#signup-app-content");
const signupAppReturn = document.querySelector("#signup-app-return");
let deferredInstallPrompt = null;

function setInstallStatus(message) {
  installStatuses.forEach((status) => {
    status.textContent = message;
  });
}

function isInstalledApp() {
  return window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;
}

const installed = isInstalledApp();
document.body.classList.toggle("is-installed-app", installed);

if (installed) {
  const siteHeader = document.querySelector(".site-header");
  const siteFooter = document.querySelector("footer");
  if (siteHeader) siteHeader.remove();
  if (siteFooter) siteFooter.remove();
}

if (appRequired && signupAppContent) {
  appRequired.hidden = installed;
  signupAppContent.hidden = !installed;
  signupAppReturn.hidden = !installed;
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
});

installButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    if (!deferredInstallPrompt) {
      if (window.location.protocol === "file:" || !window.isSecureContext) {
        setInstallStatus("Open Bayul from its HTTPS website or a localhost server to install it; local files cannot be installed.");
        return;
      }

      if (isInstalledApp()) {
        setInstallStatus("Bayul is already installed. Open it from your apps list.");
        return;
      }

      const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
      setInstallStatus(isIOS
        ? "Tap Share, then choose Add to Home Screen."
        : "Choose Install app or Add to Home Screen from your browser menu.");
      return;
    }

    const installPrompt = deferredInstallPrompt;
    deferredInstallPrompt = null;

    try {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      setInstallStatus(outcome === "accepted"
        ? "After installation, open Bayul from your apps list to sign up."
        : "Installation was canceled.");
    } catch (error) {
      console.error("Could not start the Bayul install prompt.", error);
      setInstallStatus("Bayul could not be installed from this browser.");
    }
  });
});

window.addEventListener("appinstalled", () => {
  setInstallStatus("Bayul is installed. Open it from your apps list to sign up.");
  deferredInstallPrompt = null;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.error("Could not register the Bayul service worker.", error);
      setInstallStatus("Bayul app installation is unavailable on this connection.");
    });
  });
}
