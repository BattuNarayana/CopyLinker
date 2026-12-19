# Privacy Policy — CopyLinker

**Last updated:** December 19, 2026

**Developer:** Battu Narayana

## 1. Introduction

CopyLinker is a Chrome extension designed to simplify
the transfer of selected text between supported browser
tabs through user-directed interactions.

This privacy policy explains what information CopyLinker
accesses, how it is used, how long it is retained, and
the controls available to users.

## 2. Information Accessed

CopyLinker may process the following information to
provide its functionality:

- Text selected by the user.
- Source and destination tab identifiers.
- Browser tab titles for display in the extension popup.
- Text field contents and cursor positions necessary
  to perform text insertion.
- Temporary session and transfer information.
- Selection, click and keyboard events relevant to
  extension functionality.
- Webpage URLs for validating supported extension interactions.

CopyLinker does not require users to create an account.

## 3. How Information Is Used

Information is processed to:

- Capture selected text during an active session.
- Maintain the temporary transfer queue.
- Identify source and destination tabs.
- Insert captured text at the intended cursor position.
- Display session status and captured text previews.
- Handle transfer completion and failure recovery.

CopyLinker does not use this information for advertising,
user profiling or behavioral analytics.

## 4. Local Data Storage

CopyLinker uses Chrome's session storage API to maintain
temporary transfer information.

The temporary queue may contain selected text and
associated operational identifiers.

Queued selections are cleared when:

- A transfer completes successfully and is acknowledged.
- The user manually clears the queue.
- The user deactivates or cancels the session.
- The source tab is closed.
- Session expiration is processed.
- Chrome clears the extension's session storage.

The extension implements a 30-minute inactivity expiry
policy. Cleanup may be delayed by browser service-worker
suspension until the next extension operation.

CopyLinker does not maintain a permanent clipboard history
or synchronize captured content across devices.

Temporary session information is stored using
`chrome.storage.session`. CopyLinker does not intentionally
persist captured text in permanent local storage,
external databases or cloud storage.
## 5. Data Sharing

CopyLinker does not send captured text to a
developer-operated server, analytics provider,
advertising platform or external database.

Selected text is inserted into the destination webpage
chosen through the user's interactions.

Once text is inserted, the destination website may
access, process or transmit that content according to
its own functionality and privacy policy.

Users should only transfer information to websites
they trust.

CopyLinker does not sell user data.

## 6. Permissions

### Storage

Used to maintain temporary session information,
captured text snippets and transfer state.

### Tabs

Used to retrieve browser tab titles for displaying
source and destination information in the popup.

### Website Access

CopyLinker uses content scripts on supported HTTP
and HTTPS webpages to detect text selections,
identify eligible destination fields and perform
user-directed text transfers.

These scripts register interaction listeners on
matching webpages. Capture and transfer eligibility
are controlled by the extension session.

## 7. Sensitive Information

CopyLinker implements safeguards designed to exclude
password fields and identifiable sensitive fields,
including certain authentication codes and payment
information fields.

These safeguards cannot identify every sensitive
input or piece of information on every website.

Users should avoid transferring passwords, financial
information, authentication tokens or other
confidential information through the extension.

## 8. User Control

Users can:

- Activate or deactivate CopyLinker.
- Review captured text previews.
- Clear the transfer queue.
- Cancel an active session using Escape on supported
  webpages.
- Manage website access through Chrome's extension
  settings.
- Disable or uninstall the extension at any time.

## 9. Third-Party Services

CopyLinker does not integrate third-party analytics,
advertising services, tracking libraries or external
AI services.

The extension's core functionality is implemented
using locally packaged code and Chrome Extension APIs.

## 10. Chrome Web Store Limited Use Compliance

CopyLinker's use of information received through
Google APIs complies with the Chrome Web Store User
Data Policy, including its Limited Use requirements.

## 11. Changes to This Privacy Policy

This privacy policy may be updated as CopyLinker
evolves.

Any changes will be reflected in this document,
along with an updated revision date.

## 12. Contact

For privacy-related questions, concerns or feedback,
please contact the developer.

**Developer:** Battu Narayana

**GitHub:** [BattuNarayana](https://github.com/BattuNarayana)

**Project:** [CopyLinker](https://github.com/BattuNarayana/CopyLinker)

**Report an issue:** [GitHub Issues](https://github.com/BattuNarayana/CopyLinker/issues)

Please do not include passwords, confidential text or
other sensitive personal information in public issues.