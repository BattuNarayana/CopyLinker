// ==========================================
// CopyLinker v1.1 - Background Service Worker
// Persistent Session & Transfer Coordinator
// ==========================================

"use strict";

// ------------------------------------------
// Configuration
// ------------------------------------------

const KEY = "copyLinkerState";

const IDLE_MS = 30 * 60_000;
const PASTE_MS = 10_000;

const MAX_ITEMS = 50;
const MAX_TEXT = 20_000;
const MAX_TOTAL = 100_000;

const ok = (data = {}) => ({
  success: true,
  ...data
});

const fail = message => ({
  success: false,
  message
});

// ------------------------------------------
// Session State Management
// ------------------------------------------

function fresh(active = false) {
  return {
    schema: 2,

    active: active,

    status: active
      ? "waiting_for_selection"
      : "idle",

    sessionId: active
      ? crypto.randomUUID()
      : null,

    sourceTabId: null,
    destinationTabId: null,

    queue: [],

    pending: null,

    expires: active
      ? Date.now() + IDLE_MS
      : 0
  };
}

// ------------------------------------------
// Release Transfer State
// ------------------------------------------

function release(s, clear = false) {
  s.pending = null;
  s.destinationTabId = null;

  if (clear) {
    s.queue = [];
    s.sourceTabId = null;
  }

  s.status = s.queue.length
    ? "capturing"
    : "waiting_for_selection";
}

// ------------------------------------------
// Serialized State Operations
// Prevent concurrent state overwrites
// ------------------------------------------

let tail = Promise.resolve();
let timer;
let badgeReady = false;

function enqueue(operation) {
  const result = tail.then(() =>
    transaction(operation)
  );

  tail = result.catch(() => {
    console.error(
      "[CopyLinker] Session operation failed"
    );
  });

  return result;
}

// ------------------------------------------
// Refresh Session
// ------------------------------------------

function refresh() {
  return enqueue(async () => ok());
}

// ------------------------------------------
// Timeout Management
// ------------------------------------------

function schedule(s) {
  clearTimeout(timer);

  if (!s.active) return;

  const deadline = Math.min(
    s.expires,
    s.pending?.until ?? Infinity
  );

  // Every transaction also checks stored
  // deadlines in case Chrome suspends timers.

  timer = setTimeout(
    refresh,
    Math.max(0, deadline - Date.now())
  );
}

// ------------------------------------------
// Central State Transaction Engine
// ------------------------------------------

async function transaction(operation) {
  const saved = (
    await chrome.storage.session.get(KEY)
  )[KEY];

  const s = saved?.schema === 2
    ? saved
    : fresh();

  let dirty = saved !== s;

  // Automatically expire inactive sessions.

  if (s.active && Date.now() >= s.expires) {
    Object.assign(s, fresh());

    dirty = true;
  }

  // Recover from incomplete transfers.

  else if (
    s.pending &&
    Date.now() >= s.pending.until
  ) {
    release(s);

    dirty = true;
  }

  // Mark state as modified.

  const changed = (touch = false) => {
    dirty = true;

    if (touch && s.active) {
      s.expires = Date.now() + IDLE_MS;
    }
  };

  const result = await operation(
    s,
    changed
  );

  // Persist modified state.

  if (dirty) {
    await chrome.storage.session.set({
      [KEY]: s
    });
  }

  schedule(s);

  // Update extension toolbar badge.

  if (dirty || !badgeReady) {
    try {
      await chrome.action.setBadgeText({
        text: !s.active
          ? ""
          : s.queue.length
            ? String(s.queue.length)
            : "ON"
      });

      badgeReady = true;

    } catch {
      // Badge failures should not affect
      // successfully completed transfers.

      badgeReady = false;
    }
  }

  return result;
}

// ------------------------------------------
// Central Message Handler
// ------------------------------------------

async function handle(m, sender, s, changed) {

  // ----------------------------------------
  // Validate Message Sender
  // ----------------------------------------

  const popup =
    sender.url === chrome.runtime.getURL(
      "popup/popup.html"
    );

  const tab = sender.tab?.id;

  const page =
    Number.isInteger(tab) &&
    tab >= 0 &&
    sender.frameId === 0 &&
    /^https?:\/\//i.test(sender.url || "");

  if (
    sender.id !== chrome.runtime.id ||
    !(popup || page)
  ) {
    return fail("Invalid sender.");
  }

  // ----------------------------------------
  // Retrieve Current Session State
  // ----------------------------------------

  if (
    popup &&
    m.type === "GET_STATE"
  ) {
    return ok({
      state: s
    });
  }

  // ----------------------------------------
  // Activate / Deactivate Session
  // ----------------------------------------

  if (
    popup &&
    m.type === "TOGGLE_SESSION"
  ) {
    Object.assign(
      s,
      fresh(!s.active)
    );

    changed();

    return ok({
      state: s
    });
  }

  // ----------------------------------------
  // Cancel Session
  // ----------------------------------------

  if (m.type === "CANCEL_SESSION") {
    if (s.active) {
      Object.assign(s, fresh());

      changed();
    }

    return ok();
  }

  // ----------------------------------------
  // Check Capture Eligibility
  // ----------------------------------------

  if (
    page &&
    m.type === "GET_CAPTURE_STATUS"
  ) {
    return ok({
      enabled:
        s.active &&
        !s.pending &&
        (
          s.sourceTabId === null ||
          s.sourceTabId === tab
        ),

      sessionId: s.sessionId
    });
  }

  // ----------------------------------------
  // Reject Inactive Session Operations
  // ----------------------------------------

  if (!s.active) {
    return fail("Session inactive.");
  }

  // ----------------------------------------
  // Clear Transfer Queue
  // ----------------------------------------

  if (
    popup &&
    m.type === "CLEAR_QUEUE"
  ) {
    if (s.pending) {
      return fail("Transfer in progress.");
    }

    release(s, true);

    changed(true);

    return ok();
  }

  // Remaining operations require
  // a valid webpage content script.

  if (!page) {
    return fail("Unsupported popup action.");
  }

  // ----------------------------------------
  // Transfer Completion & Failure Recovery
  // ----------------------------------------

  if (
    m.type === "PASTE_COMPLETE" ||
    m.type === "PASTE_FAILED"
  ) {
    const p = s.pending;

    // Backward compatibility with the
    // existing destination.js implementation.

    const token =
      m.transferId ?? m.sessionId;

    if (
      !p ||
      token !== p.id ||
      tab !== s.destinationTabId ||
      sender.documentId !== p.documentId
    ) {
      return fail(
        "Expired or invalid transfer."
      );
    }

    // Clear queue only after successful paste.
    // Preserve queue if insertion fails.

    release(
      s,
      m.type === "PASTE_COMPLETE"
    );

    changed(true);

    return ok();
  }

  // ----------------------------------------
  // Prevent Overlapping Transfers
  // ----------------------------------------

  if (s.pending) {
    return fail("Transfer in progress.");
  }

  // ----------------------------------------
  // Dynamic Selection Capture
  // ----------------------------------------

  if (m.type === "CAPTURE_SELECTION") {

    // Reject selections from stale sessions.

    if (
      m.sessionId !== undefined &&
      m.sessionId !== s.sessionId
    ) {
      return fail("Session changed.");
    }

    // Additional selections must originate
    // from the current source tab.

    if (
      s.sourceTabId !== null &&
      tab !== s.sourceTabId
    ) {
      return fail(
        "Continue in the current source tab."
      );
    }

    // Validate selected text.

    if (
      typeof m.text !== "string" ||
      !m.text.trim()
    ) {
      return fail("Empty selection.");
    }

    // Enforce queue and text size limits.

    if (
      m.text.length > MAX_TEXT ||
      s.queue.length >= MAX_ITEMS ||
      s.queue.reduce(
        (n, item) => n + item.text.length,
        m.text.length
      ) > MAX_TOTAL
    ) {
      return fail(
        "Selection or queue limit reached."
      );
    }

    // Dynamically establish source tab.

    s.sourceTabId = tab;

    // Store only the necessary information.

    s.queue.push({
      id: crypto.randomUUID(),
      text: m.text
    });

    if (s.destinationTabId === null) {
      s.status = "capturing";
    }

    changed(true);

    return ok({
      queueCount: s.queue.length
    });
  }

  // ----------------------------------------
  // Destination Detection & Transfer
  // ----------------------------------------

  if (m.type === "DESTINATION_CLICK") {

    // Prevent empty or same-tab transfers.

    if (
      !s.queue.length ||
      tab === s.sourceTabId
    ) {
      return fail(
        "No eligible transfer."
      );
    }

    // Verify the current active tab.
    // Handles rapid tab-switch scenarios
    // where tab activation occurred before
    // selection capture completed.

    const [current] = await chrome.tabs.query({
      active: true,
      lastFocusedWindow: true
    });

    if (
      current?.id !== tab ||
      Date.now() >= s.expires
    ) {
      return fail(
        "Destination changed."
      );
    }

    // Generate a unique transfer identifier.

    const id = crypto.randomUUID();

    s.destinationTabId = tab;

    s.pending = {
      id: id,
      documentId: sender.documentId,
      until: Date.now() + PASTE_MS
    };

    s.status = "pasting";

    changed(true);

    return ok({
      sessionId: id,
      transferId: id,
      items: s.queue
    });
  }

  // ----------------------------------------
  // Unknown Message
  // ----------------------------------------

  return fail("Unknown action.");
}

// ==========================================
// Runtime Message Listener
// ==========================================

chrome.runtime.onMessage.addListener(
  (m, sender, respond) => {

    if (typeof m?.type !== "string") {
      return false;
    }

    enqueue(
      (s, changed) =>
        handle(m, sender, s, changed)
    ).then(
      respond,

      () => respond(
        fail(
          "Session unavailable. Try again."
        )
      )
    );

    return true;
  }
);

// ==========================================
// Tab Activation Listener
// ==========================================

chrome.tabs.onActivated.addListener(
  ({ tabId }) => {

    enqueue((s, changed) => {

      if (
        !s.queue.length ||
        s.pending
      ) {
        return;
      }

      const source =
        tabId === s.sourceTabId;

      s.destinationTabId = source
        ? null
        : tabId;

      s.status = source
        ? "capturing"
        : "awaiting_destination";

      changed();
    });
  }
);

// ==========================================
// Tab Removal Listener
// ==========================================

chrome.tabs.onRemoved.addListener(
  tabId => {

    enqueue((s, changed) => {

      if (
        tabId === s.sourceTabId ||
        tabId === s.destinationTabId
      ) {
        // Closing source discards its queue.
        // Closing destination preserves queue.

        release(
          s,
          tabId === s.sourceTabId
        );

        changed();
      }
    });
  }
);

// ==========================================
// Initialize Service Worker
// ==========================================

refresh();