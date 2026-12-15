(() => {
  function sensitive(el) {
    return el?.matches('input[type=password], [autocomplete*="password" i], [autocomplete*="one-time-code" i], [autocomplete*="cc-" i]');
  }
  globalThis.copyLinkerSensitive = sensitive;
  function capture(event) {
    if (!event.isTrusted || event.button > 0 || !chrome.runtime.id) return;
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    if (sensitive(el) || event.composedPath().some(n=>n instanceof Element && sensitive(n))) return;
    const text = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
      ? el.value.slice(el.selectionStart, el.selectionEnd)
      : window.getSelection()?.toString();
    if (text?.trim()) chrome.runtime.sendMessage({type:"CAPTURE_SELECTION",text}).catch(()=>{});
  }
  document.addEventListener("mouseup",capture,true);
  document.addEventListener("keyup",e=>{
    if (e.key==="Shift" || ((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="a")) capture(e);
    if (e.isTrusted && e.key==="Escape" && chrome.runtime.id)
      chrome.runtime.sendMessage({type:"CANCEL_SESSION"}).catch(()=>{});
  },true);
})();
