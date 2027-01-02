import pathlib,shutil,struct,zlib,tempfile,json,http.server,threading,time
from playwright.sync_api import sync_playwright
source=pathlib.Path(__file__).resolve().parent/'extension'
def png(w,h,rgb):
 def chunk(k,v):return struct.pack('>I',len(v))+k+v+struct.pack('>I',zlib.crc32(k+v)&0xffffffff)
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress((b'\0'+bytes(rgb)*w)*h))+chunk(b'IEND',b'')
files={'/a.png':png(400,250,[33,151,215]),'/b.png':png(320,240,[80,180,90])}
class H(http.server.BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path=='/':data=b'<html><title>Fixture local PNG</title><main><img src="/a.png" alt="CachedA"><img src="/b.png" alt="B"></main>';mime='text/html'
  elif self.path in files:data,mime=files[self.path],'image/png'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def log_message(self,*args):pass
with tempfile.TemporaryDirectory(prefix='bv-r18-png-') as temp:
 root=pathlib.Path(temp);ext=root/'extension';shutil.copytree(source,ext);profile=root/'profile';(profile/'Default').mkdir(parents=True);downloads=root/'downloads';downloads.mkdir()
 (profile/'Default'/'Preferences').write_text(json.dumps({'download':{'default_directory':str(downloads),'prompt_for_download':False,'directory_upgrade':True}}),encoding='utf8')
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=server.serve_forever,daemon=True).start()
 local=f'http://127.0.0.1:{server.server_port}/'
 with sync_playwright() as p:
  context=p.chromium.launch_persistent_context(str(profile),channel='msedge',headless=True,args=['--disable-extensions-except='+str(ext),'--load-extension='+str(ext),'--no-first-run','--disable-background-networking'],accept_downloads=True,downloads_path=str(downloads),viewport={'width':650,'height':700})
  try:
   context.route('http*://**/*',lambda r:r.continue_() if r.request.url.startswith(local) else r.abort())
   t=context.new_page();t.goto(local);t.wait_for_function('Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)')
   w=context.service_workers[0] if context.service_workers else context.wait_for_event('serviceworker',timeout=10000);eid=w.url.split('/')[2];tab=next(x['id'] for x in w.evaluate('chrome.tabs.query({})') if x.get('url')==local)
   ui=context.new_page();errors=[];ui.on('pageerror',lambda e:errors.append(str(e)));ui.goto('chrome-extension://'+eid+'/popup.html?sourceTab='+str(tab));ui.locator('button[data-kind=image]').click()
   ui.wait_for_function('document.querySelectorAll(".card[data-kind=image]").length===2')
   # Remove A in synthetic DOM; repaint cache; no new real image resources.
   t.bring_to_front();t.evaluate('document.querySelector("img[alt=CachedA]").remove()')
   ui.bring_to_front();ui.locator('#scan').click();ui.wait_for_function('Array.from(document.querySelectorAll(".sourceNotice")).some(e=>e.textContent.includes("Cache"))')
   card=ui.locator('.card[data-kind=image]').filter(has_text='CachedA');assert card.count()==1
   ui.locator('#imageFormat').select_option('png')
   card.locator('input').check();assert '1' in ui.locator('#selectionCount').inner_text()
   card.locator('button.primary').click();ui.locator('#batchConsentDialog button[value=allow]').click()
   result=None
   for i in range(40):
    items=w.evaluate('chrome.downloads.search({state:"complete"})')
    if items:result=items[0];break
    time.sleep(.25)
   assert result,result
   file=pathlib.Path(result['filename']);assert file.parent.resolve().is_relative_to(downloads.resolve()),str(file)
   raw=file.read_bytes();assert raw[:8]==b'\x89PNG\r\n\x1a\n';assert struct.unpack('>II',raw[16:24])==(400,250)
   assert not errors,errors
   print(json.dumps({'pass':True,'realExtensionDownload':1,'format':'PNG','cachedImage':True,'bytes':len(raw),'pixelDimensions':[400,250],'isolatedTempOnly':True,'network':'loopback only','pageErrors':errors}))
  finally:context.close();server.shutdown()

