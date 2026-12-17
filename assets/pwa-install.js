(() => {
  "use strict";

  const button = document.getElementById("pwa-install");
  const status = document.getElementById("pwa-install-status");
  if (!button || !status) return;

  let installEvent = null;
  const isInstalled = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches ||
    navigator.standalone === true;

  function setStatus(message) {
    status.textContent = message;
  }

  function refreshButton() {
    if (isInstalled()) {
      button.textContent = "JARVIS installed";
      button.disabled = true;
      setStatus("JARVIS is installed on this device.");
    } else {
      button.textContent = "Install JARVIS";
      button.disabled = false;
    }
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installEvent = event;
    refreshButton();
    setStatus("JARVIS is ready to install.");
  });

  button.addEventListener("click", async () => {
    if (isInstalled()) {
      setStatus("JARVIS is already installed.");
      return;
    }

    if (!installEvent) {
      const ua = navigator.userAgent;
      if (/iPhone|iPad|iPod/i.test(ua)) {
        setStatus("On iPhone or iPad: open Share, then choose Add to Home Screen.");
      } else {
        setStatus("In Chrome or Brave, open the browser menu ⋮ and choose Install JARVIS or Install page as app. If that option is missing, reload this page after the site finishes publishing.");
      }
      return;
    }

    button.disabled = true;
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      installEvent = null;
      if (choice && choice.outcome === "accepted") {
        setStatus("JARVIS installation was accepted by the browser.");
      } else {
        setStatus("Installation was canceled. You can install JARVIS later from the browser menu.");
      }
    } catch (error) {
      setStatus("The browser could not open the installation prompt. Use the browser menu to install JARVIS.");
    } finally {
      refreshButton();
    }
  });

  window.addEventListener("appinstalled", () => {
    installEvent = null;
    refreshButton();
    setStatus("JARVIS was installed successfully.");
  });

  refreshButton();

  if ("serviceWorker" in navigator && window.isSecureContext) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js", { scope: "./", updateViaCache: "none" })
        .then((registration) => registration.update().catch(() => {}))
        .catch(() => setStatus("App install is available, but offline support could not be enabled."));
    }, { once: true });
  }
})();
