import pathlib,shutil,struct,zlib,tempfile,json,http.server,threading,time
from playwright.sync_api import sync_playwright
source=pathlib.Path(__file__).resolve().parent/'extension'
def png(w,h,rgb):
 def chunk(k,v):return struct.pack('>I',len(v))+k+v+struct.pack('>I',zlib.crc32(k+v)&0xffffffff)
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress((b'\0'+bytes(rgb)*w)*h))+chunk(b'IEND',b'')
files={f'/img{i}.png':png(200+i,150,[20+i,120,180]) for i in range(7)}
class H(http.server.BaseHTTPRequestHandler):
 def do_GET(self):
  path=self.path.split('?')[0]
  if path=='/':data=('<html><title>Fixture batch</title><main>'+''.join(f'<img src="{u}'+('?w=236&format=png' if i%2 else '')+f'" alt="Fixture{i}">' for i,u in enumerate(files))+'</main>').encode();mime='text/html'
  elif path in files:data,mime=files[path],'image/png'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def log_message(self,*args):pass
with tempfile.TemporaryDirectory(prefix='bv-r19-batch-') as temp:
 root=pathlib.Path(temp);ext=root/'extension';shutil.copytree(source,ext);profile=root/'profile';(profile/'Default').mkdir(parents=True);downloads=root/'downloads';downloads.mkdir()
 (profile/'Default'/'Preferences').write_text(json.dumps({'download':{'default_directory':str(downloads),'prompt_for_download':False,'directory_upgrade':True}}),encoding='utf8')
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=server.serve_forever,daemon=True).start();local=f'http://127.0.0.1:{server.server_port}/'
 with sync_playwright() as p:
  context=p.chromium.launch_persistent_context(str(profile),channel='msedge',headless=True,args=['--disable-extensions-except='+str(ext),'--load-extension='+str(ext),'--no-first-run','--disable-background-networking'],accept_downloads=True,downloads_path=str(downloads),viewport={'width':650,'height':700})
  try:
   context.route('http*://**/*',lambda r:r.continue_() if r.request.url.startswith(local) else r.abort())
   t=context.new_page();t.goto(local);t.wait_for_function('Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)')
   w=context.service_workers[0] if context.service_workers else context.wait_for_event('serviceworker',timeout=10000);eid=w.url.split('/')[2];tab=next(x['id'] for x in w.evaluate('chrome.tabs.query({})') if x.get('url')==local)
   ui=context.new_page();errors=[];ui.on('pageerror',lambda e:errors.append(str(e)));ui.goto('chrome-extension://'+eid+'/popup.html?sourceTab='+str(tab));ui.locator('button[data-kind=image]').click();ui.wait_for_function('document.querySelectorAll(".card[data-kind=image]").length===7')
   ui.locator('#imageFormat').select_option('png');ui.locator('#selectAllDesk').check();assert '7 / 7' in ui.locator('#selectionCount').inner_text()
   # Virtualized SPA replaces all but one image, URL changes without document reload.
   t.bring_to_front();t.evaluate('history.pushState({}, "", "/virtual-scroll");Array.from(document.images).slice(0,6).forEach(i=>i.remove())')
   ui.bring_to_front();ui.locator('#scan').click();ui.wait_for_function('Array.from(document.querySelectorAll(".sourceNotice")).filter(e=>e.textContent.includes("Cache")).length===6')
   assert '7 / 7' in ui.locator('#selectionCount').inner_text(),ui.locator('#selectionCount').inner_text()
   ui.locator('#quickBatch').click();ui.locator('#batchConsentDialog button[value=allow]').click()
   ui.wait_for_function('!document.querySelector("#batchConsentDialog").open')
   for _ in range(30):
    state=w.evaluate('chrome.storage.local.get("bv:lastBatch")')
    if state.get('bv:lastBatch',{}).get('state')=='active':break
    time.sleep(.15)
   assert state['bv:lastBatch']['total']==7 and state['bv:lastBatch']['rejected']==0,state
   ui.close()
   rows=[]
   for _ in range(80):
    rows=w.evaluate('chrome.downloads.search({state:"complete"})')
    if len(rows)>=7:break
    time.sleep(.25)
   assert len(rows)==7,{'complete':len(rows),'jobs':w.evaluate('chrome.storage.session.get("bv:pending:signed:v1")')}
   for row in rows:
    f=pathlib.Path(row['filename']);assert f.parent.resolve().is_relative_to(downloads.resolve());assert f.read_bytes()[:8]==b'\x89PNG\r\n\x1a\n'
   assert not errors,errors
   print(json.dumps({'pass':True,'realPanelQueue':7,'oneConfirmation':True,'automaticAfterPanelClosed':True,'offscreenImages':6,'sameOriginSpa':True,'pngFiles':7,'physicalTempFiles':True,'network':'loopback only','pageErrors':errors}))
  finally:context.close();server.shutdown()

