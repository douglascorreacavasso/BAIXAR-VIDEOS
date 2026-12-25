# Requires Python Playwright and Chromium installed. No external media.
from pathlib import Path
import threading, http.server, functools, struct, zlib, tempfile
from playwright.sync_api import sync_playwright
extension=Path(__file__).resolve().parent/'extension'
def png(w,h):
    def chunk(k,v):
        return struct.pack('>I',len(v))+k+v+struct.pack('>I',zlib.crc32(k+v)&0xffffffff)
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress((b'\0'+bytes([117,93,231])*w)*h))+chunk(b'IEND',b'')
with tempfile.TemporaryDirectory(prefix='bv-r3-qa-') as tmp:
    root=Path(tmp); fixture=root/'fixture';fixture.mkdir()
    for i,(w,h) in enumerate([(640,480),(320,240),(800,500)]):
        (fixture/f'item{i}.png').write_bytes(png(w,h))
    (fixture/'index.html').write_text('<img src="item0.png" alt="Design 1"><img src="item1.png" alt="Design 2"><img src="item2.png" alt="Design 3"><a href="doc.txt">Documento</a>',encoding='utf-8')
    (fixture/'doc.txt').write_text('Documento de teste criado localmente.',encoding='utf-8')
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(fixture)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as p:
        browser=p.chromium.launch_persistent_context(str(root/'profile'),channel='msedge',headless=True,args=['--disable-extensions-except='+str(extension),'--load-extension='+str(extension)],accept_downloads=True,viewport={'width':510,'height':570})
        try:
            page=browser.new_page();page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
            page.wait_for_timeout(700)
            worker=browser.service_workers[0]; eid=worker.url.split('/')[2]
            tab=next(t for t in worker.evaluate('chrome.tabs.query({})') if t.get('url','').startswith('http://127.0.0.1'))
            u=browser.new_page();errors=[]
            u.on('pageerror',lambda err:errors.append(str(err)))
            u.on('dialog',lambda d:d.accept())
            u.goto('chrome-extension://'+eid+'/popup.html?sourceTab='+str(tab['id']))
            u.wait_for_timeout(1300)
            u.locator('button[data-kind=image]').click()
            assert u.locator('.card').count()==3
            assert not u.locator('#contextActions').is_visible()
            u.locator('#selectAllDesk').check()
            assert '3 / 3' in u.locator('#selectionCount').inner_text()
            u.locator('#resValue').select_option('640x480')
            assert u.locator('.card').count()==2
            u.locator('#resOperator').select_option('eq')
            assert u.locator('.card').count()==1
            u.locator('.card .preview').click()
            assert u.locator('#previewPanel').is_visible()
            u.locator('#closePlayer').click()
            u.locator('#imageFormat').select_option('png')
            u.locator('#quickBatch').click();u.wait_for_timeout(2200)
            assert any(d.get('state')=='complete' and d.get('mime')=='image/png' for d in worker.evaluate('chrome.downloads.search({})'))
            u.locator('#resValue').select_option('')
            u.locator('.card').last.scroll_into_view_if_needed()
            u.set_viewport_size({'width':1040,'height':780})
            u.locator('button[data-kind=file]').click()
            assert not u.locator('#imageFilters').is_visible()
            u.locator('.card .preview').first.click();u.wait_for_timeout(400)
            assert 'Documento de teste' in u.locator('#documentPreview').inner_text()
            u.locator('#closePlayer').click()
            assert not u.locator('#documentPreview').is_visible()
            assert not errors, errors
            print('PASS')
        finally:
            browser.close();server.shutdown()
