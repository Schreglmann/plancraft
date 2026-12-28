import { useEffect, useRef, useState } from "react";
const supported =
  import.meta.env.PROD &&
  location.protocol !== "file:" &&
  window.isSecureContext &&
  "serviceWorker" in navigator;
if (supported)
  navigator.serviceWorker
    .register("./sw.js", { updateViaCache: "none" })
    .catch(() => console.warn("Plancraft: Offline-Start nicht verfügbar."));
export function useOffline() {
  const [status, set] = useState("Offline-Start wird geprüft …");
  const cancel = useRef(() => {});
  function check(repair = false) {
    cancel.current();
    const worker = navigator.serviceWorker.controller;
    if (!worker) {
      set("Offline-Start nicht verfügbar");
      return;
    }
    const { port1, port2 } = new MessageChannel();
    const timer = setTimeout(() => finish(false), repair ? 20000 : 5000);
    const stop = () => {
      port1.close();
      clearTimeout(timer);
    };
    cancel.current = stop;
    function finish(ok: boolean) {
      stop();
      set(ok ? "Offline-Start bereit" : "Offline-Start nicht verfügbar");
    }
    set("Offline-Start wird geprüft …");
    port1.onmessage = (e) => finish(e.data === true);
    try {
      worker.postMessage(repair ? "repair-shell" : "check-shell", [port2]);
    } catch {
      finish(false);
    }
  }
  useEffect(() => {
    if (!supported) return;
    const update = () => check();
    update();
    navigator.serviceWorker.addEventListener("controllerchange", update);
    return () => {
      cancel.current();
      navigator.serviceWorker.removeEventListener("controllerchange", update);
    };
  }, []);
  return {
    visible: import.meta.env.PROD && location.protocol !== "file:",
    status: supported
      ? status
      : "Offline-Start erfordert HTTPS und Service Worker",
    repair:
      supported &&
      status === "Offline-Start nicht verfügbar" &&
      navigator.serviceWorker.controller
        ? () => check(true)
        : undefined,
  };
}
