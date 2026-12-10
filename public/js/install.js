const installButtons = document.querySelectorAll(".install-button");
const installStatus = document.querySelector(".install-status");
let deferredInstallPrompt = null;

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installButtons.forEach((button) => {
    button.hidden = false;
  });
});

installButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      return;
    }

    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIOS) {
      if (installStatus) installStatus.textContent = "Tap Share, then \"Add to Home Screen\".";
    } else {
      if (installStatus) installStatus.textContent = "Use your browser menu, then \"Install app\".";
    }
  });
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  if (installStatus) installStatus.textContent = "Bayul app installed. Open it from your home screen to sign in.";
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {
      if (installStatus) installStatus.textContent = "Offline installation is not available on this connection.";
    });
  });
}
