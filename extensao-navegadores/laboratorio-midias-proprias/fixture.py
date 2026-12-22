"""Generate two author-owned tracks and serve an explicit loopback allowlist."""
import argparse,functools,http.server,pathlib,subprocess
ROOT=pathlib.Path(__file__).resolve().parent
FILES={'/','/index.html','/player.mjs','/style.css','/fixtures/azul.webm','/fixtures/verde.webm'}
class Handler(http.server.SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path not in FILES or self.headers.get('Host')!=f'127.0.0.1:{self.server.server_port}':
   self.send_error(404);return
  return super().do_GET()
 def do_HEAD(self):
  self.send_error(405)
def generate():
 folder=ROOT/'fixtures';folder.mkdir(exist_ok=True)
 for name,col in [('azul','blue'),('verde','green')]:
  subprocess.run(['ffmpeg','-n','-v','error','-f','lavfi','-i',f'color=c={col}:s=320x180:d=1:r=12','-an','-c:v','libvpx-vp9',str(folder/(name+'.webm'))],check=True)
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--generate',action='store_true');p.add_argument('--port',type=int,default=0);a=p.parse_args()
 if a.generate:generate()
 else:
  with http.server.ThreadingHTTPServer(('127.0.0.1',a.port),functools.partial(Handler,directory=ROOT)) as s:
   print(f'http://127.0.0.1:{s.server_port}/',flush=True);s.serve_forever()
