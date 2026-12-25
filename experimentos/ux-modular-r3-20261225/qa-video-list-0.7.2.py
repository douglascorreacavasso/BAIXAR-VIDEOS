from pathlib import Path
import threading,http.server,functools,json,math,time,sys
from playwright.sync_api import sync_playwright
base=Path(sys.argv[1]).resolve()
fixture=Path(sys.argv[2]).resolve()
html=b"""<!doctype html><meta charset='utf-8'><video src='silent.mp4' poster='poster0.png' title='Video 1 - MP4' preload='metadata' controls></video><video src='silent.webm' poster='poster1.png' title='Video 2 - WebM' preload='metadata' controls></video><img src='item0.png' alt='Design 1'><img src='item1.png' alt='Design 2'><img src='item2.png' alt='Design 3'><a href='doc.txt'>Documento TXT</a>"""
class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path=='/qa-r4.html':
            self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(html)));self.end_headers();self.wfile.write(html)
        elif self.path in ['/poster0.png','/poster1.png']:
            data=(base/self.path[1:]).read_bytes();self.send_response(200);self.send_header('Content-Type','image/png');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
        else: super().do_GET()
    def log_message(self,*a): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(fixture)))
threading.Thread(target=server.serve_forever,daemon=True).start()
results=[];checks=[]
def check(name,condition):
    checks.append({'name':name,'pass':bool(condition)})
    assert condition,name
with sync_playwright() as p:
    ext=base/'extension';ctx=p.chromium.launch_persistent_context(str(base/'isolated-profile-final'),channel='msedge',headless=True,args=['--disable-extensions-except='+str(ext),'--load-extension='+str(ext),'--disable-background-networking'],viewport={'width':620,'height':620})
    try:
        page=ctx.new_page();page.goto(f'http://127.0.0.1:{server.server_port}/qa-r4.html')
        page.wait_for_function('Array.from(document.querySelectorAll("video")).every(v=>v.readyState>=1)',timeout=12000)
        worker=ctx.service_workers[0];eid=worker.url.split('/')[2];tab=next(t for t in worker.evaluate('chrome.tabs.query({})') if t.get('url','').startswith('http://127.0.0.1'))
        u=ctx.new_page();errors=[];u.on('pageerror',lambda e:errors.append(str(e)));u.on('dialog',lambda d:d.accept())
        u.goto('chrome-extension://'+eid+'/popup.html?sourceTab='+str(tab['id']));u.wait_for_timeout(1000)
        for width,height in [(620,620),(1040,780)]:
            u.set_viewport_size({'width':width,'height':height});u.locator('button[data-kind=all]').click()
            v=u.locator('.card[data-kind=video]');check(f'{width}:2 videos in All',v.count()==2)
            a=v.first.bounding_box();ap=v.first.locator('.preview').bounding_box()
            u.locator('button[data-kind=video]').click()
            check(f'{width}:2 videos in Videos',v.count()==2)
            b=v.first.bounding_box();bp=v.first.locator('.preview').bounding_box()
            check(f'{width}:line exact height',abs(a['height']-b['height'])<0.5)
            check(f'{width}:thumbnail exact height,width',abs(ap['height']-bp['height'])<0.5 and abs(ap['width']-bp['width'])<0.5)
            check(f'{width}:poster and Play overlay',v.first.locator('.poster').count()==1 and v.first.locator('.playOverlay').count()==1)
            check(f'{width}:preview button label',v.first.locator('.preview').get_attribute('aria-label').startswith('Reproduzir'))
            meta=v.first.locator('small').inner_text()
            check(f'{width}:format resolution duration',('MP4' in meta or 'WEBM' in meta.upper()) and '0:04' in meta and '240p' in meta)
            u.screenshot(path=str(base/f'videos-lista-final-{width}.png'),animations='disabled')
            v.first.locator('input[type=checkbox]').check()
            count=len(ctx.pages)
            v.first.locator('.preview').click();u.locator('#player').wait_for(state='visible')
            for _ in range(60):
                if u.locator('#player').evaluate('(v)=>v.readyState>=2'): break
                u.wait_for_timeout(200)
            check(f'{width}:media loaded',u.locator('#player').evaluate('(v)=>v.readyState>=2'))
            check(f'{width}:preview larger than thumb',u.locator('#player').bounding_box()['width']>bp['width']*3)
            check(f'{width}:same tab',len(ctx.pages)==count)
            u.locator('#player').evaluate('(v)=>v.play()')
            for _ in range(40):
                if u.locator('#player').evaluate('(v)=>v.currentTime>0.1'): break
                u.wait_for_timeout(100)
            check(f'{width}:play advanced',u.locator('#player').evaluate('(v)=>v.currentTime>0.1'))
            u.locator('#player').evaluate('(v)=>v.pause()');check(f'{width}:real play/pause',u.locator('#player').evaluate('(v)=>v.paused'))
            u.screenshot(path=str(base/f'videos-previa-final-{width}.png'),animations='disabled')
            check(f'{width}:return label',u.locator('#closePlayer').get_attribute('aria-label')=='Voltar à lista')
            u.locator('#closePlayer').click()
            check(f'{width}:return to original list',v.count()==2 and v.first.locator('input[type=checkbox]').is_checked() and not u.locator('#previewPanel').is_visible())
            v.first.locator('input[type=checkbox]').uncheck()
            results.append({'width':width,'all_row_px':a['height'],'video_row_px':b['height'],'thumb_all':[ap['width'],ap['height']],'thumb_video':[bp['width'],bp['height']],'meta':meta})
        u.locator('button[data-kind=image]').click();check('image cards remain 3',u.locator('.card').count()==3)
        check('image resolution visible',u.locator('#imageFilters').is_visible())
        u.locator('#resValue').select_option('640x480');check('image >= 640x480: 2',u.locator('.card').count()==2)
        u.locator('#resOperator').select_option('eq');check('image equals: 1',u.locator('.card').count()==1)
        u.locator('button[data-kind=file]').click();check('documents separate',u.locator('.card').count()==1 and not u.locator('#imageFilters').is_visible())
        check('version 0.7.2 confirmed',u.locator('footer').inner_text().strip().endswith('0.7.2'))
        check('no page error',not errors)
        proof={'version':'0.7.2','checks':checks,'metrics':results,'pageerrors':errors}
        (base/'qa-video-list-proof-final.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2),encoding='utf8')
        print(json.dumps({'pass':sum(v['pass'] for v in checks),'total':len(checks),'metrics':results},ensure_ascii=True))
    finally:ctx.close();server.shutdown()
