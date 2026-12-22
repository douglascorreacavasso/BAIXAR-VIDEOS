import pathlib,subprocess,sys,hashlib,time
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parent
with subprocess.Popen([sys.executable,'-B',str(root/'fixture.py')],stdout=subprocess.PIPE,text=True) as server:
 try:
  url=server.stdout.readline().strip();assert url.startswith('http://127.0.0.1:')
  with sync_playwright() as p:
   b=p.chromium.launch(executable_path=sys.argv[1],args=['--no-sandbox']);c=b.new_context(accept_downloads=True);bad=[]
   def route(r):
    if r.request.method=='GET' and r.request.url.startswith(url):r.continue_()
    else:bad.append(r.request.url);r.abort()
   c.route('**/*',route);page=c.new_page();page.goto(url)
   assert '2 arquivos' in page.locator('#count').inner_text()
   page.locator('#browser').select_option(index=1);assert 'não verificadas' in page.locator('#diagnostic').inner_text()
   def until(expr):
    for _ in range(60):
     if page.locator("video").evaluate(expr):return
     time.sleep(.05)
    raise AssertionError(expr)
   for fname in ('azul.webm','verde.webm'):
    page.locator('#files').select_option(fname)
    until("(v)=>v.readyState>=2")
    assert page.locator('video').evaluate('(v)=>v.videoWidth===320&&v.videoHeight===180')
    page.locator('video').evaluate('(v)=>v.play()')
    until("(v)=>v.currentTime>0")
    with page.expect_download() as event:page.get_by_text('Baixar arquivo selecionado').click()
    dl=event.value;assert dl.suggested_filename==fname
    data=pathlib.Path(dl.path()).read_bytes();assert data==(root/'fixtures'/fname).read_bytes()
    print(fname,len(data),hashlib.sha256(data).hexdigest())
   assert page.request.get(url+'fora').status==404
   assert not bad,bad
   assert page.evaluate('localStorage.length')==0
   print('PASS: seletor, reprodução real, dois downloads byte a byte, diagnóstico Opera sem homologação, 404, sem tráfego externo ou storage.')
 finally:server.terminate()
