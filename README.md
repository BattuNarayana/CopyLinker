<div align="center">

<img src="assets/icon-128.png" alt="CopyLinker Logo" width="110">

# CopyLinker

### Select here. Click there. Done.

An intent-based Chrome extension that simplifies text transfer between browser tabs.

![Version](https://img.shields.io/badge/version-1.1.0-blue)
![Platform](https://img.shields.io/badge/platform-Google%20Chrome-4285F4)
![Manifest](https://img.shields.io/badge/Manifest-V3-green)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E)
![Status](https://img.shields.io/badge/status-Pre--release-orange)

[Features](#features) •
[Installation](#installation) •
[How It Works](#how-it-works) •
[Privacy](#privacy-and-security) •
[Architecture](#architecture)

</div>

---

## The Idea

How many times have you repeated this sequence?

**Select → Ctrl+C → Switch Tab → Click → Ctrl+V**

Whether you're collecting research material, preparing notes, or assembling
prompts, the process quickly becomes repetitive.

CopyLinker simplifies it to three actions.

**Select → Switch Tab → Click**

Your selection determines what to transfer.
Your click determines where it goes.

---

## Features

| Feature | Description |
|---|---|
| Automatic capture | Select text without pressing Ctrl+C |
| Cross-tab transfer | Transfer text between supported browser tabs |
| Automatic insertion | Insert captured text at the cursor position |
| Multiple selections | Queue multiple snippets in selection order |
| Persistent sessions | Perform repeated transfers without reactivation |
| Dynamic source | Establish a new source after each completed transfer |
| Queue management | Preview and clear captured selections |
| Sensitive field protection | Skip recognized sensitive fields |
| Session cancellation | Press Esc on supported webpages |
| Local processing | Process transfers locally within the browser |

---

## How It Works

### 1. Activate

Open the CopyLinker popup and click **Activate CopyLinker**.

### 2. Select

Highlight text on a supported webpage.

The first selection establishes the source tab. Additional selections
from the same tab are added to the transfer queue.

### 3. Switch

Switch to another supported browser tab.

### 4. Click

Click inside an eligible text field.

CopyLinker inserts the queued snippets at the cursor position in their
original selection order.

### 5. Repeat

After a successful transfer, the queue resets automatically while
CopyLinker remains active.

The next selection can come from another supported tab.

Press **Esc** on a supported webpage or deactivate the extension
through the popup to end the session.

---

## Example

Suppose you are collecting information for research.

You select three snippets from an article.

1. Introduction to distributed systems.
2. Advantages of microservice architecture.
3. Challenges in service communication.

Switch to a notes application in another tab and click its text editor.

CopyLinker inserts:

```text
Introduction to distributed systems.
Advantages of microservice architecture.
Challenges in service communication.
```

No manual copying or pasting is required.

---

## Installation

### Local installation

Clone the repository.

```bash
git clone https://github.com/BattuNarayana/CopyLinker.git
```

Alternatively, download and extract the repository ZIP.

1. Open Google Chrome.
2. Navigate to `chrome://extensions/`.
3. Enable **Developer mode**.
4. Click **Load unpacked**.
5. Select the project folder containing `manifest.json`.
6. Pin CopyLinker to the Chrome toolbar.
7. Refresh any previously opened webpages.

CopyLinker is now ready to use.

### Chrome Web Store

Chrome Web Store publication is planned.

---

## Supported Environments

| Environment | Support |
|---|---|
| Standard webpages | Supported |
| Text inputs | Supported |
| Search fields | Supported |
| Textareas | Supported |
| Compatible contenteditable editors | Supported |
| Complex rich-text editors | Compatibility varies |
| Recognized sensitive fields | Intentionally excluded |
| Chrome New Tab page | Unsupported |
| Chrome address bar | Unsupported |
| Chrome internal pages | Unsupported |
| Native desktop applications | Planned |

Website-specific implementations may affect compatibility.

---

## Privacy and Security

CopyLinker is designed to process text transfers locally.

- No external servers required for text transfer.
- No cloud synchronization.
- No clipboard history collection.
- No screen recording or screenshot analysis.
- No advertising or analytics integration.
- Temporary transfer state using Chrome session storage.
- Protection against recognized sensitive input fields.
- User-controlled session activation and cancellation.

Captured snippets are temporarily retained until transferred, cleared,
or the session is terminated.

Sensitive field detection is a precaution and cannot guarantee
identification of every custom input implementation.

Avoid selecting confidential information while CopyLinker is active.

Once text is inserted into a destination website, that website's
own data handling practices apply.

Read the complete [Privacy Policy](PRIVACY.md).

---

## Permissions

CopyLinker uses Chrome extension permissions to coordinate transfers.

| Permission | Purpose |
|---|---|
| `storage` | Maintain temporary session and transfer queue data |
| `tabs` | Manage tab-related information and transfer coordination |
| HTTP and HTTPS website access | Enable selection capture and insertion on supported webpages |

CopyLinker does not require system clipboard read or write permissions.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| JavaScript | Application logic |
| HTML5 | Popup structure |
| CSS3 | Interface styling and animations |
| Manifest V3 | Chrome extension architecture |
| Chrome Runtime API | Component messaging |
| Chrome Tabs API | Tab coordination |
| Chrome Storage API | Temporary state management |
| Service Workers | Background coordination |
| Content Scripts | Webpage interaction |

---

## Architecture

```mermaid
flowchart TD
    A[Extension Popup] --> B[Background Service Worker]
    C[Source Tab] --> D[Capture Script]
    D --> B
    B <--> E[Session Storage]
    F[Destination Tab] --> G[Destination Script]
    G <--> B
    G --> H[Text Insertion]
```

### Project Structure

```text
CopyLinker/
├── assets/
│   ├── copylinker-logo.png
│   ├── icon-16.png
│   ├── icon-32.png
│   ├── icon-48.png
│   └── icon-128.png
├── background/
│   └── service-worker.js
├── content/
│   ├── capture.js
│   └── destination.js
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── manifest.json
├── PRIVACY.md
└── README.md
```

### Core Components

| Component | Responsibility |
|---|---|
| `service-worker.js` | Session lifecycle, queue management and transfer coordination |
| `capture.js` | Selection detection, validation and capture |
| `destination.js` | Destination validation, caret handling and text insertion |
| `popup.js` | Session controls and interface updates |
| `popup.html` | Popup layout |
| `popup.css` | Styling and visual feedback |
| `manifest.json` | Extension configuration and permissions |

---

## Troubleshooting

### Text is not being captured

- Ensure CopyLinker is active.
- Refresh the source webpage.
- Verify that the webpage supports extension content scripts.
- Check whether the selected field is classified as sensitive.

### Text is not being inserted

- Ensure the transfer queue contains captured text.
- Switch to a different tab.
- Click an editable, supported text field.
- Refresh the destination webpage if necessary.

### Extension context invalidated

This can occur when an extension is updated or reloaded while
previously opened webpages still contain older content scripts.

Refresh the affected webpages to reconnect them to the extension.

### Chrome New Tab search does not work

Chrome restricts extension access to its built-in New Tab page
and address bar.

Use a supported webpage such as `https://www.google.com/` instead.

---

## What's New in v1.1.0

- Updated extension branding and icons.
- Improved destination field validation.
- Sensitive field detection.
- Improved transfer recovery handling.
- Extension context invalidation handling.
- Updated popup interface.
- Improved session and queue management.
- Privacy policy documentation.

---

## Roadmap

- [x] Automatic selection capture
- [x] Cross-tab text transfer
- [x] Multiple selection queue
- [x] Persistent transfer sessions
- [x] Dynamic source detection
- [x] Queue management
- [x] Sensitive field safeguards
- [x] Extension branding
- [x] Privacy policy
- [ ] Chrome Web Store publication
- [ ] Configurable keyboard shortcuts
- [ ] Website exclusion list
- [ ] Enhanced rich-text editor compatibility
- [ ] Optional source attribution
- [ ] Advanced queue management
- [ ] Windows desktop companion
- [ ] Native application integration

---

## Contributing

Bug reports, feature suggestions and contributions are welcome.

Please open an issue describing the problem, expected behaviour,
actual behaviour and steps to reproduce it.

[Report an issue](https://github.com/BattuNarayana/CopyLinker/issues)

---

## Author

**Battu Narayana**

[GitHub](https://github.com/BattuNarayana)

---

## License

A license has not yet been selected for this project.

---

<div align="center">

### Select here. Click there. Done.

Built to eliminate repetitive copy-paste operations.

</div>