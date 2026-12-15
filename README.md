# CopyLinker 1.1.1 • development preview

## Windows quick start
Extract the archive. Disable older copies. Open chrome://extensions, turn on Developer mode, click Load unpacked and select the folder containing manifest.json. Pin CopyLinker and reload old tabs.

Activate from the popup. Select one or more passages in one tab. Review the queue. Click a writable field on another trusted page to insert the entire batch. Text areas retain newlines. Single-line fields flatten them. Clear queue discards the batch. Escape on an eligible page or deactivation ends the session. A successful browser transfer leaves capture on. Up to 100 items or 250,000 UTF-16 units per batch. Over-limit selections are ignored. Check the count.

## VS Code
Choose Copy queue for VS Code. Paste with Ctrl+V. Export retains the browser queue, so clear or deactivate before browsing elsewhere. No companion required.
For optional confirmation, run code --extensionDevelopmentPath="C:\path\to\companion" from a terminal with VS Code on PATH. Open a scratch file in the development window, press Ctrl+Shift+P and run CopyLinker: Preview and Insert Clipboard. Check the preview and choose Insert. This reads the current clipboard from any app. It cannot verify origin. Only the first 500 characters appear in the preview. No terminal execution or automatic background synchronization.

## Compatibility and troubleshooting
Intended for permitted HTTP and HTTPS pages and matching frames. Browser UI, restricted store pages, local files and built-in PDF viewers are outside scope. Custom editors, closed shadow roots and site-controlled inputs may reject edits. Check site access, reload both pages and try a plain textarea. If a page closes mid-transfer, check for already inserted text before retrying after five seconds. Simultaneous edits can still race. Avoid sensitive pages.

## Validation
Run node capture.test.js and node worker.test.js with Node 22+. Chrome APIs are mocked. Tests cover inactive capture, 100 concurrent selections, ordering, limits, same-tab rejection, simultaneous destinations, stale confirmations, failed insertion, source closure, timeout and cancellation.
Run python -m pip install playwright then python -m playwright install chromium and python test.py from this directory. This browser test uses intercepted example.org pages. Browser and VS Code runtime checks remain pending.

## Local two-tab test
With Python 3.8+ installed, run start-demo.cmd on Windows or run
`python3 -m http.server 5173 --bind 127.0.0.1 --directory demo` from the repository root.
Open http://127.0.0.1:5173/ in Chrome after loading the project root. This serves only the test pages. The extension itself runs inside Chrome. Stop the server with Ctrl+C.
