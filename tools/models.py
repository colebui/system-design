"""Builds the site's detailed 3D props in Blender and exports one GLB each.

Run:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python tools/models.py -- public/models [--only chef,car] [--no-render]

Writes <out>/<name>.glb, previews in <out>/../../build/previews/<name>.png and a sheet.png.
Units are scene units (meters). Fronts face Blender -Y, which is +Z in three.js.
A material named "Tint" is recolored per instance by the site.
Nodes named in a model's `parts` stay separate so the site can animate them.
"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else "public/models")
ONLY = None
if "--only" in argv:
    ONLY = set(argv[argv.index("--only") + 1].split(","))
RENDER = "--no-render" not in argv
PREVIEW = os.path.abspath(os.path.join(OUT, "..", "..", "build", "previews"))

# ---------------------------------------------------------------- helpers
MATS = {}


def mat(name, color, metal=0.0, rough=0.5, emit=0.0, alpha=1.0):
    key = name
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    p = m.node_tree.nodes.get("Principled BSDF")
    c = hexrgb(color)
    p.inputs["Base Color"].default_value = (*c, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    if emit:
        p.inputs["Emission Color"].default_value = (*c, 1)
        p.inputs["Emission Strength"].default_value = emit
    if alpha < 1:
        p.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "BLENDED"
        except Exception:
            m.blend_method = "BLEND"
    m.diffuse_color = (*c, alpha)
    MATS[key] = m
    return m


def hexrgb(h):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in srgb)


def _new(obj, m, bevel=0.0, seg=2, smooth=True, sub=0):
    obj.data.materials.append(m)
    if bevel:
        b = obj.modifiers.new("bevel", "BEVEL")
        b.width = bevel
        b.segments = seg
        b.limit_method = "ANGLE"
    if sub:
        s = obj.modifiers.new("sub", "SUBSURF")
        s.levels = sub
        s.render_levels = sub
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj


def _place(obj, loc, rot, scale):
    obj.location = loc
    obj.rotation_euler = rot
    if scale is not None:
        obj.scale = scale
    return obj


def box(size, loc=(0, 0, 0), m=None, rot=(0, 0, 0), bevel=0.02, seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    _place(o, loc, rot, None)
    return _new(o, m, bevel, seg, smooth=bevel > 0)


def cyl(r, depth, loc=(0, 0, 0), m=None, rot=(0, 0, 0), verts=32, bevel=0.0, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=verts)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=depth, vertices=verts)
    o = bpy.context.object
    _place(o, loc, rot, None)
    return _new(o, m, bevel, 2, smooth=True)


def ball(r, loc=(0, 0, 0), m=None, scale=None, rot=(0, 0, 0), seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=seg // 2)
    o = bpy.context.object
    _place(o, loc, rot, scale)
    bpy.ops.object.transform_apply(scale=True)
    return _new(o, m)


def torus(R, r, loc=(0, 0, 0), m=None, rot=(0, 0, 0), maj=32, mino=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=maj, minor_segments=mino)
    o = bpy.context.object
    _place(o, loc, rot, None)
    return _new(o, m)


def capsule(r, length, a, b, m=None):
    """Rounded limb from point a to point b."""
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, vertices=20)
    o = bpy.context.object
    o.location = (a + b) / 2
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    _new(o, m)
    parts = [o, ball(r, a, m, seg=20), ball(r, b, m, seg=20)]
    return join(parts)


def profile(points, width, m, axis="y", bevel=0.03, seg=3):
    """Extrudes a closed 2D outline (x, z) through `width` along y."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, -width / 2, z)) for x, z in points]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    moved = [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=(0, width, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    me = bpy.data.meshes.new("prof")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("prof", me)
    bpy.context.collection.objects.link(o)
    _new(o, m, bevel, seg, smooth=False)
    return o


def lathe(points, m, steps=40):
    """Spins an outline of (radius, z) around Z."""
    bm = bmesh.new()
    vs = [bm.verts.new((r, 0, z)) for r, z in points]
    edges = [bm.edges.new((vs[i], vs[i + 1])) for i in range(len(vs) - 1)]
    bmesh.ops.spin(bm, geom=vs + edges, cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=steps, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("lathe")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("lathe", me)
    bpy.context.collection.objects.link(o)
    return _new(o, m)


def apply_mods(o):
    pass


def join(objs, name=None):
    """Merges parts into one mesh, baking each part's own loc/rot/scale and modifiers.
    Done with data calls only: operator-based joins read stale world matrices."""
    objs = [o for o in objs if o]
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    mats = []
    bm = bmesh.new()
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(deps))
        me.transform(Matrix.LocRotScale(o.location, o.rotation_euler, o.scale))
        remap = []
        for m in me.materials:
            if m not in mats:
                mats.append(m)
            remap.append(mats.index(m))
        for poly in me.polygons:
            poly.material_index = remap[poly.material_index] if remap else 0
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    for o in objs:
        data = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if data.users == 0:
            bpy.data.meshes.remove(data)
    me = bpy.data.meshes.new(name or "joined")
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    o = bpy.data.objects.new(name or "joined", me)
    bpy.context.collection.objects.link(o)
    return o


def set_origin(o, point):
    p = Vector(point)
    o.data.transform(Matrix.Translation(-p))
    o.location = p


def clear():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)
    for block in (bpy.data.meshes, bpy.data.cameras, bpy.data.lights):
        for b in list(block):
            if b.users == 0:
                block.remove(b)


def mirror_x(fn):
    """Calls fn(sign) for -1 and +1 and returns both results."""
    return [fn(-1), fn(1)]


# ---------------------------------------------------------------- palette
def P():
    return {
        "skin": mat("Skin", "#f2c9a5", rough=0.7),
        "pants": mat("Pants", "#26304a", rough=0.8),
        "shoe": mat("Shoe", "#1a1a22", rough=0.5),
        "hair": mat("Hair", "#3b2a20", rough=0.9),
        "eye": mat("Eye", "#101018", rough=0.2),
        "white": mat("White", "#f4f5f8", rough=0.55),
        "metal": mat("Metal", "#9aa4b8", metal=0.9, rough=0.25),
        "dark": mat("DarkMetal", "#1c2333", metal=0.7, rough=0.35),
        "black": mat("Black", "#0b0e14", rough=0.4),
        "glass": mat("Glass", "#0e1a2a", metal=0.6, rough=0.05),
        "rubber": mat("Rubber", "#15161a", rough=0.9),
        "red": mat("Red", "#d0303a", rough=0.5),
        "gold": mat("Gold", "#e0b040", metal=1.0, rough=0.25),
    }


# ---------------------------------------------------------------- models
def person(c):
    """A stylized person, 1.4 tall. Shirt is Tint."""
    c = dict(c, tint=mat("Tint", "#4a7bd0", rough=0.6))
    out = []
    for s in (-1, 1):
        out.append(capsule(0.085, 0, (s * 0.1, 0, 0.12), (s * 0.1, 0, 0.58), c["pants"]))
        out.append(ball(0.1, (s * 0.1, -0.05, 0.06), c["shoe"], scale=(0.95, 1.5, 0.6)))
        out.append(capsule(0.065, 0, (s * 0.25, 0, 0.98), (s * 0.3, -0.02, 0.62), c["tint"]))
        out.append(ball(0.065, (s * 0.31, -0.03, 0.57), c["skin"]))
        out.append(ball(0.022, (s * 0.065, -0.155, 1.235), c["eye"]))
    torso = lathe([(0.0, 0.55), (0.19, 0.56), (0.21, 0.7), (0.22, 0.88), (0.24, 0.98), (0.17, 1.04), (0.0, 1.05)], c["tint"])
    torso.scale = (1, 0.72, 1)
    out.append(torso)
    out.append(cyl(0.06, 0.08, (0, 0, 1.07), c["skin"]))
    out.append(ball(0.165, (0, 0, 1.22), c["skin"], scale=(1, 0.95, 1.05)))
    out.append(ball(0.172, (0, 0.025, 1.27), c["hair"], scale=(1.02, 1.0, 0.8)))
    out.append(ball(0.03, (0, -0.165, 1.2), c["skin"]))
    return {"Person": join(out)}


def chef(c):
    out = person(c)["Person"]
    white = c["white"]
    # jacket over the torso, buttons, neckerchief, apron, toque, mustache
    jacket = lathe([(0.0, 0.62), (0.215, 0.62), (0.225, 0.75), (0.23, 0.9), (0.25, 0.99), (0.18, 1.05), (0.0, 1.06)], white)
    jacket.scale = (1, 0.75, 1)
    parts = [out, jacket]
    for i in range(3):
        for s in (-1, 1):
            parts.append(ball(0.018, (s * 0.06, -0.172, 0.95 - i * 0.1), c["gold"]))
    parts.append(torus(0.075, 0.025, (0, -0.02, 1.06), c["red"], rot=(0.25, 0, 0)))
    parts.append(box((0.3, 0.02, 0.42), (0, -0.175, 0.47), mat("Apron", "#dfe3ea", rough=0.8), bevel=0.01))
    parts.append(cyl(0.15, 0.16, (0, 0.02, 1.43), white, verts=36))
    for k in range(7):
        a = k / 7 * math.tau
        parts.append(ball(0.1, (math.cos(a) * 0.09, 0.02 + math.sin(a) * 0.09, 1.6), white))
    parts.append(ball(0.13, (0, 0.02, 1.64), white))
    for s in (-1, 1):
        parts.append(ball(0.04, (s * 0.04, -0.165, 1.165), c["hair"], scale=(1.4, 0.6, 0.5), rot=(0, s * 0.3, 0)))
    body = join(parts, "Body")
    # the stirring arm, separate so the site can swing it (pivot at the shoulder)
    arm = join([
        capsule(0.065, 0, (0.27, 0, 0.97), (0.62, -0.05, 0.95), white),
        ball(0.065, (0.66, -0.06, 0.95), c["skin"]),
        cyl(0.035, 0.35, (0.82, -0.08, 0.95), c["dark"], rot=(0, math.pi / 2, 0)),
        pan(c),
    ], "ArmR")
    set_origin(arm, (0.27, 0, 0.97))
    return {"Body": body, "ArmR": arm}


def pan(c):
    o = lathe([(0.0, 0.0), (0.2, 0.0), (0.24, 0.07), (0.225, 0.07), (0.19, 0.012), (0.0, 0.012)], c["dark"])
    o.location = (1.12, -0.08, 0.92)
    return o


def car(c):
    """A rounded hatchback, 1.8 long, front +X."""
    paint = mat("Tint", "#22e39a", metal=0.6, rough=0.3)
    side = [(-0.9, 0.12), (0.9, 0.12), (0.92, 0.32), (0.86, 0.5), (0.35, 0.56), (0.12, 0.9), (-0.55, 0.92), (-0.86, 0.66), (-0.92, 0.42)]
    body = profile(side, 0.9, paint, bevel=0.08, seg=4)
    glass = c["glass"]
    win = profile([(0.3, 0.58), (0.1, 0.86), (-0.52, 0.88), (-0.78, 0.62)], 0.92, glass, bevel=0.03)
    parts = [body, win]
    # wheel arches cut look: dark discs behind wheels
    for x in (-0.55, 0.55):
        for s in (-1, 1):
            parts.append(cyl(0.21, 0.04, (x, s * 0.455, 0.2), c["black"], rot=(math.pi / 2, 0, 0)))
    for s in (-1, 1):
        parts.append(box((0.04, 0.16, 0.07), (0.9, s * 0.3, 0.42), mat("Headlight", "#fff6c8", emit=6), bevel=0.015))
        parts.append(box((0.03, 0.16, 0.06), (-0.92, s * 0.32, 0.5), mat("Taillight", "#ff2040", emit=4), bevel=0.01))
        parts.append(box((0.08, 0.05, 0.05), (0.18, s * 0.47, 0.6), c["black"], bevel=0.01))  # mirrors
        parts.append(box((0.12, 0.02, 0.025), (-0.1, s * 0.452, 0.45), c["metal"], bevel=0.005))  # handles
    parts.append(box((0.04, 0.5, 0.1), (0.93, 0, 0.26), c["black"], bevel=0.02))  # grille
    parts.append(box((0.06, 0.95, 0.06), (0.92, 0, 0.16), c["dark"], bevel=0.02))
    parts.append(box((0.06, 0.95, 0.06), (-0.93, 0, 0.16), c["dark"], bevel=0.02))
    out = {"Body": join(parts, "Body")}
    for i, (x, s) in enumerate([(0.55, 1), (0.55, -1), (-0.55, 1), (-0.55, -1)]):
        tire = torus(0.12, 0.065, (0, 0, 0), c["rubber"], rot=(math.pi / 2, 0, 0), mino=16)
        rim = cyl(0.11, 0.1, (0, 0, 0), c["metal"], rot=(math.pi / 2, 0, 0), verts=24)
        spokes = [box((0.2, 0.012, 0.03), (0, s * 0.05, 0), c["dark"], rot=(0, k * math.pi / 5, 0), bevel=0) for k in range(5)]
        w = join([tire, rim] + spokes, f"Wheel{i}")
        w.location = (x, s * 0.42, 0.19)
        out[f"Wheel{i}"] = w
    return out


def rack(c):
    """Server cabinet 2 x 1.2 x 3.2 with drive bays and glowing status strips."""
    frame = c["dark"]
    parts = [box((2.0, 1.2, 3.2), (0, 0, 1.6), mat("Cabinet", "#151d2e", metal=0.7, rough=0.35), bevel=0.04)]
    parts.append(box((1.84, 0.05, 3.02), (0, -0.59, 1.6), c["black"], bevel=0.01))
    for i in range(7):
        z = 0.42 + i * 0.4
        parts.append(box((1.7, 0.06, 0.3), (0, -0.62, z), frame, bevel=0.015))
        for k in range(8):
            parts.append(box((0.12, 0.02, 0.2), (-0.62 + k * 0.15, -0.655, z), mat("Bay", "#2a3550", metal=0.6, rough=0.3), bevel=0.006))
        parts.append(box((0.3, 0.02, 0.035), (0.66, -0.66, z + 0.07), mat("Status", "#22e39a", emit=5), bevel=0))
        parts.append(box((0.3, 0.02, 0.035), (0.66, -0.66, z - 0.07), mat("Amber", "#ffb547", emit=4), bevel=0))
    for s in (-1, 1):
        parts.append(box((0.06, 0.08, 3.1), (s * 0.95, -0.6, 1.6), c["metal"], bevel=0.01))
    for x in (-0.8, 0.8):
        for y in (-0.5, 0.5):
            parts.append(cyl(0.06, 0.06, (x, y, 0.03), c["rubber"]))
    # top vents
    for k in range(10):
        parts.append(box((1.6, 0.04, 0.02), (0, -0.45 + k * 0.1, 3.205), c["black"], bevel=0))
    return {"Rack": join(parts, "Rack")}


def robot(c):
    """MCP host robot: rounded head with a visor, hover base."""
    shell = mat("Shell", "#e8ecf4", metal=0.3, rough=0.25)
    accent = mat("Accent", "#ffa3f5", emit=3)
    parts = []
    body = lathe([(0.0, 0.35), (0.38, 0.36), (0.5, 0.6), (0.55, 0.95), (0.5, 1.3), (0.32, 1.45), (0.0, 1.46)], shell)
    parts.append(body)
    parts.append(box((0.5, 0.05, 0.35), (0, -0.5, 1.0), c["black"], bevel=0.05, seg=3))
    for k in range(3):
        parts.append(box((0.3 - k * 0.06, 0.02, 0.03), (0, -0.53, 1.08 - k * 0.07), accent, bevel=0))
    parts.append(torus(0.4, 0.06, (0, 0, 0.36), c["dark"]))
    parts.append(cyl(0.28, 0.12, (0, 0, 0.22), c["dark"], r2=0.18))
    parts.append(cyl(0.2, 0.03, (0, 0, 0.14), mat("Thruster", "#ffa3f5", emit=8)))
    # head
    head = box((1.3, 0.95, 0.9), (0, 0, 2.05), shell, bevel=0.25, seg=5)
    parts.append(head)
    parts.append(box((1.05, 0.1, 0.55), (0, -0.44, 2.05), c["black"], bevel=0.12, seg=4))
    for s in (-1, 1):
        parts.append(ball(0.095, (s * 0.22, -0.5, 2.07), accent, scale=(1, 0.4, 1)))
        parts.append(cyl(0.14, 0.12, (s * 0.69, 0, 2.05), c["metal"], rot=(0, math.pi / 2, 0)))
        parts.append(cyl(0.08, 0.06, (s * 0.77, 0, 2.05), accent, rot=(0, math.pi / 2, 0)))
        parts.append(capsule(0.08, 0, (s * 0.55, 0, 1.2), (s * 0.75, -0.15, 0.75), shell))
        parts.append(ball(0.12, (s * 0.77, -0.17, 0.68), c["dark"]))
    parts.append(box((0.3, 0.02, 0.04), (0, -0.5, 1.9), accent, bevel=0))  # smile
    parts.append(cyl(0.025, 0.35, (0, 0, 2.62), c["metal"]))
    parts.append(ball(0.09, (0, 0, 2.82), accent))
    return {"Robot": join(parts, "Robot")}


def worker(c):
    """Baggage handler bot on treads; the arm is separate."""
    shell = mat("WorkerShell", "#d9dee8", metal=0.5, rough=0.3)
    accent = mat("WorkerGlow", "#ff8a3d", emit=4)
    parts = []
    for s in (-1, 1):
        parts.append(box((0.75, 0.18, 0.22), (0, s * 0.27, 0.12), c["rubber"], bevel=0.09, seg=4))
        for k in range(4):
            parts.append(cyl(0.07, 0.2, (-0.25 + k * 0.17, s * 0.27, 0.12), c["metal"], rot=(math.pi / 2, 0, 0), verts=16))
    parts.append(box((0.55, 0.5, 0.15), (0, 0, 0.3), c["dark"], bevel=0.03))
    parts.append(lathe([(0.0, 0.35), (0.33, 0.36), (0.36, 0.6), (0.33, 0.95), (0.0, 0.96)], shell))
    parts.append(torus(0.355, 0.03, (0, 0, 0.62), accent))
    parts.append(box((0.6, 0.5, 0.42), (0, 0, 1.2), shell, bevel=0.12, seg=4))
    parts.append(box((0.45, 0.06, 0.14), (0, -0.24, 1.22), c["black"], bevel=0.05))
    parts.append(box((0.36, 0.02, 0.05), (0, -0.275, 1.22), accent, bevel=0))
    parts.append(cyl(0.12, 0.1, (0, 0, 0.98), c["dark"]))
    body = join(parts, "Body")
    arm = join([
        ball(0.09, (0.4, 0, 1.0), c["dark"]),
        capsule(0.05, 0, (0.4, 0, 1.0), (0.4, -0.35, 1.0), c["metal"]),
        capsule(0.045, 0, (0.4, -0.35, 1.0), (0.4, -0.6, 0.9), c["metal"]),
        box((0.06, 0.04, 0.14), (0.35, -0.64, 0.86), c["dark"], rot=(0, 0, 0.3), bevel=0.01),
        box((0.06, 0.04, 0.14), (0.45, -0.64, 0.86), c["dark"], rot=(0, 0, -0.3), bevel=0.01),
    ], "Arm")
    set_origin(arm, (0.4, 0, 1.0))
    return {"Body": body, "Arm": arm}


def ship(c):
    """Container ship hull 4.4 x 1.9, superstructure at the stern (-X)."""
    hull_mat = mat("Hull", "#1b2640", metal=0.4, rough=0.5)
    red = mat("Antifoul", "#a3262e", rough=0.6)
    parts = []
    hull = profile([(-2.2, -0.25), (1.6, -0.25), (2.35, 0.65), (2.2, 0.7), (-2.25, 0.7)], 1.9, hull_mat, bevel=0.06)
    # taper the bow in plan: scale y of verts by x
    for v in hull.data.vertices:
        if v.co.x > 1.2:
            k = 1 - (v.co.x - 1.2) / 1.3 * 0.85
            v.co.y *= max(0.1, k)
    parts.append(hull)
    stripe = profile([(-2.2, -0.26), (1.6, -0.26), (1.8, -0.02), (-2.24, -0.02)], 1.92, red, bevel=0.0)
    for v in stripe.data.vertices:
        if v.co.x > 1.2:
            v.co.y *= max(0.1, 1 - (v.co.x - 1.2) / 1.3 * 0.85)
    parts.append(stripe)
    parts.append(box((4.2, 1.7, 0.06), (-0.05, 0, 0.7), c["dark"], bevel=0.01))
    for s in (-1, 1):
        for k in range(18):
            parts.append(cyl(0.012, 0.18, (-2.1 + k * 0.24, s * 0.88, 0.8), c["metal"], verts=6))
        parts.append(box((4.1, 0.025, 0.025), (-0.05, s * 0.88, 0.89), c["metal"], bevel=0))
    white = mat("Superstructure", "#e8ecf4", rough=0.5)
    parts.append(box((0.75, 1.5, 0.9), (-1.85, 0, 1.18), white, bevel=0.03))
    parts.append(box((0.85, 1.8, 0.35), (-1.85, 0, 1.78), white, bevel=0.03))
    parts.append(box((0.04, 1.6, 0.14), (-1.43, 0, 1.8), mat("BridgeGlass", "#3d9bff", emit=2.5), bevel=0))
    for k in range(3):
        for s in (-1, 1):
            parts.append(box((0.04, 0.18, 0.1), (-1.47, s * (0.2 + k * 0.22), 1.3 - 0.0), mat("Porthole", "#fff0b0", emit=2), bevel=0))
    parts.append(cyl(0.18, 0.6, (-2.05, 0, 2.2), mat("Funnel", "#3d9bff", rough=0.4), r2=0.14))
    parts.append(cyl(0.15, 0.08, (-2.05, 0, 2.52), c["black"]))
    parts.append(cyl(0.02, 0.5, (-1.7, 0, 2.2), c["metal"]))
    parts.append(ball(0.04, (-1.7, 0, 2.47), mat("MastLight", "#ff3355", emit=8)))
    return {"Ship": join(parts, "Ship")}


def container(c):
    """Corrugated shipping container 1.4 x 0.6 x 0.6, Tint body."""
    tint = mat("Tint", "#3d9bff", metal=0.4, rough=0.55)
    parts = [box((1.4, 0.6, 0.6), (0, 0, 0), tint, bevel=0.015)]
    for k in range(19):
        x = -0.63 + k * 0.07
        for s in (-1, 1):
            parts.append(box((0.03, 0.02, 0.52), (x, s * 0.305, 0), tint, bevel=0.006))
    for s in (-1, 1):
        for z in (-1, 1):
            parts.append(box((1.42, 0.03, 0.04), (0, s * 0.3, z * 0.28), c["dark"], bevel=0.005))
    for z in (-1, 1):
        for y in (-1, 1):
            parts.append(box((0.04, 0.04, 0.04), (0.69, y * 0.28, z * 0.28), c["dark"], bevel=0.005))
            parts.append(box((0.04, 0.04, 0.04), (-0.69, y * 0.28, z * 0.28), c["dark"], bevel=0.005))
    for y in (-0.08, 0.08):
        parts.append(cyl(0.012, 0.5, (0.705, y, 0), c["metal"], verts=8))
    return {"Container": join(parts, "Container")}


def castle(c):
    """The monolith: curtain walls, five towers, a gatehouse. Footprint 3.6 x 2.6."""
    stone = mat("Stone", "#4a4560", rough=0.85)
    dark = mat("StoneDark", "#302c48", rough=0.9)
    roof = mat("Roof", "#c58bff", rough=0.4, emit=0.6)
    glow = mat("Window", "#3ee6ff", emit=4)
    parts = []

    def crenels(x0, x1, y0, y1, z):
        n = max(2, int(max(abs(x1 - x0), abs(y1 - y0)) / 0.22))
        for k in range(n + 1):
            t = k / n
            parts.append(box((0.12, 0.12, 0.14), (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z), stone, bevel=0.01))

    W, D, H = 3.4, 2.4, 1.5
    for s in (-1, 1):
        parts.append(box((W, 0.25, H), (0, s * D / 2, H / 2), stone, bevel=0.02))
        parts.append(box((0.25, D, H), (s * W / 2, 0, H / 2), stone, bevel=0.02))
        crenels(-W / 2, W / 2, s * D / 2, s * D / 2, H + 0.07)
        crenels(s * W / 2, s * W / 2, -D / 2, D / 2, H + 0.07)
    parts.append(box((W - 0.2, D - 0.2, 0.08), (0, 0, 0.04), dark, bevel=0))
    # keep
    parts.append(box((1.5, 1.1, 2.4), (0, 0.25, 1.2), dark, bevel=0.03))
    crenels(-0.75, 0.75, -0.3, -0.3, 2.47)
    for i in range(3):
        parts.append(box((0.14, 0.05, 0.26), (-0.4 + i * 0.4, -0.31, 1.75), glow, bevel=0.02))
    for x, y in [(-W / 2, -D / 2), (W / 2, -D / 2), (-W / 2, D / 2), (W / 2, D / 2), (0, 0.25)]:
        h = 3.6 if (x, y) == (0, 0.25) else 2.3
        r = 0.42 if h > 3 else 0.38
        if (x, y) != (0, 0.25):
            parts.append(cyl(r, h, (x, y, h / 2), stone, verts=24))
        else:
            parts.append(cyl(0.38, 1.4, (0, 0.25, 2.4 + 0.7), stone, verts=24))
        top = h if h < 3 else 3.8
        parts.append(cyl(r + 0.06, 0.12, (x, y, top + 0.06), dark, verts=24))
        parts.append(cyl(r + 0.08, 1.0, (x, y, top + 0.6), roof, r2=0.0, verts=24))
        parts.append(cyl(0.012, 0.35, (x, y, top + 1.2), c["metal"], verts=6))
        parts.append(box((0.2, 0.01, 0.12), (x + 0.1, y, top + 1.3), mat("Flag", "#3ee6ff", emit=2), bevel=0))
        for k in range(3):
            a = k / 3 * math.tau + 0.5
            parts.append(box((0.06, 0.04, 0.16), (x + math.cos(a) * (r + 0.005), y + math.sin(a) * (r + 0.005), top * 0.6), glow, rot=(0, 0, a + math.pi / 2), bevel=0.01))
    # gatehouse on the front wall
    parts.append(box((0.9, 0.5, 1.9), (0, -D / 2 - 0.05, 0.95), stone, bevel=0.02))
    crenels(-0.45, 0.45, -D / 2 - 0.3, -D / 2 - 0.3, 1.97)
    parts.append(box((0.5, 0.06, 0.8), (0, -D / 2 - 0.31, 0.4), glow, bevel=0.0))
    parts.append(cyl(0.25, 0.06, (0, -D / 2 - 0.31, 0.8), glow, rot=(math.pi / 2, 0, 0), verts=24))
    for k in range(5):
        parts.append(box((0.03, 0.04, 1.05), (-0.2 + k * 0.1, -D / 2 - 0.34, 0.52), c["dark"], bevel=0))
    return {"Castle": join(parts, "Castle")}


def bottle(c):
    """Lathed bottle 0.95 tall, Tint glass, label and cork."""
    glass = mat("Tint", "#ff4d4d", rough=0.08, emit=1.2, alpha=0.9)
    parts = [lathe([(0.0, 0.0), (0.12, 0.0), (0.13, 0.02), (0.13, 0.48), (0.1, 0.58), (0.045, 0.66), (0.04, 0.8), (0.05, 0.82), (0.0, 0.82)], glass)]
    parts.append(cyl(0.134, 0.18, (0, 0, 0.27), mat("Label", "#f5ecd7", rough=0.8), verts=40))
    parts.append(cyl(0.04, 0.07, (0, 0, 0.85), mat("Cork", "#b0844a", rough=0.9), verts=16))
    parts.append(cyl(0.05, 0.05, (0, 0, 0.78), c["gold"], verts=16))
    return {"Bottle": join(parts, "Bottle")}


def lockers(c):
    """Key-value store: a wall of numbered lockers 4 wide x 3 tall (each door a key). 3.2 x 0.6 x 2.6."""
    steel = mat("LockerSteel", "#2b3550", metal=0.7, rough=0.35)
    door = mat("LockerDoor", "#1db954", metal=0.4, rough=0.4)
    plate = mat("Plate", "#e8f1ff", emit=1.5)
    glow = mat("LockerGlow", "#1db954", emit=5)
    parts = [box((3.4, 0.6, 2.7), (0, 0.05, 1.35), steel, bevel=0.04)]
    cols, rows = 6, 4
    w, h = 0.5, 0.58
    for i in range(cols):
        for j in range(rows):
            x = -1.35 + i * 0.54
            z = 0.35 + j * 0.62
            if (i, j) == (4, 2):
                # the open locker: dark inside, door swung out, a glowing summary card inside
                parts.append(box((w, 0.04, h), (x, -0.26, z), c["black"], bevel=0.0))
                parts.append(box((w * 0.96, 0.03, h * 0.96), (x - w / 2 - 0.02, -0.27 - w / 2, z), door, rot=(0, 0, math.pi / 2), bevel=0.01))
                parts.append(box((0.32, 0.02, 0.4), (x, -0.22, z), glow, bevel=0.01))
                continue
            parts.append(box((w, 0.04, h), (x, -0.27, z), door, bevel=0.012))
            for k in range(3):
                parts.append(box((0.28, 0.012, 0.018), (x, -0.295, z + 0.17 - k * 0.04), c["dark"], bevel=0.0))
            parts.append(box((0.16, 0.012, 0.07), (x, -0.295, z - 0.05), plate, bevel=0.004))
            parts.append(cyl(0.022, 0.03, (x + 0.18, -0.3, z - 0.12), c["metal"], rot=(math.pi / 2, 0, 0), verts=12))
    parts.append(box((3.5, 0.7, 0.12), (0, 0.05, 2.76), c["dark"], bevel=0.03))
    return {"Lockers": join(parts, "Lockers")}


def press(c):
    """The year-end batch job: a hopper funnel on a big crunching machine with gears and an output chute."""
    body = mat("PressBody", "#3a2a5a", metal=0.6, rough=0.35)
    trim = mat("PressTrim", "#1db954", emit=3)
    warn = mat("Warn", "#ffd23e", rough=0.5)
    parts = [box((2.0, 1.6, 1.6), (0, 0, 0.8), body, bevel=0.06, seg=3)]
    parts.append(lathe([(0.25, 1.6), (0.28, 1.62), (0.9, 2.4), (0.95, 2.5), (0.88, 2.5), (0.25, 1.68)], c["metal"]))
    for s in (-1, 1):
        g = torus(0.38, 0.07, (s * 1.02, 0, 1.0), c["dark"], rot=(0, math.pi / 2, 0), maj=24, mino=8)
        teeth = [box((0.12, 0.1, 0.1), (s * 1.02, math.cos(k / 10 * math.tau) * 0.46, 1.0 + math.sin(k / 10 * math.tau) * 0.46), c["dark"], rot=(k / 10 * math.tau, 0, 0), bevel=0.01) for k in range(10)]
        parts += [g] + teeth
        parts.append(cyl(0.12, 0.08, (s * 1.06, 0, 1.0), warn, rot=(0, math.pi / 2, 0), verts=16))
    parts.append(box((1.7, 0.04, 0.08), (0, -0.81, 1.35), trim, bevel=0))
    parts.append(box((1.7, 0.04, 0.08), (0, -0.81, 0.25), trim, bevel=0))
    for k in range(7):
        parts.append(box((0.12, 0.03, 0.25), (-0.66 + k * 0.22, -0.81, 0.1), warn if k % 2 else c["black"], bevel=0))
    parts.append(box((0.9, 0.05, 0.55), (0, -0.82, 0.8), c["black"], bevel=0.04))
    parts.append(box((0.7, 0.02, 0.06), (0, -0.85, 0.85), trim, bevel=0))
    parts.append(box((0.4, 0.02, 0.06), (-0.15, -0.85, 0.72), trim, bevel=0))
    chute = box((0.8, 1.0, 0.12), (0, 1.2, 0.45), c["metal"], rot=(-0.45, 0, 0), bevel=0.02)
    parts.append(chute)
    for x in (-0.8, 0.8):
        for y in (-0.6, 0.6):
            parts.append(box((0.25, 0.25, 0.08), (x, y, 0.04), c["rubber"], bevel=0.02))
    parts.append(cyl(0.08, 0.5, (0.6, 0.4, 1.85), c["dark"]))
    parts.append(ball(0.1, (0.6, 0.4, 2.15), mat("Beacon", "#ff5c6e", emit=6)))
    return {"Press": join(parts, "Press")}


# ---------------------------------------------------------------- roadmap landmarks
# Small dioramas, about 2 x 2 footprint, one per stop on the landing roadmap.
# Glowing trim is "Tint" so the site paints it in the stop's accent.
def _trim():
    return mat("Tint", "#ffffff", emit=3)


def _windows(parts, x0, x1, y, z0, z1, nx, nz, m, w=0.12, h=0.16):
    for i in range(nx):
        for j in range(nz):
            x = x0 + (x1 - x0) * (i + 0.5) / nx
            z = z0 + (z1 - z0) * (j + 0.5) / nz
            parts.append(box((w, 0.03, h), (x, y, z), m, bevel=0.0))


def diner(c):
    """The 24/7 kitchen: a little diner with an OPEN sign, chimney smoke and a serving hatch."""
    wall = mat("DinerWall", "#2a3148", rough=0.6)
    roof = mat("DinerRoof", "#151a28", rough=0.5)
    warm = mat("Warm", "#ffcf7a", emit=3)
    t = _trim()
    parts = [box((1.9, 1.3, 1.0), (0, 0, 0.5), wall, bevel=0.05)]
    parts.append(box((2.1, 1.5, 0.12), (0, 0, 1.06), roof, bevel=0.04))
    parts.append(box((2.0, 0.04, 0.06), (0, -0.67, 0.98), t, bevel=0))
    _windows(parts, -0.85, 0.15, -0.66, 0.35, 0.8, 3, 1, warm, w=0.24, h=0.3)
    parts.append(box((0.5, 0.05, 0.7), (0.55, -0.66, 0.35), c["black"], bevel=0.02))
    parts.append(box((0.6, 0.25, 0.05), (0.55, -0.78, 0.74), roof, bevel=0.01))
    parts.append(cyl(0.14, 0.7, (-0.6, 0.3, 1.4), c["metal"], verts=16))
    for k, z in enumerate((1.95, 2.25, 2.5)):
        parts.append(ball(0.12 + k * 0.04, (-0.6 + k * 0.08, 0.3, z), mat("Smoke", "#9aa4b8", rough=1)))
    parts.append(box((0.9, 0.08, 0.3), (0, -0.4, 1.35), c["black"], bevel=0.02))
    parts.append(box((0.8, 0.02, 0.2), (0, -0.45, 1.35), t, bevel=0))
    parts.append(cyl(0.02, 0.25, (-0.35, -0.4, 1.17), c["metal"], verts=6))
    parts.append(cyl(0.02, 0.25, (0.35, -0.4, 1.17), c["metal"], verts=6))
    return {"Diner": join(parts, "Diner")}


def drivethru(c):
    """The drive-thru: a kiosk with a pickup window, a lit menu board and lane arrows."""
    wall = mat("KioskWall", "#22304a", rough=0.6)
    t = _trim()
    menu = mat("Menu", "#f4f5f8", emit=1.2)
    parts = [box((1.2, 1.0, 1.1), (0.3, 0.2, 0.55), wall, bevel=0.05)]
    parts.append(box((1.4, 1.2, 0.1), (0.3, 0.2, 1.15), c["black"], bevel=0.03))
    parts.append(box((1.45, 0.04, 0.08), (0.3, -0.42, 1.08), t, bevel=0))
    parts.append(box((0.05, 0.5, 0.45), (-0.31, 0.1, 0.7), c["glass"], bevel=0.01))
    parts.append(box((0.3, 0.4, 0.05), (-0.42, 0.1, 0.48), c["metal"], bevel=0.01))
    parts.append(cyl(0.04, 0.9, (-0.6, -0.7, 0.45), c["dark"], verts=8))
    parts.append(box((0.55, 0.08, 0.7), (-0.6, -0.7, 1.15), c["black"], bevel=0.03))
    parts.append(box((0.47, 0.02, 0.6), (-0.6, -0.75, 1.15), menu, bevel=0))
    for k in range(4):
        parts.append(box((0.3, 0.01, 0.04), (-0.62, -0.765, 1.35 - k * 0.12), c["dark"], bevel=0))
    parts.append(box((0.58, 0.03, 0.05), (-0.6, -0.75, 1.52), t, bevel=0))
    for y in (-0.5, 0.1, 0.7):
        for s in (-1, 1):
            parts.append(box((0.22, 0.06, 0.015), (-1.0 + s * 0.07, y + 0.07, 0.01), t, rot=(0, 0, s * 0.7), bevel=0))
    return {"DriveThru": join(parts, "DriveThru")}


def scanner(c):
    """The airport checkpoint: a walk-through arch and an x-ray belt with a bag inside."""
    body = mat("ScannerBody", "#d8dde8", rough=0.5)
    t = _trim()
    parts = []
    for s in (-1, 1):
        parts.append(box((0.18, 0.4, 1.8), (-0.4 + s * 0.4, 0, 0.9), body, bevel=0.04))
        parts.append(box((0.02, 0.3, 1.5), (-0.4 + s * 0.31, 0, 0.9), t, bevel=0))
    parts.append(box((0.98, 0.4, 0.2), (-0.4, 0, 1.9), body, bevel=0.04))
    parts.append(ball(0.06, (-0.4, -0.21, 1.9), mat("Ok", "#3df08a", emit=5)))
    parts.append(box((1.6, 0.55, 0.5), (0.9, 0.0, 0.25), c["dark"], bevel=0.03))
    parts.append(box((1.6, 0.5, 0.03), (0.9, 0.0, 0.52), c["rubber"], bevel=0))
    parts.append(box((0.9, 0.6, 0.65), (0.9, 0.0, 0.85), body, bevel=0.05))
    parts.append(box((0.8, 0.02, 0.12), (0.9, -0.31, 1.12), t, bevel=0))
    for k in range(5):
        parts.append(box((0.03, 0.5, 0.45), (0.5 + k * 0.1, 0, 0.78), c["black"], bevel=0))
    parts.append(box((0.4, 0.3, 0.25), (1.5, 0, 0.66), mat("Bag", "#4a7bd0", rough=0.7), bevel=0.05))
    parts.append(torus(0.08, 0.015, (1.5, 0, 0.82), c["black"], rot=(math.pi / 2, 0, 0)))
    return {"Scanner": join(parts, "Scanner")}


def library(c):
    """The grand library: columns, a pediment, steps and glowing shelves inside."""
    stone = mat("Marble", "#cfd3e0", rough=0.55)
    t = _trim()
    books = [mat("BookA", "#7c8cff"), mat("BookB", "#ff8a3d"), mat("BookC", "#22e39a")]
    parts = []
    for k in range(3):
        parts.append(box((2.2 - k * 0.15, 1.6 - k * 0.15, 0.1), (0, 0, 0.05 + k * 0.1), stone, bevel=0.01))
    parts.append(box((1.7, 1.0, 1.2), (0, 0.2, 0.9), mat("Hall", "#232a40", rough=0.7), bevel=0.02))
    for i in range(6):
        x = -0.8 + i * 0.32
        parts.append(cyl(0.08, 1.2, (x, -0.5, 0.9), stone, verts=16))
        parts.append(box((0.2, 0.2, 0.06), (x, -0.5, 1.52), stone, bevel=0.01))
    parts.append(box((1.95, 1.4, 0.12), (0, 0.05, 1.6), stone, bevel=0.02))
    parts.append(profile([(-1.0, 0), (1.0, 0), (0, 0.45)], 1.4, stone, bevel=0.02))
    parts[-1].location = (0, 0.05, 1.66)
    parts.append(box((1.9, 0.03, 0.05), (0, -0.66, 1.58), t, bevel=0))
    parts.append(cyl(0.12, 0.03, (0, -0.66, 1.88), t, rot=(math.pi / 2, 0, 0), verts=20))
    for row in range(3):
        for k in range(10):
            parts.append(box((0.08, 0.15, 0.22), (-0.6 + k * 0.13, -0.28, 0.5 + row * 0.33), books[(k + row) % 3], bevel=0.005))
    return {"Library": join(parts, "Library")}


def tube(c):
    """The pneumatic tube: a glass loop between two stations, a capsule mid-flight."""
    glass = mat("TubeGlass", "#bfe8ff", rough=0.05, emit=0.6, alpha=0.6)
    t = _trim()
    parts = []
    for s in (-1, 1):
        parts.append(box((0.5, 0.5, 0.9), (s * 0.85, 0, 0.45), c["dark"], bevel=0.04))
        parts.append(box((0.4, 0.02, 0.1), (s * 0.85, -0.26, 0.75), t, bevel=0))
        parts.append(cyl(0.16, 0.12, (s * 0.85, 0, 0.96), c["metal"], verts=24))
    parts.append(torus(0.85, 0.13, (0, 0, 1.0), glass, rot=(math.pi / 2, 0, 0), maj=48, mino=16))
    parts.append(torus(0.85, 0.02, (0, -0.13, 1.0), t, rot=(math.pi / 2, 0, 0), maj=48, mino=6))
    cap = capsule(0.09, 0.18, (0.0, 0, 1.85), (0.2, 0, 1.83), mat("Capsule", "#22e39a", metal=0.4, emit=2))
    parts.append(cap)
    return {"Tube": join(parts, "Tube")}


def conveyor(c):
    """The baggage conveyor: a belt with rollers carrying three suitcases toward a chute."""
    t = _trim()
    cases = [mat("CaseA", "#ff8a3d", rough=0.6), mat("CaseB", "#4a7bd0", rough=0.6), mat("CaseC", "#c58bff", rough=0.6)]
    parts = [box((2.2, 0.7, 0.4), (0, 0, 0.2), c["dark"], bevel=0.03)]
    parts.append(box((2.2, 0.6, 0.03), (0, 0, 0.42), c["rubber"], bevel=0))
    for s in (-1, 1):
        parts.append(box((2.2, 0.04, 0.06), (0, s * 0.36, 0.42), t, bevel=0))
    for k in range(9):
        parts.append(cyl(0.04, 0.62, (-1.0 + k * 0.25, 0, 0.37), c["metal"], rot=(math.pi / 2, 0, 0), verts=12))
    for k, x in enumerate((-0.7, 0.0, 0.65)):
        h = 0.28 + 0.06 * k
        parts.append(box((0.42, 0.28, h), (x, 0, 0.44 + h / 2), cases[k], bevel=0.04))
        parts.append(torus(0.06, 0.012, (x, 0, 0.44 + h + 0.02), c["black"], rot=(math.pi / 2, 0, 0)))
    parts.append(box((0.6, 0.8, 0.9), (1.35, 0, 0.45), c["dark"], bevel=0.04))
    parts.append(box((0.5, 0.04, 0.4), (1.35, -0.41, 0.55), c["black"], bevel=0.02))
    for k in range(4):
        parts.append(box((0.04, 0.02, 0.36), (1.17 + k * 0.12, -0.43, 0.55), c["rubber"], bevel=0))
    parts.append(box((0.52, 0.03, 0.06), (1.35, -0.42, 0.8), t, bevel=0))
    return {"Conveyor": join(parts, "Conveyor")}


def tollbooth(c):
    """The toll plaza: three booths under one canopy with striped arms."""
    t = _trim()
    booth = mat("Booth", "#2a3148", rough=0.6)
    stripe = mat("Stripe", "#ffd23e", rough=0.5)
    parts = [box((2.4, 1.2, 0.1), (0, 0, 1.6), c["black"], bevel=0.03)]
    parts.append(box((2.4, 0.04, 0.08), (0, -0.62, 1.6), t, bevel=0))
    for i, x in enumerate((-0.8, 0.0, 0.8)):
        parts.append(box((0.32, 0.5, 0.9), (x, 0, 0.45), booth, bevel=0.04))
        parts.append(box((0.26, 0.03, 0.3), (x, -0.26, 0.65), c["glass"], bevel=0.01))
        parts.append(cyl(0.05, 0.65, (x, 0, 1.25), c["dark"], verts=8))
        parts.append(ball(0.05, (x, -0.27, 1.0), mat("Lamp" + str(i), "#3df08a" if i != 1 else "#ff5c6e", emit=6)))
        for k in range(4):
            parts.append(box((0.12, 0.05, 0.05), (x + 0.24 + k * 0.12, -0.3, 0.55), stripe if k % 2 == 0 else c["white"], bevel=0))
    return {"TollBooth": join(parts, "TollBooth")}


def mission(c):
    """Mission control: a tower with a glass cab and a radar dish on top, screens glowing."""
    t = _trim()
    body = mat("TowerBody", "#2a3148", rough=0.55)
    parts = [cyl(0.35, 1.5, (0, 0, 0.75), body, verts=24, r2=0.28)]
    parts.append(cyl(0.6, 0.45, (0, 0, 1.7), c["glass"], verts=12))
    parts.append(cyl(0.62, 0.04, (0, 0, 1.5), t, verts=12))
    parts.append(cyl(0.66, 0.08, (0, 0, 1.96), c["black"], verts=12))
    parts.append(cyl(0.04, 0.35, (0, 0, 2.15), c["metal"], verts=8))
    dish = lathe([(0.0, 0.0), (0.1, 0.01), (0.3, 0.07), (0.42, 0.16), (0.4, 0.17), (0.28, 0.09), (0.0, 0.03)], c["white"])
    dish.location = (0, 0, 2.3)
    dish.rotation_euler = (0.6, 0, 0)
    parts.append(dish)
    parts.append(ball(0.04, (0, -0.15, 2.55), t))
    parts.append(box((1.3, 0.8, 0.5), (0.9, 0.3, 0.25), c["dark"], bevel=0.04))
    for k in range(3):
        parts.append(box((0.3, 0.03, 0.22), (0.55 + k * 0.35, -0.11, 0.3), t, bevel=0.01))
    return {"Mission": join(parts, "Mission")}


def city(c):
    """The growing city: a cluster of towers of rising heights with lit windows."""
    t = _trim()
    win = mat("CityWin", "#ffe9a8", emit=2.5)
    body = mat("CityBody", "#232a40", rough=0.6)
    parts = []
    spots = [(-0.7, 0.3, 0.6), (-0.2, -0.3, 1.0), (0.35, 0.25, 1.5), (0.8, -0.35, 2.1), (-0.75, -0.5, 0.35)]
    for x, y, h in spots:
        parts.append(box((0.42, 0.42, h), (x, y, h / 2), body, bevel=0.02))
        parts.append(box((0.44, 0.44, 0.04), (x, y, h + 0.02), t, bevel=0))
        _windows(parts, x - 0.18, x + 0.18, y - 0.215, 0.1, h - 0.1, 2, max(1, int(h / 0.25)), win, w=0.1, h=0.1)
    parts.append(cyl(0.015, 0.5, (0.8, -0.35, 2.35), c["metal"], verts=6))
    parts.append(ball(0.05, (0.8, -0.35, 2.62), mat("Aviation", "#ff5c6e", emit=6)))
    return {"City": join(parts, "City")}


def powerstrip(c):
    """The universal power strip: one strip, many sockets, plugs of different shapes plugged in."""
    t = _trim()
    shell = mat("StripShell", "#f4f5f8", rough=0.45)
    parts = [box((2.0, 0.6, 0.25), (0, 0, 0.125), shell, bevel=0.08, seg=3)]
    parts.append(box((1.9, 0.04, 0.05), (0, -0.31, 0.12), t, bevel=0))
    for i in range(5):
        x = -0.75 + i * 0.37
        parts.append(cyl(0.13, 0.02, (x, 0, 0.255), c["dark"], verts=24))
        if i in (0, 2, 3):
            col = [mat("PlugA", "#ffa3f5"), None, mat("PlugB", "#3ee6ff"), mat("PlugC", "#ffd23e")][min(i, 3)]
            parts.append(box((0.22, 0.22, 0.28), (x, 0, 0.4), col, bevel=0.04))
            parts.append(cyl(0.035, 0.7, (x, 0.42, 0.33), c["black"], rot=(1.3, 0, 0), verts=8))
    parts.append(box((0.22, 0.14, 0.08), (0.92, 0, 0.29), mat("Switch", "#ff5c6e", emit=2), bevel=0.02))
    parts.append(cyl(0.04, 0.7, (-1.25, 0.1, 0.1), c["black"], rot=(0, math.pi / 2, 0), verts=8))
    return {"PowerStrip": join(parts, "PowerStrip")}


MODELS = {
    "person": person,
    "chef": chef,
    "car": car,
    "rack": rack,
    "robot": robot,
    "worker": worker,
    "ship": ship,
    "container": container,
    "castle": castle,
    "bottle": bottle,
    "lockers": lockers,
    "press": press,
    "diner": diner,
    "drivethru": drivethru,
    "scanner": scanner,
    "library": library,
    "tube": tube,
    "conveyor": conveyor,
    "tollbooth": tollbooth,
    "mission": mission,
    "city": city,
    "powerstrip": powerstrip,
}


# ---------------------------------------------------------------- export + preview
def export(name, path):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True)


def render(path):
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    lo = Vector((min(min((o.matrix_world @ Vector(b))[i] for b in o.bound_box) for o in objs) for i in range(3)))
    hi = Vector((max(max((o.matrix_world @ Vector(b))[i] for b in o.bound_box) for o in objs) for i in range(3)))
    centre = (lo + hi) / 2
    span = max(hi.z - lo.z, hi.x - lo.x, hi.y - lo.y)
    cam_data = bpy.data.cameras.new("Cam")
    cam = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = centre + Vector((span * 1.0, -span * 1.7, span * 0.7))
    cam.rotation_euler = (centre - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam_data.lens = 50
    scene = bpy.context.scene
    scene.camera = cam
    scene.render.engine = "BLENDER_WORKBENCH"
    sh = scene.display.shading
    sh.light = "STUDIO"
    sh.color_type = "MATERIAL"
    sh.show_shadows = True
    sh.shadow_intensity = 0.3
    sh.show_cavity = True
    sh.cavity_type = "BOTH"
    scene.display.light_direction = (0.45, 0.35, 0.82)
    scene.world = scene.world or bpy.data.worlds.new("World")
    scene.world.color = (0.05, 0.07, 0.11)
    scene.render.resolution_x, scene.render.resolution_y = 600, 600
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True)


def sheet(paths, out):
    import numpy as np
    images = [bpy.data.images.load(p) for p in paths if os.path.exists(p)]
    if not images:
        return
    w, h = images[0].size
    cols = 5
    rows = (len(images) + cols - 1) // cols
    canvas = np.zeros((h * rows, w * cols, 4), dtype=np.float32)
    for i, img in enumerate(images):
        px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
        r = rows - 1 - i // cols
        canvas[r * h:(r + 1) * h, (i % cols) * w:(i % cols + 1) * w] = px
    s = bpy.data.images.new("Sheet", w * cols, h * rows)
    s.pixels = canvas.ravel().tolist()
    s.filepath_raw = out
    s.file_format = "PNG"
    s.save()


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(PREVIEW, exist_ok=True)
    previews = []
    for name, fn in MODELS.items():
        if ONLY and name not in ONLY:
            continue
        clear()
        MATS.clear()
        objs = fn(P())
        for n, o in objs.items():
            o.name = n
            apply_mods(o)
        export(name, os.path.join(OUT, name + ".glb"))
        tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs.values())
        print(f"MODEL {name}: {tris} tris -> {name}.glb")
        if RENDER:
            p = os.path.join(PREVIEW, name + ".png")
            render(p)
            previews.append(p)
    if RENDER and previews:
        sheet(previews, os.path.join(PREVIEW, "sheet.png"))


main()
