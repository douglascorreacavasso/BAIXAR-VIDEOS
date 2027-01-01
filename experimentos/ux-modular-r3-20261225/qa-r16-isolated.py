import os,pathlib,shutil,threading,http.server,struct,zlib,tempfile,json,hashlib
from playwright.sync_api import sync_playwright
source=pathlib.Path(__file__).resolve().parent/'extension'
def png(w,h,rgb):
 def chunk(k,v):return struct.pack('>I',len(v))+k+v+struct.pack('>I',zlib.crc32(k+v)&0xffffffff)
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress((b'\0'+bytes(rgb)*w)*h))+chunk(b'IEND',b'')
files={'/img-a':png(415,233,[33,151,215]),'/img-b':png(829,466,[192,80,60]),'/img-c.png':png(320,240,[80,180,90])}
class H(http.server.BaseHTTPRequestHandler):
 def do_GET(self):
  path=self.path.split('?')[0]
  if path=='/':
   b=b'<!doctype html><meta charset="utf-8"><title>Fixture imagem publica</title><img src="/img-a" srcset="/img-a 415w, /img-b 829w" sizes="320px" alt="Foto teste"><img src="/img-c.png" alt="Outra foto"><div style="width:200px;height:200px;background-image:url(/img-a)"></div>'
   mime='text/html'
  elif path in files:b=files[path];mime='image/png'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
 def log_message(self,*args):pass
with tempfile.TemporaryDirectory(prefix='bv-r16-fixture-') as t:
 root=pathlib.Path(t); extension=root/'extension'; shutil.copytree(source,extension)
 downloads=root/'downloads';downloads.mkdir();profile=root/'profile';(profile/'Default').mkdir(parents=True)
 (profile/'Default'/'Preferences').write_text(json.dumps({'download':{'default_directory':str(downloads),'prompt_for_download':False,'directory_upgrade':True}}),encoding='utf-8')
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as p:
  context=p.chromium.launch_persistent_context(str(profile),channel='msedge',headless=True,args=['--disable-extensions-except='+str(extension),'--load-extension='+str(extension),'--no-first-run','--disable-background-networking'],accept_downloads=True,downloads_path=str(downloads),viewport={'width':510,'height':570})
  try:
   context.route('http*://**/*',lambda route:route.continue_() if route.request.url.startswith('http://127.0.0.1:') else route.abort())
   page=context.new_page();url=f'http://127.0.0.1:{server.server_port}/';page.goto(url);page.wait_for_function('Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)')
   worker=context.service_workers[0] if context.service_workers else context.wait_for_event('serviceworker',timeout=10000);eid=worker.url.split('/')[2]
   tab=next(t for t in worker.evaluate('chrome.tabs.query({})') if t.get('url','').startswith(url))
   ui=context.new_page();errors=[];ui.on('pageerror',lambda e:errors.append(str(e)))
   ui.goto('chrome-extension://'+eid+'/popup.html?sourceTab='+str(tab['id']))
   ui.locator('button[data-kind=image]').click()
   ui.wait_for_function('document.querySelectorAll(".card[data-kind=image]").length>=2')
   ui.wait_for_function('Array.from(document.querySelectorAll(".card img.poster")).some(i=>i.complete&&i.naturalWidth>0)')
   cards=ui.locator('.card[data-kind=image]');count=cards.count();assert count==2,count
   actual=ui.locator('.card[data-kind=image] img.poster').evaluate_all('(els)=>els.map(i=>({loaded:i.complete&&i.naturalWidth>0,width:i.naturalWidth}))')
   assert all(x['loaded'] for x in actual),actual
   assert ui.locator('#extensionVersion').inner_text()=='0.7.13'
   assert ui.locator('.card[data-kind=image] input[type=checkbox]:enabled').count()==2
   assert ui.locator('.card[data-kind=image] button.primary:enabled').count()==2
   ui.locator('#selectAllDesk').check()
   count_selected=ui.locator('#selectionCount').inner_text();assert '2' in count_selected,count_selected
   ui.screenshot(path=str(root/'qa-fixture.png'))
   assert not errors,errors
   print(json.dumps({'pass':True,'browser':'Edge isolated fresh profile','cardCount':count,'loadedThumbnails':actual,'enabledSelection':2,'enabledDownload':2,'version':'0.7.13','selectionCount':count_selected,'pageErrors':errors,'externalRequestsAllowed':False,'filesDownloaded':0}))
  finally:context.close();server.shutdown()

