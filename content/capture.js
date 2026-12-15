
/* ==========================================
   CopyLinker - Selection Capture Engine
   Automatically captures selected text.
========================================== */

(() => {
  "use strict";

  // Prevent duplicate initialization.
  if (window.__copyLinkerCaptureInitialized) return;
  window.__copyLinkerCaptureInitialized = true;

  let lastCapturedText = "";
  let lastCapturedAt = 0;
  let captureTimer = null;

  const DUPLICATE_WINDOW = 800;

  // ----------------------------------------
  // Get selected text
  // ----------------------------------------

  function getSelectedText() {
    const activeElement = document.activeElement;
    if (activeElement?.matches?.('input[type=password], [autocomplete*="password" i], [autocomplete*="one-time-code" i], [autocomplete*="cc-" i]')) return "";

    // Handle input and textarea selections.
    if (
      activeElement instanceof HTMLInputElement ||
      activeElement instanceof HTMLTextAreaElement
    ) {
      const start = activeElement.selectionStart;
      const end = activeElement.selectionEnd;

      if (start !== null && end !== null && start !== end) {
        return activeElement.value.substring(start, end).trim();
      }
    }

    // Handle normal webpage text selections.
    const selection = window.getSelection();

    if (!selection || selection.isCollapsed) {
      return "";
    }

    return selection.toString().trim();
  }

  // ----------------------------------------
  // Capture and send selection
  // ----------------------------------------

  async function captureSelection() {
    const selectedText = getSelectedText();

    if (!selectedText) return;

    // Avoid repeated captures from mouseup + keyup.
    const now = Date.now();

    if (
      selectedText === lastCapturedText &&
      now - lastCapturedAt < DUPLICATE_WINDOW
    ) {
      return;
    }

    lastCapturedText = selectedText;
    lastCapturedAt = now;

    try {
      const response = await chrome.runtime.sendMessage({
        type: "CAPTURE_SELECTION",
        text: selectedText
      });

      if (response?.success) {
        console.log(
          `[CopyLinker] Captured selection. Queue: ${response.queueCount}`
        );
      }
    } catch (error) {
      console.error(
        "[CopyLinker] Selection capture failed:",
        error
      );
    }
  }

  // ----------------------------------------
  // Schedule capture
  // ----------------------------------------

  function scheduleCapture() {
    clearTimeout(captureTimer);

    captureTimer = setTimeout(() => {
      captureSelection();
    }, 150);
  }

  // ----------------------------------------
  // Mouse-based selection
  // ----------------------------------------

  document.addEventListener(
    "mouseup",
    scheduleCapture,
    true
  );

  // ----------------------------------------
  // Keyboard-based selection
  // ----------------------------------------

  document.addEventListener(
    "keyup",
    (event) => {
      const selectionKeys = [
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Home",
        "End",
        "PageUp",
        "PageDown",
        "a"
      ];

      if (
        event.shiftKey ||
        (event.ctrlKey && event.key.toLowerCase() === "a") ||
        (event.metaKey && event.key.toLowerCase() === "a") ||
        selectionKeys.includes(event.key)
      ) {
        scheduleCapture();
      }
    },
    true
  );

  // ----------------------------------------
  // Reset duplicate protection when selection
  // is cleared.
  // ----------------------------------------

  document.addEventListener(
    "selectionchange",
    () => {
      if (!getSelectedText()) {
        lastCapturedText = "";
        lastCapturedAt = 0;
      }
    }
  );


  // ----------------------------------------
  // Escape key - Cancel active session
  // ----------------------------------------

  document.addEventListener("keydown", async (event) => {
    if (event.key !== "Escape") return;

    try {
      const response = await chrome.runtime.sendMessage({
        type: "CANCEL_SESSION"
      });

      if (response?.success) {
        console.log("[CopyLinker] Session cancelled.");
      }
    } catch (error) {
      console.error("[CopyLinker] Cancellation failed:", error);
    }
  }, true);


  console.log("[CopyLinker] Selection capture engine ready.");

})();
