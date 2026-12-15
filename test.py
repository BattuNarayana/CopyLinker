from playwright.sync_api import sync_playwright
from pathlib import Path
import tempfile
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
 d=str(Path('ext').resolve())
 c=pw.chromium.launch_persistent_context(tmp,channel='chromium',args=['--no-sandbox','--disable-extensions-except='+d,'--load-extension='+d])
 w=c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker',timeout=5000)
 def state():return w.evaluate("async()=> (await chrome.storage.session.get('copyLinkerState')).copyLinkerState")
 c.route('https://example.org/**',lambda r:r.fulfill(content_type='text/html',body='<p>Alpha</p><b>Beta</b><input type=password value=secret><textarea maxlength=2></textarea><textarea id=t></textarea><iframe src="https://example.org/frame"></iframe>' if not r.request.url.endswith('frame') else '<textarea></textarea>'))
 p=c.new_page()
 p.goto(w.url.split('/background')[0]+'/popup/popup.html')
 p.click('#toggleButton',timeout=2500)
 a,b=c.new_page(),c.new_page()
 for t in [a,b]:t.goto('https://example.org/')
 a.bring_to_front()
 a.dblclick('input')
 assert not state()['queue']
 a.dblclick('p')
 a.dblclick('b')
 print(state())
 b.bring_to_front()
 b.click('input')
 b.click('textarea[maxlength]')
 b.wait_for_timeout(100)
 assert len(state()['queue'])==2
 b.click('#t')
 b.wait_for_function("t.value==='Alpha\\nBeta'",timeout=2000)
 assert not state()['queue']
 a.bring_to_front()
 a.dblclick('p')
 a.close()
 b.bring_to_front()
 f=b.frames[1]
 f.click('textarea')
 f.wait_for_function("document.querySelector('textarea').value==='Alpha'",timeout=2000)
 print('PASS',c.browser.version)
 c.close()
