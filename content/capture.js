// ==========================================
// CopyLinker v1.1 - Selection Capture Engine
// Privacy-Aware Text Selection Management
// ==========================================

(() => {
  "use strict";

  // ----------------------------------------
  // Prevent duplicate initialization
  // ----------------------------------------

  if (window.__copyLinkerCaptureInitialized) {
    return;
  }

  window.__copyLinkerCaptureInitialized = true;

  // ----------------------------------------
  // Configuration
  // ----------------------------------------

  const MAX_TEXT_LENGTH = 20_000;
  const KEYBOARD_DELAY = 250;

  let captureTimer = null;
  let operationId = 0;
  let contextInvalidated = false;
  let mouseSelectionStarted = false;

  const controller = new AbortController();

  const listenerOptions = {
    capture: true,
    signal: controller.signal
  };

  // ----------------------------------------
  // Supported input types
  // ----------------------------------------

  const ALLOWED_INPUT_TYPES = new Set([
    "text",
    "search",
    "url",
    "tel"
  ]);

  // ----------------------------------------
  // Sensitive field identification
  // ----------------------------------------

  const SENSITIVE_PATTERN =
    /password|passwd|passcode|one[-_\s]?time|otp|verification[-_\s]?code|security[-_\s]?code|cvv|cvc|card[-_\s]?(number|no)|credit[-_\s]?card|debit[-_\s]?card|(?:^|[^a-z])pin(?:$|[^a-z])|secret|api[-_\s]?key|access[-_\s]?token|auth[-_\s]?token|recovery[-_\s]?code/i;

  // ----------------------------------------
  // Extension context validation
  // ----------------------------------------

  function isContextValid() {
    if (contextInvalidated) {
      return false;
    }

    try {
      return Boolean(
        globalThis.chrome?.runtime?.id &&
        typeof chrome.runtime.sendMessage === "function"
      );
    } catch {
      return false;
    }
  }

  // ----------------------------------------
  // Clean up invalidated content scripts
  // ----------------------------------------

  function invalidateContext() {
    if (contextInvalidated) return;

    contextInvalidated = true;

    clearTimeout(captureTimer);

    operationId++;
    mouseSelectionStarted = false;

    controller.abort();

    console.warn(
      "[CopyLinker] Extension updated or reloaded. " +
      "Refresh this webpage to reconnect."
    );
  }

  // ----------------------------------------
  // Safe background communication
  // ----------------------------------------

  async function sendMessage(message) {
    if (!isContextValid()) {
      invalidateContext();
      return null;
    }

    try {
      return await chrome.runtime.sendMessage(
        message
      );

    } catch (error) {
      const messageText = String(
        error?.message || error
      );

      if (
        !isContextValid() ||
        messageText.includes(
          "Extension context invalidated"
        )
      ) {
        invalidateContext();
        return null;
      }

      console.warn(
        "[CopyLinker] Background communication failed:",
        messageText
      );

      return null;
    }
  }

  // ----------------------------------------
  // Check whether an element is sensitive
  // ----------------------------------------

  function isSensitiveElement(element) {
    if (!(element instanceof Element)) {
      return false;
    }

    if (
      element instanceof HTMLInputElement &&
      !ALLOWED_INPUT_TYPES.has(element.type)
    ) {
      return true;
    }

    const autocomplete = (
      element.getAttribute("autocomplete") || ""
    ).toLowerCase();

    const sensitiveAutocomplete =
      /(?:^|\s)(?:current-password|new-password|one-time-code|cc-[^\s]+)(?:\s|$)/;

    if (
      sensitiveAutocomplete.test(autocomplete)
    ) {
      return true;
    }

    const metadata = [
      element.getAttribute("name"),
      element.getAttribute("id"),
      element.getAttribute("placeholder"),
      element.getAttribute("aria-label"),
      element.getAttribute("data-testid")
    ]
      .filter(Boolean)
      .join(" ");

    if (SENSITIVE_PATTERN.test(metadata)) {
      return true;
    }

    return false;
  }

  // ----------------------------------------
  // Check current selection environment
  // ----------------------------------------

  function isSensitiveContext(element) {
    if (!(element instanceof Element)) {
      return false;
    }

    const field = element.closest(
      "input, textarea, [contenteditable], " +
      "[role='textbox']"
    );

    if (field && isSensitiveElement(field)) {
      return true;
    }

    return false;
  }

  // ----------------------------------------
  // Retrieve selected text safely
  // ----------------------------------------

  function getSelectedText() {
    const activeElement = document.activeElement;

    if (isSensitiveContext(activeElement)) {
      return "";
    }

    // Standard inputs and textareas.

    if (
      activeElement instanceof HTMLInputElement ||
      activeElement instanceof HTMLTextAreaElement
    ) {
      const start = activeElement.selectionStart;
      const end = activeElement.selectionEnd;

      if (
        start === null ||
        end === null ||
        start === end
      ) {
        return "";
      }

      return activeElement.value.substring(
        start,
        end
      );
    }

    // Regular webpage selections.

    const selection = window.getSelection();

    if (
      !selection ||
      selection.isCollapsed ||
      selection.rangeCount === 0
    ) {
      return "";
    }

    const anchorElement =
      selection.anchorNode instanceof Element
        ? selection.anchorNode
        : selection.anchorNode?.parentElement;

    const focusElement =
      selection.focusNode instanceof Element
        ? selection.focusNode
        : selection.focusNode?.parentElement;

    if (
      isSensitiveContext(anchorElement) ||
      isSensitiveContext(focusElement)
    ) {
      return "";
    }

    // Preserve whitespace and indentation.

    return selection.toString();
  }

  // ----------------------------------------
  // Capture selected text
  // ----------------------------------------

  async function captureSelection(requestId) {
    if (
      contextInvalidated ||
      requestId !== operationId
    ) {
      return;
    }

    // Check session eligibility before
    // accessing selected text.

    const status = await sendMessage({
      type: "GET_CAPTURE_STATUS"
    });

    if (
      !status?.success ||
      !status.enabled ||
      !status.sessionId ||
      requestId !== operationId
    ) {
      return;
    }

    const selectedText = getSelectedText();

    // Reject empty or whitespace-only content.

    if (
      !selectedText ||
      !selectedText.trim()
    ) {
      return;
    }

    // Enforce individual selection limit.

    if (selectedText.length > MAX_TEXT_LENGTH) {
      console.warn(
        "[CopyLinker] Selection exceeds " +
        "20,000 characters."
      );

      return;
    }

    // Ensure the capture is still current.

    if (requestId !== operationId) {
      return;
    }

    // Send selection with session validation.

    const response = await sendMessage({
      type: "CAPTURE_SELECTION",
      text: selectedText,
      sessionId: status.sessionId
    });

    if (!response) return;

    if (response.success) {
      console.log(
        "[CopyLinker] Selection captured. Queue:",
        response.queueCount
      );
    } else {
      console.warn(
        "[CopyLinker] Capture rejected:",
        response.message
      );
    }
  }

  // ----------------------------------------
  // Cancel pending capture
  // ----------------------------------------

  function cancelPendingCapture() {
    clearTimeout(captureTimer);

    captureTimer = null;

    operationId++;
  }

  // ----------------------------------------
  // Schedule keyboard capture
  // ----------------------------------------

  function scheduleKeyboardCapture() {
    cancelPendingCapture();

    const requestId = operationId;

    captureTimer = setTimeout(() => {
      captureSelection(requestId).catch(() => {
        console.warn(
          "[CopyLinker] Keyboard capture failed."
        );
      });
    }, KEYBOARD_DELAY);
  }

  // ----------------------------------------
  // Mouse selection start
  // ----------------------------------------

  document.addEventListener(
    "mousedown",
    event => {
      if (!event.isTrusted) return;

      if (event.button !== 0) return;

      cancelPendingCapture();

      mouseSelectionStarted =
        !isSensitiveContext(event.target);
    },
    listenerOptions
  );

  // ----------------------------------------
  // Mouse selection completion
  // ----------------------------------------

  document.addEventListener(
    "mouseup",
    event => {
      if (!event.isTrusted) return;

      if (event.button !== 0) return;

      if (!mouseSelectionStarted) return;

      mouseSelectionStarted = false;

      if (isSensitiveContext(event.target)) {
        return;
      }

      cancelPendingCapture();

      const requestId = operationId;

      // Capture immediately after mouse release.
      // Avoid the previous 150ms delay.

      captureSelection(requestId).catch(() => {
        console.warn(
          "[CopyLinker] Mouse capture failed."
        );
      });
    },
    listenerOptions
  );

  // ----------------------------------------
  // Keyboard-based selection
  // ----------------------------------------

  document.addEventListener(
    "keyup",
    event => {
      if (!event.isTrusted) return;

      if (event.isComposing) return;

      if (isSensitiveContext(event.target)) {
        return;
      }

      const selectionKeys = [
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Home",
        "End",
        "PageUp",
        "PageDown"
      ];

      const shiftSelection =
        event.shiftKey &&
        selectionKeys.includes(event.key);

      const selectAll =
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "a";

      if (shiftSelection || selectAll) {
        scheduleKeyboardCapture();
      }
    },
    listenerOptions
  );

  // ----------------------------------------
  // Escape key - Session cancellation
  // ----------------------------------------

  document.addEventListener(
    "keydown",
    async event => {
      if (!event.isTrusted) return;

      if (
        event.key !== "Escape" ||
        event.repeat
      ) {
        return;
      }

      cancelPendingCapture();

      mouseSelectionStarted = false;

      const response = await sendMessage({
        type: "CANCEL_SESSION"
      });

      if (response?.success) {
        console.log(
          "[CopyLinker] Session cancelled."
        );
      }
    },
    listenerOptions
  );

  // ----------------------------------------
  // Reset incomplete mouse interactions
  // ----------------------------------------

  window.addEventListener(
    "blur",
    () => {
      mouseSelectionStarted = false;
    },
    {
      signal: controller.signal
    }
  );

  console.log(
    "[CopyLinker] Selection capture engine ready."
  );

})();