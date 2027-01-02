import pathlib,shutil,struct,zlib,tempfile,json
from playwright.sync_api import sync_playwright
source=pathlib.Path(__file__).resolve().parent/'extension'
def png(w,h,rgb):
 def chunk(k,v):return struct.pack('>I',len(v))+k+v+struct.pack('>I',zlib.crc32(k+v)&0xffffffff)
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress((b'\0'+bytes(rgb)*w)*h))+chunk(b'IEND',b'')
site='https://www.pinterest.com/pin/fixture-cache'
other='https://example.invalid/fixture-other'
def img(size,i):return f'https://i.pinimg.com/{size}/ab/cd/ef/abcdef1234567890abcdef123456789{i}.jpg'
a1,a2,b,c,d=img('236x',0),img('736x',0),img('236x',1),img('236x',2),img('236x',3)
files={a1:png(236,100,[33,151,215]),a2:png(736,400,[33,151,215]),b:png(236,200,[80,180,90]),c:png(236,300,[80,20,80]),d:png(236,150,[210,20,80])}
def html(items):return ('<!DOCTYPE html><title>Fixture cache</title><main id="virtual">'+''.join(f'<img src="{u}" alt="{n}">' for u,n in items)+'</main>').encode()
with tempfile.TemporaryDirectory(prefix='bv-r18-fixture-') as temp:
 root=pathlib.Path(temp);ext=root/'extension';shutil.copytree(source,ext);profile=root/'profile';(profile/'Default').mkdir(parents=True);downloads=root/'downloads';downloads.mkdir()
 (profile/'Default'/'Preferences').write_text(json.dumps({'download':{'default_directory':str(downloads),'prompt_for_download':False}}),encoding='utf8')
 with sync_playwright() as p:
  context=p.chromium.launch_persistent_context(str(profile),channel='msedge',headless=True,args=['--disable-extensions-except='+str(ext),'--load-extension='+str(ext),'--no-first-run','--disable-background-networking'],accept_downloads=True,downloads_path=str(downloads),viewport={'width':650,'height':700})
  try:
   def route(r):
    u=r.request.url
    if u==site:r.fulfill(status=200,content_type='text/html',body=html([(a1,'A')]))
    elif u==other:r.fulfill(status=200,content_type='text/html',body=html([(d,'D')]))
    elif u in files:r.fulfill(status=200,content_type='image/png',headers={'Access-Control-Allow-Origin':'*'},body=files[u])
    else:r.abort()
   context.route('http*://**/*',route)
   t=context.new_page();t.goto(site);t.wait_for_function('Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)')
   w=context.service_workers[0] if context.service_workers else context.wait_for_event('serviceworker',timeout=10000);eid=w.url.split('/')[2]
   def open_ui(url,tabid=None):
    tid=tabid if tabid is not None else next(x['id'] for x in w.evaluate('chrome.tabs.query({})') if x.get('url')==url)
    ui=context.new_page();errors=[];ui.on('pageerror',lambda e:errors.append(str(e)))
    ui.goto('chrome-extension://'+eid+'/popup.html?sourceTab='+str(tid));ui.locator('button[data-kind=image]').click()
    ui.wait_for_function('document.querySelectorAll(".card[data-kind=image]").length>=1')
    return ui,errors
   ui,errors=open_ui(site);cards=ui.locator('.card[data-kind=image]');assert cards.count()==1;cards.locator('input').first.check();print('BEFORE',ui.evaluate('({items:data.items.map(v=>({url:v.url,cacheKey:v.cacheKey,loadedPreview:v.loadedPreview})),selected:[...selected],cacheTotal:data.cacheTotal})'),flush=True)
   def change(items):
    t.bring_to_front();t.evaluate('(items)=>{const main=document.querySelector("#virtual");main.replaceChildren(...items.map(([u,n])=>{const i=document.createElement("img");i.src=u;i.alt=n;return i;}));}',items)
    t.wait_for_function('Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)')
   change([[a2,'A'],[b,'B']]);ui.bring_to_front();ui.locator('#scan').click();ui.wait_for_function('document.querySelectorAll(".card[data-kind=image]").length===2')
   print('AFTER',ui.evaluate('({items:data.items.map(v=>({url:v.url,cacheKey:v.cacheKey,loadedPreview:v.loadedPreview})),selected:[...selected],cacheTotal:data.cacheTotal})'),flush=True);assert ui.locator('.card[data-kind=image] input:checked').count()==1
   selected=ui.locator('.card[data-kind=image] input:checked').get_attribute('data-item-key');assert selected==a2,selected
   ui.close();change([[c,'C']]);ui2,errors2=open_ui(site)
   ui2.wait_for_function('document.querySelectorAll(".card[data-kind=image]").length===3')
   assert ui2.locator('.card[data-kind=image] .sourceNotice').filter(has_text='Cache').count()==2
   assert ui2.locator('.card[data-kind=image] input:enabled').count()==3;assert ui2.locator('.card[data-kind=image] input:checked').count()==1;assert ui2.locator('.card[data-kind=image] input:checked').get_attribute('data-item-key')==a2
   ui2.locator('#selectAllDesk').check();assert '3' in ui2.locator('#selectionCount').inner_text()
   otherTab=context.new_page();otherTab.goto(other);otherTab.wait_for_function('Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)')
   ui3,errors3=open_ui(other);assert ui3.locator('.card[data-kind=image]').count()==1
   assert not errors+errors2+errors3,errors+errors2+errors3
   assert ui2.locator('#extensionVersion').inner_text()=='0.7.16'
   print(json.dumps({'pass':True,'isolatedBrowser':'Edge','initialA':1,'afterB':2,'afterCReopen':3,'highestObservedSelected':selected==a2,'cacheOffscreenCount':2,'otherTabOnlyD':True,'restoredSelectedAfterReopen':True,'allThreeSelected':True,'externalRequestsAllowed':False,'pageErrors':errors+errors2+errors3}))
  finally:context.close()

