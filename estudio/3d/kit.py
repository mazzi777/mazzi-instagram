# Kit 3D da Mazzi para o Blender 4.5 LTS (portátil, roda sem abrir janela).
# Medidas em metros, Z para cima. A loja: a porta de aço fica em y=0, a rua em y>0 e o balcão dentro, em y<0.
# Tudo que é da Mazzi é modelado aqui (porta, balcão, celular, balança, navalha...). O que é de terceiros (CC0 e
# CC BY) vem da pasta RECURSOS e está creditado em estudio/CREDITOS.md.
import math
import os
import random

import bpy
from mathutils import Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
RECURSOS = os.environ.get('RECURSOS_3D', os.path.normpath(os.path.join(AQUI, '..', '..', '..', '..', 'marketing', 'estudio-3d')))

# Os mundos: um por ramo. A cor da porta é a cor do ramo no site (site-src/ramos.py); parede e balcão acompanham.
MUNDOS = {
    'clinica': dict(porta='#4A9BE0', parede='#1C4E7E', balcao=('marble_01', 1.0), luz='#FFE7CC', recheio='#8FC4FF'),
    'restaurante': dict(porta='#E8A33B', parede='#C98A1E', balcao=('terrazzo_tiles', 1.0), luz='#FFE0B0', recheio='#FFB56B'),
    'spa': dict(porta='#9B8AE0', parede='#4B3F86', balcao=('bamboo_veneer', 1.6), luz='#FFE9D6', recheio='#C9BBFF'),
    'barbearia': dict(porta='#23795A', parede='#1C4538', balcao=('black_walnut_veneer_01', 1.2), luz='#FFDDB5', recheio='#FFB98A'),
    'mazzi': dict(porta='#0A5CFC', parede='#24407F', balcao=('concrete_floor_worn_001', 1.0), luz='#FFE9D2', recheio='#7FB2FF'),
}


# ------------------------------------------------------------------ ajudas
def lin(hexa, a=1.0):
    """#RRGGBB (sRGB) para a cor linear que o Blender usa."""
    h = hexa.lstrip('#')
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (a,)


def limpar():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def colecao(nome):
    c = bpy.data.collections.new(nome)
    bpy.context.scene.collection.children.link(c)
    return c


def liga(obj, col=None):
    (col or bpy.context.scene.collection).objects.link(obj)
    return obj


def vazio(nome, pos=(0, 0, 0), pai=None):
    e = liga(bpy.data.objects.new(nome, None))
    e.location = pos
    if pai:
        e.parent = pai
    return e


def malha(nome, verts, faces, mat=None, suave=True, pai=None):
    m = bpy.data.meshes.new(nome)
    m.from_pydata(verts, [], faces)
    m.update()
    if suave:
        m.polygons.foreach_set('use_smooth', [True] * len(m.polygons))
    if mat:
        m.materials.append(mat)
    o = liga(bpy.data.objects.new(nome, m))
    if pai:
        o.parent = pai
    return o


def caixa(nome, tam, pos, mat=None, chanfro=0.0, seg=3, pai=None):
    x, y, z = (t / 2 for t in tam)
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    o = malha(nome, v, f, mat, suave=chanfro > 0, pai=pai)
    o.location = pos
    if chanfro:
        b = o.modifiers.new('chanfro', 'BEVEL')
        b.width, b.segments, b.limit_method, b.harden_normals = chanfro, seg, 'ANGLE', True
    return o


def torno(nome, perfil, mat, passos=64, pai=None, pos=(0, 0, 0)):
    """Sólido de revolução: perfil = [(raio, altura)], do fundo para o topo."""
    v, f = [], []
    n = len(perfil)
    for i in range(passos):
        a = 2 * math.pi * i / passos
        for r, z in perfil:
            v.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(passos):
        j = (i + 1) % passos
        for k in range(n - 1):
            f.append((i * n + k, j * n + k, j * n + k + 1, i * n + k + 1))
    o = malha(nome, v, f, mat, pai=pai)
    o.location = pos
    e = o.modifiers.new('arestas', 'EDGE_SPLIT')
    e.split_angle = math.radians(38)
    return o


def chave(obj, caminho, valores, curva='BEZIER', eixo=-1):
    """valores: [(quadro, valor)]."""
    for q, v in valores:
        if eixo >= 0:
            getattr(obj, caminho)[eixo] = v
            obj.keyframe_insert(caminho, index=eixo, frame=q)
        else:
            setattr(obj, caminho, v)
            obj.keyframe_insert(caminho, frame=q)
    for fc in obj.animation_data.action.fcurves:
        if fc.data_path == caminho and (eixo < 0 or fc.array_index == eixo):
            for k in fc.keyframe_points:
                k.interpolation = curva


# ------------------------------------------------------------------ materiais
def _mat(nome):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    n = m.node_tree.nodes
    return m, n, m.node_tree.links, n['Principled BSDF']


def liso(nome, cor, aspereza=0.4, metal=0.0, verniz=0.0, **extra):
    m, n, l, p = _mat(nome)
    p.inputs['Base Color'].default_value = lin(cor)
    p.inputs['Roughness'].default_value = aspereza
    p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = verniz
    for k, v in extra.items():
        p.inputs[k.replace('_', ' ')].default_value = v
    return m


def vidro(nome, cor='#FFFFFF', aspereza=0.02, ior=1.45):
    return liso(nome, cor, aspereza, Transmission_Weight=1.0, IOR=ior)


def emissor(nome, cor, forca):
    m, n, l, p = _mat(nome)
    p.inputs['Base Color'].default_value = (0, 0, 0, 1)
    p.inputs['Emission Color'].default_value = lin(cor)
    p.inputs['Emission Strength'].default_value = forca
    return m


def tinta(nome, cor, marca=None, porta=None, marca_z=1.25, marca_larg=1.9, marca_cor='#FFFFFF', gasto=0.35, da_rua=False):
    """Aço pintado: tinta com casca de laranja, poeira no vão e, se pedido, a marca pintada por cima das lâminas."""
    m, n, l, p = _mat(nome)
    tc = n.new('ShaderNodeTexCoord')
    if porta:
        tc.object = porta
    ruido = n.new('ShaderNodeTexNoise')
    ruido.inputs['Scale'].default_value = 3.2
    ruido.inputs['Detail'].default_value = 8
    l.new(tc.outputs['Object'], ruido.inputs['Vector'])
    base = n.new('ShaderNodeMix')
    base.data_type = 'RGBA'
    c = lin(cor)
    base.inputs['A'].default_value = tuple(x * 0.72 for x in c[:3]) + (1,)
    base.inputs['B'].default_value = c
    faixa = n.new('ShaderNodeMapRange')
    faixa.inputs['From Min'].default_value, faixa.inputs['From Max'].default_value = 0.32, 0.6
    l.new(ruido.outputs['Fac'], faixa.inputs['Value'])
    l.new(faixa.outputs['Result'], base.inputs['Factor'])
    saida_cor = base.outputs['Result']
    if marca:
        mapa = n.new('ShaderNodeMapping')
        alt = marca_larg * marca['prop']
        mapa.vector_type = 'POINT'
        # x da porta vira u; z vira v
        sep = n.new('ShaderNodeSeparateXYZ')
        l.new(tc.outputs['Object'], sep.inputs['Vector'])
        junta = n.new('ShaderNodeCombineXYZ')
        u = n.new('ShaderNodeMapRange')
        u.clamp = False
        lado = -1 if da_rua else 1  # quem olha da rua vê o x ao contrário
        u.inputs['From Min'].default_value, u.inputs['From Max'].default_value = -lado * marca_larg / 2, lado * marca_larg / 2
        v = n.new('ShaderNodeMapRange')
        v.clamp = False
        v.inputs['From Min'].default_value, v.inputs['From Max'].default_value = marca_z - alt / 2, marca_z + alt / 2
        l.new(sep.outputs['X'], u.inputs['Value'])
        l.new(sep.outputs['Z'], v.inputs['Value'])
        l.new(u.outputs['Result'], junta.inputs['X'])
        l.new(v.outputs['Result'], junta.inputs['Y'])
        img = n.new('ShaderNodeTexImage')
        img.image = bpy.data.images.load(marca['arquivo'])
        img.extension = 'CLIP'
        l.new(junta.outputs['Vector'], img.inputs['Vector'])
        falha = n.new('ShaderNodeTexNoise')
        falha.inputs['Scale'].default_value = 60
        falha.inputs['Detail'].default_value = 6
        l.new(tc.outputs['Object'], falha.inputs['Vector'])
        corte = n.new('ShaderNodeMapRange')
        corte.inputs['From Min'].default_value, corte.inputs['From Max'].default_value = 0.30, 0.30 + 0.16
        corte.inputs['To Min'].default_value = 1 - gasto
        l.new(falha.outputs['Fac'], corte.inputs['Value'])
        mult = n.new('ShaderNodeMath')
        mult.operation = 'MULTIPLY'
        l.new(img.outputs['Alpha'], mult.inputs[0])
        l.new(corte.outputs['Result'], mult.inputs[1])
        mistura = n.new('ShaderNodeMix')
        mistura.data_type = 'RGBA'
        l.new(mult.outputs['Value'], mistura.inputs['Factor'])
        l.new(saida_cor, mistura.inputs['A'])
        if marca.get('colorida'):
            l.new(img.outputs['Color'], mistura.inputs['B'])
        else:
            mistura.inputs['B'].default_value = lin(marca_cor)
        saida_cor = mistura.outputs['Result']
    l.new(saida_cor, p.inputs['Base Color'])
    asp = n.new('ShaderNodeMapRange')
    asp.inputs['To Min'].default_value, asp.inputs['To Max'].default_value = 0.24, 0.46
    l.new(ruido.outputs['Fac'], asp.inputs['Value'])
    l.new(asp.outputs['Result'], p.inputs['Roughness'])
    p.inputs['Coat Weight'].default_value = 0.35
    p.inputs['Coat Roughness'].default_value = 0.18
    p.inputs['Metallic'].default_value = 0.15
    fino = n.new('ShaderNodeTexNoise')
    fino.inputs['Scale'].default_value = 420
    l.new(tc.outputs['Object'], fino.inputs['Vector'])
    rel = n.new('ShaderNodeBump')
    rel.inputs['Strength'].default_value = 0.05
    rel.inputs['Distance'].default_value = 0.002
    l.new(fino.outputs['Fac'], rel.inputs['Height'])
    l.new(rel.outputs['Normal'], p.inputs['Normal'])
    return m


def textura(nome, conjunto, escala=1.0, tom=None, verniz=0.0, aspereza=None, ganho=1.0):
    """Material com as texturas CC0 do Poly Haven, projetadas em caixa (não depende de UV)."""
    m, n, l, p = _mat(nome)
    tc = n.new('ShaderNodeTexCoord')
    mp = n.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1 / escala,) * 3
    l.new(tc.outputs['Object'], mp.inputs['Vector'])

    def img(sufixo, cor=False):
        arq = os.path.join(RECURSOS, 'texturas', f'{conjunto}-{sufixo}.jpg')
        if not os.path.exists(arq):
            return None
        t = n.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(arq, check_existing=True)
        if not cor:
            t.image.colorspace_settings.name = 'Non-Color'
        t.projection = 'BOX'
        t.projection_blend = 0.15
        l.new(mp.outputs['Vector'], t.inputs['Vector'])
        return t

    cor = img('cor', True)
    if tom:
        mx = n.new('ShaderNodeMix')
        mx.data_type, mx.blend_type = 'RGBA', 'MULTIPLY'
        mx.inputs['Factor'].default_value = 1
        g = ganho if isinstance(ganho, tuple) else (ganho,) * 3
        mx.inputs['B'].default_value = tuple(x * k for x, k in zip(lin(tom)[:3], g)) + (1,)
        l.new(cor.outputs['Color'], mx.inputs['A'])
        l.new(mx.outputs['Result'], p.inputs['Base Color'])
    else:
        l.new(cor.outputs['Color'], p.inputs['Base Color'])
    asp = img('aspereza')
    if aspereza is not None:
        p.inputs['Roughness'].default_value = aspereza
    elif asp:
        l.new(asp.outputs['Color'], p.inputs['Roughness'])
    nor = img('normal')
    if nor:
        nm = n.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = 0.6
        l.new(nor.outputs['Color'], nm.inputs['Color'])
        l.new(nm.outputs['Normal'], p.inputs['Normal'])
    p.inputs['Coat Weight'].default_value = verniz
    p.inputs['Coat Roughness'].default_value = 0.08
    return m


# Curva do AgX (Medium High Contrast) medida com uma rampa: luz da cena -> código sRGB no quadro. As telas passam pela
# curva inversa, e assim o preto do texto e a cor da marca saem no vídeo iguais aos da captura (o branco fica em 235).
_LUZ = [0, 0.002, 0.005, 0.01, 0.02, 0.04, 0.07, 0.11, 0.18, 0.28, 0.42, 0.6, 0.85, 1.2, 1.7, 2.4, 3.4]
_COD = [0, 0, 4, 11, 23, 41, 64, 86, 117, 147, 170, 187, 201, 214, 224, 233, 240]
_BRANCO = 235


def _luz_para(cod):
    for i in range(1, len(_COD)):
        if cod <= _COD[i]:
            return _LUZ[i - 1] + (_LUZ[i] - _LUZ[i - 1]) * (cod - _COD[i - 1]) / max(1, _COD[i] - _COD[i - 1])
    return _LUZ[-1]


def tela(nome, arquivo, forca=1.0, inicio=1):
    """Tela acesa: a imagem real do sistema, com o reflexo do vidro por cima. Se for uma pasta (estudio/telas/anima.py),
    vira tela animada que começa no quadro `inicio`."""
    m, n, l, p = _mat(nome)
    img = n.new('ShaderNodeTexImage')
    if os.path.isdir(arquivo):
        quadros = sorted(q for q in os.listdir(arquivo) if q.endswith('.jpg') and not q.endswith('-0000.jpg'))
        im = bpy.data.images.load(os.path.join(arquivo, quadros[0]))
        im.source = 'SEQUENCE'
        img.image = im
        img.image_user.frame_duration = len(quadros)
        img.image_user.frame_start = inicio
        img.image_user.use_auto_refresh = True
    else:
        img.image = bpy.data.images.load(arquivo, check_existing=True)
    img.extension = 'EXTEND'
    p.inputs['Base Color'].default_value = (0, 0, 0, 1)
    gama = n.new('ShaderNodeGamma')  # volta para perto do código sRGB: a tabela da curva tem só 256 passos
    gama.inputs['Gamma'].default_value = 1 / 2.2
    curva = n.new('ShaderNodeRGBCurve')
    c, topo = curva.mapping.curves[3], _luz_para(_BRANCO)
    for cod in range(0, 256, 15):
        s = cod / 255
        x = (s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4) ** (1 / 2.2)
        y = _luz_para(cod * _BRANCO / 255) / topo
        if cod in (0, 255):
            c.points[0 if cod == 0 else -1].location = (x, y)
        else:
            c.points.new(x, y)
    for q in c.points:
        q.handle_type = 'VECTOR'
    curva.mapping.update()
    l.new(img.outputs['Color'], gama.inputs['Color'])
    l.new(gama.outputs['Color'], curva.inputs['Color'])
    l.new(curva.outputs['Color'], p.inputs['Emission Color'])
    p.inputs['Emission Strength'].default_value = topo * forca
    p.inputs['Roughness'].default_value = 0.05
    p.inputs['Specular IOR Level'].default_value = 0.16  # vidro com antirreflexo: o texto continua preto, com só um brilho de canto
    return m


# ------------------------------------------------------------------ a porta de aço (o motivo da marca)
ALT_LAMINA = 0.098


def _perfil_lamina(h=ALT_LAMINA, prof=0.024, seg=16):
    """Meia-cana: a lâmina de porta de enrolar brasileira, com o encaixe fino entre uma e outra."""
    pts = [(0.0, 0.0)]
    for i in range(seg + 1):
        t = i / seg
        pts.append((-prof * math.sin(math.pi * t) ** 0.85, 0.004 + t * (h - 0.012)))
    pts += [(0.004, h - 0.006), (0.004, h)]
    return pts


def porta(largura=3.0, altura=2.6, mat=None, sobra=4, virada=1):
    """Porta fechada em z=0. Devolve o vazio que a move (anime location.z) e a lista de lâminas."""
    eixo = vazio('Porta')
    perfil = _perfil_lamina()
    v, f = [], []
    for x in (-largura / 2, largura / 2):
        v += [(x, y * virada, z) for y, z in perfil]
    n = len(perfil)
    for k in range(n - 1):
        f.append((k, n + k, n + k + 1, k + 1) if virada > 0 else (k + 1, n + k + 1, n + k, k))
    me = bpy.data.meshes.new('lamina')
    me.from_pydata(v, [], f)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.append(mat)
    laminas = []
    for i in range(int(altura / ALT_LAMINA) + sobra):
        o = liga(bpy.data.objects.new(f'lamina-{i:02d}', me))
        o.parent = eixo
        o.location = (0, 0, 0.09 + i * ALT_LAMINA)
        s = o.modifiers.new('chapa', 'SOLIDIFY')
        s.thickness = 0.0016
        laminas.append(o)
    aco = liso('aco-soleira', '#3A4048', 0.35, 1.0)
    borracha = liso('borracha', '#0C0D10', 0.8)
    caixa('soleira', (largura, 0.05, 0.085), (0, 0.004, 0.052), aco, 0.006, pai=eixo)
    caixa('borracha', (largura, 0.03, 0.016), (0, 0.004, 0.006), borracha, 0.004, pai=eixo)
    for x in (-min(0.55, largura * 0.3), min(0.55, largura * 0.3)):  # as alças
        caixa('alca', (0.16, 0.02, 0.022), (x, -0.045 * virada, 0.05), aco, 0.006, pai=eixo)
        for d in (-0.065, 0.065):
            caixa('alca-pe', (0.018, 0.045, 0.018), (x + d, -0.026 * virada, 0.05), aco, 0.004, pai=eixo)
    return eixo, laminas


def mover_porta(eixo, laminas, chaves, semente=7, tremor=0.0016):
    """chaves: [(quadro, altura, curva)]. As lâminas chacoalham na medida da velocidade, e o som usa a mesma curva."""
    for q, z, *_ in chaves:
        eixo.location.z = z
        eixo.keyframe_insert('location', index=2, frame=q)
    fc = [c for c in eixo.animation_data.action.fcurves if c.array_index == 2][0]
    for k, (_, _, *c) in zip(fc.keyframe_points, chaves):
        k.interpolation = 'BEZIER'
        k.easing = 'AUTO'
        if c:
            k.interpolation = c[0]
            if len(c) > 1:
                k.easing = c[1]
    ini, fim = int(chaves[0][0]), int(chaves[-1][0])
    rnd = random.Random(semente)
    fases = [(rnd.uniform(0, 9), rnd.uniform(0, 9)) for _ in laminas]
    for q in range(ini, fim + 7):
        vel = min(1.0, abs(fc.evaluate(q) - fc.evaluate(q - 1)) / 0.05)
        for o, (a, b) in zip(laminas, fases):
            o.rotation_euler.x = math.sin(q * 2.9 + a) * 0.035 * vel
            o.location.y = math.sin(q * 3.7 + b) * tremor * vel
            o.keyframe_insert('rotation_euler', index=0, frame=q)
            o.keyframe_insert('location', index=1, frame=q)
    return fc


def loja(mundo, largura=3.0, altura=2.6, fundo=4.2, teto=True):
    """A caixa da loja: piso, paredes na cor do ramo, trilhos e a verga. Sem ela a luz entraria por todo lado."""
    m = MUNDOS[mundo]
    parede = textura('parede', 'painted_plaster_wall', 1.6, tom=m['parede'], aspereza=0.75)
    piso = textura('piso', 'concrete_floor_worn_001', 1.8, verniz=0.5)
    aco = liso('trilho', '#23272E', 0.4, 0.9)
    e = 0.12
    caixa('piso', (largura + 4, fundo + 3, 0.1), (0, -fundo / 2 + 1.5, -0.05), piso)
    for s in (-1, 1):
        caixa('parede', (e, fundo, altura + 0.8), (s * (largura / 2 + e / 2 + 0.02), -fundo / 2, altura / 2 + 0.4), parede)
        caixa('batente', (1.6, 0.2, altura + 0.8), (s * (largura / 2 + 0.8 - 0.04), 0.14, altura / 2 + 0.4), parede)
        caixa('trilho', (0.07, 0.09, altura), (s * (largura / 2 - 0.02), 0, altura / 2), aco, 0.006)
    caixa('verga', (largura + 3, 0.3, 1.2), (0, 0.12, altura + 0.6), parede)
    if teto:
        caixa('teto', (largura + 1, fundo, e), (0, -fundo / 2, altura + 0.8), parede)
        caixa('fundo', (largura + 1, e, altura + 1), (0, -fundo, altura / 2 + 0.4), parede)


def balcao(mundo, pos=(0, -1.35), tam=(2.4, 0.62), altura=1.0, verniz=0.35):
    conj, escala = MUNDOS[mundo]['balcao']
    topo = textura('tampo', conj, escala, verniz=verniz)
    caixa('tampo', (tam[0], tam[1], 0.045), (pos[0], pos[1], altura - 0.0225), topo, 0.006)
    frente = textura('frente', 'painted_plaster_wall', 1.2, tom=MUNDOS[mundo]['porta'], aspereza=0.6)
    caixa('corpo', (tam[0] - 0.08, tam[1] - 0.1, altura - 0.05), (pos[0], pos[1], (altura - 0.05) / 2), frente, 0.004)
    return altura


# ------------------------------------------------------------------ luz e câmera
def rua(hdri='pretville_street', giro=0.0, forca=1.0):
    w = bpy.data.worlds.new('rua')
    bpy.context.scene.world = w
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    env = n.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(os.path.join(RECURSOS, 'hdri', f'{hdri}.hdr'))
    mp = n.new('ShaderNodeMapping')
    mp.inputs['Rotation'].default_value[2] = math.radians(giro)
    tc = n.new('ShaderNodeTexCoord')
    l.new(tc.outputs['Generated'], mp.inputs['Vector'])
    l.new(mp.outputs['Vector'], env.inputs['Vector'])
    l.new(env.outputs['Color'], n['Background'].inputs['Color'])
    n['Background'].inputs['Strength'].default_value = forca
    return w


def sol(direcao=(0.35, -1.0, -0.42), forca=7.0, cor='#FFE7CC', abertura=0.9):
    d = bpy.data.lights.new('sol', 'SUN')
    d.energy, d.angle, d.color = forca, math.radians(abertura), lin(cor)[:3]
    o = liga(bpy.data.objects.new('sol', d))
    o.rotation_euler = Vector(direcao).to_track_quat('-Z', 'Y').to_euler()
    return o


def painel(pos, alvo, tam=(1.2, 1.2), forca=40, cor='#FFFFFF', nome='painel', portal=False):
    d = bpy.data.lights.new(nome, 'AREA')
    d.shape, d.size, d.size_y, d.energy, d.color = 'RECTANGLE', tam[0], tam[1], forca, lin(cor)[:3]
    if portal:
        d.cycles.is_portal = True
    o = liga(bpy.data.objects.new(nome, d))
    o.location = pos
    o.rotation_euler = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    return o


def camera(lente=60, abertura=2.0, foco=None):
    d = bpy.data.cameras.new('camera')
    d.lens, d.sensor_width = lente, 36
    d.dof.use_dof = foco is not None
    if foco is not None:
        d.dof.focus_object = foco
    d.dof.aperture_fstop = abertura
    d.dof.aperture_blades = 7
    d.clip_start = 0.01
    o = liga(bpy.data.objects.new('camera', d))
    bpy.context.scene.camera = o
    alvo = vazio('alvo')
    t = o.constraints.new('TRACK_TO')
    t.target, t.track_axis, t.up_axis = alvo, 'TRACK_NEGATIVE_Z', 'UP_Y'
    return o, alvo


def poeira(centro, tam, quantos=260, semente=3, quadros=120):
    """Poeira na luz: pontos fora de foco que derivam. É o que faz a luz da porta parecer ar."""
    rnd = random.Random(semente)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1)
    molde = bpy.context.object
    m = liso('poeira', '#FFF4E2', 0.6)
    m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = lin('#FFE9CC')
    m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.25
    molde.data.materials.append(m)
    me = molde.data
    bpy.data.objects.remove(molde)
    for i in range(quantos):
        o = liga(bpy.data.objects.new('po', me))
        p = Vector(centro) + Vector(rnd.uniform(-t / 2, t / 2) for t in tam)
        o.scale = (rnd.uniform(0.0003, 0.0011),) * 3
        o.visible_shadow = False
        o.location = p
        o.keyframe_insert('location', frame=0)
        o.location = p + Vector((rnd.uniform(-0.05, 0.05), rnd.uniform(-0.09, 0.02), rnd.uniform(-0.05, 0.03))) * (quadros / 60)
        o.keyframe_insert('location', frame=quadros)
        for fc in o.animation_data.action.fcurves:
            for k in fc.keyframe_points:
                k.interpolation = 'LINEAR'


def configurar(saida, inicio=1, fim=90, amostras=96, escala=100, largura=1080, altura=1920, fps=30, borrao=True, exposicao=0.0, visual='AgX - Medium High Contrast', transparente=False, codec=None):
    s = bpy.context.scene
    pref = bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type = 'OPTIX'
    pref.get_devices()
    for d in pref.devices:
        d.use = d.type == 'OPTIX'
    s.render.engine = 'CYCLES'
    s.cycles.device = 'GPU'
    s.cycles.samples = amostras
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.03
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPTIX'
    s.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    s.cycles.max_bounces = 8
    s.cycles.diffuse_bounces = 3
    s.cycles.glossy_bounces = 4
    s.cycles.transmission_bounces = 8
    s.cycles.sample_clamp_indirect = 6
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.render.use_persistent_data = True
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = largura, altura, escala
    s.render.fps = fps
    s.render.use_motion_blur = borrao
    s.render.motion_blur_shutter = 0.5
    s.frame_start, s.frame_end = inicio, fim
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = visual
    s.view_settings.exposure = exposicao
    s.render.film_transparent = transparente
    if not transparente:
        s.use_nodes = True
        n, l = s.node_tree.nodes, s.node_tree.links
        n.clear()
        cam, fim_, halo = n.new('CompositorNodeRLayers'), n.new('CompositorNodeComposite'), n.new('CompositorNodeGlare')
        halo.glare_type = 'BLOOM'
        halo.quality = 'HIGH'
        halo.inputs['Threshold'].default_value = 3.2  # acima do branco das telas (2,7): só lâmpada e reflexo de sol vazam
        halo.inputs['Strength'].default_value = 0.35
        halo.inputs['Size'].default_value = 0.6
        l.new(cam.outputs['Image'], halo.inputs['Image'])
        l.new(halo.outputs['Image'], fim_.inputs['Image'])
        s.render.compositor_device = 'GPU'
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA' if transparente else 'RGB'
    s.render.image_settings.compression = 25
    s.render.filepath = saida
    s.render.use_overwrite = False  # dá para parar e continuar: quadro pronto não é refeito


# ------------------------------------------------------------------ objetos de cada ofício
def importa(nome, tamanho=None, base=True):
    """Modelo do site (pasta RECURSOS/modelos). Devolve um vazio com a peça apoiada em z=0 e o maior lado = tamanho."""
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(RECURSOS, 'modelos', f'{nome}.glb'))
    novos = [o for o in bpy.data.objects if o not in antes]
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in novos if o.type == 'MESH' for c in o.bound_box]
    mn = Vector(min(p[i] for p in pts) for i in range(3))
    mx = Vector(max(p[i] for p in pts) for i in range(3))
    centro = (mn + mx) / 2
    k = (tamanho / max(mx - mn)) if tamanho else 1
    raiz = vazio(nome)
    dentro = vazio(f'{nome}-dentro', pai=raiz)
    dentro.scale = (k, k, k)
    dentro.location = (-centro.x * k, -centro.y * k, (-mn.z if base else -centro.z) * k)
    for o in novos:
        if o.parent is None:
            o.parent = dentro
    raiz['malhas'] = [o.name for o in novos if o.type == 'MESH']
    return raiz


def acabamento(raiz, regra):
    """regra(nome_do_material) devolve o material novo ou None para manter."""
    for nome in raiz['malhas']:
        o = bpy.data.objects[nome]
        for s in o.material_slots:
            novo = regra(s.material.name if s.material else '')
            if novo:
                s.material = novo


def poste_barbeiro(pos=(0, 0, 0), altura=0.34, giro=(0, 90), cores=('#F4EDE4', '#B8432F', '#12336B')):
    """O poste listrado: cilindro de vidro com as faixas subindo e as calotas cromadas. giro = quadros de início e fim."""
    raiz = vazio('poste', pos)
    cromo = liso('cromo', '#E9ECF0', 0.08, 1.0)
    m, n, l, p = _mat('faixas')
    tc = n.new('ShaderNodeTexCoord')
    mp = n.new('ShaderNodeMapping')
    l.new(tc.outputs['UV'], mp.inputs['Vector'])
    sep = n.new('ShaderNodeSeparateXYZ')
    l.new(mp.outputs['Vector'], sep.inputs['Vector'])
    som = n.new('ShaderNodeMath'); som.operation = 'ADD'
    l.new(sep.outputs['X'], som.inputs[0]); l.new(sep.outputs['Y'], som.inputs[1])
    fr = n.new('ShaderNodeMath'); fr.operation = 'FRACT'
    l.new(som.outputs['Value'], fr.inputs[0])
    rampa = n.new('ShaderNodeValToRGB')
    rampa.color_ramp.interpolation = 'CONSTANT'
    el = rampa.color_ramp.elements
    el[0].position, el[0].color = 0.0, lin(cores[0])
    el[1].position, el[1].color = 0.26, lin(cores[1])
    for pos_, c in ((0.5, cores[0]), (0.76, cores[2])):
        e = el.new(pos_); e.color = lin(c)
    l.new(fr.outputs['Value'], rampa.inputs['Fac'])
    l.new(rampa.outputs['Color'], p.inputs['Base Color'])
    l.new(rampa.outputs['Color'], p.inputs['Emission Color'])
    p.inputs['Emission Strength'].default_value = 0.35
    p.inputs['Roughness'].default_value = 0.35
    r = altura * 0.13
    corpo = altura * 0.62
    v, f, uv = [], [], []
    N = 64
    for i in range(N + 1):
        a = 2 * math.pi * i / N
        for z in (0, 1):
            v.append((r * 0.9 * math.cos(a), r * 0.9 * math.sin(a), altura * 0.19 + z * corpo))
    for i in range(N):
        f.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
        uv += [(i / N, 0), ((i + 1) / N, 0), ((i + 1) / N, 1.6), (i / N, 1.6)]
    o = malha('faixas', v, f, m, pai=raiz)
    camada = o.data.uv_layers.new(name='uv')
    camada.data.foreach_set('uv', [c for par in uv for c in par])
    mp.inputs['Location'].default_value[1] = 0
    mp.inputs['Location'].keyframe_insert('default_value', index=1, frame=giro[0])
    mp.inputs['Location'].default_value[1] = -(giro[1] - giro[0]) / 40
    mp.inputs['Location'].keyframe_insert('default_value', index=1, frame=giro[1])
    for fc in m.node_tree.animation_data.action.fcurves:
        for k in fc.keyframe_points:
            k.interpolation = 'LINEAR'
    torno('vidro', [(r, altura * 0.185), (r, altura * 0.185 + corpo + altura * 0.01)], vidro('vidro-poste', aspereza=0.0), pai=raiz)
    for base, s in ((0, 1), (altura, -1)):
        torno('calota', [(0.0001, base), (r * 1.25, base), (r * 1.3, base + s * altura * 0.03), (r * 1.18, base + s * altura * 0.05), (r * 1.18, base + s * altura * 0.13), (r * 1.32, base + s * altura * 0.15), (r * 1.32, base + s * altura * 0.18), (r * 1.02, base + s * altura * 0.195), (0.0001, base + s * altura * 0.195)], cromo, pai=raiz)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r * 0.62, segments=48, ring_count=24)
    b = bpy.context.object; b.data.materials.append(cromo); b.parent = raiz; b.location.z = altura + r * 0.5
    b.data.polygons.foreach_set('use_smooth', [True] * len(b.data.polygons))
    return raiz


def navalha(pos=(0, 0, 0), aberta=118, giro=0.0, escala=1.0):
    """Navalha de barbeiro aberta sobre o balcão: lâmina de aço com o rebaixo, cabo de chifre e pino de latão."""
    raiz = vazio('navalha', pos)
    raiz.rotation_euler.z = giro
    raiz.scale = (escala,) * 3
    aco = liso('aco-navalha', '#D9DEE4', 0.12, 1.0)
    chifre = liso('chifre', '#1A0F0A', 0.22, verniz=1.0)
    latao = liso('latao', '#C99B45', 0.25, 1.0)
    # lâmina: seção em cunha extrudada (deitada, fio para fora)
    contorno = [(-0.012, 0.0), (0.062, 0.0), (0.066, 0.004), (0.066, 0.017), (0.060, 0.0215), (0.0, 0.0205), (-0.006, 0.012), (-0.03, 0.0095), (-0.036, 0.0045), (-0.03, 0.001)]
    esp = lambda y: 0.0032 * (1 - min(1, y / 0.021)) + 0.0003
    v = [(x, y, 0.003 + s * esp(y)) for s in (-1, 1) for x, y in contorno]
    k = len(contorno)
    f = [tuple(range(k))[::-1], tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]
    lam = malha('lamina-navalha', v, f, aco, suave=False, pai=raiz)
    b = lam.modifiers.new('c', 'BEVEL'); b.width, b.segments = 0.0003, 2
    # cabo: duas talas curvas
    cabo = vazio('cabo', (-0.03, 0.004, 0.003), pai=raiz)
    cabo.rotation_euler.z = math.radians(180 + (180 - aberta))
    for s in (-1, 1):
        cv = bpy.data.curves.new('tala', 'CURVE'); cv.dimensions = '3D'; cv.bevel_depth = 0.0052; cv.bevel_resolution = 6; cv.use_fill_caps = True
        sp = cv.splines.new('BEZIER'); sp.bezier_points.add(2)
        for bp, (x, y, r) in zip(sp.bezier_points, ((-0.006, 0, 0.7), (0.05, 0.006, 1.05), (0.108, -0.004, 0.75))):
            bp.co = (x, y, s * 0.0034); bp.radius = r
            bp.handle_left_type = bp.handle_right_type = 'AUTO'
        o = liga(bpy.data.objects.new('tala', cv)); o.parent = cabo; o.data.materials.append(chifre)
        o.scale.z = 0.42; o.location.z = s * 0.0016
    for x in (0.0, 0.052, 0.102):
        torno('pino', [(0.0001, -0.0062), (0.0019, -0.0062), (0.0019, 0.0062), (0.0001, 0.0062)], latao, 20, pai=cabo, pos=(x, 0, 0))
    return raiz


def pincel(pos=(0, 0, 0), escala=1.0, semente=4):
    """Pincel de barba em pé: cabo torneado e cerdas de verdade (curvas)."""
    raiz = vazio('pincel', pos)
    raiz.scale = (escala,) * 3
    cabo = liso('cabo-pincel', '#2A140A', 0.18, verniz=1.0)
    latao = liso('latao-pincel', '#C99B45', 0.22, 1.0)
    torno('cabo', [(0.0001, 0), (0.0155, 0), (0.0165, 0.002), (0.0162, 0.006), (0.0115, 0.016), (0.0105, 0.024), (0.0135, 0.036), (0.0155, 0.046), (0.0145, 0.052), (0.0001, 0.052)], cabo, pai=raiz)
    torno('anel', [(0.0146, 0.0505), (0.0152, 0.0515), (0.0152, 0.0585), (0.0144, 0.0595)], latao, pai=raiz)
    rnd = random.Random(semente)
    cv = bpy.data.curves.new('cerdas', 'CURVE'); cv.dimensions = '3D'; cv.bevel_depth = 0.00016; cv.bevel_resolution = 1; cv.resolution_u = 3
    for _ in range(1400):
        a, r = rnd.uniform(0, 2 * math.pi), 0.0135 * math.sqrt(rnd.random())
        x, y = r * math.cos(a), r * math.sin(a)
        h = 0.056 - 0.55 * r - rnd.uniform(0, 0.003)
        sp = cv.splines.new('POLY'); sp.points.add(3)
        for i, t in enumerate((0, 0.4, 0.75, 1)):
            abre = 1 + 0.62 * t ** 1.3
            sp.points[i].co = (x * abre + rnd.uniform(-1, 1) * 0.0005 * t, y * abre + rnd.uniform(-1, 1) * 0.0005 * t, 0.056 + h * t, 1)
            sp.points[i].radius = 1 - 0.55 * t
    m, n, l, p = _mat('cerdas')
    g = n.new('ShaderNodeTexCoord'); s = n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Generated'], s.inputs['Vector'])
    rampa = n.new('ShaderNodeValToRGB'); el = rampa.color_ramp.elements
    el[0].position, el[0].color = 0.0, lin('#E8D9BF'); el[1].position, el[1].color = 1.0, lin('#F3E9D6')
    for pos_, c in ((0.42, '#E2CFAE'), (0.6, '#3B2A1D'), (0.78, '#E9DCC2')):
        e = el.new(pos_); e.color = lin(c)
    l.new(s.outputs['Z'], rampa.inputs['Fac']); l.new(rampa.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.55
    o = liga(bpy.data.objects.new('cerdas', cv)); o.parent = raiz; o.data.materials.append(m)
    return raiz


def pente(pos=(0, 0, 0), giro=0.0, comp=0.17, dentes=44):
    raiz = vazio('pente', pos)
    raiz.rotation_euler.z = giro
    m = liso('pente', '#17120E', 0.28, verniz=0.6)
    caixa('costas', (comp, 0.011, 0.004), (0, 0.0125, 0.0025), m, 0.0012, pai=raiz)
    for i in range(dentes):
        x = -comp / 2 + 0.004 + i * (comp - 0.008) / (dentes - 1)
        larg = 0.0021 if i < dentes // 2 else 0.0014
        caixa('dente', (larg, 0.021, 0.0028), (x, -0.003, 0.0025), m, 0.0004, 1, pai=raiz)
    return raiz


def pote_pomada(pos=(0, 0, 0), raio=0.036, cor='#1E1712', tampa='#C99B45'):
    raiz = vazio('pomada', pos)
    corpo, metal = liso('lata', cor, 0.3, verniz=0.5), liso('tampa', tampa, 0.26, 1.0)
    torno('lata', [(0.0001, 0), (raio * 0.97, 0), (raio, 0.002), (raio, 0.018), (0.0001, 0.018)], corpo, 96, pai=raiz)
    torno('tampa', [(raio * 1.02, 0.013), (raio * 1.03, 0.0135), (raio * 1.03, 0.0265), (raio * 0.99, 0.029), (raio * 0.9, 0.0292), (raio * 0.88, 0.0284), (0.0001, 0.0284)], metal, 96, pai=raiz)
    return raiz


def balanca(pos=(0, 0, 0), visor=None, giro=0.0, inicio=1):
    """Balança de balcão: base, prato de inox e o visor com a imagem dada."""
    raiz = vazio('balanca', pos)
    raiz.rotation_euler.z = giro
    casco = liso('casco', '#ECEEF1', 0.38, verniz=0.2)
    inox = liso('inox', '#D5D9DE', 0.22, 1.0, Anisotropic=0.6)
    preto = liso('visor-moldura', '#0B0E14', 0.25, verniz=0.6)
    caixa('base', (0.33, 0.30, 0.055), (0, 0, 0.040), casco, 0.014, 5, pai=raiz)
    prato = caixa('prato', (0.31, 0.25, 0.008), (0, 0.02, 0.081), inox, 0.004, 4, pai=raiz)
    raiz['prato'] = prato.name
    caixa('suporte', (0.05, 0.05, 0.02), (0, 0.02, 0.072), inox, 0.004, pai=raiz)
    for x in (-0.13, 0.13):
        for y in (-0.11, 0.11):
            torno('pe', [(0.0001, 0), (0.016, 0), (0.018, 0.004), (0.014, 0.014), (0.0001, 0.014)], preto, 32, pai=raiz, pos=(x, y, 0))
    frente = vazio('frente', (0, -0.155, 0.043), pai=raiz)
    frente.rotation_euler.x = math.radians(-14)
    caixa('moldura', (0.20, 0.012, 0.056), (0, 0, 0), preto, 0.006, 4, pai=frente)
    if visor:
        o = malha('visor', [(-0.09, -0.0066, -0.022), (0.09, -0.0066, -0.022), (0.09, -0.0066, 0.022), (-0.09, -0.0066, 0.022)], [(0, 1, 2, 3)], tela('visor', visor, 1.6, inicio), suave=False, pai=frente)
        o.data.uv_layers.new(name='uv').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    return raiz


def celular(imagem, pos=(0, 0, 0), forca=1.0, larg=0.0745, alt=0.1540, esp=0.0082, corpo='#20242C', inicio=1):
    """Celular genérico deitado de costas em z=0 (a tela olha para +Z). Anime ou gire o vazio devolvido."""
    raiz = vazio('celular', pos)
    metal = liso('metal-celular', corpo, 0.28, 1.0)
    preto = liso('vidro-celular', '#030407', 0.04, verniz=1.0)

    def cartao(nome, w, h, e, r, z, mat, topo=False):
        v = []
        N = 12
        for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
            for i in range(N + 1):
                a = math.radians(a0 + 90 * i / N)
                v.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        n = len(v)
        if topo:
            o = malha(nome, [(x, y, z) for x, y in v], [tuple(range(n))], mat, suave=False, pai=raiz)
            o.data.uv_layers.new(name='uv').data.foreach_set('uv', [c for x, y in v for c in (x / w + 0.5, y / h + 0.5)])
            return o
        verts = [(x, y, z) for x, y in v] + [(x, y, z + e) for x, y in v]
        faces = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        o = malha(nome, verts, faces, mat, pai=raiz)
        b = o.modifiers.new('c', 'BEVEL'); b.width, b.segments, b.limit_method, b.harden_normals = 0.0016, 4, 'ANGLE', True
        return o

    cartao('corpo', larg, alt, esp, 0.0135, 0, metal)
    cartao('vidro', larg - 0.0026, alt - 0.0026, 0.0004, 0.0124, esp - 0.0001, preto)
    t = cartao('tela', larg - 0.0062, alt - 0.0062, 0, 0.0105, esp + 0.00042, tela('tela-celular', imagem, forca, inicio), topo=True)
    raiz['tela'] = t.name
    return raiz


def marca_solida(svg, larg=0.5, esp=0.05, mats=None, chanfro=0.006):
    """A marca oficial em volume: os traços do SVG extrudados, de pé, centrados na origem."""
    antes = set(bpy.data.objects)
    bpy.ops.preferences.addon_enable(module='io_curve_svg')
    bpy.ops.import_curve.svg(filepath=svg)
    novos = [o for o in bpy.data.objects if o not in antes and o.type == 'CURVE']
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in novos for c in o.bound_box]
    mn = Vector(min(p[i] for p in pts) for i in range(3))
    mx = Vector(max(p[i] for p in pts) for i in range(3))
    k = larg / (mx.x - mn.x)
    raiz = vazio('marca')
    dentro = vazio('marca-dentro', pai=raiz)
    dentro.scale = (k, k, k)
    dentro.rotation_euler.x = math.radians(90)
    c = (mn + mx) / 2
    dentro.location = (-c.x * k, 0, -c.y * k)
    for i, o in enumerate(novos):
        o.parent = dentro
        o.data.extrude = esp / 2 / k
        o.data.bevel_depth = chanfro / k
        o.data.bevel_resolution = 4
        o.data.offset = -chanfro / k * 0.6
        if mats:
            o.data.materials.clear()
            o.data.materials.append(mats[min(i, len(mats) - 1)])
    raiz['pecas'] = [o.name for o in novos]
    return raiz


def espalha(nome, fonte, itens, mat, pai=None):
    """Muitas cópias da mesma malha: itens = [(pos, rot, escala)]."""
    for pos, rot, esc in itens:
        o = liga(bpy.data.objects.new(nome, fonte))
        o.location, o.rotation_euler, o.scale = pos, rot, esc
        if pai:
            o.parent = pai


def _esfera(nome, raio, mat, seg=24, aneis=16):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=raio, segments=seg, ring_count=aneis)
    o = bpy.context.object
    me = o.data
    me.name = nome
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.append(mat)
    bpy.data.objects.remove(o)
    return me


def prato_feito(pos=(0, 0, 0), raio=0.128, giro=0.0, semente=11):
    """O PF: prato de louça, arroz, feijão, fritas, ovo e tomate. Tudo modelado aqui, menos o arroz (modelo CC BY)."""
    raiz = vazio('pf', pos)
    raiz.rotation_euler.z = giro
    k = raio / 0.128
    raiz.scale = (k, k, k)
    louca = liso('louca', '#F3F1EC', 0.16, verniz=0.7)
    torno('prato', [(0.0001, 0.004), (0.058, 0.004), (0.062, 0.0), (0.068, 0.0), (0.070, 0.004), (0.092, 0.011), (0.126, 0.021), (0.128, 0.0225), (0.1265, 0.0238), (0.094, 0.0155), (0.080, 0.0125), (0.0001, 0.0115)], louca, 128, pai=raiz)
    rnd = random.Random(semente)
    # arroz: só o montinho do modelo, sem a tigela
    a = importa('arroz', 0.165)
    for n in a['malhas']:
        o = bpy.data.objects[n]
        o.hide_render = not any(m.material and 'Rice' in m.material.name for m in o.material_slots)
    a.parent = raiz
    a.scale = (0.80, 0.86, 0.80)
    a.location = (-0.040, 0.030, -0.0375)
    # feijão: caldo escuro e os grãos empilhados
    caldo = liso('caldo', '#2A0F08', 0.08, verniz=1.0)
    grao = liso('feijao', '#5A2013', 0.16, verniz=1.0, Subsurface_Weight=0.15)
    cx, cy = 0.047, 0.038
    torno('caldo', [(0.0001, 0.0205), (0.030, 0.0200), (0.044, 0.0175), (0.049, 0.0135)], caldo, 64, pai=raiz, pos=(cx, cy, 0))
    fonte = _esfera('grao', 0.0042, grao, 16, 10)
    itens = []
    for i in range(300):
        r = 0.045 * math.sqrt(rnd.random())
        t = rnd.uniform(0, 2 * math.pi)
        h = 0.0190 + 0.0125 * (1 - (r / 0.047) ** 2) * (1.0 if i % 2 else rnd.uniform(0.35, 0.8))
        itens.append(((cx + r * math.cos(t), cy + r * math.sin(t), h), (rnd.uniform(-0.6, 0.6), rnd.uniform(-0.6, 0.6), rnd.uniform(0, 6.3)), (1.45 * rnd.uniform(0.9, 1.1), 0.95, 0.8)))
    espalha('grao', fonte, itens, grao, raiz)
    # fritas: palitos com as pontas mais tostadas
    m, n, l, p = _mat('frita')
    g = n.new('ShaderNodeTexCoord'); s = n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Generated'], s.inputs['Vector'])
    ramp = n.new('ShaderNodeValToRGB'); el = ramp.color_ramp.elements
    el[0].position, el[0].color = 0.0, lin('#B9701F'); el[1].position, el[1].color = 1.0, lin('#C27A24')
    for q, c in ((0.14, '#EDB548'), (0.86, '#F0BC52')):
        e = el.new(q); e.color = lin(c)
    l.new(s.outputs['X'], ramp.inputs['Fac']); l.new(ramp.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.42
    p.inputs['Subsurface Weight'].default_value = 0.1
    for i in range(30):
        c = rnd.uniform(0.045, 0.072)
        o = caixa('frita', (c, 0.0082, 0.0082), (0.020 + rnd.uniform(-0.034, 0.034), -0.052 + rnd.uniform(-0.024, 0.022), 0.021 + 0.0072 * (i // 9) + rnd.uniform(0, 0.003)), m, 0.0016, 3, pai=raiz)
        o.rotation_euler = (rnd.uniform(-0.2, 0.2), rnd.uniform(-0.16, 0.16), rnd.uniform(-0.9, 0.9) + (0.6 if i % 2 else -0.4))
    # ovo frito por cima do arroz
    clara = liso('clara', '#FBF7EC', 0.22, verniz=0.6, Subsurface_Weight=0.25)
    borda = [0.036 + 0.0028 * math.sin(2 * t + 0.6) + 0.0016 * math.sin(5 * t + 1) + 0.0008 * math.sin(11 * t) for t in (2 * math.pi * i / 72 for i in range(72))]
    v, f = [(0, 0, 0.0046)], []
    anel = [(0.45, 0.0044), (0.78, 0.0030), (0.93, 0.0026), (1.0, 0.0012), (0.985, -0.0006)]
    for esc, h in anel:
        v += [(b * esc * math.cos(2 * math.pi * i / 72), b * esc * math.sin(2 * math.pi * i / 72), h + (0.0005 * math.sin(i * 0.9) if 0.9 < esc < 0.99 else 0)) for i, b in enumerate(borda)]
    f += [(0, 1 + i, 1 + (i + 1) % 72) for i in range(72)]
    for a_ in range(len(anel) - 1):
        f += [(1 + a_ * 72 + i, 1 + (a_ + 1) * 72 + i, 1 + (a_ + 1) * 72 + (i + 1) % 72, 1 + a_ * 72 + (i + 1) % 72) for i in range(72)]
    ovo = vazio('ovo', (-0.043, 0.014, 0.0415), pai=raiz)
    ovo.rotation_euler = (math.radians(24), math.radians(-6), 0)
    malha('clara', v, f, clara, pai=ovo)
    gema = liso('gema', '#F59A12', 0.06, verniz=1.0, Subsurface_Weight=0.4)
    g_ = liga(bpy.data.objects.new('gema', _esfera('gema', 0.0135, gema, 48, 24)))
    g_.parent, g_.scale, g_.location = ovo, (1, 1, 0.62), (0.002, -0.001, 0.0055)
    # tomate em rodelas
    casca, polpa = liso('casca', '#C42314', 0.12, verniz=1.0), liso('polpa', '#E8513A', 0.18, verniz=0.8, Subsurface_Weight=0.3)
    malha_gomo = _esfera('gomo', 0.0052, liso('gomo', '#B81F12', 0.06, verniz=1.0), 20, 10)
    malha_semente = _esfera('semente', 0.0008, liso('semente', '#F2CF85', 0.3), 10, 6)
    for x, y, z, rx, ry in ((-0.076, -0.026, 0.030, 0.50, -0.32), (-0.060, -0.043, 0.031, 0.56, -0.2), (-0.041, -0.056, 0.031, 0.60, -0.05)):
        t = vazio('tomate', (x, y, z), pai=raiz)
        t.rotation_euler = (rx, ry, 0.3)
        torno('casca', [(0.0205, -0.002), (0.0215, 0.0), (0.0205, 0.002)], casca, 64, pai=t)
        torno('polpa', [(0.0001, 0.0019), (0.0205, 0.0021)], polpa, 64, pai=t)
        for i in range(5):
            a_, b = i * 1.2566, liga(bpy.data.objects.new('gomo', malha_gomo))
            b.parent, b.location, b.scale, b.rotation_euler.z = t, (0.0115 * math.cos(a_), 0.0115 * math.sin(a_), 0.0021), (1.05, 0.72, 0.13), a_
            for j in range(4):
                d = liga(bpy.data.objects.new('semente', malha_semente))
                d.parent, d.location = t, ((0.0105 + 0.0015 * (j % 2)) * math.cos(a_ + (j - 1.5) * 0.13), (0.0105 + 0.0015 * (j % 2)) * math.sin(a_ + (j - 1.5) * 0.13), 0.0026)
                d.scale = (1.4, 0.8, 0.5)
    return raiz


def nota(imagem, pos=(0, 0, 0), larg=0.08, prop=2.0, pai=None, onda=0.004, nome='nota'):
    """Papel de impressora térmica com uma imagem real do sistema. O papel nasce no plano XZ, com o pé em z=0."""
    m, n, l, p = _mat(nome)
    img = n.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(imagem, check_existing=True)
    l.new(img.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.62
    alt, N = larg * prop, 40
    v, f, uv = [], [], []
    for i in range(N + 1):
        t = i / N
        y = onda * math.sin(t * math.pi * 1.6)
        v += [(-larg / 2, y, t * alt), (larg / 2, y, t * alt)]
    for i in range(N):
        f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
        uv += [0, i / N, 1, i / N, 1, (i + 1) / N, 0, (i + 1) / N]
    o = malha(nome, v, f, m, pai=pai)
    o.data.uv_layers.new(name='uv').data.foreach_set('uv', uv)
    o.location = pos
    s = o.modifiers.new('papel', 'SOLIDIFY')
    s.thickness = 0.0001
    return o


def monitor(imagem, pos=(0, 0, 0), larg=0.42, prop=900 / 1440, giro=0.0, forca=1.0, inicio=1):
    """Monitor de balcão com a tela real do sistema."""
    raiz = vazio('monitor', pos)
    raiz.rotation_euler.z = giro
    preto, aco = liso('monitor-preto', '#0B0E14', 0.3, verniz=0.5), liso('monitor-aco', '#C7CCD3', 0.25, 1.0)
    alt = larg * prop
    base = 0.11
    caixa('casco', (larg + 0.016, 0.016, alt + 0.016), (0, 0, base + alt / 2), preto, 0.006, 4, pai=raiz)
    o = malha('tela-monitor', [(-larg / 2, -0.0084, base), (larg / 2, -0.0084, base), (larg / 2, -0.0084, base + alt), (-larg / 2, -0.0084, base + alt)], [(0, 1, 2, 3)], tela('tela-monitor', imagem, forca, inicio), suave=False, pai=raiz)
    o.data.uv_layers.new(name='uv').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    caixa('haste', (0.045, 0.012, 0.16), (0, 0.022, 0.085), aco, 0.004, pai=raiz)
    caixa('pe', (0.19, 0.14, 0.008), (0, 0.02, 0.004), aco, 0.003, 4, pai=raiz)
    return raiz


def letras(texto, pos, tam=0.2, mat=None, fundo=0.012, fonte='Bricolage-ExtraBold', alinha='LEFT', pai=None, chanfro=0.0012, entrelinha=0.86):
    """Letra em volume, de pé, virada para -Y (a câmera). tam = altura do corpo em metros."""
    cv = bpy.data.curves.new('letras', 'FONT')
    cv.body = texto
    cv.font = bpy.data.fonts.load(os.path.join(RECURSOS, 'fontes', f'{fonte}.ttf'), check_existing=True)
    cv.size, cv.extrude, cv.bevel_depth, cv.bevel_resolution = tam, fundo / 2, chanfro, 2
    cv.align_x, cv.space_line, cv.space_character = alinha, entrelinha, 0.97
    cv.materials.append(mat)
    o = liga(bpy.data.objects.new('letras', cv))
    o.rotation_euler.x = math.radians(90)
    o.location = pos
    if pai:
        o.parent = pai
    return o


def prateleiras(y, larg=1.9, niveis=(1.25, 1.62, 1.99), semente=2, cores=('#F3EADB', '#C9742B', '#0A5CFC', '#1E1712', '#E9B7A8', '#2E8C86', '#E8A33B')):
    """O fundo da loja: prateleiras com frascos e potes. Fica desfocado; existe para a loja ter vida."""
    rnd = random.Random(semente)
    madeira = textura('prateleira', 'black_walnut_veneer_01', 0.8)
    mats = [liso(f'frasco{i}', c, 0.25, verniz=0.6) for i, c in enumerate(cores)]
    formas = [
        [(0.0001, 0), (0.030, 0), (0.032, 0.004), (0.032, 0.095), (0.014, 0.112), (0.014, 0.135), (0.018, 0.136), (0.018, 0.165), (0.0001, 0.165)],
        [(0.0001, 0), (0.045, 0), (0.046, 0.05), (0.048, 0.052), (0.048, 0.075), (0.0001, 0.076)],
        [(0.0001, 0), (0.026, 0), (0.027, 0.13), (0.012, 0.15), (0.010, 0.20), (0.013, 0.215), (0.0001, 0.216)],
    ]
    for z in niveis:
        caixa('tabua', (larg, 0.20, 0.026), (0, y, z), madeira, 0.003)
        x = -larg / 2 + 0.08
        while x < larg / 2 - 0.06:
            torno('frasco', rnd.choice(formas), rnd.choice(mats), 32, pos=(x, y + rnd.uniform(-0.03, 0.03), z + 0.013))
            x += rnd.uniform(0.075, 0.13)
