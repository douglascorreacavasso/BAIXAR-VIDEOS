import os,pathlib,shutil,struct,zlib,tempfile,json
from playwright.sync_api import sync_playwright
source=pathlib.Path(__file__).resolve().parent/'extension'
def png(w,h,rgb):
 def chunk(k,v):return struct.pack('>I',len(v))+k+v+struct.pack('>I',zlib.crc32(k+v)&0xffffffff)
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress((b'\0'+bytes(rgb)*w)*h))+chunk(b'IEND',b'')
page='https://unsplash.com/pt-br/fotografias/fixture-public-preview'
a='https://plus.unsplash.com/premium_photo-fixture-a?w=415&auto=format&fit=crop'
b='https://plus.unsplash.com/premium_photo-fixture-b?w=320&auto=format&fit=crop'
bad='https://plus.unsplash.com/premium_photo-fixture-hidden?w=420&token=invalid'
files={a:png(415,233,[33,151,215]),b:png(320,240,[80,180,90]),bad:png(420,240,[80,20,80])}
html=('<!doctype html><meta charset="utf-8"><title>Fixture preview</title><img src="'+a+'" alt="Preview A"><img src="'+b+'" alt="Preview B"><img src="'+bad+'" alt="Hidden" style="display:none">').encode()
with tempfile.TemporaryDirectory(prefix='bv-r17-fixture-') as temp:
 root=pathlib.Path(temp); ext=root/'extension';shutil.copytree(source,ext)
 profile=root/'profile'; (profile/'Default').mkdir(parents=True);downloads=root/'downloads';downloads.mkdir()
 (profile/'Default'/'Preferences').write_text(json.dumps({'download':{'default_directory':str(downloads),'prompt_for_download':False}}),encoding='utf-8')
 with sync_playwright() as p:
  context=p.chromium.launch_persistent_context(str(profile),channel='msedge',headless=True,args=['--disable-extensions-except='+str(ext),'--load-extension='+str(ext),'--no-first-run','--disable-background-networking'],accept_downloads=True,downloads_path=str(downloads),viewport={'width':510,'height':570})
  try:
   def route(r):
    url=r.request.url
    if url==page:r.fulfill(status=200,content_type='text/html',body=html)
    elif url in files:r.fulfill(status=200,content_type='image/png',headers={'Access-Control-Allow-Origin':'*'},body=files[url])
    else:r.abort()
   context.route('http*://**/*',route)
   t=context.new_page();t.goto(page);t.wait_for_function('Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)')
   worker=context.service_workers[0] if context.service_workers else context.wait_for_event('serviceworker',timeout=10000);eid=worker.url.split('/')[2]
   tab=next(x for x in worker.evaluate('chrome.tabs.query({})') if x.get('url')==page)
   ui=context.new_page();errors=[];ui.on('pageerror',lambda e:errors.append(str(e)))
   ui.goto('chrome-extension://'+eid+'/popup.html?sourceTab='+str(tab['id']))
   ui.locator('button[data-kind=image]').click()
   ui.wait_for_function('document.querySelectorAll(".card[data-kind=image]").length>=2')
   cards=ui.locator('.card[data-kind=image]');allowed=ui.locator('.card[data-kind=image][data-allowed=true]')
   assert allowed.count()==2, [cards.count(),allowed.count()]
   assert allowed.locator('.sourceNotice').count()==2
   assert allowed.locator('input[type=checkbox]:enabled').count()==2
   assert allowed.locator('button.primary:enabled').count()==2
   assert all('prévia pública' in x.lower() for x in allowed.locator('button.primary').evaluate_all('(els)=>els.map(e=>e.title)'))
   allowed.locator('input').first.check();assert '1' in ui.locator('#selectionCount').inner_text()
   ui.locator('#selectAllDesk').check();assert '2' in ui.locator('#selectionCount').inner_text()
   assert ui.locator('#extensionVersion').inner_text()=='0.7.15'
   assert not errors,errors
   print(json.dumps({'pass':True,'browser':'Edge isolated','cards':cards.count(),'selectable':allowed.count(),'selectionOneAndAll':True,'labelledPreview':True,'externalRequestsAllowed':False,'actualDownloads':0,'pageErrors':errors},ensure_ascii=False))
  finally:context.close()

