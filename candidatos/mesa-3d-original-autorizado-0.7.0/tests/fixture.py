"""Original mesh authored in this task. No third-party resources."""
import json,struct,hashlib
from pathlib import Path
p=Path(__file__).resolve().parents[1]
verts=[(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]
faces=[(0,3,2),(0,2,1),(4,5,6),(4,6,7),(0,1,5),(0,5,4),(3,7,6),(3,6,2),(0,4,7),(0,7,3),(1,2,6),(1,6,5)]
raw=b''.join(struct.pack('<3f',*v) for v in verts)+b''.join(struct.pack('<3H',*f) for f in faces)
doc={"asset":{"version":"2.0","generator":"BAIXAR VIDEOS original fixture – fictional cube"},"scene":0,"scenes":[{"nodes":[0]}],"nodes":[{"mesh":0}],"meshes":[{"primitives":[{"attributes":{"POSITION":0},"indices":1,"material":0}]}],"materials":[{"pbrMetallicRoughness":{"baseColorFactor":[0.1,0.65,0.72,1],"metallicFactor":0,"roughnessFactor":0.8}}],"buffers":[{"byteLength":len(raw)}],"bufferViews":[{"buffer":0,"byteOffset":0,"byteLength":96,"target":34962},{"buffer":0,"byteOffset":96,"byteLength":72,"target":34963}],"accessors":[{"bufferView":0,"componentType":5126,"count":8,"type":"VEC3","min":[-1,-1,-1],"max":[1,1,1]},{"bufferView":1,"componentType":5123,"count":36,"type":"SCALAR"}]}
j=json.dumps(doc,separators=(',',':'),ensure_ascii=True).encode();j+=b' '*(-len(j)%4)
raw+=b'\0'*(-len(raw)%4)
body=struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(raw),0x004e4942)+raw
glb=struct.pack('<III',0x46546c67,2,len(body)+12)+body
(p/'fixture/cubo.glb').write_bytes(glb)
(p/'fixture/README.txt').write_text('Cubo sintético criado exclusivamente para o ensaio. 8 vértices, 12 triângulos, sem texturas externas. Fonte original disponível via link explícito.')
(p/'evidence/fixture.json').write_text(json.dumps({'sha256':hashlib.sha256(glb).hexdigest(),'bytes':len(glb),'vertices':8,'triangles':12,'bounds':{'min':[-1,-1,-1],'max':[1,1,1]}},indent=2))
print("Fixture",len(glb),hashlib.sha256(glb).hexdigest())
