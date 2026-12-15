(() => {
  if (globalThis.__copyLinkerCaptureInitialized) return;
  globalThis.__copyLinkerCaptureInitialized = true;
  let revision = 0;
  globalThis.copyLinkerActive = false;
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.type === "PING") {
      reply({ready:true});
      syncSession();
      return;
    }
    if (message.type !== "SESSION") return;
    revision++;
    globalThis.copyLinkerActive = message.active === true;
  });
  function syncSession() {
    if (!chrome.runtime.id) return;
    const current = ++revision;
    return chrome.runtime.sendMessage({type:"IS_ACTIVE"}).then(result => {
      if (revision === current) globalThis.copyLinkerActive = result?.active === true;
    }).catch(()=>{});
  }
  syncSession();
  window.addEventListener("pageshow", event => { if (event.persisted) syncSession(); });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) syncSession();
  });
  function sensitive(el) {
    return el?.matches('input[type=password], [autocomplete*="password" i], [autocomplete*="one-time-code" i], [autocomplete*="cc-" i]');
  }
  globalThis.copyLinkerSensitive = sensitive;
  function selection(el) {
    if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) &&
        el.selectionStart != null && el.selectionEnd > el.selectionStart) {
      return el.value.slice(el.selectionStart, el.selectionEnd);
    }
    return window.getSelection()?.toString() || "";
  }

  async function capture(event) {
    if (!event.isTrusted || event.button > 0 || !chrome.runtime.id) return;
    const path = event.composedPath();
    if (path.some(n => n instanceof Element && sensitive(n))) return;
    if (!globalThis.copyLinkerActive) {
      // A page can miss SESSION while Chrome is restoring a tab.
      const field = document.activeElement;
      if ((document.getSelection?.()?.isCollapsed !== false) &&
          !(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
      await syncSession();
      if (!globalThis.copyLinkerActive) return;
    }
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    if (sensitive(el)) return;
    const text = selection(el);
    if (!text.trim()) return;
    try {
      const result = await chrome.runtime.sendMessage({type:"CAPTURE_SELECTION",text});
      if (!result?.success) console.warn("[CopyLinker]", result?.message || "Capture failed");
    } catch (error) {
      console.warn("[CopyLinker] Reload this tab to reconnect.", error);
    }
  }

  window.addEventListener("mouseup", capture, true);
  window.addEventListener("keyup", e => {
    if (e.key === "Shift" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a")) capture(e);
    if (globalThis.copyLinkerActive && e.isTrusted && e.key === "Escape" && chrome.runtime.id)
      chrome.runtime.sendMessage({type:"CANCEL_SESSION"}).catch(console.warn);
  }, true);
})();
