"""Blender real conversion — only our known fixture, never received asset."""
import bpy, pathlib, json, hashlib
p=pathlib.Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p/'fixture/cubo.glb'))
def stats():
 obs=[o for o in bpy.context.scene.objects if o.type=="MESH"]
 verts=[o.matrix_world@v.co for o in obs for v in o.data.vertices]
 return {"vertices":len(verts),"faces":sum(len(o.data.polygons) for o in obs),"bounds":{"min":[round(min(v[i] for v in verts),6) for i in range(3)],"max":[round(max(v[i] for v in verts),6) for i in range(3)]}}
a=stats()
bpy.ops.wm.obj_export(filepath=str(p/'fixture/cubo-convertido.obj'),export_materials=False,export_uv=False,export_normals=False,export_triangulated_mesh=True,forward_axis='NEGATIVE_Z',up_axis='Y')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=str(p/'fixture/cubo-convertido.obj'),forward_axis='NEGATIVE_Z',up_axis='Y')
b=stats()
assert a==b and a["vertices"]==8 and a["faces"]==12,(a,b)
(p/'evidence/conversion.json').write_text(json.dumps({"engine":bpy.app.version_string,"original":a,"obj_reimportado":b,"sha256_obj":hashlib.sha256((p/'fixture/cubo-convertido.obj').read_bytes()).hexdigest(),"limits":"OBJ sem materiais/UV/texturas; geometria da fixture apenas."},indent=2))
print("PASS conversion",a,b)
