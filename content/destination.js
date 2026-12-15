
/* ==========================================
   CopyLinker - Destination Detection Engine
   Detects destination fields and inserts text.
========================================== */

(() => {
  "use strict";

  // Prevent duplicate initialization.
  if (window.__copyLinkerDestinationInitialized) return;
  window.__copyLinkerDestinationInitialized = true;

  let transferInProgress = false;

  // ----------------------------------------
  // Identify eligible destination elements
  // ----------------------------------------

  function getDestinationElement(target) {
    if (!(target instanceof Element)) return null;

    const element = target.closest(
      "input, textarea, [contenteditable='true'], [contenteditable='']"
    );

    if (!element || copyLinkerSensitive(element)) return null;

    if (element instanceof HTMLInputElement) {
      if (!["text","email","search","url","tel"].includes(element.type)) return null;
    }

    if (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement
    ) {
      if (element.disabled || element.readOnly) return null;
      return element;
    }

    if (element.isContentEditable) {
      return element;
    }

    return null;
  }

  // ----------------------------------------
  // Preserve destination cursor position
  // ----------------------------------------

  function saveCaret(element) {
    if (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement
    ) {
      return {
        type: "input",
        start: element.selectionStart ?? element.value.length,
        end: element.selectionEnd ?? element.value.length
      };
    }

    const selection = window.getSelection();

    if (selection && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);

      if (element.contains(range.commonAncestorContainer)) {
        return {
          type: "contenteditable",
          range: range.cloneRange()
        };
      }
    }

    return { type: "contenteditable", range: null };
  }

  // ----------------------------------------
  // Insert into input or textarea
  // ----------------------------------------

  function insertIntoInput(element, text, caret) {
    if (element instanceof HTMLInputElement) text = text.replace(/[\r\n]+/g, " ");
    const start = caret.start;
    const end = caret.end;

    const value = element.value;

    const newValue =
      value.slice(0, start) +
      text +
      value.slice(end);

    const prototype =
      element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;

    const setter = Object.getOwnPropertyDescriptor(
      prototype,
      "value"
    )?.set;

    if (!setter) return false;

    if (element.maxLength >= 0 && newValue.length > element.maxLength) return false;
    setter.call(element, newValue);

    const newPosition = start + text.length;

    if (element.selectionStart !== null) element.setSelectionRange(newPosition, newPosition);

    element.dispatchEvent(
      new Event("input", { bubbles: true })
    );

    return true;
  }

  // ----------------------------------------
  // Insert into contenteditable
  // ----------------------------------------

  function insertIntoEditable(element, text, caret) {
    const selection = window.getSelection();

    if (!selection) return false;

    if (caret.range) {
      selection.removeAllRanges();
      selection.addRange(caret.range);
    } else {
      // Place cursor at the end if no saved range exists.
      const range = document.createRange();
      range.selectNodeContents(element);
      range.collapse(false);

      selection.removeAllRanges();
      selection.addRange(range);
    }

    // Preferred insertion method for editable content.
    const inserted = document.execCommand(
      "insertText",
      false,
      text
    );

    if (inserted) return true;

    // Fallback insertion.
    const range = selection.getRangeAt(0);

    range.deleteContents();

    const textNode = document.createTextNode(text);
    range.insertNode(textNode);

    range.setStartAfter(textNode);
    range.collapse(true);

    selection.removeAllRanges();
    selection.addRange(range);

    element.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        inputType: "insertText",
        data: text
      })
    );

    return true;
  }

  // ----------------------------------------
  // Main transfer operation
  // ----------------------------------------

  async function initiateTransfer(element) {
    if (transferInProgress) return;

    transferInProgress = true;

    // Save cursor before asynchronous communication.
    const caret = saveCaret(element);
    const initialValue = element.value;
    let token, success=false;

    try {
      const response = await chrome.runtime.sendMessage({
        type: "DESTINATION_CLICK"
      });

      if (!response?.success || !response.items?.length) {
        return;
      }

      // Combine all queued selections in order.
      const combinedText = response.items
        .map(item => item.text)
        .join("\n");

      token = response.sessionId;
      if (!globalThis.copyLinkerActive || element.value !== initialValue || Date.now() >= response.deadline || !element.matches(":focus") ||
          !getDestinationElement(element) || !document.hasFocus()) return;

      if (
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement
      ) {
        success = insertIntoInput(
          element,
          combinedText,
          caret
        );
      } else if (element.isContentEditable) {
        success = insertIntoEditable(
          element,
          combinedText,
          caret
        );
      }

      if (!success) {
        console.error("[CopyLinker] Text insertion failed.");
        return;
      }

      // Notify background only after successful insertion.
      const completion = await chrome.runtime.sendMessage({
        type: "PASTE_COMPLETE",
        sessionId: response.sessionId
      });

      if (completion?.success) {
        console.log("[CopyLinker] Transfer completed.");
      }

    } catch (error) {
      console.error(
        "[CopyLinker] Destination transfer failed:",
        error
      );
    } finally {
      transferInProgress = false;
      if (token && !success) await chrome.runtime.sendMessage({type:"FAILED",sessionId:token});
    }
  }

  // ----------------------------------------
  // Destination click detection
  // ----------------------------------------

  document.addEventListener(
    "click",
    (event) => {
      const element = globalThis.copyLinkerActive && event.isTrusted && chrome.runtime.id && getDestinationElement(event.composedPath()[0]);

      if (!element) return;

      initiateTransfer(element);
    },
    true
  );

  console.log("[CopyLinker] Destination engine ready.");

})();

