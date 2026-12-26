"""Objetos soltos de cada ramo, com fundo transparente e a sombra no balcão: entram nos carrosséis, nos Stories e nos letreiros.

blender -b --factory-startup -noaudio -P estudio/3d/objetos.py -- todos --saida pasta
A luz é a mesma das portas (sol baixo, da esquerda e da frente), então o objeto assenta em qualquer peça da marca.
Sai um PNG por objeto e uma linha "OBJETO nome pe=..." com a altura (0 a 1) em que ele toca o balcão.
"""
import argparse
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector
import kit as K
import fachadas as F

ROTULOS = os.path.join(K.RECURSOS, 'rotulos')  # estudio/3d/rotulos.py
NOTA = os.path.join(K.RECURSOS, '..', 'motion-graphics', 'public', 'vendas', 'restaurante', 'balanca-nota.jpg').replace(os.sep, '/')
PI = math.pi


def girado(raiz, giro=0.0, pos=(0, 0, 0)):
    raiz.location, raiz.rotation_euler.z = pos, giro
    return raiz


def colado(imagem, larg, alt, centro, normal, cima, alfa=False):
    """Uma imagem impressa em cima de uma superfície: `centro` e `normal` vêm de quem achou a superfície."""
    m, n, l, p = K._mat('rotulo')
    img = n.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(os.path.join(ROTULOS, imagem))
    l.new(img.outputs['Color'], p.inputs['Base Color'])
    if alfa:
        l.new(img.outputs['Alpha'], p.inputs['Alpha'])
    p.inputs['Roughness'].default_value = 0.8
    u = (cima - normal * cima.dot(normal)).normalized()
    d = u.cross(normal).normalized()
    c = centro + normal * 0.0012
    o = K.malha('rotulo', [tuple(c + d * (x * larg / 2) + u * (y * alt / 2)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], m, suave=False)
    o.data.uv_layers.new(name='uv').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])


def bate(de, para):
    """Onde uma reta acerta o objeto: (ponto, normal virada para quem olha)."""
    bpy.context.view_layer.update()
    achou, ponto, normal, *_ = bpy.context.scene.ray_cast(bpy.context.evaluated_depsgraph_get(), de, para)
    assert achou, 'a reta não achou a superfície'
    return ponto, (normal if normal.dot(para) < 0 else -normal).normalized()


def balanca():
    K.balanca((0, 0, 0), os.path.join(ROTULOS, 'visor.png'), 0.16)
    K.prato_feito((0.003, 0.02, 0.0852), 0.150, 0.4)


def lousa():
    giro = 0.35
    F.poly('standing_chalkboard_01', 1.10, (0, 0, 0), giro)
    r = Matrix.Rotation(giro, 3, 'Z')
    ponto, normal = bate(r @ Vector((0, -3, 0.66)), r @ Vector((0, 1, 0)))
    colado('lousa.png', 0.46, 0.388, ponto, normal, Vector((0, 0, 1)), alfa=True)


def prancheta():
    giro = 0.35
    F.poly('clipboard', 0.33, (0, 0, 0), giro)
    r = Matrix.Rotation(giro, 3, 'Z')
    ponto, normal = bate(r @ Vector((0, -0.028, 1)), Vector((0, 0, -1)))
    colado('ficha.png', 0.196, 0.266, ponto, normal, r @ Vector((0, 1, 0)))


def repintado(modelo, alto, giro, rotulo):
    """Modelo da Poly Haven com a cor trocada por uma nossa: sem marca de fábrica, sem inglês."""
    F.poly(modelo, alto, (0, 0, 0), giro)
    nossa = bpy.data.images.load(os.path.join(ROTULOS, rotulo))
    for m in bpy.data.materials:
        for no in (m.node_tree.nodes if m.node_tree else []):
            if no.type == 'TEX_IMAGE' and no.image and 'diff' in no.image.name:
                no.image = nossa


def despertador():
    F.poly('alarm_clock_01', 0.20, (0, 0, 0), 0.25)
    p = next(m for m in bpy.data.materials if 'Glass' in m.name).node_tree.nodes['Principled BSDF']
    for l in list(p.inputs['Alpha'].links):
        p.id_data.links.remove(l)
    p.inputs['Alpha'].default_value = 0.05  # o vidro chega preto e opaco


def campainha():
    """Campainha de recepção."""
    cromo, preto = K.liso('cromo', '#E4E8EC', 0.09, 1.0), K.liso('preto', '#12161F', 0.35, verniz=0.4)
    K.torno('base', [(0.0001, 0), (0.043, 0), (0.0445, 0.0015), (0.0445, 0.0075), (0.042, 0.0095), (0.0001, 0.0095)], preto, 96)
    sino = [(0.0385 * math.cos(a), 0.0125 + 0.0275 * math.sin(a)) for a in (PI / 2 * i / 24 for i in range(25))]
    K.torno('sino', [(0.0372, 0.0112), (0.0402, 0.0108), (0.0402, 0.0128), *sino[:-1], (0.0001, 0.040)], cromo, 128)
    K.torno('pino', [(0.0001, 0.039), (0.0032, 0.039), (0.0032, 0.0465), (0.0072, 0.047), (0.0078, 0.0485), (0.0066, 0.0505), (0.0001, 0.0512)], cromo, 64)


def nota():
    raiz = K.vazio('nota-pe')
    K.nota(NOTA, (0, 0, 0), 0.115, 864 / 660, raiz, 0.010)
    raiz.rotation_euler = (math.radians(-13), 0, 0.22)


def maquininha():
    raiz = K.vazio('maquininha')
    raiz.rotation_euler = (math.radians(66), 0, 0.30)
    raiz.location.z = 0.012
    K.caixa('corpo', (0.084, 0.190, 0.034), (0, 0.095, 0.017), K.liso('corpo', '#1B2130', 0.38, verniz=0.25), 0.010, 5, pai=raiz)
    K.caixa('visor', (0.066, 0.052, 0.003), (0, 0.150, 0.0345), K.emissor('visor', '#CFE0FF', 1.5), 0.002, pai=raiz)
    claro = K.liso('tecla', '#EDEFF4', 0.5)
    for i in range(3):
        for j in range(4):
            K.caixa('tecla', (0.0175, 0.0125, 0.005), ((i - 1) * 0.0225, 0.106 - j * 0.0175, 0.0352), claro, 0.0025, pai=raiz)
    for i, cor in enumerate(('#D9372B', '#E8B92E', '#1E9E5A')):
        K.caixa('tecla', (0.0175, 0.0125, 0.005), ((i - 1) * 0.0225, 0.034, 0.0352), K.liso(cor, cor, 0.45), 0.0025, pai=raiz)
    K.caixa('papel', (0.056, 0.060, 0.0006), (0, 0.214, 0.020), K.liso('papel', '#FBFAF6', 0.8), pai=raiz)


def cadeado():
    raiz = K.vazio('cadeado')
    raiz.rotation_euler.z = 0.34
    latao, aco = K.liso('latao', '#C99B45', 0.26, 1.0), K.liso('aco', '#D7DBE0', 0.16, 1.0)
    K.caixa('corpo', (0.074, 0.030, 0.062), (0, 0, 0.031), latao, 0.006, 5, pai=raiz)
    n, m, r, t = 40, 14, 0.0235, 0.0052
    eixo = [Vector((-r, 0, 0.052))] + [Vector((-r * math.cos(PI * i / n), 0, 0.078 + r * 1.05 * math.sin(PI * i / n))) for i in range(n + 1)] + [Vector((r, 0, 0.052))]
    v, f = [], []
    for i, p in enumerate(eixo):
        d = (eixo[min(i + 1, len(eixo) - 1)] - eixo[max(i - 1, 0)]).normalized()
        lado = Vector((0, 1, 0))
        cima = d.cross(lado)
        for k in range(m):
            a = 2 * PI * k / m
            v.append(tuple(p + lado * (t * math.cos(a)) + cima * (t * math.sin(a))))
    for i in range(len(eixo) - 1):
        for k in range(m):
            f.append((i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k))
    K.malha('arco', v, f, aco, pai=raiz)
    K.torno('miolo', [(0.0001, 0), (0.0088, 0), (0.0088, 0.0014), (0.0001, 0.0014)], aco, 40, pai=raiz, pos=(0, 0, 0)).location = (0, 0, 0)
    bpy.data.objects['miolo'].rotation_euler.x = PI / 2
    bpy.data.objects['miolo'].location = (0, -0.0148, 0.024)
    K.caixa('fenda', (0.0018, 0.002, 0.009), (0, -0.0163, 0.024), K.liso('fenda', '#1B1E24', 0.6), pai=raiz)


def barbearia():
    K.poste_barbeiro((0.0, 0.05, 0), 0.30, (0, 120))
    K.pincel((-0.115, 0.0, 0), 1.35)
    K.pote_pomada((0.115, 0.01, 0), 0.036)
    K.navalha((-0.02, -0.115, 0.001), 150, 0.16, 1.0)


def oleo():
    girado(K.importa('serum', 0.20), 0.3, (0.0, 0, 0))
    girado(K.importa('frasco', 0.13), -0.4, (0.13, -0.03, 0))


def sacola():
    """Sacola de papel do delivery, com a comanda grampeada: a frente sobe reta até a boca e as laterais dobram para dentro."""
    giro = 0.42
    raiz = K.vazio('sacola')
    raiz.rotation_euler.z = giro
    m, n, l, p = K._mat('kraft')
    p.inputs['Base Color'].default_value = K.lin('#B07A3E')
    p.inputs['Roughness'].default_value = 0.82
    grao = n.new('ShaderNodeTexNoise')
    grao.inputs['Scale'].default_value, grao.inputs['Detail'].default_value = 26, 8
    b = n.new('ShaderNodeBump')
    b.inputs['Strength'].default_value, b.inputs['Distance'].default_value = 0.22, 0.004
    l.new(grao.outputs['Fac'], b.inputs['Height']); l.new(b.outputs['Normal'], p.inputs['Normal'])
    W, D, A, N = 0.105, 0.062, 0.265, 26
    voltas = []
    for i in range(N + 1):
        t = i / N
        z = A * t
        d, sanfona = D * (1 - 0.90 * t), 0.052 * t ** 1.4
        amassa = 0.0006 * math.sin(t * 23) + 0.0004 * math.sin(t * 41 + 1)
        voltas.append([(-W, -d + amassa, z), (-W * 0.4, -d - 0.002 - amassa, z), (W * 0.4, -d - 0.002 + amassa, z), (W, -d - amassa, z), (W - sanfona, 0, z), (W, d, z), (0, d + amassa, z), (-W, d, z), (-W + sanfona, 0, z)])
    v = [q for volta in voltas for q in volta]
    k = 9
    f = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(N) for j in range(k)] + [tuple(range(k))[::-1]]
    K.malha('sacola', v, f, m, suave=False, pai=raiz)
    aba = K.caixa('aba', (2 * W + 0.002, 0.007, 0.042), (0, -0.010, A - 0.017), m, 0.0022, 3, pai=raiz)
    aba.rotation_euler.x = math.radians(-7)
    r = Matrix.Rotation(giro, 3, 'Z')
    ponto, normal = bate(r @ Vector((0.012, -1, 0.118)), r @ Vector((0, 1, 0)))
    colado('comanda.png', 0.104, 0.141, ponto + normal * 0.002, normal, Vector((0.10, 0, 1)))


def chave():
    raiz = K.vazio('chave')
    raiz.rotation_euler.z = 0.62
    latao = K.liso('latao', '#C99B45', 0.24, 1.0)
    voltas = [2 * PI * i / 20 for i in range(21)]
    K.torno('argola', [(0.0265 + 0.0072 * math.cos(a), 0.0036 + 0.0036 * math.sin(a)) for a in voltas], latao, 96, pai=raiz)
    K.torno('colar', [(0.0001, 0.0002), (0.0078, 0.0002), (0.0090, 0.0036), (0.0078, 0.0070), (0.0001, 0.0070)], latao, 48, pai=raiz, pos=(0.0385, 0, 0))
    K.caixa('haste', (0.082, 0.0072, 0.0054), (0.078, 0, 0.0036), latao, 0.0022, 4, pai=raiz)
    for x, alto in ((0.094, 0.017), (0.105, 0.012), (0.115, 0.019)):
        K.caixa('dente', (0.0062, alto, 0.0044), (x, 0.002 + alto / 2, 0.0036), latao, 0.0009, pai=raiz)


OBJETOS = {
    'balanca': balanca,
    'prato': lambda: K.prato_feito((0, 0, 0), 0.150, 0.35),
    'nota': nota,
    'maquininha': maquininha,
    'cadeado': cadeado,
    'registradora': lambda: F.poly('CashRegister_01', 0.42, (0, 0, 0), 0.35),
    'calculadora': lambda: F.calculadora((0, 0, 0.02), PI + 0.25, 1.4),
    'caderno': lambda: F.poly('binder_notebook', 0.32, (0, 0, 0), 0.4),
    'prancheta': prancheta,
    'relogio': lambda: repintado('wall_clock', 0.30, 0.0, 'relogio.png'),
    'despertador': despertador,
    'campainha': campainha,
    'papelao': lambda: F.poly('cardboard_box_01', 0.42, (0, 0, 0), 0.5),
    'espera': lambda: F.poly('dining_chair_02', 0.97, (0, 0, 0), 0.6),
    'piso': lambda: repintado('WetFloorSign_01', 0.62, 0.4, 'piso.png'),
    'caixote': lambda: F.poly('wooden_crate_01', 0.42, (0, 0, 0), 0.5),
    'vinho': lambda: F.poly('wine_bottles_01', 0.34, (0, 0, 0), 0.2),
    'lousa': lousa,
    'planta': lambda: F.poly('potted_plant_04', 0.42, (0, 0, 0), 0.6),
    'toalha': lambda: girado(K.importa('toalha', 0.34), 0.3),
    'velas': lambda: girado(K.importa('velas', 0.30), 0.2),
    'pedras': lambda: F.pedras((0, 0, 0)),
    'frascos': oleo,
    'barbearia': barbearia,
    'cadeira': lambda: F.poly('BarberShopChair_01', 1.35, (0, 0, 0), PI - 0.55),
    'chave': chave,
    'sacola': sacola,
}


def luzes(k):
    """As luzes das portas, na escala do objeto."""
    K.rua('photo_studio_01', 30, 0.62)
    K.sol((0.46, 1.0, -0.62), 3.8, '#FFE9CF', 1.6)
    K.painel((-1.5 * k, -2.4 * k, 2.3 * k), (0, 0, 0.1 * k), (1.2 * k, 2.0 * k), 30 * k * k, '#FFF3E2', 'frente')


def principal():
    p = argparse.ArgumentParser()
    p.add_argument('nomes')
    p.add_argument('--saida', required=True)
    p.add_argument('--amostras', type=int, default=110)
    p.add_argument('--lado', type=int, default=1300)
    a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])
    os.makedirs(a.saida, exist_ok=True)
    for nome in (list(OBJETOS) if a.nomes == 'todos' else a.nomes.split(',')):
        K.limpar()
        OBJETOS[nome]()
        bpy.context.view_layer.update()
        pts = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == 'MESH' and not o.hide_render for c in o.bound_box]
        mn, mx = (Vector(f(q[i] for q in pts) for i in range(3)) for f in (min, max))
        centro, raio = (mn + mx) / 2, (mx - mn).length / 2
        chao = K.malha('chao', [(-6, -6, mn.z), (6, -6, mn.z), (6, 6, mn.z), (-6, 6, mn.z)], [(0, 1, 2, 3)], K.liso('chao', '#FFFFFF', 0.9), suave=False)
        chao.is_shadow_catcher = True
        luzes(max(0.35, raio / 0.35))
        cam, alvo = K.camera(85, 8, None)
        alvo.location = centro
        subida = math.radians(15)
        dist = raio * 1.12 / math.sin(math.atan(18 / 85))
        cam.location = centro + Vector((0, -dist * math.cos(subida), dist * math.sin(subida)))
        K.configurar('', 1, 1, a.amostras, 100, a.lado, a.lado, borrao=False, transparente=True)
        s = bpy.context.scene
        s.render.use_overwrite = True
        s.render.filepath = os.path.abspath(os.path.join(a.saida, f'{nome}.png'))
        bpy.context.view_layer.update()
        pe = max(1 - world_to_camera_view(s, cam, Vector((x, y, mn.z))).y for x in (mn.x, mx.x) for y in (mn.y, mx.y))
        bpy.ops.render.render(write_still=True)
        print(f'OBJETO {nome} pe={pe:.4f} altura={mx.z - mn.z:.3f} largura={mx.x - mn.x:.3f}', flush=True)


principal()
