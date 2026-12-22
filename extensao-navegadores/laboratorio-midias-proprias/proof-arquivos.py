import functools,hashlib,http.server,pathlib,sys,threading,time
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]).resolve()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=root))
threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=sys.argv[2],args=['--no-sandbox']); c=b.new_context(accept_downloads=True)
 allowed={'popup.html','laboratorio-midias-proprias/arquivos.html','laboratorio-midias-proprias/arquivos.mjs','laboratorio-midias-proprias/style.css'}
 refused=[]
 def route(r):
  if r.request.method=='GET' and r.request.url.startswith(origin) and r.request.url[len(origin):] in allowed:r.continue_()
  else:refused.append(r.request.url);r.abort()
 c.route('**/*',route);home=c.new_page();home.goto(origin+'popup.html')
 # Existing popup scripts deliberately denied. Only the explicit opt-in link is tested.
 with c.expect_page() as target:home.get_by_text('Meus arquivos de vídeo',exact=True).click()
 page=target.value;page.wait_for_url('**/arquivos.html')
 files=root/'laboratorio-midias-proprias'
 page.locator('#files').set_input_files([*[dict(name=n,mimeType='video/webm',buffer=(files/n).read_bytes()) for n in ('azul.webm','verde.webm')],dict(name='fora.html',mimeType='text/html',buffer=b'fixture')])
 assert page.locator('#count').inner_text()=='2 arquivos'
 assert 'ignorado' in page.locator('#status').inner_text()
 for i, name in enumerate(('azul.webm','verde.webm')):
  page.locator('#select').select_option(str(i))
  page.locator('#play').click()
  for _ in range(80):
   if page.locator('#preview').evaluate('(v)=>v.currentTime>0&&v.currentSrc.startsWith("blob:")'):break
   time.sleep(.05)
  else:raise AssertionError('playback')
  with page.expect_download() as e:page.locator('#copy').click()
  raw=pathlib.Path(e.value.path()).read_bytes();assert e.value.suggested_filename==name;assert raw==(files/name).read_bytes()
  print(name,len(raw),hashlib.sha256(raw).hexdigest())
 page.locator('#clear').click();assert page.locator('#copy').is_disabled()
 assert page.locator('#preview').get_attribute('src') is None and page.evaluate('localStorage.length')==0
 assert all(url.startswith(origin) and '/api/' not in url for url in refused)
 print('PASS: popup original com atalho novo (scripts bloqueados no ensaio), dois arquivos próprios, seleção, play explícito, cópia idêntica, HTML recusado, limpar, zero rede externa ou armazenamento.')
