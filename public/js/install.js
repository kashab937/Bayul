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

const serviceWorkerUrl = document.currentScript
  ? new URL("../service-worker.js", document.currentScript.src)
  : null;

if ("serviceWorker" in navigator && serviceWorkerUrl) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(serviceWorkerUrl).catch((error) => {
      console.error("Could not register the Bayul service worker.", error);
    });
  });
}
