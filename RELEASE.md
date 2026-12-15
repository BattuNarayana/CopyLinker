# Chrome Web Store preparation
Proposed listing • CopyLinker
Select passages in one tab and insert them together in another. Review the queue or copy it to your clipboard for VS Code.

Before submission
- Gate content-script capture while inactive. Review broad site access, remove redundant permissions, surface queue errors and ensure the active session is always visible.
- Test Windows Chrome on ordinary forms, React, Gmail, nested frames, multiple windows and rapid tab changes. Test clipboard export and VS Code confirmation, cancellation and undo. Measure click-to-input p50 and p95 over at least 100 warm and cold transfers separately. Suggested warm p95 target under 100 ms.
- Prepare original icons, real screenshots, support contact and a public privacy policy. Verify disclosures against final behavior. Storage holds the session. Tabs allows source title lookup. HTTP/S access enables selection and insertion across websites.
- Package only the contents of ext with manifest.json at ZIP root. Use the Chrome Web Store developer dashboard to upload, complete listing, privacy and distribution, then submit for review after owner sign-off. Keep the companion separate.
