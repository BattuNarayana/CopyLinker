// ==========================================
// CopyLinker v1.1 - Destination Engine
// Secure Text Insertion & Transfer Recovery
// ==========================================

(() => {
  "use strict";

  // ----------------------------------------
  // Prevent duplicate initialization
  // ----------------------------------------

  if (window.__copyLinkerDestinationInitialized) {
    return;
  }

  window.__copyLinkerDestinationInitialized = true;

  // ----------------------------------------
  // Configuration
  // ----------------------------------------

  let transferInProgress = false;
  let contextInvalidated = false;
  let interactionId = 0;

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

    interactionId++;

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
        "[CopyLinker] Communication failed:",
        messageText
      );

      return null;
    }
  }

  // ----------------------------------------
  // Sensitive destination protection
  // ----------------------------------------

  function isSensitiveElement(element) {
    if (!(element instanceof Element)) {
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

    return SENSITIVE_PATTERN.test(metadata);
  }

  // ----------------------------------------
  // Validate destination element
  // ----------------------------------------

  function isEligibleElement(element) {
    if (!(element instanceof HTMLElement)) {
      return false;
    }

    if (!element.isConnected) {
      return false;
    }

    if (
      element.closest(
        '[inert], [aria-disabled="true"], ' +
        '[aria-readonly="true"], [hidden]'
      )
    ) {
      return false;
    }

    if (isSensitiveElement(element)) {
      return false;
    }

    if (element instanceof HTMLInputElement) {
      if (
        !ALLOWED_INPUT_TYPES.has(element.type)
      ) {
        return false;
      }

      return (
        !element.disabled &&
        !element.readOnly &&
        !element.matches(":disabled")
      );
    }

    if (
      element instanceof HTMLTextAreaElement
    ) {
      return (
        !element.disabled &&
        !element.readOnly &&
        !element.matches(":disabled")
      );
    }

    return element.isContentEditable;
  }

  // ----------------------------------------
  // Identify destination from click
  // ----------------------------------------

  function getDestinationElement(event) {
    const path = event.composedPath();

    for (const target of path) {
      if (!(target instanceof HTMLElement)) {
        continue;
      }

      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement
      ) {
        return isEligibleElement(target)
          ? target
          : null;
      }

      if (
        target.getAttribute("contenteditable") ===
        "false"
      ) {
        return null;
      }

      if (target.isContentEditable) {
        let editor = target;

        // Locate the outer editing host.

        while (
          editor.parentElement &&
          editor.parentElement.isContentEditable
        ) {
          editor = editor.parentElement;
        }

        if (
          isSensitiveElement(target) ||
          !isEligibleElement(editor)
        ) {
          return null;
        }

        return editor;
      }
    }

    return null;
  }

  // ----------------------------------------
  // Retrieve deeply focused element
  // ----------------------------------------

  function getFocusedElement() {
    let element = document.activeElement;

    while (
      element?.shadowRoot?.activeElement
    ) {
      element = element.shadowRoot.activeElement;
    }

    return element;
  }

  // ----------------------------------------
  // Verify destination focus
  // ----------------------------------------

  function hasDestinationFocus(element) {
    if (
      !document.hasFocus() ||
      document.visibilityState !== "visible"
    ) {
      return false;
    }

    const focused = getFocusedElement();

    return (
      focused === element ||
      (
        element.isContentEditable &&
        element.contains(focused)
      )
    );
  }

  // ----------------------------------------
  // Save caret position
  // ----------------------------------------

  function saveCaret(element) {
    if (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement
    ) {
      const start = element.selectionStart;
      const end = element.selectionEnd;

      if (start === null || end === null) {
        return null;
      }

      return {
        type: "input",
        start,
        end,
        originalValue: element.value
      };
    }

    if (element.isContentEditable) {
      const selection = window.getSelection();

      if (
        !selection ||
        selection.rangeCount === 0
      ) {
        return null;
      }

      const range = selection.getRangeAt(0);

      if (
        !element.contains(range.startContainer) ||
        !element.contains(range.endContainer)
      ) {
        return null;
      }

      return {
        type: "contenteditable",
        range: range.cloneRange(),
        originalText: element.textContent
      };
    }

    return null;
  }

  // ----------------------------------------
  // Verify that user has not changed caret
  // or modified the destination
  // ----------------------------------------

  function isCaretUnchanged(element, caret) {
    if (caret.type === "input") {
      return (
        element.value === caret.originalValue &&
        element.selectionStart === caret.start &&
        element.selectionEnd === caret.end
      );
    }

    const selection = window.getSelection();

    if (
      !selection ||
      selection.rangeCount === 0 ||
      element.textContent !== caret.originalText
    ) {
      return false;
    }

    const current = selection.getRangeAt(0);

    return (
      current.startContainer ===
        caret.range.startContainer &&
      current.startOffset ===
        caret.range.startOffset &&
      current.endContainer ===
        caret.range.endContainer &&
      current.endOffset ===
        caret.range.endOffset
    );
  }

  // ----------------------------------------
  // Insert into input or textarea
  // ----------------------------------------

  function insertIntoInput(element, text, caret) {
    const start = caret.start;
    const end = caret.end;

    const originalValue = element.value;

    // Single-line inputs cannot preserve
    // line breaks between queued snippets.

    const insertionText =
      element instanceof HTMLInputElement
        ? text.replace(/\r\n|\r|\n/g, " ")
        : text.replace(/\r\n|\r/g, "\n");

    const newValue =
      originalValue.slice(0, start) +
      insertionText +
      originalValue.slice(end);

    // Respect field length restrictions.

    if (
      element.maxLength >= 0 &&
      newValue.length > element.maxLength
    ) {
      return false;
    }

    const prototype =
      element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;

    const setter = Object.getOwnPropertyDescriptor(
      prototype,
      "value"
    )?.set;

    if (!setter) {
      return false;
    }

    // Use the native value setter for improved
    // compatibility with controlled inputs.

    setter.call(element, newValue);

    // Verify browser accepted the value.

    if (element.value !== newValue) {
      setter.call(element, originalValue);

      element.setSelectionRange(start, end);

      return false;
    }

    const newPosition =
      start + insertionText.length;

    element.setSelectionRange(
      newPosition,
      newPosition
    );

    // Notify application-level input listeners.

    element.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        composed: true,
        inputType: "insertText",
        data: insertionText
      })
    );

    return element.value === newValue;
  }

  // ----------------------------------------
  // Insert into contenteditable editors
  // ----------------------------------------

  function insertIntoEditable(
    element,
    text,
    caret
  ) {
    const selection = window.getSelection();

    if (!selection || !caret.range) {
      return false;
    }

    const range = caret.range;

    // Prevent insertion outside the editor.

    if (
      !element.contains(range.startContainer) ||
      !element.contains(range.endContainer)
    ) {
      return false;
    }

    selection.removeAllRanges();
    selection.addRange(range);

    const originalText = element.textContent;

    let inserted = false;

    // Use browser editing behavior where
    // available to preserve editor interaction.

    try {
      inserted = document.execCommand(
        "insertText",
        false,
        text
      );

    } catch {
      return false;
    }

    if (!inserted) {
      return false;
    }

    // Basic verification that content changed.

    return element.textContent !== originalText;
  }

  // ----------------------------------------
  // Notify successful transfer
  // ----------------------------------------

  async function completeTransfer(transferId) {
    const response = await sendMessage({
      type: "PASTE_COMPLETE",
      transferId
    });

    if (response?.success) {
      console.log(
        "[CopyLinker] Transfer completed."
      );

      return true;
    }

    console.warn(
      "[CopyLinker] Text inserted, but " +
      "completion acknowledgement failed."
    );

    return false;
  }

  // ----------------------------------------
  // Notify failed transfer
  // ----------------------------------------

  async function failTransfer(transferId) {
    const response = await sendMessage({
      type: "PASTE_FAILED",
      transferId
    });

    if (response?.success) {
      console.warn(
        "[CopyLinker] Transfer failed. " +
        "Queue preserved for retry."
      );
    }
  }

  // ----------------------------------------
  // Main transfer operation
  // ----------------------------------------

  async function initiateTransfer(element) {
    if (
      transferInProgress ||
      contextInvalidated
    ) {
      return;
    }

    transferInProgress = true;

    const currentInteraction = interactionId;

    let transferId = null;
    let inserted = false;

    try {

      // Request queued content.

      const response = await sendMessage({
        type: "DESTINATION_CLICK"
      });

      if (!response?.success) {
        return;
      }

      transferId = response.transferId;

      if (
        typeof transferId !== "string" ||
        !transferId
      ) {
        return;
      }

      // Validate queue received from worker.

      if (
        !Array.isArray(response.items) ||
        response.items.length === 0 ||
        response.items.some(
          item => typeof item?.text !== "string"
        )
      ) {
        return;
      }

      // Verify that the intended destination
      // is still valid after communication.

      if (
        currentInteraction !== interactionId ||
        !isContextValid() ||
        !isEligibleElement(element) ||
        !hasDestinationFocus(element)
      ) {
        return;
      }

const caret = saveCaret(element);

if (!caret) {
  return;
}

      // Combine snippets in selection order.

      const combinedText = response.items
        .map(item => item.text)
        .join("\n");

      if (!combinedText.trim()) {
        return;
      }

      // Insert into standard text fields.

      if (
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement
      ) {
        inserted = insertIntoInput(
          element,
          combinedText,
          caret
        );
      }

      // Insert into editable webpage elements.

      else if (element.isContentEditable) {
        inserted = insertIntoEditable(
          element,
          combinedText,
          caret
        );
      }

      if (!inserted) {
        return;
      }

      // Notify worker only after insertion.

      await completeTransfer(transferId);

    } catch (error) {
      console.error(
        "[CopyLinker] Destination transfer failed:",
        error?.message || "Unexpected error."
      );

    } finally {
      try {
        // Preserve queue on failed insertion.

        if (transferId && !inserted) {
          await failTransfer(transferId);
        }

      } finally {
        transferInProgress = false;
      }
    }
  }

  // ----------------------------------------
  // Detect additional user interactions
  // ----------------------------------------

  document.addEventListener(
    "pointerdown",
    event => {
      if (!event.isTrusted) return;

      interactionId++;
    },
    listenerOptions
  );

  document.addEventListener(
    "keydown",
    event => {
      if (!event.isTrusted) return;

      interactionId++;
    },
    listenerOptions
  );

  window.addEventListener(
    "blur",
    () => {
      interactionId++;
    },
    {
      signal: controller.signal
    }
  );


  // Cancel pending insertion when the user
  // edits content or changes focus.

  for (const name of ["input", "focusout"]) {
    document.addEventListener(
      name,
      () => {
        interactionId++;
      },
      listenerOptions
    );
  }
  // ----------------------------------------
  // Destination click detection
  // ----------------------------------------

  document.addEventListener(
    "click",
    event => {
      // Ignore programmatically generated clicks.

      if (!event.isTrusted) return;

      // Only accept primary mouse clicks.

      if (event.button !== 0) return;

      if (transferInProgress) return;

      const element = getDestinationElement(
        event
      );

      if (!element) return;

      if (!hasDestinationFocus(element)) {
        return;
      }

      initiateTransfer(element);
    },
    listenerOptions
  );

  console.log(
    "[CopyLinker] Destination engine ready."
  );

})();