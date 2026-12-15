
// ==========================================
// CopyLinker - Background Service Worker
// Dynamic Source & Persistent Transfer Engine
// ==========================================

const DEFAULT_STATE = {
  active: false,
  status: "idle",
  sessionId: null,
  sourceTabId: null,
  destinationTabId: null,
  queue: []
};

// ------------------------------------------
// State Management
// ------------------------------------------

async function getState() {
  const result = await chrome.storage.session.get("copyLinkerState");
  return result.copyLinkerState || { ...DEFAULT_STATE };
}

async function saveState(state) {
  await chrome.storage.session.set({
    copyLinkerState: state
  });
}

async function resetSession() {
  await saveState({ ...DEFAULT_STATE });
}

// ------------------------------------------
// Session Activation
// ------------------------------------------

async function toggleSession() {
  const state = await getState();

  if (state.active) {
    await resetSession();

    return {
      success: true,
      message: "CopyLinker deactivated."
    };
  }

  const newState = {
    ...DEFAULT_STATE,
    active: true,
    status: "waiting_for_selection",
    sessionId: crypto.randomUUID()
  };

  await saveState(newState);

  return {
    success: true,
    message: "CopyLinker activated. Select text in any tab.",
    state: newState
  };
}

// ------------------------------------------
// Dynamic Selection Capture
// ------------------------------------------

async function captureSelection(text, sender) {
  const state = await getState();

  if (!state.active) {
    return {
      success: false,
      message: "CopyLinker is inactive."
    };
  }

  if (state.status === "pasting") {
    return {
      success: false,
      message: "Transfer is currently in progress."
    };
  }

  if (typeof text !== "string" || !text.trim()) {
    return {
      success: false,
      message: "Empty selection."
    };
  }

  const tabId = sender.tab?.id;

  if (tabId === undefined) {
    return {
      success: false,
      message: "Invalid source tab."
    };
  }

  // First selection after activation or a completed transfer:
  // whichever tab contains this selection becomes the new source.
  if (state.queue.length === 0) {
    state.sourceTabId = tabId;
    state.destinationTabId = null;
    state.status = "capturing";
  }

  // Additional selections must come from the current source tab.
  if (tabId !== state.sourceTabId) {
    return {
      success: false,
      message: "Select text in the current source tab."
    };
  }

  const queueItem = {
    id: crypto.randomUUID(),
    text: text.trim(),
    title: sender.tab.title || "Untitled",
    url: sender.tab.url || "",
    timestamp: Date.now()
  };

  state.queue.push(queueItem);

  await saveState(state);

  return {
    success: true,
    queueCount: state.queue.length,
    message: "Selection captured."
  };
}

// ------------------------------------------
// Dynamic Destination Detection
// ------------------------------------------

async function handleTabActivation(tabId) {
  const state = await getState();

  if (!state.active || state.status === "pasting") {
    return;
  }

  // No captured text means we are waiting for a new source.
  if (state.queue.length === 0) {
    return;
  }

  // Returning to the source allows more selections.
  if (tabId === state.sourceTabId) {
    state.destinationTabId = null;
    state.status = "capturing";
  } else {
    // Another tab becomes the destination candidate.
    state.destinationTabId = tabId;
    state.status = "awaiting_destination";
  }

  await saveState(state);
}

// ------------------------------------------
// Destination Click
// ------------------------------------------

async function prepareTransfer(sender) {
  const state = await getState();

  if (!state.active || state.status !== "awaiting_destination") {
    return {
      success: false,
      message: "No destination is currently available."
    };
  }

  if (sender.tab?.id !== state.destinationTabId) {
    return {
      success: false,
      message: "Invalid destination tab."
    };
  }

  if (state.queue.length === 0) {
    return {
      success: false,
      message: "Transfer queue is empty."
    };
  }

  state.status = "pasting";

  await saveState(state);

  return {
    success: true,
    sessionId: state.sessionId,
    items: state.queue
  };
}

// ------------------------------------------
// Transfer Completion
// ------------------------------------------

async function completeTransfer(sessionId, sender) {
  const state = await getState();

  if (
    !state.active ||
    state.status !== "pasting" ||
    state.sessionId !== sessionId ||
    sender.tab?.id !== state.destinationTabId
  ) {
    return {
      success: false,
      message: "Invalid completion request."
    };
  }

  // Clear transferred content, NOT the entire session.
  state.queue = [];

  // Release both tab roles.
  // The next selection in any tab establishes a new source.
  state.sourceTabId = null;
  state.destinationTabId = null;

  // Keep CopyLinker active.
  state.status = "waiting_for_selection";

  await saveState(state);

  return {
    success: true,
    message: "Transfer completed. Ready for the next selection."
  };
}

// ------------------------------------------
// Queue Management
// ------------------------------------------

async function clearQueue() {
  const state = await getState();

  if (!state.active) {
    return {
      success: false,
      message: "No active session."
    };
  }

  state.queue = [];
  state.sourceTabId = null;
  state.destinationTabId = null;
  state.status = "waiting_for_selection";

  await saveState(state);

  return {
    success: true,
    message: "Queue cleared. Select text in any tab."
  };
}

// ------------------------------------------
// Message Router
// ------------------------------------------

chrome.runtime.onMessage.addListener(
  (message, sender, sendResponse) => {

    (async () => {
      switch (message.type) {

        case "TOGGLE_SESSION":
          return await toggleSession();

        case "GET_STATE":
          return {
            success: true,
            state: await getState()
          };

        case "CAPTURE_SELECTION":
          return await captureSelection(message.text, sender);

        case "DESTINATION_CLICK":
          return await prepareTransfer(sender);

        case "PASTE_COMPLETE":
          return await completeTransfer(message.sessionId, sender);

        case "CANCEL_SESSION":
          await resetSession();

          return {
            success: true,
            message: "Session cancelled."
          };

        case "CLEAR_QUEUE":
          return await clearQueue();

        default:
          return {
            success: false,
            message: "Unknown message type."
          };
      }
    })()
      .then(sendResponse)
      .catch(error => {
        console.error("[CopyLinker] Background error:", error);

        sendResponse({
          success: false,
          message: error.message || "An internal error occurred."
        });
      });

    return true;
  }
);

// ------------------------------------------
// Tab Activation Listener
// ------------------------------------------

chrome.tabs.onActivated.addListener(({ tabId }) => {
  handleTabActivation(tabId).catch(error => {
    console.error("[CopyLinker] Tab activation error:", error);
  });
});

// ------------------------------------------
// Tab Removal Listener
// ------------------------------------------

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const state = await getState();

  if (!state.active) return;

  if (tabId === state.sourceTabId) {
    // Source disappeared. Discard its unfinished transfer.
    state.queue = [];
    state.sourceTabId = null;
    state.destinationTabId = null;
    state.status = "waiting_for_selection";

    await saveState(state);
    return;
  }

  if (tabId === state.destinationTabId) {
    state.destinationTabId = null;
    state.status = "capturing";

    await saveState(state);
  }
});

// ------------------------------------------
// Extension Initialization
// ------------------------------------------

chrome.runtime.onInstalled.addListener(async () => {
  const state = await getState();

  if (!state.active) {
    await resetSession();
  }

  console.log("[CopyLinker] Initialized successfully.");
});

console.log("[CopyLinker] Background service worker loaded.");
