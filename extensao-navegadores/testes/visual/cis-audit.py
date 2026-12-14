"""Review rendered WinForms evidence using pinned CIS modules and WCAG contrast."""
import json, sys
from pathlib import Path
import cv2
import numpy as np

evidence, cis = map(Path, sys.argv[1:3])
sys.path.insert(0, str(cis.resolve()))
from avaliar import _lab, ciede2000
from hierarquia_ui import estrutura

doc = json.loads((evidence / "controls.json").read_text(encoding="utf-8-sig"))
im = cv2.imread(str(evidence / "installer-ready.png"))
assert im is not None
h, w = im.shape[:2]
assert (w, h) == (doc["width"], doc["height"])
def rgb(argb):
    return [(argb >> 16) & 255, (argb >> 8) & 255, argb & 255]
def lum(c):
    a=np.array(c, dtype=float)/255
    a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
    return float(a @ np.array([.2126,.7152,.0722]))
def ratio(a,b):
    x,y=sorted([lum(a),lum(b)])
    return (y+.05)/(x+.05)
nodes=[{"id":"window","tipo":"painel","caixa":[0,0,1,1]}]
results=[]
for i,b in enumerate(doc["buttons"]):
    x,y,bw,bh=[b[k] for k in ("x","y","w","h")]
    assert x>=0 and y>=0 and x+bw<=w and y+bh<=h
    fg,bg=rgb(b["foreground"]),rgb(b["background"])
    patch=im[y+5:y+bh-5,x+5:x+bw-5]
    observed=np.median(patch.reshape(-1,3),axis=0)
    pair=np.array([[observed,bg[::-1]]],dtype=np.uint8)
    labs=_lab(pair)
    delta=float(ciede2000(labs[:,0,:],labs[:,1,:])[0])
    assert ratio(fg,bg)>=4.5, b["texto"]
    assert delta<12, ("Rendered button background differs",b["texto"],delta)
    assert int(np.sum(np.all(patch>=225,axis=2)))>=12, ("White lettering not visibly rendered",b["texto"])
    results.append({"button":b["texto"],"contrast":round(ratio(fg,bg),2),"rendered_background_delta_e":round(delta,2)})
    nodes.append({"id":str(i),"tipo":"botao","texto":b["texto"],"caixa":[x/w,y/h,bw/w,bh/h]})
disabled=cv2.imread(str(evidence/"installer-disabled.png"))
assert disabled is not None
b=doc["buttons"][0];x,y,bw,bh=[b[k] for k in ("x","y","w","h")]
patch=disabled[y+5:y+bh-5,x+5:x+bw-5]
assert int(np.sum(np.all(patch>=225,axis=2)))>=12, "Disabled lettering not rendered"
tree=estrutura(nodes)
assert all(n["pai"]=="window" for n in tree["nos"] if n["id"]!="window")
(evidence/"cis-audit.json").write_text(json.dumps({"cis_commit":"27ee8c72721517dadf7801598f1a1265be7b9cb1","buttons":results,"hierarchy":tree},ensure_ascii=False,indent=2),encoding="utf8")
print(json.dumps(results,ensure_ascii=False))
