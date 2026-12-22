"""Offline fixtures and real CLI; FFmpeg is optional for the media-backed test."""
import contextlib
import hashlib
import json
from pathlib import Path
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest

from baixador.pareamento_local import consultar, confirmar, caminho_local
CLI=Path(__file__).resolve().parents[1]/"baixador"/"pareamento_local.py"
def meta(d=10,w=1280,h=720,f=30):
    return dict(duracao=d,largura=w,altura=h,fps=f,audio=False)
def fixture(c,l,n):
    return dict(versao=1,colecao=c,lote=l,caso=f"caso_{n}",referencia=meta(),
                candidatos=[
                    dict(codigo="a",metadados=meta(10+n*.0009,1120,630,30)),
                    dict(codigo="b",metadados=meta(11.06+n*.0029,1280,720,30)),
                ])
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

class PareamentoTest(unittest.TestCase):
    def test_ab_reserva_estanque(self):
        with contextlib.closing(sqlite3.connect(":memory:")) as db:
            result={}
            n=0
            for context,target in (("aula","a"),("cena","b")):
                for g in range(5):
                    for k in range(8):
                        n+=1
                        self.assertEqual(confirmar(fixture(context,f"treino_{g}",n),db,target),2)
                row={"baseline":0,"aprendido":0,"inversao_baseline":0,"inversao_aprendido":0,"heuristica_calibrada":0,"n":0}
                for g in range(6):
                    for k in range(4):
                        d=fixture(context,f"reserva_{g}",100+g*4+k)
                        out=consultar(d,db)
                        alt="b" if target=="a" else "a"
                        row["baseline"]+=out["referencia_fixa"]==target
                        row["aprendido"]+=out["sugestao"]==target
                        # Informed rules: prioritize timing in classes, native dimensions in scene archives.
                        ref=d["referencia"]
                        def prioridade(item):
                            m=item["metadados"]
                            dur=abs(m["duracao"]-ref["duracao"])
                            dimensao=abs(m["largura"]-ref["largura"])+abs(m["altura"]-ref["altura"])
                            return (dur,dimensao) if context=="aula" else (dimensao,dur)
                        regra=min(d["candidatos"],key=prioridade)["codigo"]
                        row["heuristica_calibrada"]+=regra==target
                        row["inversao_baseline"]+=out["referencia_fixa"]==alt
                        row["inversao_aprendido"]+=out["sugestao"]==alt
                        row["n"]+=1
                        assert not out["executa"]
                result[context]=row
            self.assertGreater(sum(r["aprendido"] for r in result.values()),sum(r["baseline"] for r in result.values()))
            self.assertEqual(db.execute("select count(*) from pareamento_v1").fetchone()[0],160)
            print(json.dumps(result))
    def test_abstencao_e_gestao(self):
        self.assertFalse(caminho_local(Path("//fixture.invalid/metadados.json")))
        self.assertFalse(caminho_local(Path("https://fixture.invalid/metadados.json")))
        d=fixture("aula","teste",1)
        d["candidatos"][1]["metadados"]=d["candidatos"][0]["metadados"].copy()
        self.assertIsNone(consultar(d)["sugestao"])
        d["referencia"]["audio"]=True
        self.assertEqual(consultar(d)["estado"],"incompatibilidade_tecnica")
        d=fixture("aula","teste",2)
        with contextlib.closing(sqlite3.connect(":memory:")) as db:
            self.assertEqual(confirmar(d,db,"a"),2)
            d.update(lote="novo_rotulo",caso="outro_caso")
            self.assertEqual(confirmar(d,db,"b"),0)
            self.assertFalse(consultar(d,db)["aprendido"])
        d["candidatos"][0]["url"]="https://fixture.invalid/media.mp4"
        with self.assertRaises(ValueError):
            consultar(d)

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"),"FFmpeg/ffprobe não instalados")
    def test_midias_e_cli_real(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            def own_clip(name,size,duration):
                p=root/name
                subprocess.run(["ffmpeg","-loglevel","error","-f","lavfi","-i",f"color=blue:s={size}:r=30",
                                "-t",str(duration),"-c:v","mpeg4","-threads","1",str(p)],check=True,timeout=20)
                return p
            def ficha(path):
                raw=subprocess.check_output(["ffprobe","-v","error","-protocol_whitelist","file","-show_entries",
                                             "format=duration:stream=codec_type,width,height,avg_frame_rate",
                                             "-of","json",str(path)],timeout=10)
                x=json.loads(raw); video=next(v for v in x["streams"] if v["codec_type"]=="video")
                num,den=map(int,video["avg_frame_rate"].split("/"))
                return meta(float(x["format"]["duration"]),video["width"],video["height"],num/den)
            a=own_clip("a.mp4","320x180",6)
            b=own_clip("b.mp4","352x198",7)
            checks=tuple(map(digest,(a,b)))
            d=dict(versao=1,colecao="aula",lote="midia_real_local",caso="entrada",
                   referencia=meta(6,320,180),candidatos=[dict(codigo=k,metadados=ficha(p)) for k,p in zip("ab",(a,b))])
            catalog=root/"fichas.json";catalog.write_text(json.dumps(d))
            memory=root/"pareamento-local-v1.sqlite3"
            def call(*args):
                return json.loads(subprocess.check_output([sys.executable,str(CLI),str(catalog),
                    "--confirmo-material-autorizado",*args],text=True,timeout=10))
            self.assertEqual(call()["sugestao"],"a")
            self.assertEqual(call("--memoria",str(memory),"--confirmar","a")["registrados"],2)
            self.assertTrue(memory.is_file())
            self.assertFalse(call("--memoria",str(memory))["aprendido"])
            self.assertEqual(call("--memoria",str(memory),"--confirmar","a")["registrados"],0)
            self.assertEqual(call()["sugestao"],"a")
            self.assertEqual(tuple(map(digest,(a,b))),checks)

if __name__=="__main__":unittest.main()
