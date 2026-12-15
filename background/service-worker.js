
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
  const state = result.copyLinkerState;
  if (state?.status === "pasting" && !(state.deadline > Date.now())) {
    state.status = "capturing";
    await saveState(state);
  }
  return state || { ...DEFAULT_STATE, queue: [] };
}

// Broadcast only the session flag. Selected text stays in trusted session storage.
async function saveState(state) {
  await chrome.storage.session.set({
    copyLinkerState: state
  });
  if (chrome.action) {
    chrome.action.setBadgeText({text: state.active ? String(state.queue.length || "ON") : ""}).catch(()=>{});
  }
}

async function announce(active) {
  const tabs = await chrome.tabs.query({});
  for (const {id} of tabs) {
    if (id != null) chrome.tabs.sendMessage(id, {type:"SESSION", active}).catch(()=>{});
  }
}

async function resetSession() {
  await saveState({ ...DEFAULT_STATE, queue: [] });
  await announce(false);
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
    ...DEFAULT_STATE, queue: [],
    active: true,
    status: "waiting_for_selection",
    sessionId: crypto.randomUUID()
  };

  await saveState(newState);
  await announce(true);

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

  if (state.queue.length >= 100 || state.queue.reduce((n,i)=>n+i.text.length,text.length)>250000)
    return {success:false,message:"Queue limit reached"};
  const queueItem = {
    id: crypto.randomUUID(),
    text,
    timestamp: Date.now()
  };

  delete state.captureError;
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

async function prepareTransfer(sender) {
  const state = await getState();

  if (!state.active || state.status === "pasting") {
    return {
      success: false,
      message: "No destination is currently available."
    };
  }

  if (!sender.tab?.active || sender.tab.id === state.sourceTabId) {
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

  state.destinationTabId = sender.tab.id;
  state.document = sender.documentId;
  state.token = crypto.randomUUID();
  state.deadline = Date.now()+5000;
  state.status = "pasting";

  await saveState(state);

  return {
    success: true,
    sessionId: state.token, deadline: state.deadline,
    items: state.queue.map(({text})=>({text}))
  };
}

// ------------------------------------------
// Transfer Completion
// ------------------------------------------

async function completeTransfer(sessionId, sender, failed) {
  const state = await getState();

  if (
    !state.active ||
    state.status !== "pasting" ||
    state.token !== sessionId || state.document !== sender.documentId ||
    sender.tab?.id !== state.destinationTabId
  ) {
    return {
      success: false,
      message: "Invalid completion request."
    };
  }

  // Clear transferred content, NOT the entire session.
  if (failed) {
    state.status = "capturing";
    await saveState(state);
    return {success:true};
  }
  delete state.captureError;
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

  delete state.captureError;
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

let pending = Promise.resolve();
function serialize(fn) {
  const next = pending.then(fn);
  pending = next.catch(console.error);
  return next;
}
chrome.runtime.onMessage.addListener(
  (message, sender, sendResponse) => {

    serialize(async () => {
      if (sender.tab && !sender.url?.startsWith(chrome.runtime.getURL("")) &&
          !["IS_ACTIVE","CAPTURE_SELECTION","DESTINATION_CLICK","PASTE_COMPLETE","FAILED","CANCEL_SESSION"].includes(message.type))
        return {success:false};
      switch (message.type) {
        case "IS_ACTIVE":
          return {active:(await getState()).active};

        case "TOGGLE_SESSION":
          return await toggleSession();

        case "GET_STATE":
          return {
            success: true,
            state: await getState()
          };

        case "CAPTURE_SELECTION":
        {
          const result = await captureSelection(message.text, sender);
          if (!result.success) {
            const state = await getState();
            if (state.active) await saveState({...state, captureError:result.message});
          }
          return result;
        }

        case "DESTINATION_CLICK":
          return await prepareTransfer(sender);

        case "FAILED":
        case "PASTE_COMPLETE":
          return await completeTransfer(message.sessionId, sender, message.type==="FAILED");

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
    })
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

chrome.tabs.onRemoved.addListener(id => serialize(async () => {
  const state = await getState();
  if (state.destinationTabId === id) {
    state.destinationTabId = null;
    state.status = "capturing";
    await saveState(state);
  }
}));
