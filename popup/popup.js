
document.addEventListener("DOMContentLoaded", () => {
  const toggleButton = document.getElementById("toggleButton");
  const clearButton = document.getElementById("clearButton");
  const statusBadge = document.getElementById("statusBadge");
  const sourceInfo = document.getElementById("sourceInfo");
  const queueList = document.getElementById("queueList");

  // Send messages to the background service worker
  async function sendMessage(type) {
    try {
      const response = await chrome.runtime.sendMessage({ type });

      if (!response) {
        throw new Error("No response received from background service worker.");
      }

      return response;
    } catch (error) {
      console.error("[CopyLinker] Message failed:", error);
      alert("CopyLinker communication error: " + error.message);
      return null;
    }
  }

  async function connectTab() {
    const label = document.getElementById("connection");
    try {
      const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
      const ping = () => chrome.tabs.sendMessage(tab.id, {type:"PING"}, {frameId:0});
      let ready = await ping().catch(() => null);
      if (!ready?.ready) {
        await chrome.scripting.executeScript({
          target:{tabId:tab.id},
          files:["content/capture.js","content/destination.js"]
        });
        ready = await ping();
      }
      if (!ready?.ready) throw new Error("No response");
      label.textContent = "Tab connected";
    } catch {
      label.textContent = "Tab unavailable. Check site access and reload a regular web page.";
    }
  }
  connectTab();

  // Refresh popup interface
  async function refreshUI() {
    const response = await sendMessage("GET_STATE");

    if (!response || !response.success) {
      return;
    }

    const state = response.state;

    updateSessionUI(state);
    updateQueueUI(state);
  }

  // Update session status and activation button
  async function updateSessionUI(state) {
    if (!statusBadge || !toggleButton) return;

    const active = state.active;
    document.getElementById("captureError").textContent = state.captureError || "";
    document.body.dataset.state = active ? "active" : "inactive";
    document.getElementById("statusTitle").textContent = active ? "Session active" : "Ready when you are.";
    document.getElementById("statusDescription").textContent = active ? "Select text in one tab. Click a field in another to insert the entire queue. Esc stops capture." : "Activate to queue selections. Avoid pages containing secrets.";

    statusBadge.textContent = active
      ? "ACTIVE"
      : "INACTIVE";

    statusBadge.className = active
      ? "status-badge active"
      : "status-badge inactive";

    toggleButton.textContent = active
      ? "Deactivate CopyLinker"
      : "Activate CopyLinker";

    sourceInfo.textContent = state.queue.length ? "Selections saved" : "No active source";
    document.getElementById("export").disabled = !state.queue.length;
    clearButton.disabled = !state.queue.length;
  }

  // Display captured text queue
  function updateQueueUI(state) {
    if (!queueList) return;

    queueList.replaceChildren();

    const queue = state.queue || [];
    document.getElementById("queueCount").textContent = queue.length;

    if (queue.length === 0) {
      const emptyMessage = document.createElement("p");
      emptyMessage.textContent = "No text captured yet.";
      emptyMessage.className = "empty-message";
      queueList.appendChild(emptyMessage);
      return;
    }

    queue.forEach((item, index) => {
      const entry = document.createElement("div");
      entry.className = "queue-item";

      const number = document.createElement("span");
      number.textContent = `${index + 1}.`;

      const content = document.createElement("span");
      content.textContent = item.text;
      content.className = "queue-text";

      entry.append(number, content);
      queueList.appendChild(entry);
    });
  }

  // Activate or deactivate CopyLinker
  async function toggleSession() {
    toggleButton.disabled = true;

    try {
      const response = await sendMessage("TOGGLE_SESSION");

      if (response && response.success) {
        await refreshUI();
      } else if (response) {
        alert(response.message || "Unable to change session status.");
      }
    } finally {
      toggleButton.disabled = false;
    }
  }

  // Clear captured text
  async function clearQueue() {
    const response = await sendMessage("CLEAR_QUEUE");

    if (response && response.success) {
      await refreshUI();
    } else if (response) {
      alert(response.message || "Unable to clear queue.");
    }
  }

  // Button event listeners
  if (toggleButton) {
    toggleButton.addEventListener("click", toggleSession);
  } else {
    console.error("[CopyLinker] toggleButton element not found.");
  }

  if (clearButton) {
    clearButton.addEventListener("click", clearQueue);
  } else {
    console.error("[CopyLinker] clearButton element not found.");
  }

  // Initial UI load
  chrome.storage.onChanged.addListener((changes,area)=>{if(area==="session" && changes.copyLinkerState) refreshUI();});
  refreshUI();

  console.log("[CopyLinker] Popup initialized successfully.");
});

document.getElementById("export").onclick = async ({currentTarget: b}) => {
  const {copyLinkerState:s} = await chrome.storage.session.get("copyLinkerState");
  if (!s?.queue.length) { b.textContent="Queue empty"; return; }
  try {
    await navigator.clipboard.writeText(s.queue.map(i=>i.text).join("\n"));
    b.textContent="Copied · Paste in VS Code";
  } catch { b.textContent="Clipboard blocked · Retry"; }
};
