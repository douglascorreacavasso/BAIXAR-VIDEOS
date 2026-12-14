"""Validate actual palette literals, without loading download engines."""
import ast
from pathlib import Path
p=Path(__file__).resolve().parents[1]/"baixador"/"tema.py"
tree=ast.parse(p.read_text(encoding="utf-8"))
palettes={n.targets[0].id:ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id in ("ESCURO","CLARO")}
pairs=[["vermelho","painel2"],["verde","painel2"],["destaque_txt","verde"],["destaque_txt","vermelho"],["fraco","entrada"],["amarelo","painel"],["destaque","painel2"],["texto","painel3"],["destaque_txt","destaque"],["destaque_txt","destaque_hover"],["suave","painel"],["fraco","painel2"]]
def lum(s):
    values=[int(s[i:i+2],16)/255 for i in (1,3,5)]
    linear=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in values]
    return sum(v*k for v,k in zip(linear,(.2126,.7152,.0722)))
for name,palette in palettes.items():
    ratios=[]
    for fg,bg in pairs:
        x,y=sorted((lum(palette[fg]),lum(palette[bg])))
        ratio=(y+.05)/(x+.05)
        assert ratio>=4.5,(name,fg,bg,ratio)
        ratios.append(ratio)
    print(name,len(ratios),"pairs; min",round(min(ratios),2))
for name in ("tema.py","widgets.py","app.py"):
    ast.parse((p.parent/name).read_text(encoding="utf-8"))
