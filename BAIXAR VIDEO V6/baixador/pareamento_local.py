"""Opt-in local-media match; advisory only and accepts precomputed technical metadata."""
from __future__ import annotations
import argparse
from collections import Counter
import contextlib
import hashlib
import json
import math
import os
from pathlib import Path
import re
import sqlite3

COLECOES=("aula", "cena")
TOK=re.compile(r"[a-z0-9][a-z0-9_-]{0,39}\Z")
CHAVES={"duracao","largura","altura","fps","audio"}
BASE=(0.0,2.0,1.6,1.3)
MAX_EVIDENCIAS=4096
SCHEMA="""CREATE TABLE IF NOT EXISTS pareamento_v1 (
    id TEXT PRIMARY KEY, lote TEXT NOT NULL, colecao TEXT NOT NULL,
    dur REAL NOT NULL, pixels REAL NOT NULL, fps REAL NOT NULL, alvo INTEGER NOT NULL
)"""

def token(x):
    return isinstance(x,str) and TOK.fullmatch(x) is not None

def normalizar(x):
    if not isinstance(x,dict) or set(x)!=CHAVES or type(x["audio"]) is not bool:
        raise ValueError("Metadados devem conter apenas as cinco características técnicas.")
    vals=[x[k] for k in ("duracao","largura","altura","fps")]
    limites=(24*3600,16384,16384,480)
    if any(type(v) not in (int,float) or not 0<v<=mx for v,mx in zip(vals,limites)):
        raise ValueError("Metadados inválidos.")
    if any(type(x[k]) is not int for k in ("largura","altura")):
        raise ValueError("Dimensões devem ser inteiras.")
    return x

def caracteristicas(meta, ref):
    # Technical compatibility, not content or identity. Different aspect ratio/audio requirement → abstain.
    aspect=lambda x:x["largura"]/x["altura"]
    d=abs(meta["duracao"]-ref["duracao"])/max(1,ref["duracao"])
    p=abs(math.log((meta["altura"]*meta["largura"])/(ref["altura"]*ref["largura"])))
    f=abs(meta["fps"]-ref["fps"])/ref["fps"]
    if abs(math.log(aspect(meta)/aspect(ref)))>.04 or meta["audio"]!=ref["audio"] or d>.25 or p>1.60 or f>.40:
        return None
    return (1.0, math.exp(-d/.09), math.exp(-p/.52), math.exp(-f/.17))

def ler_catalogo(doc):
    if not isinstance(doc,dict) or set(doc)!={"versao","colecao","lote","caso","referencia","candidatos"} or type(doc["versao"]) is not int or doc["versao"]!=1 or doc["colecao"] not in COLECOES or not token(doc["lote"]) or not token(doc["caso"]):
        raise ValueError("Catálogo local inválido.")
    ref=normalizar(doc["referencia"])
    items=doc["candidatos"]
    if not isinstance(items,list) or not 2<=len(items)<=32:
        raise ValueError("Forneça entre 2 e 32 fichas técnicas locais.")
    out={}
    for x in items:
        if not isinstance(x,dict) or set(x)!={"codigo","metadados"} or not token(x["codigo"]) or x["codigo"] in out:
            raise ValueError("Use códigos opacos únicos; não inclua endereços nem nomes de arquivo.")
        out[x["codigo"]]=caracteristicas(normalizar(x["metadados"]),ref)
    return out

def score(w,f):
    return sum(a*b for a,b in zip(w,f))

def ajustar(db, doc):
    rows=db.execute("SELECT lote,dur,pixels,fps,alvo FROM pareamento_v1 WHERE colecao=? AND lote<>? ORDER BY id LIMIT ?",
                    (doc["colecao"],doc["lote"],MAX_EVIDENCIAS)).fetchall()
    if len({r[0] for r in rows})<3 or min(sum(r[-1]==0 for r in rows),sum(r[-1]==1 for r in rows))<12:
        return None
    # Logistic regression as in the existing learning design, with a separate data contract and bounded weights.
    w=list(BASE)
    counts=Counter(r[0] for r in rows)
    expected=len(rows)/len(counts)
    for _ in range(55):
        for lote,*x,y in rows:
            f=(1.0,*x)
            z=max(-24,min(24,score(w,f)))
            error=(y-1/(1+math.exp(-z)))*min(2.,expected/counts[lote])
            for i in range(len(w)):
                w[i]=min(5,max(-5,w[i]+.04*(error*f[i]-.01*(w[i]-BASE[i]))))
    return w

def ranquear(rows,w):
    ranked=sorted(((score(w,f),k,f) for k,f in rows.items() if f is not None),reverse=True)
    if not ranked:
        return None,"incompatibilidade_tecnica"
    if len(ranked)>1 and (ranked[0][2]==ranked[1][2] or ranked[0][0]-ranked[1][0]<.20):
        return None,"ambiguo"
    if max(1-x for x in ranked[0][2][1:])>.85:
        return None,"desvio_tecnico"
    return ranked[0][1],"revisar"

def consultar(doc,db=None):
    rows=ler_catalogo(doc)
    base,base_modo=ranquear(rows,BASE)
    w=ajustar(db,doc) if db is not None else None
    if w is None:
        return {"referencia_fixa":base,"sugestao":base,"estado":base_modo,"aprendido":False,"executa":False}
    selected,reason=ranquear(rows,w)
    return {"referencia_fixa":base,"sugestao":selected,"estado":reason,"aprendido":True,"executa":False}

def confirmar(doc,db,codigo):
    rows=ler_catalogo(doc)
    if codigo not in rows or rows[codigo] is None:
        raise ValueError("A confirmação precisa identificar ficha compatível.")
    elig=[(k,f) for k,f in sorted(rows.items()) if f is not None]
    if len(elig)<2:
        raise ValueError("Compare pelo menos duas fichas compatíveis para registrar feedback.")
    # Primary key tied to numerical fixture, not source path or URL; relabeling a case cannot multiply observations.
    fingerprint=json.dumps((doc["colecao"],sorted(f for _,f in elig)),separators=(",",":"))
    with db:
        db.execute(SCHEMA)
        if db.execute("SELECT count(*) FROM pareamento_v1").fetchone()[0]+len(elig)>MAX_EVIDENCIAS:
            raise ValueError("Limite de memória; preserve o banco anterior e abra outro.")
        total=0
        for n,(k,f) in enumerate(sorted(elig,key=lambda pair:(pair[1],pair[0]))):
            identity=hashlib.sha256((fingerprint+":"+str(n)).encode()).hexdigest()
            total+=db.execute("INSERT OR IGNORE INTO pareamento_v1 VALUES(?,?,?,?,?,?,?)",
                              (identity,doc["lote"],doc["colecao"],*f[1:],int(k==codigo))).rowcount
    return total

def caminho_local(path):
    raw=str(path)
    if len(raw)>1 and raw[0] in ("/",chr(92)) and raw[1] in ("/",chr(92)):
        return False  # UNC/device or network path
    if '://' in raw or raw.lower().startswith(('http:','https:','file:','smb:','ftp:')):
        return False
    if os.name=='nt':
        import ctypes
        # Only local fixed/removable/RAM volumes. Refuse mapped network drives before touching them.
        return ctypes.windll.kernel32.GetDriveTypeW(path.absolute().anchor) in (2,3,6)
    return True

def cli(argv=None):
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("catalogo",type=Path)
    p.add_argument("--confirmo-material-autorizado",action="store_true",required=True)
    p.add_argument("--memoria",type=Path,help="Banco separado, nome pareamento-local-v1.sqlite3.")
    p.add_argument("--confirmar",help="Registra escolha explicitamente, sem modificar mídia ou baixar.")
    a=p.parse_args(argv)
    try:
        path=a.catalogo
        if not caminho_local(path) or path.suffix.lower()!=".json" or path.is_symlink() or not path.is_file():
            raise ValueError("Somente catálogo JSON local.")
        with path.open("rb") as fp:
            raw=fp.read(256*1024+1)
        if len(raw)>256*1024:raise ValueError("Catálogo muito grande.")
        doc=json.loads(raw)
        if a.confirmar and not a.memoria:raise ValueError("Confirmação exige memória separada.")
        if a.memoria is None:
            result=consultar(doc)
        else:
            m=a.memoria
            if not caminho_local(m) or m.name!="pareamento-local-v1.sqlite3" or m.is_symlink() or m.parent.resolve(strict=True)!=m.parent.absolute():
                raise ValueError("Use um banco exclusivo em caminho local.")
            if a.confirmar:
                with contextlib.closing(sqlite3.connect(m)) as db:
                    result={"registrados":confirmar(doc,db,a.confirmar),"executa":False}
            elif m.is_file():
                with contextlib.closing(sqlite3.connect(m.resolve().as_uri()+"?mode=ro",uri=True)) as db:
                    result=consultar(doc,db)
            else:
                result=consultar(doc)
        print(json.dumps(result,sort_keys=True,ensure_ascii=False))
        return 0
    except (OSError,ValueError,sqlite3.Error):
        p.exit(2,"Catálogo inválido ou memória não disponível. Nenhuma mídia foi acessada.\n")

if __name__=="__main__":
    raise SystemExit(cli())
