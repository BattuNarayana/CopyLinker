# CopyLinker — Intent-Based Copy-Paste Bridge

**Select here. Switch there. Done.**

CopyLinker is a Chrome extension designed to make transferring text between browser tabs faster and more intuitive. Instead of repeatedly selecting, copying, switching tabs, clicking and pasting, CopyLinker creates a seamless transfer workflow driven by explicit user actions.

Select text on a webpage, switch to another tab, click an eligible text field, and let CopyLinker handle the transfer automatically.

---

## Overview

Traditional copy-paste workflows require multiple repetitive actions:

1. Select the required text.
2. Press `Ctrl + C`.
3. Switch to another tab.
4. Locate the destination text field.
5. Click and press `Ctrl + V`.

When gathering information from multiple sources, this process becomes repetitive and interrupts the user's workflow.

**CopyLinker simplifies this process by turning text selection into an automatic capture action and a destination click into an automatic insertion action.**

It eliminates the need for manually invoking copy and paste for supported browser text fields.

---

## Key Features

- **Intent-Based Text Capture:** Selecting text automatically captures it without requiring `Ctrl + C`.
- **Cross-Tab Text Transfer:** Transfer captured text between different browser tabs.
- **Automatic Text Insertion:** Clicking an eligible destination field triggers insertion at the cursor position.
- **Multiple Selection Support:** Capture multiple text snippets and insert them together in their original selection order.
- **Persistent Session Workflow:** Keep CopyLinker active across multiple transfers without repeatedly activating it.
- **Dynamic Source Detection:** The tab in which the next selection is made becomes the source for that transfer.
- **Queue Management:** Captured selections are temporarily maintained in a queue until transferred or cleared.
- **Session Cancellation:** Press `Esc` to cancel an active session.
- **Lightweight Browser Integration:** Built using Chrome Extension Manifest V3.

---

## How It Works

CopyLinker follows a simple, user-directed workflow:

### 1. Activate CopyLinker
Start a session using the extension popup.

### 2. Select Text
Highlight text on any supported webpage. CopyLinker automatically captures the selection.

### 3. Switch Tabs
Navigate to another browser tab containing the destination field.

### 4. Click the Destination
Click inside an eligible text input, textarea, or supported contenteditable element.

### 5. Automatic Insertion
CopyLinker inserts the captured text at the destination cursor position. Multiple captured snippets are inserted together in their original order, separated by newlines.

### 6. Continue Working
After a successful transfer, the queue is cleared while the session remains active. The next selection can establish a new source tab, allowing another transfer without restarting the session.

### 7. End the Session
Deactivate CopyLinker or press `Esc` to terminate the session.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| JavaScript | Core application logic and event handling |
| HTML5 | Extension popup structure |
| CSS3 | Popup styling and user interface |
| Chrome Extension APIs | Tab management, messaging and extension integration |
| Manifest V3 | Chrome extension architecture |
| Chrome Storage API | Temporary session and queue state management |

---

## Project Architecture

CopyLinker follows a modular architecture in which the background service worker coordinates the session while content scripts handle webpage interactions.

```text
CopyLinker/
│
├── manifest.json
│
├── background/
│   └── service-worker.js
│
├── content/
│   ├── capture.js
│   └── destination.js
│
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
│
├── assets/
│
└── README.md
```

### Core Components

**1. Background Service Worker — `service-worker.js`**

Acts as the central coordinator of CopyLinker.

Responsibilities:
- Session activation and deactivation.
- Dynamic source and destination tracking.
- Selection queue management.
- Cross-component message handling.
- Transfer preparation and completion.
- Session state management.

**2. Selection Capture Engine — `capture.js`**

Responsible for detecting and capturing selected text from webpages.

Responsibilities:
- Detect mouse-based and keyboard-based selections.
- Retrieve selected text.
- Prevent immediate duplicate captures.
- Send captured selections to the background service worker.
- Handle session cancellation through the Escape key.

**3. Destination Insertion Engine — `destination.js`**

Handles automatic insertion of captured text into supported destination fields.

Responsibilities:
- Detect eligible destination elements.
- Preserve the cursor position.
- Retrieve queued selections.
- Insert text in the correct order.
- Notify the background service worker after successful transfer.

**4. Extension Popup — `popup/`**

Provides the user interface for controlling CopyLinker.

Responsibilities:
- Activate and deactivate sessions.
- Display session status.
- Display captured selections.
- Manage the selection queue.

---

## Installation and Setup

CopyLinker can currently be installed locally using Chrome's developer mode.

1. Clone or download this repository.
2. Open Google Chrome.
3. Navigate to `chrome://extensions`.
4. Enable **Developer mode**.
5. Select **Load unpacked**.
6. Choose the CopyLinker project directory.
7. Pin CopyLinker to the browser toolbar.

The extension is now ready for testing.

---

## Current Scope and Limitations

CopyLinker is currently developed as a Chrome extension.

- Designed primarily for standard HTML text inputs, textareas and supported contenteditable elements.
- Browser-restricted pages such as `chrome://` pages cannot be accessed by ordinary extension content scripts.
- Complex web editors may require dedicated integration.
- The current implementation focuses on browser-based text transfer.
- Session data is temporary and maintained using Chrome session storage.

---

## Future Enhancements

The following are planned improvements and are not claimed as completed features:

- **Windows Desktop Companion:** Extend text transfer beyond browser tabs to applications such as VS Code, Microsoft Word and PDF readers.
- **Native Application Integration:** Explore Windows UI Automation and Chrome Native Messaging for desktop-level interactions.
- **Enhanced Editor Compatibility:** Improve insertion support for complex web-based editors.
- **Keyboard Shortcuts:** Introduce configurable shortcuts for faster session control.
- **Transfer Provenance:** Optionally retain source page titles and URLs alongside captured selections.
- **Advanced Queue Management:** Introduce more flexible queue controls and transfer options.
- **Visual Branding:** Integrate the finalized CopyLinker logo and extension icons.

---

## Design Philosophy

CopyLinker is built around one central principle:

**The user's actions should determine the system's intent.**

Rather than relying on clipboard history, screen monitoring or background activity analysis, CopyLinker uses explicit selection and destination interactions to coordinate text transfer.

The goal is to make a repetitive browser operation feel like one continuous action.

---

## Project Status

**Development Status:** Active Development

CopyLinker has a functional Chrome extension prototype with working text capture, cross-tab transfer, automatic insertion and persistent session functionality.

The project is undergoing further testing and refinement, with desktop integration and advanced compatibility planned for future development.

---

## License

License details will be added as the project moves toward a public release.

---

**CopyLinker — Select here. Switch there. Done.**