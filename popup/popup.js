// ==========================================
// CopyLinker v1.1 - Popup Controller
// Session, Queue & UI State Management
// ==========================================

"use strict";

document.addEventListener("DOMContentLoaded", () => {

  // ----------------------------------------
  // DOM Elements
  // ----------------------------------------

  const elements = {
    body: document.body,

    toggleButton:
      document.getElementById("toggleButton"),

    clearButton:
      document.getElementById("clearButton"),

    statusBadge:
      document.getElementById("statusBadge"),

    sourceInfo:
      document.getElementById("sourceInfo"),

    destInfo:
      document.getElementById("destInfo"),

    statusTitle:
      document.getElementById("statusTitle"),

    statusDescription:
      document.getElementById("statusDescription"),

    queueCount:
      document.getElementById("queueCount"),

    queueList:
      document.getElementById("queueList"),

    version:
      document.querySelector(".version")
  };

  // ----------------------------------------
  // Configuration
  // ----------------------------------------

  const STORAGE_KEY = "copyLinkerState";

  let currentState = null;
  let actionInProgress = false;
  let renderVersion = 0;
  let refreshVersion = 0;
  let errorTimer = null;

  // ----------------------------------------
  // Validate Required UI Elements
  // ----------------------------------------

  const requiredElements = [
    "toggleButton",
    "clearButton",
    "statusBadge",
    "sourceInfo",
    "destInfo",
    "statusTitle",
    "statusDescription",
    "queueCount",
    "queueList"
  ];

  for (const name of requiredElements) {
    if (!elements[name]) {
      console.error(
        `[CopyLinker] Missing UI element: ${name}`
      );

      return;
    }
  }

  // ----------------------------------------
  // Display Extension Version
  // ----------------------------------------

  function initializeVersion() {
    try {
      const manifest = chrome.runtime.getManifest();

      if (elements.version) {
        elements.version.textContent =
          `v${manifest.version}`;
      }

    } catch {
      console.warn(
        "[CopyLinker] Unable to retrieve version."
      );
    }
  }

  // ----------------------------------------
  // Background Communication
  // ----------------------------------------

  async function sendMessage(type) {
    try {
      const response =
        await chrome.runtime.sendMessage({
          type
        });

      if (!response) {
        return {
          success: false,
          message: "Background service unavailable."
        };
      }

      return response;

    } catch (error) {
      console.error(
        "[CopyLinker] Communication failed:",
        error?.message
      );

      return {
        success: false,
        message: "Unable to connect to CopyLinker."
      };
    }
  }

  // ----------------------------------------
  // Error Feedback
  // ----------------------------------------

  function showError(message) {
    clearTimeout(errorTimer);

    elements.statusDescription.textContent =
      message;

    elements.statusDescription.style.color =
      "#ff8a80";

    errorTimer = setTimeout(() => {
      elements.statusDescription.style.color = "";

      if (currentState) {
        updateStatus(currentState);
      }

    }, 3500);
  }

  // ----------------------------------------
  // Reset Error Feedback
  // ----------------------------------------

  function clearError() {
    clearTimeout(errorTimer);

    elements.statusDescription.style.color = "";
  }

  // ----------------------------------------
  // Retrieve Browser Tab Information
  // ----------------------------------------

  async function getTabTitle(tabId) {
    if (!Number.isInteger(tabId)) {
      return null;
    }

    try {
      const tab = await chrome.tabs.get(tabId);

      if (tab.title?.trim()) {
        return tab.title.trim();
      }

      return `Tab ${tabId}`;

    } catch {
      return "Tab unavailable";
    }
  }

  // ----------------------------------------
  // Update Tab Information
  // ----------------------------------------

  async function updateTabInfo(state, version) {
    const sourceId = state.sourceTabId;
    const destinationId = state.destinationTabId;

    // Default source text.

    elements.sourceInfo.textContent =
      state.active
        ? "Select text in any tab"
        : "No active source";

    elements.sourceInfo.removeAttribute("title");

    // Default destination text.

    elements.destInfo.textContent =
      state.active
        ? "Waiting for destination"
        : "Next text field you click";

    elements.destInfo.removeAttribute("title");

    if (!state.active) {
      return;
    }

    const [sourceTitle, destinationTitle] =
      await Promise.all([
        getTabTitle(sourceId),
        getTabTitle(destinationId)
      ]);

    // Prevent stale asynchronous results
    // from overwriting newer UI state.

    if (version !== renderVersion) {
      return;
    }

    if (sourceTitle) {
      elements.sourceInfo.textContent =
        sourceTitle;

      elements.sourceInfo.title =
        sourceTitle;
    }

    if (destinationTitle) {
      elements.destInfo.textContent =
        destinationTitle;

      elements.destInfo.title =
        destinationTitle;

    } else if (state.queue.length > 0) {
      elements.destInfo.textContent =
        "Switch to another tab";
    }
  }

  // ----------------------------------------
  // Update Session Badge
  // ----------------------------------------

  function updateBadge(state) {
    const active = Boolean(state.active);

    elements.statusBadge.textContent =
      active ? "ACTIVE" : "INACTIVE";

    elements.statusBadge.className =
      active
        ? "status-badge active"
        : "status-badge inactive";

    // Activate CSS animations.

    elements.body.dataset.state =
      active ? "active" : "idle";

    elements.body.dataset.phase =
      state.status || "idle";
  }

  // ----------------------------------------
  // Update Session Instructions
  // ----------------------------------------

  function updateStatus(state) {
    const count = state.queue.length;

    const snippetLabel =
      count === 1 ? "snippet" : "snippets";

    if (!state.active) {
      elements.statusTitle.textContent =
        "Ready when you are.";

      elements.statusDescription.textContent =
        "Activate CopyLinker to start transferring text between tabs.";

      return;
    }

    switch (state.status) {

      case "waiting_for_selection":

        elements.statusTitle.textContent =
          "Ready to capture.";

        elements.statusDescription.textContent =
          "Select text on any supported webpage to begin a transfer.";

        break;

      case "capturing":

        elements.statusTitle.textContent =
          `${count} ${snippetLabel} captured.`;

        elements.statusDescription.textContent =
          "Select more text in the source tab or switch to another tab to paste.";

        break;

      case "awaiting_destination":

        elements.statusTitle.textContent =
          "Choose your destination.";

        elements.statusDescription.textContent =
          "Click a supported text field to insert your captured content.";

        break;

      case "pasting":

        elements.statusTitle.textContent =
          "Transferring content...";

        elements.statusDescription.textContent =
          "Waiting for the destination to confirm insertion.";

        break;

      default:

        elements.statusTitle.textContent =
          "CopyLinker is active.";

        elements.statusDescription.textContent =
          "Select text to begin a transfer.";

        break;
    }
  }

  // ----------------------------------------
  // Update Action Buttons
  // ----------------------------------------

  function updateButtons() {
    if (!currentState) {
      elements.toggleButton.disabled = true;
      elements.clearButton.disabled = true;

      return;
    }

    const active = currentState.active;
    const count = currentState.queue.length;

    const pasting =
      currentState.status === "pasting";

    elements.toggleButton.textContent =
      active
        ? "Deactivate CopyLinker"
        : "Activate CopyLinker";

    elements.toggleButton.disabled =
      actionInProgress;

    elements.toggleButton.setAttribute(
      "aria-pressed",
      String(active)
    );

    elements.clearButton.disabled =
      actionInProgress ||
      !active ||
      count === 0 ||
      pasting;
  }

  // ----------------------------------------
  // Update Queue Counter
  // ----------------------------------------

  function updateQueueCount(count) {
    elements.queueCount.textContent =
      String(count);

    elements.body.dataset.queue =
      count > 0 ? "filled" : "empty";

    elements.queueCount.setAttribute(
      "aria-label",
      `${count} captured selections`
    );
  }

  // ----------------------------------------
  // Display Empty Queue
  // ----------------------------------------

  function displayEmptyQueue(active) {
    const emptyMessage =
      document.createElement("p");

    emptyMessage.className =
      "empty-message";

    emptyMessage.textContent =
      active
        ? "Select text to add it here."
        : "No text captured yet.";

    elements.queueList.appendChild(
      emptyMessage
    );
  }

  // ----------------------------------------
  // Render Captured Snippets
  // ----------------------------------------

  function updateQueueUI(state) {
    const queue = state.queue;

    elements.queueList.replaceChildren();

    updateQueueCount(queue.length);

    if (queue.length === 0) {
      displayEmptyQueue(state.active);

      return;
    }

    const fragment =
      document.createDocumentFragment();

    queue.forEach((item, index) => {
      const entry =
        document.createElement("div");

      entry.className = "queue-item";

      const number =
        document.createElement("span");

      number.textContent =
        String(index + 1);

      const content =
        document.createElement("span");

      content.className = "queue-text";

      // Render only a short preview.
      // The complete selection remains in
      // temporary session storage.

      const preview =
        typeof item.text === "string"
          ? item.text
          : "";

      content.textContent =
        preview.length > 200
          ? preview.slice(0, 200) + "..."
          : preview;

      entry.append(number, content);

      fragment.appendChild(entry);
    });

    elements.queueList.appendChild(
      fragment
    );
  }

  // ----------------------------------------
  // Central UI Renderer
  // ----------------------------------------

  function renderUI(state) {
    if (
      !state ||
      typeof state.active !== "boolean" ||
      !Array.isArray(state.queue)
    ) {
      showError("Invalid session state.");
      return;
    }

    currentState = state;

    const version = ++renderVersion;

    clearError();

    updateBadge(state);
    updateStatus(state);
    updateQueueUI(state);
    updateButtons();

    updateTabInfo(state, version).catch(() => {
      console.warn(
        "[CopyLinker] Unable to update tab information."
      );
    });
  }

  // ----------------------------------------
  // Retrieve Latest Session State
  // ----------------------------------------

  async function refreshUI() {
    const version = ++refreshVersion;

    const response =
      await sendMessage("GET_STATE");

    if (version !== refreshVersion) {
      return;
    }

    if (
      !response.success ||
      !response.state
    ) {
      showError(
        response.message ||
        "Unable to retrieve session information."
      );

      return;
    }

    renderUI(response.state);
  }

  // ----------------------------------------
  // Activate / Deactivate Session
  // ----------------------------------------

  async function toggleSession() {
    if (actionInProgress) return;

    actionInProgress = true;

    updateButtons();

    try {
      const response =
        await sendMessage("TOGGLE_SESSION");

      if (!response.success) {
        showError(
          response.message ||
          "Unable to change session status."
        );

        return;
      }

      await refreshUI();

    } finally {
      actionInProgress = false;

      updateButtons();
    }
  }

  // ----------------------------------------
  // Clear Transfer Queue
  // ----------------------------------------

  async function clearQueue() {
    if (
      actionInProgress ||
      !currentState?.active ||
      !currentState.queue.length
    ) {
      return;
    }

    actionInProgress = true;

    updateButtons();

    try {
      const response =
        await sendMessage("CLEAR_QUEUE");

      if (!response.success) {
        showError(
          response.message ||
          "Unable to clear the queue."
        );

        return;
      }

      await refreshUI();

    } finally {
      actionInProgress = false;

      updateButtons();
    }
  }

  // ----------------------------------------
  // Real-Time Storage Synchronization
  // ----------------------------------------

  function handleStorageChange(
    changes,
    areaName
  ) {
    if (areaName !== "session") {
      return;
    }

    if (!changes[STORAGE_KEY]) {
      return;
    }

    const newState =
      changes[STORAGE_KEY].newValue;

    // Invalidate older pending refreshes.

    refreshVersion++;

    if (newState) {
      renderUI(newState);

    } else {
      refreshUI();
    }
  }

  // ----------------------------------------
  // Register Button Events
  // ----------------------------------------

  elements.toggleButton.addEventListener(
    "click",
    toggleSession
  );

  elements.clearButton.addEventListener(
    "click",
    clearQueue
  );

  // ----------------------------------------
  // Register Storage Listener
  // ----------------------------------------

  chrome.storage.onChanged.addListener(
    handleStorageChange
  );

  // ----------------------------------------
  // Cleanup
  // ----------------------------------------

  window.addEventListener(
    "pagehide",
    () => {
      clearTimeout(errorTimer);

      chrome.storage.onChanged.removeListener(
        handleStorageChange
      );
    },
    { once: true }
  );

  // ----------------------------------------
  // Initialize Popup
  // ----------------------------------------

  initializeVersion();

  updateButtons();

  refreshUI().catch(() => {
    showError(
      "Unable to initialize CopyLinker."
    );
  });

  console.log(
    "[CopyLinker] Popup controller initialized."
  );

});