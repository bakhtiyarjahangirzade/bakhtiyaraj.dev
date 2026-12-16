# Offline room renders for the Diana site: four rooms, day and night, camera square-on to one wall.
# Usage: python build.py <scene> <day|night> <preview|final> [card]
# The wall is left empty: the site hangs the painting in CSS. The optional "card" pass renders a white card
# where the canvas goes, which the site multiplies over the painting so it takes the room's light.
import bpy, sys, os, math, json, glob
from mathutils import Vector
import bpy_extras.object_utils as bou

ROOT = os.path.dirname(os.path.abspath(__file__))
SCENE, TIME, MODE = sys.argv[1], sys.argv[2], sys.argv[3]
CARD = len(sys.argv) > 4 and sys.argv[4] == 'card'
OUT = os.path.join(ROOT, 'out'); os.makedirs(OUT, exist_ok=True)

# room: back wall at y=0, camera looks +y. Metres.
W, D, H = 6.6, 7.2, 2.75
CAM_Y, CAM_Z, LENS = -6.0, 1.12, 54.0
CARD_W, CARD_H = 1.0, 1.4

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = scene.collection

# ---------- materials ----------
def tex_path(tid, kind):
    p = os.path.join(ROOT, 'assets', 'tex', f'{tid}_{kind}.jpg')
    return p if os.path.exists(p) else None

def tex_mat(name, tid, size=1.0, tint=None, rough=None, rot=0.0, bump=1.0, sheen=0.0, sat=1.0):
    """Principled material from a Poly Haven set, box-projected in object space; size = metres per tile."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
    s = size if isinstance(size, (tuple, list)) else (size, size, size)
    mp.inputs['Scale'].default_value = (1 / s[0], 1 / s[1], 1 / s[2])
    mp.inputs['Rotation'].default_value = (0, 0, rot)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    def img(kind, colorspace):
        p = tex_path(tid, kind)
        if not p: return None
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(p, check_existing=True)
        n.image.colorspace_settings.name = colorspace; n.projection = 'BOX'; n.projection_blend = 0.15
        nt.links.new(mp.outputs['Vector'], n.inputs['Vector']); return n
    d = img('diff', 'sRGB')
    if d and sat != 1.0:
        hs = nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = sat
        nt.links.new(d.outputs['Color'], hs.inputs['Color']); d = hs
    if d:
        if tint:
            mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1.0
            nt.links.new(d.outputs['Color'], mx.inputs[6]); mx.inputs[7].default_value = (*tint, 1)
            nt.links.new(mx.outputs[2], b.inputs['Base Color'])
        else: nt.links.new(d.outputs['Color'], b.inputs['Base Color'])
    r = img('rough', 'Non-Color')
    if rough is not None: b.inputs['Roughness'].default_value = rough
    elif r: nt.links.new(r.outputs['Color'], b.inputs['Roughness'])
    n = img('nor', 'Non-Color')
    if n:
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = bump
        nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    if sheen: b.inputs['Sheen Weight'].default_value = sheen
    return m

def flat_mat(name, color, rough=0.5, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    return m

def shade_mat(name, color=(0.93, 0.86, 0.72)):
    """Lamp shade: lets light through so the shade glows when the bulb inside is on."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    out = nt.nodes['Material Output']; nt.nodes.remove(nt.nodes['Principled BSDF'])
    df = nt.nodes.new('ShaderNodeBsdfDiffuse'); tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); mix = nt.nodes.new('ShaderNodeMixShader')
    df.inputs['Color'].default_value = (*color, 1); tr.inputs['Color'].default_value = (*color, 1); mix.inputs[0].default_value = 0.55
    nt.links.new(df.outputs[0], mix.inputs[1]); nt.links.new(tr.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return m

# ---------- geometry ----------
def box(name, size, loc, mat=None, bevel=0.0, seg=3, subsurf=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        md = o.modifiers.new('bevel', 'BEVEL'); md.width = bevel; md.segments = seg; md.limit_method = 'ANGLE'
    if subsurf:
        md = o.modifiers.new('sub', 'SUBSURF'); md.levels = subsurf; md.render_levels = subsurf
    if bevel or subsurf: bpy.ops.object.shade_smooth()
    if mat: o.data.materials.append(mat)
    return o

def cyl(name, r, h, loc, mat=None, r2=None, verts=48, caps=True):
    fill = 'NGON' if caps else 'NOTHING'
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=loc, vertices=verts, end_fill_type=fill)
    else: bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, location=loc, vertices=verts, end_fill_type=fill)
    o = bpy.context.object; o.name = name; bpy.ops.object.shade_smooth()
    if mat: o.data.materials.append(mat)
    return o

def bounds(objs):
    mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for o in objs:
        if o.type != 'MESH': continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            for i in range(3): mn[i] = min(mn[i], w[i]); mx[i] = max(mx[i], w[i])
    return mn, mx

def model(mid, loc=(0, 0, 0), rot=0.0, scale=1.0, pick=None, tint=None, sat=1.0):
    """Imports a Poly Haven glTF, optionally keeps one mesh of a multi-variant set, and stands it at loc
    (x, y of its centre, z of its base)."""
    before = set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', mid, mid + '.gltf'))
    objs = [o for o in scene.objects if o not in before]
    meshes = sorted([o for o in objs if o.type == 'MESH'], key=lambda o: o.name)
    if pick is not None:
        keep = [meshes[i] for i in (pick if isinstance(pick, (list, tuple)) else [pick])]
        for o in meshes:
            if o not in keep: bpy.data.objects.remove(o, do_unlink=True)
        meshes = keep
    root = bpy.data.objects.new(mid + '_root', None); col.objects.link(root)
    bpy.context.view_layer.update()
    mn, mx = bounds(meshes)
    c = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    root.location = c
    bpy.context.view_layer.update()
    for o in meshes:
        mw = o.matrix_world.copy(); o.parent = root; o.matrix_world = mw
    root.location = loc; root.rotation_euler = (0, 0, rot); root.scale = (scale,) * 3
    if tint:
        for o in meshes:
            for i, m in enumerate(o.data.materials):
                if not m or not m.node_tree: continue
                m = m.copy(); o.data.materials[i] = m          # this instance only
                b = m.node_tree.nodes.get('Principled BSDF')
                if not b or not b.inputs['Base Color'].links: continue
                src = b.inputs['Base Color'].links[0].from_socket
                if sat != 1.0:
                    hs = m.node_tree.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = sat
                    m.node_tree.links.new(src, hs.inputs['Color']); src = hs.outputs['Color']
                mxn = m.node_tree.nodes.new('ShaderNodeMix'); mxn.data_type = 'RGBA'; mxn.blend_type = 'MULTIPLY'; mxn.inputs[0].default_value = 1.0
                m.node_tree.links.new(src, mxn.inputs[6]); mxn.inputs[7].default_value = (*tint, 1)
                m.node_tree.links.new(mxn.outputs[2], b.inputs['Base Color'])
    bpy.context.view_layer.update()
    return root, (mx - mn) * scale

# ---------- lights ----------
def kelvin(k):
    return {2700: (1.0, 0.66, 0.36), 3000: (1.0, 0.72, 0.45), 3500: (1.0, 0.80, 0.58), 4000: (1.0, 0.86, 0.70)}[k]

def point(loc, watts, color=(1, .72, .45), radius=0.04):
    bpy.ops.object.light_add(type='POINT', location=loc); l = bpy.context.object.data
    l.energy = watts; l.color = color; l.shadow_soft_size = radius; return bpy.context.object

def spot(loc, target, watts, angle=55, blend=0.6, color=(1, .76, .52), radius=0.05):
    bpy.ops.object.light_add(type='SPOT', location=loc); o = bpy.context.object; l = o.data
    l.energy = watts; l.color = color; l.spot_size = math.radians(angle); l.spot_blend = blend; l.shadow_soft_size = radius
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o

def lamp(loc, height, on, shade_r=0.17, watts=60, base=None, pole=None):
    """A simple lamp: base, stem, fabric shade, and a bulb that is lit at night."""
    x, y, z = loc
    base = base or flat_mat('lamp_base', (0.82, 0.80, 0.75), 0.35)
    pole = pole or flat_mat('lamp_pole', (0.12, 0.11, 0.10), 0.4, 0.8)
    sh = 0.24 if height < 1 else 0.3
    if height < 1:
        cyl('lamp_b', 0.075, height - sh, (x, y, z + (height - sh) / 2), base, r2=0.05)
    else:
        cyl('lamp_foot', 0.15, 0.025, (x, y, z + 0.0125), pole); cyl('lamp_stem', 0.012, height - sh, (x, y, z + (height - sh) / 2), pole)
    s = cyl('lamp_shade', shade_r, sh, (x, y, z + height - sh / 2), shade_mat('shade'), r2=shade_r * 0.78)
    bpy.context.view_layer.objects.active = s
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
    for p in s.data.polygons: p.select = len(p.vertices) > 4          # the two caps
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='FACE'); bpy.ops.object.mode_set(mode='OBJECT')
    if on: point((x, y, z + height - sh / 2), watts, kelvin(2700), 0.035)

# ---------- the shell ----------
def room(wall_tint, floor_mat, wall_tex='white_plaster_02'):
    # painted wall: a flat colour, with only the plaster's relief from the texture set
    wall = tex_mat('wall', wall_tex, 2.2, rough=0.9, bump=0.3)
    wb = wall.node_tree.nodes['Principled BSDF']
    for l in list(wb.inputs['Base Color'].links): wall.node_tree.links.remove(l)
    wb.inputs['Base Color'].default_value = (*wall_tint, 1)
    white = flat_mat('white', (0.86, 0.85, 0.82), 0.6)
    ceil = flat_mat('ceil', (0.88, 0.87, 0.85), 0.9)
    t = 0.2
    box('back', (W + 2 * t, t, H), (0, t / 2, H / 2), wall)
    box('floor', (W + 2 * t, D + 2 * t, t), (0, -D / 2, -t / 2), floor_mat)
    box('ceiling', (W + 2 * t, D + 2 * t, t), (0, -D / 2, H + t / 2), ceil)
    box('right', (t, D, H), (W / 2 + t / 2, -D / 2, H / 2), wall)
    box('rear', (W + 2 * t, t, H), (0, -D - t / 2, H / 2), wall)
    # left wall with a tall window between y0 and y1
    y0, y1, z0, z1 = -4.4, -0.9, 0.12, 2.5
    xl = -W / 2 - t / 2
    box('left_a', (t, abs(y1), H), (xl, y1 / 2, H / 2), wall)
    box('left_b', (t, D + y0, H), (xl, (y0 - D) / 2, H / 2), wall)
    box('left_sill', (t, y1 - y0, z0), (xl, (y0 + y1) / 2, z0 / 2), wall)
    box('left_head', (t, y1 - y0, H - z1), (xl, (y0 + y1) / 2, (H + z1) / 2), wall)
    fr = flat_mat('frame', (0.80, 0.79, 0.76), 0.45)
    n = 4
    for i in range(n + 1):
        yy = y0 + (y1 - y0) * i / n
        box(f'mull_{i}', (0.06, 0.05, z1 - z0), (xl, yy, (z0 + z1) / 2), fr)
    for zz in (z0 + 0.025, z1 - 0.025, z0 + (z1 - z0) * 0.72):
        box('rail', (0.06, y1 - y0, 0.05), (xl, (y0 + y1) / 2, zz), fr)
    # skirting on the back wall
    box('skirt', (W, 0.014, 0.09), (0, -0.007, 0.045), white, bevel=0.003, seg=2)
    return dict(y0=y0, y1=y1, z0=z0, z1=z1, xl=xl)

def light_day(win, sun_el=31, sun_az=24, strength=1.0):
    w = bpy.data.worlds.new('sky'); w.use_nodes = True; scene.world = w
    nt = w.node_tree; bg = nt.nodes['Background']
    sky = nt.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'MULTIPLE_SCATTERING'
    sky.sun_elevation = math.radians(sun_el); sky.sun_disc = False
    nt.links.new(sky.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = 0.12 * strength
    el, az = math.radians(sun_el), math.radians(sun_az)
    d = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), -math.sin(el)))   # direction light travels
    bpy.ops.object.light_add(type='SUN'); s = bpy.context.object
    s.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); s.data.energy = 9.0 * strength; s.data.angle = math.radians(0.8); s.data.color = (1.0, 0.93, 0.82)
    # a portal in the window helps the sky light find its way in
    bpy.ops.object.light_add(type='AREA', location=(win['xl'] - 0.15, (win['y0'] + win['y1']) / 2, (win['z0'] + win['z1']) / 2))
    p = bpy.context.object; p.data.shape = 'RECTANGLE'; p.data.size = win['y1'] - win['y0']; p.data.size_y = win['z1'] - win['z0']
    p.rotation_euler = (0, math.radians(-90), 0); p.data.cycles.is_portal = True

def light_night():
    w = bpy.data.worlds.new('night'); w.use_nodes = True; scene.world = w
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.02, 0.035, 0.08, 1); bg.inputs['Strength'].default_value = 0.25

def downlights(xs, z_aim, watts=260, y=-0.95):
    """One recessed ceiling spot centred on the canvas, plus a faint fill as if the rest of the home is lit."""
    trim = flat_mat('trim', (0.9, 0.9, 0.88), 0.4)
    cyl('trim', 0.05, 0.012, (0, y, H - 0.006), trim)
    if TIME != 'night': return
    spot((0, y, H - 0.03), (0, -0.02, z_aim - 0.15), watts, angle=78, blend=0.85, color=kelvin(3000), radius=0.05)
    bpy.ops.object.light_add(type='AREA', location=(0, -4.2, H - 0.05)); a = bpy.context.object
    a.data.shape = 'RECTANGLE'; a.data.size = 3.0; a.data.size_y = 2.0; a.data.energy = 70; a.data.color = kelvin(3000)

def rug(size, loc, tid='knitted_fleece', tint=(0.86, 0.83, 0.78), tile=0.5):
    box('rug', (size[0], size[1], 0.014), (loc[0], loc[1], 0.007), tex_mat('rug', tid, tile, tint=tint, rough=0.95, sheen=0.3, sat=0.0), bevel=0.004, seg=2)

# ---------- the four rooms ----------
def living():
    floor = tex_mat('floor', 'wood_floor', 2.0, rough=None, bump=0.6)
    win = room((0.80, 0.78, 0.74), floor)
    model('sofa_02', (0, -0.56, 0), scale=1.16)
    model('throw_pillows_01', (-0.62, -0.62, 0.50), rot=0.15, scale=0.62, pick=0)
    model('side_table_01', (1.4, -0.42, 0))
    lamp((1.4, -0.42, 0.55), 0.6, TIME == 'night', shade_r=0.18, watts=60)
    model('potted_plant_01', (-1.5, -0.5, 0), rot=0.6)
    model('coffee_table_round_01', (0.1, -2.05, 0), scale=0.82)
    model('ceramic_vase_04', (-0.05, -2.0, 0.40))
    model('book_encyclopedia_set_01', (0.3, -2.15, 0.40), pick=[0, 1], rot=0.5)
    rug((3.0, 2.2), (0, -1.75), tint=(1.5, 1.42, 1.3), tile=0.6)
    downlights((-0.95, 0.95), 1.5)
    return win, 1.50

def hall():
    floor = tex_mat('floor', 'herringbone_parquet', 1.8, rough=0.42, bump=0.6)
    win = room((0.74, 0.72, 0.66), floor)
    model('modern_wooden_cabinet', (0, -0.3, 0), scale=0.82)
    model('ceramic_vase_01', (-0.62, -0.3, 0.56))
    model('ceramic_vase_03', (-0.42, -0.26, 0.56))
    model('book_encyclopedia_set_01', (0.45, -0.3, 0.56), pick=[5, 6, 7], scale=1.0)
    lamp((0.82, -0.3, 0.56), 0.5, TIME == 'night', shade_r=0.15, watts=45)
    model('potted_plant_02', (-1.42, -0.55, 0), scale=1.2)
    model('wicker_basket_01', (1.38, -0.5, 0), scale=1.5)
    downlights((-0.8, 0.8), 1.5)
    return win, 1.52

def kitchen():
    floor = tex_mat('floor', 'large_floor_tiles_02', 2.4, rough=None, bump=0.6)
    win = room((0.82, 0.81, 0.78), floor)
    model('dining_table', (0, -1.05, 0), scale=0.80)
    model('dining_chair_02', (-0.52, -1.75, 0), rot=math.pi + 0.12)
    model('dining_chair_02', (0.55, -1.72, 0), rot=math.pi - 0.2)
    # the chair model faces -Y: the two at the ends are turned to face the table
    model('dining_chair_02', (-1.08, -1.0, 0), rot=math.pi / 2)
    model('dining_chair_02', (1.08, -1.02, 0), rot=-math.pi / 2 - 0.1)
    model('brass_pot_01', (0.35, -0.95, 0.705), scale=0.8)
    model('wooden_cutting_board', (-0.35, -1.1, 0.705), rot=0.4)
    for i, (x, y) in enumerate(((-0.42, -1.08), (-0.3, -1.14), (-0.2, -0.98))):
        model('lemon', (x, y, 0.745 if i < 2 else 0.705), rot=i * 1.3)
    model('potted_plant_01', (-1.6, -0.45, 0), rot=2.2, scale=0.95)
    # pendant over the table, above the painting's top edge as the camera sees it
    cord = flat_mat('cord', (0.05, 0.05, 0.05), 0.5)
    shade = flat_mat('pend', (0.14, 0.15, 0.14), 0.45)
    cyl('cord', 0.004, 0.55, (0, -1.05, H - 0.275), cord)
    cyl('pendant', 0.21, 0.17, (0, -1.05, H - 0.63), shade, r2=0.05, caps=False)
    if TIME == 'night': spot((0, -1.05, H - 0.66), (0, -1.05, 0.7), 420, angle=115, blend=0.5, color=kelvin(2700), radius=0.05)
    downlights((-1.2, 1.2), 1.5, watts=150)
    return win, 1.58

def bedroom():
    floor = tex_mat('floor', 'oak_wood_planks', 2.0, rough=None, bump=0.6)
    win = room((0.74, 0.69, 0.63), floor)
    oak = tex_mat('oak', 'oak_veneer_01', 1.2, rough=0.45)
    linen = tex_mat('linen', 'rough_linen', 0.5, tint=(1.5, 1.48, 1.42), rough=0.9, sheen=0.4, bump=1.2, sat=0.0)
    duvet = tex_mat('duvet', 'waffle_pique_cotton', 0.35, tint=(1.15, 1.02, 0.86), rough=0.95, sheen=0.5, bump=1.5, sat=0.0)
    boucle = tex_mat('boucle', 'knitted_fleece', 0.4, tint=(0.95, 0.88, 0.76), rough=0.95, sheen=0.5, bump=1.5, sat=0.0)
    y_head = -0.08
    box('headboard', (1.96, 0.1, 1.02), (0, y_head - 0.05, 0.61), boucle, bevel=0.035, seg=5)
    box('bed_frame', (1.72, 2.1, 0.22), (0, y_head - 0.1 - 1.05, 0.25), oak, bevel=0.012)
    for sx in (-1, 1):
        for yy in (y_head - 0.3, y_head - 2.05):
            box('leg', (0.05, 0.05, 0.14), (sx * 0.78, yy, 0.07), oak)
    box('mattress', (1.64, 2.02, 0.24), (0, y_head - 0.1 - 1.03, 0.48), linen, bevel=0.06, seg=5)
    dv = box('duvet', (1.78, 1.52, 0.2), (0, y_head - 0.1 - 1.34, 0.56), duvet, bevel=0.09, seg=6)
    sub = dv.modifiers.new('sub', 'SUBSURF'); sub.levels = 3; sub.render_levels = 3; sub.subdivision_type = 'SIMPLE'
    tx = bpy.data.textures.new('wrinkle', 'CLOUDS'); tx.noise_scale = 0.35; tx.noise_depth = 3
    dp = dv.modifiers.new('disp', 'DISPLACE'); dp.texture = tx; dp.strength = 0.045; dp.mid_level = 0.5
    for sx in (-1, 1):
        model('throw_pillows_01', (sx * 0.43, y_head - 0.3, 0.62), scale=1.4, pick=0, rot=sx * 0.06, tint=(1.5, 1.47, 1.4), sat=0.0)
    model('throw_pillows_01', (0.02, y_head - 0.62, 0.64), scale=0.66, pick=1, rot=0.1)
    for sx in (-1, 1):
        model('ClassicNightstand_01', (sx * 1.38, -0.3, 0), scale=0.82)
        lamp((sx * 1.38, -0.3, 0.575), 0.46, TIME == 'night', shade_r=0.14, watts=38)
    model('ceramic_vase_03', (1.24, -0.2, 0.575), scale=0.7)
    model('book_encyclopedia_set_01', (-1.5, -0.42, 0.575), pick=[8], rot=1.57)
    rug((2.9, 2.2), (0, -2.1), tint=(1.35, 1.3, 1.2))
    downlights((-1.0, 1.0), 1.7, watts=120)
    return win, 1.72

win, canvas_z = {'living': living, 'hall': hall, 'kitchen': kitchen, 'bedroom': bedroom}[SCENE]()
SUN = {'living': (31, 24), 'hall': (26, 34), 'kitchen': (38, 18), 'bedroom': (23, 30)}[SCENE]
if TIME == 'day': light_day(win, *SUN)
else: light_night()

# ---------- camera ----------
bpy.ops.object.camera_add(location=(0, CAM_Y, CAM_Z), rotation=(math.radians(90), 0, 0))
cam = bpy.context.object; scene.camera = cam
if os.environ.get('TOPCAM'):      # a look from above, to check how the furniture stands
    cam.location = (0, -4.2, 4.6); cam.rotation_euler = (math.radians(42), 0, 0)
    for n in ('ceiling',):
        if n in bpy.data.objects: bpy.data.objects[n].hide_render = True
cam.data.lens = LENS; cam.data.sensor_width = 36; cam.data.sensor_fit = 'HORIZONTAL'; cam.data.clip_end = 60

card_mat = flat_mat('card', (0.85, 0.85, 0.85), 0.75)
if CARD:
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -0.012, canvas_z), rotation=(math.radians(90), 0, 0))
    c = bpy.context.object; c.scale = (CARD_W, CARD_H, 1); c.data.materials.append(card_mat)

# ---------- render settings ----------
final = MODE == 'final'
res = 1440 if final else 560
scene.render.engine = 'CYCLES'; cy = scene.cycles
cy.device = 'CPU'; cy.samples = 160 if final else 32
cy.use_adaptive_sampling = True; cy.adaptive_threshold = 0.015 if final else 0.05
cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
cy.max_bounces = 8; cy.diffuse_bounces = 5; cy.glossy_bounces = 4; cy.transmission_bounces = 6; cy.transparent_max_bounces = 8
cy.sample_clamp_indirect = 8.0; cy.caustics_reflective = False; cy.caustics_refractive = False
scene.render.threads_mode = 'AUTO'
scene.render.resolution_x = res; scene.render.resolution_y = res; scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = float(os.environ.get('EXPOSURE', '2.6' if TIME == 'day' else '0.85'))
scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGB'; scene.render.image_settings.compression = 30

def project(p):
    v = bou.world_to_camera_view(scene, cam, Vector(p)); return v.x, 1 - v.y    # fractions from the top-left

cx, cy_ = project((0, 0, canvas_z))
x1, _ = project((0.5, 0, canvas_z))
meta = dict(scene=SCENE, canvasX=round(cx, 5), canvasY=round(cy_, 5), cm=round((x1 - cx) / 50, 7), cardW=CARD_W * 100, cardH=CARD_H * 100)
name = f'{SCENE}_{TIME}' + ('_card' if CARD else '') + ('' if final else '_pv')
if CARD:
    # only the card is needed
    l, t = project((-CARD_W / 2, 0, canvas_z + CARD_H / 2)); r, b = project((CARD_W / 2, 0, canvas_z - CARD_H / 2))
    scene.render.use_border = True; scene.render.use_crop_to_border = True
    scene.render.border_min_x = l; scene.render.border_max_x = r; scene.render.border_min_y = 1 - b; scene.render.border_max_y = 1 - t
    cy.samples = 96 if final else 24
scene.render.filepath = os.path.join(OUT, name + '.png')
json.dump(meta, open(os.path.join(OUT, f'{SCENE}.json'), 'w'))
import time; t0 = time.time()
bpy.ops.render.render(write_still=True)
print('RENDERED', name, round(time.time() - t0, 1), 's', meta)
