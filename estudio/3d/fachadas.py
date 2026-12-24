# Fachadas: a loja de cada ramo vista da rua, de frente. Servem ao site e às peças do Instagram.
# A câmera fica de frente e só desloca a lente (shift), então nada entorta: a placa, a porta e a tela são retângulos na
# imagem, e o site escreve o nome do visitante em HTML por cima deles. O script imprime esses retângulos em %.
#
# blender -b --factory-startup -noaudio -P estudio/3d/fachadas.py -- <ramo[,ramo]|todos> --saida <pasta>
#   [--fechada]            só o vão, com a porta abaixada (a camada que sobe no site)
#   [--noite]              luminárias acesas, calçada molhada
#   [--retrato]            versão em pé, para o celular (a tela ocupa o fundo todo e nada fica na frente da porta)
#   [--quadro 2000x1125]   tamanho; [--centro 0.71] onde a porta cai na largura; [--faixa 6.88] metros de fachada na largura
import argparse
import json
import math
import os
import random
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit as K  # noqa: E402

L, A = 3.2, 2.5          # vão
FRENTE = 0.22            # plano da parede (a porta corre em y=0)
FUNDO = -1.0             # parede de dentro
TELA = (-0.47, 1.52, 1.21, 2.42)    # x0, x1, z0, z1
TELA_RETRATO = (-1.5, 1.5, 1.21, 2.44)
TOPO = 1.19              # nada no balcão passa daqui na frente da tela: ela é HTML, por cima da imagem
PLACA = (-1.6, 1.6, 2.63, 3.09)
GANHO = (2.05, 2.28, 2.39)   # a textura do reboco é cinza e puxa para o quente: compensa para a tinta sair na cor pedida
MARCA = os.path.join(K.RECURSOS, 'marca')

# porta = cor do ramo (site-src/ramos.py); parede = tom fundo que segura letra branca; barra = rodapé pintado.
RAMOS = {
    'clinicas': dict(porta='#4A9BE0', parede='#17497A', barra='#103458', placa='#F3EEE4', dentro='#CFE2F3', frente='ripado', madeira='bamboo_veneer', luz='#FFF0DC'),
    'restaurantes': dict(porta='#E8A33B', parede='#6E2718', barra='#4C190F', placa='#F6E9CF', dentro='#E9C98F', frente='azulejo', madeira='black_walnut_veneer_01', luz='#FFDDA8'),
    'spas': dict(porta='#9B8AE0', parede='#3F3476', barra='#2B2354', placa='#F1ECF7', dentro='#D9D0EE', frente='ripado', madeira='bamboo_veneer', luz='#FFE3C4'),
    'barbearias': dict(porta='#23795A', parede='#83431F', barra='#5B2D13', placa='#F3E6CC', dentro='#2F5B49', frente='azulejo', madeira='black_walnut_veneer_01', luz='#FFDDB0'),
    'contabilidade': dict(porta='#2E8C86', parede='#123F4A', barra='#0C2C34', placa='#EDEFE6', dentro='#C9DDD9', frente='painel', madeira='bamboo_veneer', luz='#FFF0DC'),
    'advocacia': dict(porta='#C95C75', parede='#4E1A2B', barra='#36111D', placa='#F2E8DC', dentro='#D9BFB9', frente='painel', madeira='black_walnut_veneer_01', luz='#FFE3C0'),
    'personal': dict(porta='#8DB83A', parede='#213A33', barra='#152722', placa='#EFF2E4', dentro='#C6CFC0', frente='chapa', madeira='black_walnut_veneer_01', luz='#FFF3E0'),
    'imobiliarias': dict(porta='#C9A646', parede='#27365A', barra='#1A2540', placa='#F4EEDD', dentro='#E4DCC4', frente='painel', madeira='bamboo_veneer', luz='#FFEBD0'),
    'oficinas': dict(porta='#E4573F', parede='#2A3442', barra='#1A212C', placa='#F0ECE4', dentro='#B9BEC6', frente='chapa', madeira='black_walnut_veneer_01', luz='#FFF3E4'),
    'veterinarias': dict(porta='#2BA8B8', parede='#0F4C59', barra='#0A353E', placa='#F1F0E4', dentro='#CBE6E6', frente='azulejo', madeira='bamboo_veneer', luz='#FFF0DC'),
    'mercadinhos': dict(porta='#E3C02E', parede='#1D5A38', barra='#134027', placa='#FBF3D6', dentro='#E9DDAE', frente='azulejo', madeira='bamboo_veneer', luz='#FFEFC8'),
    'mazzi': dict(porta='#0A5CFC', parede='#0C1D49', barra='#081433', placa='#EEF2F8', dentro='#B9CCF2', frente='painel', madeira='black_walnut_veneer_01', luz='#FFE9D2'),
}


def poly(nome, tamanho=None, pos=(0, 0, 0), giro=0.0, so=None, tom=None, inclina=0.0):
    """Objeto do Poly Haven (CC0), apoiado em z=0 da posição, maior lado = tamanho. so = nomes das peças que ficam."""
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(K.RECURSOS, 'poly', nome, f'{nome}.gltf'))
    novos = [o for o in bpy.data.objects if o not in antes]
    if so:
        for o in [o for o in novos if not any(s in o.name for s in so)]:
            novos.remove(o)
            bpy.data.objects.remove(o)
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in novos if o.type == 'MESH' for c in o.bound_box]
    mn = Vector(min(p[i] for p in pts) for i in range(3))
    mx = Vector(max(p[i] for p in pts) for i in range(3))
    k = (tamanho / max(mx - mn)) if tamanho else 1
    c = (mn + mx) / 2
    raiz = K.vazio(nome, pos)
    dentro = K.vazio(f'{nome}-dentro', pai=raiz)
    dentro.scale = (k, k, k)
    dentro.location = (-c.x * k, -c.y * k, -mn.z * k)
    for o in novos:
        if o.parent is None:
            o.parent = dentro
    raiz.rotation_euler = (inclina, 0, giro)
    raiz['malhas'] = [o.name for o in novos if o.type == 'MESH']
    if tom:
        for o in novos:
            for s in getattr(o, 'material_slots', []):
                tinge(s.material, tom)
    return raiz


def tinge(mat, cor):
    """Multiplica a textura de cor por uma tinta (para variar capas, caixas, almofadas do mesmo modelo)."""
    if not mat or not mat.node_tree:
        return
    n, l = mat.node_tree.nodes, mat.node_tree.links
    p = next((x for x in n if x.type == 'BSDF_PRINCIPLED'), None)
    if not p or not p.inputs['Base Color'].links:
        return
    de = p.inputs['Base Color'].links[0].from_socket
    mx = n.new('ShaderNodeMix')
    mx.data_type, mx.blend_type = 'RGBA', 'MULTIPLY'
    mx.inputs['Factor'].default_value = 1
    mx.inputs['B'].default_value = K.lin(cor)
    l.new(de, mx.inputs['A'])
    l.new(mx.outputs['Result'], p.inputs['Base Color'])


def muitas_caixas(nome, itens, mat, chanfro=0.0):
    """Uma malha só com várias caixas: itens = [(tam, pos)]."""
    v, f = [], []
    for (a, b, c), (x, y, z) in itens:
        i = len(v)
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    v.append((x + sx * a / 2, y + sy * b / 2, z + sz * c / 2))
        f += [(i, i + 1, i + 3, i + 2), (i + 4, i + 6, i + 7, i + 5), (i, i + 4, i + 5, i + 1), (i + 2, i + 3, i + 7, i + 6), (i, i + 2, i + 6, i + 4), (i + 1, i + 5, i + 7, i + 3)]
    o = K.malha(nome, v, f, mat, suave=False)
    if chanfro:
        b = o.modifiers.new('chanfro', 'BEVEL')
        b.width, b.segments = chanfro, 2
    return o


def fachada(r):
    """Parede inteira com o vão recortado, rodapé pintado, moldura de aço e placa vazia."""
    par = K.textura('parede-rua', 'painted_plaster_wall', 2.6, tom=r['parede'], aspereza=0.7, ganho=GANHO)
    X, Z, t = 9.0, 9.0, 0.30
    m = L / 2
    v = [(-X, 0, 0), (-m, 0, 0), (-m, 0, Z), (-X, 0, Z), (m, 0, 0), (X, 0, 0), (X, 0, Z), (m, 0, Z), (-m, 0, A), (m, 0, A),
         (-m, -t, 0), (-m, -t, A), (m, -t, 0), (m, -t, A)]
    f = [(1, 0, 3, 2), (5, 4, 7, 6), (9, 8, 2, 7), (1, 8, 11, 10), (4, 12, 13, 9), (8, 9, 13, 11)]
    o = K.malha('fachada', v, f, par, suave=False)
    o.location.y = FRENTE
    barra = K.textura('barrado', 'painted_plaster_wall', 1.9, tom=r['barra'], aspereza=0.55, ganho=GANHO)
    for s in (-1, 1):
        K.caixa('barrado', (X - m - 0.06, 0.02, 0.86), (s * (m + 0.06 + (X - m - 0.06) / 2), FRENTE + 0.004, 0.43), barra, 0.004)
    aco = K.liso('perfil', r['porta'], 0.45)
    trilho = K.liso('trilho', '#23272E', 0.4, 0.9)
    for s in (-1, 1):
        K.caixa('perfil', (0.06, 0.34, A + 0.06), (s * (m + 0.01), FRENTE - 0.14, (A + 0.06) / 2), aco, 0.005)
        K.caixa('trilho', (0.05, 0.08, A), (s * (m - 0.04), 0, A / 2), trilho, 0.006)
    K.caixa('perfil', (L + 0.08, 0.34, 0.06), (0, FRENTE - 0.14, A + 0.03), aco, 0.005)
    # placa: chapa pintada, vazia (o nome entra em HTML)
    x0, x1, z0, z1 = PLACA
    K.caixa('placa', (x1 - x0, 0.06, z1 - z0), ((x0 + x1) / 2, FRENTE + 0.045, (z0 + z1) / 2), K.liso('placa', r['placa'], 0.5), 0.012, 4)


def rua(r, noite):
    rnd = random.Random(8)
    conc = K.textura('calcada', 'concrete_floor_worn_001', 1.7, tom='#E9E2D6' if not noite else '#7E879A', aspereza=None if not noite else 0.18, verniz=1.0 if noite else 0.0, ganho=1.0 if noite else 2.6)
    placas = []
    for i in range(-22, 22):
        for j in range(6):
            placas.append(((0.394, 0.394, 0.06), (i * 0.4 + 0.2, FRENTE + 0.2 + j * 0.4, -0.03 + rnd.uniform(-0.0018, 0.0018))))
    muitas_caixas('ladrilho', placas, conc, 0.004)
    K.caixa('contrapiso', (18, 2.6, 0.05), (0, FRENTE + 1.2, -0.075), K.liso('rejunte', '#7C766A' if not noite else '#262B36', 0.9))
    K.caixa('guia', (18, 0.14, 0.24), (0, FRENTE + 2.49, -0.12), K.textura('guia', 'concrete_floor_worn_001', 1.2, tom='#D8D2C6' if not noite else '#6E778A', ganho=1.0 if noite else 2.6), 0.02)
    K.caixa('asfalto', (18, 7, 0.05), (0, FRENTE + 6.06, -0.175), K.textura('asfalto', 'concrete_floor_worn_001', 0.8, tom='#4A4C52' if not noite else '#2A2F3B', aspereza=0.85 if not noite else 0.12, verniz=0.0 if not noite else 1.0))


def frente_balcao(r, x0, x1, y, alt):
    larg, cx = x1 - x0, (x0 + x1) / 2
    est = r['frente']
    if est == 'ripado':
        mad = K.textura('ripa', r['madeira'], 0.9, verniz=0.25)
        fundo = K.liso('fundo-ripa', r['barra'], 0.7)
        K.caixa('corpo', (larg, 0.40, alt), (cx, y - 0.22, alt / 2), fundo)
        n = int(larg / 0.055)
        muitas_caixas('ripas', [((0.034, 0.024, alt - 0.02), (x0 + 0.03 + i * (larg - 0.06) / (n - 1), y, alt / 2)) for i in range(n)], mad, 0.003)
    elif est == 'azulejo':
        esm = K.liso('azulejo', r['placa'], 0.12, verniz=0.8)
        rej = K.liso('rejunte-az', '#8C8272', 0.9)
        K.caixa('corpo', (larg, 0.40, alt), (cx, y - 0.212, alt / 2), rej)
        itens, h, w = [], 0.092, 0.192
        for j in range(int(alt / 0.1)):
            desl = 0.1 if j % 2 else 0.0
            i = -1
            while True:
                a, b = x0 + desl + i * 0.2 + 0.004, x0 + desl + i * 0.2 + 0.004 + w
                i += 1
                a, b = max(a, x0 + 0.004), min(b, x1 - 0.004)
                if a >= x1 - 0.01:
                    break
                if b - a > 0.02:
                    itens.append(((b - a, 0.014, h), ((a + b) / 2, y - 0.008, 0.05 + j * 0.1)))
        muitas_caixas('azulejos', itens, esm, 0.004)
    elif est == 'chapa':
        aco = K.liso('chapa', '#8E97A3', 0.32, 0.95)
        K.caixa('corpo', (larg, 0.36, alt), (cx, y - 0.24, alt / 2), K.liso('fundo-chapa', '#1B1E24', 0.6))
        n, v, f = 220, [], []
        for i in range(n + 1):
            x = x0 + larg * i / n
            yy = y - 0.02 + 0.016 * math.sin(2 * math.pi * (x - x0) / 0.076)
            v += [(x, yy, 0.02), (x, yy, alt)]
        f = [(2 * i + 2, 2 * i, 2 * i + 1, 2 * i + 3) for i in range(n)]
        K.malha('ondulada', v, f, aco)
        K.caixa('faixa', (larg, 0.03, 0.07), (cx, y + 0.005, alt - 0.06), K.liso('faixa', r['porta'], 0.4), 0.004)
    else:
        mad = K.textura('painel', r['madeira'], 1.1, verniz=0.35)
        K.caixa('corpo', (larg, 0.40, alt), (cx, y - 0.22, alt / 2), mad)
        n = 5
        w = larg / n
        muitas_caixas('almofadas', [((w - 0.07, 0.022, alt - 0.16), (x0 + w * (i + 0.5), y, alt / 2)) for i in range(n)], mad, 0.006)


def plano_da_tela(retrato):
    return FUNDO + (0.35 if retrato else 0.0865)   # em pé, a tela passa na frente da estante


def interior(r, imagem=None, retrato=False):
    dentro = K.textura('dentro', 'painted_plaster_wall', 1.8, tom=r['dentro'], aspereza=0.75, ganho=GANHO)
    piso = K.textura('piso', 'concrete_floor_worn_001', 1.6, verniz=0.6)
    K.caixa('piso', (L + 1, 1.6, 0.06), (0, FUNDO + 0.6, -0.02), piso)
    K.caixa('fundo', (L + 1, 0.1, A + 1), (0, FUNDO - 0.05, A / 2 + 0.3), dentro)
    K.caixa('teto', (L + 1, 1.3, 0.1), (0, FUNDO / 2 - 0.05, A + 0.35), dentro)
    for s in (-1, 1):
        K.caixa('lado', (0.1, 1.3, A + 1), (s * (L / 2 + 0.08), FUNDO / 2 - 0.05, A / 2 + 0.3), dentro)
    # balcão
    alt = 1.0
    frente_balcao(r, -1.52, 1.52, -0.30, alt - 0.045)
    K.caixa('tampo', (3.12, 0.56, 0.045), (0, -0.52, alt - 0.0225), K.textura('tampo', 'marble_01' if r['frente'] in ('azulejo', 'ripado') else r['madeira'], 1.0, verniz=0.6), 0.008)
    # tela
    x0, x1, z0, z1 = TELA_RETRATO if retrato else TELA
    preto = K.liso('casco', '#0B0E14', 0.3, verniz=0.5)
    y = plano_da_tela(retrato)
    K.caixa('casco', (x1 - x0 + 0.045, 0.05, z1 - z0 + 0.045), ((x0 + x1) / 2, y - 0.0265, (z0 + z1) / 2), preto, 0.012, 4)
    mat = K.tela('tela', imagem, 1.25) if imagem else K.emissor('tela', '#F4F7FB', 1.0)
    o = K.malha('tela', [(x1, y, z0), (x0, y, z0), (x0, y, z1), (x1, y, z1)], [(0, 1, 2, 3)], mat, suave=False)
    o.data.uv_layers.new(name='uv').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    # estante à direita de quem olha
    pra = K.textura('estante', r['madeira'], 0.9, verniz=0.3)
    for z in () if retrato else (1.36, 1.76, 2.16):
        K.caixa('prateleira', (0.98, 0.24, 0.028), (-1.06, FUNDO + 0.13, z), pra, 0.004)
    # luz de dentro: faixa logo atrás da verga e uma lavagem no fundo
    K.painel((0, -0.12, A - 0.04), (0, -0.75, 0.9), (2.9, 0.16), 62, r['luz'], 'faixa')
    K.painel((0.5, -0.45, A + 0.15), (0.2, FUNDO, 1.4), (2.6, 0.2), 26, r['luz'], 'lavagem')


def folhagem(centro, tam, n, semente):
    """Folhas entre o sol e a parede: só a sombra delas aparece."""
    rnd = random.Random(semente)
    v, f = [], []
    for _ in range(n):
        c = Vector((centro[0] + rnd.gauss(0, tam[0]), centro[1] + rnd.gauss(0, tam[1]), centro[2] + rnd.gauss(0, tam[2])))
        a, b = rnd.uniform(0.07, 0.13), rnd.uniform(0.03, 0.05)
        e = Vector((rnd.uniform(-1, 1), rnd.uniform(-0.6, 0.6), rnd.uniform(-1, 1))).normalized()
        g = e.cross(Vector((rnd.uniform(-1, 1), 1.0, rnd.uniform(-1, 1)))).normalized()
        i = len(v)
        pts = [(math.cos(k * math.pi / 4), math.sin(k * math.pi / 4)) for k in range(8)]
        v += [tuple(c + e * a * p + g * b * q) for p, q in pts]
        f.append(tuple(range(i, i + 8)))
    o = K.malha('folhas', v, f, K.liso('folha', '#2E5B2A', 0.6), suave=False)
    o.visible_camera = False
    return o


def luminarias(acesas):
    preto = K.liso('luminaria', '#0C0F16', 0.35, 0.8)
    for x in (-1.05, 0, 1.05):
        K.torno('cupula', [(0.010, 0.075), (0.028, 0.07), (0.088, 0.0), (0.084, 0.0), (0.026, 0.064), (0.010, 0.068)], preto, 40, pos=(x, FRENTE + 0.36, 3.24))
        K.caixa('braco', (0.014, 0.36, 0.014), (x, FRENTE + 0.18, 3.33), preto, 0.004)
        if acesas:
            K.painel((x, FRENTE + 0.36, 3.255), (x, FRENTE + 0.02, 2.6), (0.08, 0.08), 26, '#FFDDA6', 'spot')
            K.liga(bpy.data.objects.new('bulbo', K._esfera('bulbo', 0.02, K.emissor('bulbo', '#FFDCA8', 26)))).location = (x, FRENTE + 0.36, 3.25)


# ------------------------------------------------------------------ o que cada ramo põe na vitrine
B = 1.0             # altura do tampo
Yb = -0.47          # linha dos objetos no tampo
P1, P2, P3 = 1.374, 1.774, 2.174      # prateleiras
Ye = FUNDO + 0.14


def ponha(raiz, pos, giro=None):
    raiz.location = pos
    if giro is not None:
        raiz.rotation_euler.z = giro
    return raiz


def frascos(z, xs, cores, h=(0.16, 0.24), semente=1):
    rnd = random.Random(semente)
    tampa = K.liso('tampa', '#17191F', 0.35)
    for x in xs:
        a, r_ = rnd.uniform(*h), rnd.uniform(0.026, 0.04)
        m = K.liso('frasco', rnd.choice(cores), 0.2, verniz=0.7)
        K.torno('frasco', [(0, 0), (r_, 0), (r_, a * 0.68), (r_ * 0.42, a * 0.78), (r_ * 0.42, a * 0.86), (0, a * 0.86)], m, 28, pos=(x, Ye, z))
        K.torno('tampa', [(0, a * 0.86), (r_ * 0.5, a * 0.86), (r_ * 0.5, a), (0, a)], tampa, 24, pos=(x, Ye, z))


def livros(z, x0, x1, cores, h=(0.24, 0.31), semente=2):
    """Lombadas em pé, com uma ou outra deitada."""
    rnd = random.Random(semente)
    x = x0
    por_cor = {}
    while x < x1:
        w, a = rnd.uniform(0.028, 0.052), rnd.uniform(*h)
        por_cor.setdefault(rnd.choice(cores), []).append(((w - 0.003, 0.17, a), (x + w / 2, Ye - 0.005, z + a / 2)))
        x += w
    for c, itens in por_cor.items():
        muitas_caixas('lombadas', itens, K.liso('lombada', c, 0.55), 0.004)


def pastas(z, x0, x1, cores, semente=2):
    """Pastas de arquivo com etiqueta branca e furo de puxar."""
    rnd = random.Random(semente)
    x, etq = x0, []
    por_cor = {}
    while x + 0.07 <= x1:
        por_cor.setdefault(rnd.choice(cores), []).append(((0.068, 0.2, 0.30), (x + 0.035, Ye, z + 0.15)))
        etq.append(((0.044, 0.004, 0.11), (x + 0.035, Ye + 0.102, z + 0.19)))
        K.torno('furo', [(0, 0), (0.012, 0), (0.012, 0.003), (0, 0.003)], K.liso('furo', '#14181F', 0.5), 20, pos=(x + 0.035, Ye + 0.101, z + 0.06)).rotation_euler.x = math.radians(-90)
        x += 0.072
    for c, itens in por_cor.items():
        muitas_caixas('pastas', itens, K.liso('pasta', c, 0.5), 0.004)
    muitas_caixas('etiquetas', etq, K.liso('etiqueta', '#F6F4EE', 0.6))


def halter(pos, giro=0.0, r=0.075, comp=0.34, cor='#1B1E24'):
    raiz = K.vazio('halter', pos)
    raiz.rotation_euler.z = giro
    aco, bor = K.liso('aco-halter', '#C9CED6', 0.22, 1.0), K.liso('borracha-halter', cor, 0.5)
    def cil(nome, raio, x0, x1, m):
        o = K.torno(nome, [(0, x0), (raio, x0), (raio, x1), (0, x1)], m, 6 if m is bor else 32, pai=raiz)
        o.rotation_euler.y = math.radians(90)
        o.location.z = r * 0.87
    cil('barra', 0.015, -comp / 2 + 0.05, comp / 2 - 0.05, aco)
    cil('peso', r, -comp / 2, -comp / 2 + 0.1, bor)
    cil('peso', r, comp / 2 - 0.1, comp / 2, bor)
    return raiz


def casinha(pos, cor, telhado, k=1.0, giro=0.0):
    raiz = K.vazio('casinha', pos)
    raiz.rotation_euler.z = giro
    a, b, h = 0.13 * k, 0.11 * k, 0.09 * k
    K.caixa('corpo', (a, b, h), (0, 0, h / 2), K.liso('casa', cor, 0.5), 0.003, pai=raiz)
    t = K.liso('telhado', telhado, 0.5)
    e = 0.018 * k
    v = [(-a / 2 - e, -b / 2 - e, h), (a / 2 + e, -b / 2 - e, h), (a / 2 + e, b / 2 + e, h), (-a / 2 - e, b / 2 + e, h), (0, -b / 2 - e, h + 0.07 * k), (0, b / 2 + e, h + 0.07 * k)]
    K.malha('telhado', v, [(0, 1, 4), (2, 3, 5), (1, 2, 5, 4), (3, 0, 4, 5), (0, 3, 2, 1)], t, suave=False, pai=raiz)
    K.caixa('porta', (0.028 * k, 0.004, 0.05 * k), (0.02 * k, b / 2 + 0.001, 0.025 * k), t, pai=raiz)
    K.caixa('janela', (0.03 * k, 0.004, 0.028 * k), (-0.032 * k, b / 2 + 0.001, 0.05 * k), K.liso('vidro-casa', '#BFE1F5', 0.15), pai=raiz)
    return raiz


def chave_porta(pos, giro=0.0, k=1.0, cor='#C99B45'):
    raiz = K.vazio('chave', pos)
    raiz.rotation_euler.z = giro
    m = K.liso('latao', cor, 0.25, 1.0)
    n, v, f = 28, [], []
    for i in range(n):  # argola chata
        a = 2 * math.pi * i / n
        for r_ in (0.022 * k, 0.012 * k):
            v.append((r_ * math.cos(a), r_ * math.sin(a), 0.003))
    f = [(2 * i, 2 * ((i + 1) % n), 2 * ((i + 1) % n) + 1, 2 * i + 1) for i in range(n)]
    o = K.malha('argola', v, f, m, suave=False, pai=raiz)
    s = o.modifiers.new('esp', 'SOLIDIFY')
    s.thickness = 0.003
    K.caixa('haste', (0.055 * k, 0.008 * k, 0.003), (0.046 * k, 0, 0.0015), m, 0.0006, pai=raiz)
    for x in (0.052, 0.062, 0.070):
        K.caixa('dente', (0.005 * k, 0.012 * k, 0.003), (x * k, 0.008 * k, 0.0015), m, pai=raiz)
    return raiz


def potinho(pos, raio, alt, cor, tampa):
    m, t = K.liso('pote', cor, 0.22, verniz=0.8), K.liso('tampa-pote', tampa, 0.3, 0.6)
    K.torno('pote', [(0, 0), (raio * 0.96, 0), (raio, alt * 0.06), (raio, alt * 0.68), (0, alt * 0.68)], m, 48, pos=pos)
    K.torno('tampa', [(0, alt * 0.69), (raio * 1.04, alt * 0.69), (raio * 1.04, alt * 0.98), (raio, alt), (0, alt)], t, 48, pos=pos)


def v_clinicas(r):
    ponha(K.importa('serum', 0.30), (0.98, Yb, B))
    K.acabamento(bpy.data.objects['serum'], lambda n: K.vidro('ambar', '#C9742B', 0.03, 1.5) if 'lass' in n else K.liso('bor', '#15171C', 0.55) if 'ubber' in n else K.liso('rose', '#E9B7A8', 0.25, 0.9))
    potinho((0.70, Yb + 0.04, B), 0.062, 0.085, '#F4F0EC', '#E9B7A8')
    potinho((0.53, Yb + 0.10, B), 0.046, 0.06, '#4A9BE0', '#F4F0EC')
    ponha(K.importa('toalha', 0.38), (-0.10, Yb + 0.02, B), 0.12)
    poly('potted_plant_04', 0.46, (-1.12, Yb, B), 0.6)
    frascos(P1, [-1.45, -1.33, -1.20, -1.06, -0.92, -0.78, -0.66], ['#F4F0EC', '#7FB6E6', '#DCEBF8', '#C9742B'], semente=4)
    livros(P2, -1.5, -1.08, ['#F4F0EC', '#4A9BE0', '#17497A', '#D8C7A2'], semente=5)
    potinho((-0.90, Ye, P2), 0.06, 0.09, '#F4F0EC', '#E9B7A8'); potinho((-0.74, Ye, P2), 0.045, 0.065, '#7FB6E6', '#F4F0EC')
    ponha(K.importa('toalha', 0.36), (-1.24, Ye, P3)); poly('potted_plant_04', 0.25, (-0.78, Ye, P3), 0.2)
    poly('potted_plant_01', 1.42, (2.02, FRENTE + 0.42, 0), 0.3)


def v_restaurantes(r):
    pf = K.prato_feito((0.98, Yb + 0.02, B + 0.075), 0.17, 0.0)
    pf.rotation_euler = (math.radians(-26), 0, 0.1)
    K.balanca((-0.98, Yb, B), None, math.pi)
    f = ponha(K.importa('fritas', 0.24), (0.52, Yb + 0.06, B), 0.4)
    ponha(K.importa('food_lime_01', 0.08), (0.24, Yb + 0.13, B)); ponha(K.importa('lemon', 0.09), (0.10, Yb + 0.16, B), 1.0)
    ponha(K.importa('brigadeiro', 0.12), (-0.30, Yb + 0.12, B))
    for i, x in enumerate((-1.44, -1.32, -1.20)):
        poly('wine_bottles_01', 0.33, (x, Ye, P2), i * 1.1, so=[('bordeaux', 'alsace', 'burgundy')[i]])
    frascos(P1, [-1.42, -1.28, -1.14, -1.0, -0.86, -0.72], ['#C8402A', '#E8A33B', '#7B8F3A', '#F1E2BE'], (0.18, 0.26), 6)
    poly('wicker_basket_01', 0.40, (-0.86, Ye, P2), 0.2)
    for x, y in ((-0.93, 0), (-0.80, 0.03), (-0.86, -0.03)):
        ponha(K.importa('yellow_onion', 0.10), (x, Ye + y, P2 + 0.05))
    livros(P3, -1.5, -1.2, ['#F1E2BE', '#C8402A', '#6E2718'], (0.2, 0.26), 9)
    poly('CheeseBox_01', 0.27, (-0.88, Ye, P3), 0.2)
    poly('standing_chalkboard_01', 1.18, (2.12, FRENTE + 0.55, 0), 0.24)


def v_spas(r):
    ponha(K.importa('toalha', 0.46), (0.94, Yb + 0.02, B), 0.25)
    pedras((0.34, Yb + 0.06, B), 1.5)
    v = ponha(K.importa('velas', 0.24), (-0.30, Yb + 0.06, B))
    poly('potted_plant_04', 0.44, (-1.10, Yb, B), 2.2)
    ponha(K.importa('toalha', 0.40), (-1.24, Ye, P1), 0.1); ponha(K.importa('velas', 0.2), (-0.80, Ye, P1))
    frascos(P2, [-1.46, -1.34, -1.22, -1.09, -0.95], ['#C9742B', '#F1ECF7', '#9B8AE0', '#6B8F71'], semente=11)
    potinho((-0.76, Ye, P2), 0.055, 0.08, '#F1ECF7', '#C99B45'); ponha(K.importa('toalha', 0.40), (-0.92, Ye, P3), -0.1)
    ponha(K.importa('almofada', 0.30), (-1.36, Ye, P3))
    poly('potted_plant_02', 1.05, (2.04, FRENTE + 0.44, 0), 2.6)


def pedras(pos, k=1.0):
    basalto = K.liso('basalto', '#17151C', 0.28, verniz=0.7)
    x, y, z = pos
    for i, tam in enumerate((0.115, 0.098, 0.08)):
        p = K.importa('pedra', tam * k)
        K.acabamento(p, lambda n: basalto)
        p.location, p.rotation_euler.z = (x + (-1) ** i * 0.003 * k, y, z), i * 1.3
        bpy.context.view_layer.update()
        pts = [bpy.data.objects[n].matrix_world @ Vector(c) for n in p['malhas'] for c in bpy.data.objects[n].bound_box]
        z += (max(q.z for q in pts) - min(q.z for q in pts)) * 0.9


def v_barbearias(r):
    K.poste_barbeiro((-1.84, FRENTE + 0.13, 1.30), 0.80, (0, 90))
    K.pincel((0.98, Yb + 0.04, B), 2.0)
    K.navalha((0.52, Yb + 0.12, B + 0.004), 140, math.pi + 0.2, 1.7)
    K.pote_pomada((0.76, Yb + 0.02, B), 0.05)
    K.pote_pomada((0.18, Yb + 0.02, B), 0.045, '#23795A', '#E7D7B2')
    K.pente((-0.30, Yb + 0.14, B + 0.002), math.pi - 0.2, 0.26)
    poly('BarberShopChair_01', 1.50, (2.36, FRENTE + 0.60, 0), math.pi - 0.62)
    frascos(P1, [-1.42, -1.28, -1.14, -1.0, -0.86, -0.72], ['#23795A', '#C9742B', '#F3E6CC', '#1E1712'], (0.17, 0.25), 7)
    frascos(P2, [-1.45, -1.33, -1.2, -1.07, -0.93, -0.79, -0.67], ['#F3E6CC', '#B8432F', '#12336B', '#C9742B'], (0.15, 0.22), 8)
    ponha(K.importa('toalha', 0.36), (-1.26, Ye, P3)); ponha(K.importa('toalha', 0.36), (-0.84, Ye, P3), 0.1)


def v_contabilidade(r):
    poly('potted_plant_04', 0.44, (-1.12, Yb, B), 2.0)
    poly('stationery_supplies', 0.20, (0.40, Yb + 0.04, B), 0.6)
    livros_deitados((1.0, Yb + 0.02, B), ['#2E8C86', '#EDEFE6', '#D98C2B'])
    calculadora((0.02, Yb + 0.14, B))
    pastas(P1, -1.52, -0.60, ['#2E8C86', '#123F4A', '#D98C2B', '#E9E4D4'], 3)
    pastas(P2, -1.52, -0.60, ['#123F4A', '#2E8C86', '#E9E4D4'], 5)
    livros(P3, -1.5, -1.06, ['#E9E4D4', '#D98C2B', '#2E8C86'], (0.2, 0.26), 3)
    poly('wall_clock', 0.27, (-0.80, FUNDO + 0.04, P3 + 0.02), math.pi)
    poly('potted_plant_01', 1.36, (2.02, FRENTE + 0.42, 0), 1.7)


def livros_deitados(pos, cores, larg=0.30):
    z = pos[2]
    for i, c in enumerate(cores):
        a = 0.045
        o = K.caixa('livro', (larg - i * 0.02, 0.21, a), (0, 0, 0), K.liso('capa', c, 0.5), 0.005)
        o.location, o.rotation_euler.z = (pos[0], pos[1], z + a / 2), (0.12, -0.08, 0.2)[i % 3]
        z += a


def calculadora(pos, giro=math.pi, k=1.5):
    raiz = K.vazio('calc', pos)
    raiz.rotation_euler = (math.radians(-28), 0, giro)
    K.caixa('corpo', (0.10 * k, 0.15 * k, 0.018 * k), (0, 0, 0.03), K.liso('calc', '#20242C', 0.4), 0.006, pai=raiz)
    K.caixa('visor', (0.082 * k, 0.03 * k, 0.003), (0, 0.05 * k, 0.03 + 0.0098 * k), K.liso('visor', '#B7C9A8', 0.2), 0.002, pai=raiz)
    for i in range(4):
        for j in range(4):
            K.caixa('tecla', (0.015 * k, 0.014 * k, 0.005 * k), ((i - 1.5) * 0.021 * k, (0.022 - j * 0.021) * k, 0.03 + 0.011 * k), K.liso('tecla', '#E4573F' if (i, j) == (3, 3) else '#E9E4D4', 0.5), 0.0015, pai=raiz)


def v_advocacia(r):
    poly('marble_bust_01', 0.62, (-1.10, Yb, B), math.pi + 0.3)
    livros_deitados((0.98, Yb + 0.02, B), ['#4E1A2B', '#C95C75', '#D8C7A2'], 0.33)
    poly('round_spectacles', 0.19, (0.50, Yb + 0.12, B), 0.4)
    poly('clipboard', 0.30, (0.06, Yb + 0.06, B), 0.1, inclina=0)
    for z, s in ((P1, 1), (P2, 2), (P3, 3)):
        livros(z, -1.52, -0.60, ['#4E1A2B', '#7A2E3F', '#D8C7A2', '#2A1A14', '#8C6A3A'], (0.26, 0.31), s)
    poly('potted_plant_01', 1.42, (2.02, FRENTE + 0.42, 0), 2.3)


def v_personal(r):
    for i, x in enumerate((1.12, 0.70)):
        halter((x, Yb + 0.02, B), 0.25 - i * 0.3, 0.085, 0.36, ('#1B1E24', '#8DB83A')[i])
    poly('plastic_thermos', 0.24, (0.26, Yb + 0.02, B), 0.4)
    ponha(K.importa('toalha', 0.36), (-1.02, Yb, B), 0.1)
    poly('digital_wrist_watch', 0.20, (-0.36, Yb + 0.1, B), 0.6)
    for i, x in enumerate((-1.36, -1.04, -0.74)):
        halter((x, Ye, P1), math.pi / 2, 0.07, 0.2, ('#8DB83A', '#1B1E24', '#8DB83A')[i])
    frascos(P2, [-1.42, -1.27, -1.12, -0.97, -0.82, -0.68], ['#8DB83A', '#EFF2E4', '#26302A', '#E4573F'], (0.2, 0.27), 3)
    ponha(K.importa('toalha', 0.36), (-1.26, Ye, P3)); ponha(K.importa('toalha', 0.36), (-0.86, Ye, P3), 0.1)
    kettlebell((1.98, FRENTE + 0.40, 0), 0.17, '#8DB83A'); kettlebell((2.36, FRENTE + 0.50, 0), 0.14, '#1B1E24')


def kettlebell(pos, r, cor):
    raiz = K.vazio('kettlebell', pos)
    m = K.liso('ferro', cor, 0.45, verniz=0.2)
    n = 18
    perfil = [(0, 0)] + [(r * math.sin(math.pi * (0.16 + 0.84 * i / n)), r * 0.88 - r * math.cos(math.pi * (0.16 + 0.84 * i / n))) for i in range(n + 1)]
    K.torno('bola', perfil, m, 48, pai=raiz)
    cv = bpy.data.curves.new('alca', 'CURVE')
    cv.dimensions, cv.bevel_depth, cv.bevel_resolution = '3D', r * 0.13, 6
    sp = cv.splines.new('BEZIER')
    sp.bezier_points.add(3)
    for p, (x, z) in zip(sp.bezier_points, ((-r * 0.55, r * 1.45), (-r * 0.62, r * 2.1), (r * 0.62, r * 2.1), (r * 0.55, r * 1.45))):
        p.co = (x, 0, z)
        p.handle_left_type = p.handle_right_type = 'AUTO'
    cv.materials.append(m)
    o = K.liga(bpy.data.objects.new('alca', cv))
    o.parent = raiz


def v_imobiliarias(r):
    for i, (x, c, t, k) in enumerate(((1.28, '#F4EEDD', '#B8432F', 1.18), (1.09, '#C9A646', '#27365A', 1.0), (0.91, '#BFD3E6', '#8E3B2A', 1.12), (0.73, '#F4EEDD', '#27365A', 0.95))):
        casinha((x, Yb, B), c, t, k, math.pi + (0.12, -0.06, 0.05, -0.1)[i])
    chave_porta((0.24, Yb + 0.14, B), 0.5, 1.9)
    chave_porta((-0.02, Yb + 0.12, B), 2.4, 1.9, '#C7CCD3')
    poly('clipboard', 0.32, (-0.36, Yb + 0.06, B), -0.2)
    poly('potted_plant_04', 0.44, (-1.10, Yb, B), 1.2)
    livros(P1, -1.5, -1.05, ['#27365A', '#C9A646', '#F4EEDD'], semente=2)
    casinha((-0.80, Ye, P1), '#E8E1CC', '#27365A', 1.5, math.pi)
    casinha((-1.34, Ye, P2), '#BFD3E6', '#8E3B2A', 1.6, math.pi); casinha((-1.05, Ye, P2), '#F4EEDD', '#27365A', 1.6, math.pi); casinha((-0.76, Ye, P2), '#D9B66A', '#5B2D13', 1.6, math.pi)
    pastas(P3, -1.5, -0.9, ['#C9A646', '#27365A', '#F4EEDD'], 6)
    poly('planter_box_01', 0.95, (2.10, FRENTE + 0.36, 0), 0); [poly('fern_02', 0.62, (2.10 + d, FRENTE + 0.36, 0.30), g, so=[n]) for d, g, n in ((-0.30, 0.3, 'fern_02_a'), (0.0, 1.9, 'fern_02_b'), (0.30, 3.4, 'fern_02_a'), (0.14, 5.0, 'fern_02_c'))]


def v_oficinas(r):
    poly('metal_toolbox', 0.46, (0.98, Yb + 0.02, B), math.pi + 0.15)
    poly('small_oil_can_01', 0.27, (0.50, Yb + 0.04, B), 0.7)
    poly('combination_wrench', 0.36, (-0.02, Yb + 0.12, B + 0.003), 1.4)
    poly('combination_wrench', 0.30, (-0.10, Yb + 0.06, B + 0.003), 1.2)
    poly('spray_paint_bottles', 0.24, (-0.72, Yb + 0.02, B), 0, so=['spray_paint_bottles'])
    poly('plastic_crate_02', 0.52, (-1.18, Yb, B), 0.05)
    for i, x in enumerate((-1.40, -1.24, -1.08, -0.92, -0.76)):
        poly('spray_paint_bottles', 0.24, (x, Ye, P1), i, so=['spray_paint_bottles'], tom=('#FFFFFF', '#E4573F', '#5F8FD9', '#F0C24A', '#8FBF6A')[i])
    poly('cardboard_box_01', 0.42, (-1.28, Ye, P2), 0.05); poly('cardboard_box_01', 0.34, (-0.84, Ye, P2), -0.1)
    poly('small_oil_can_01', 0.26, (-1.3, Ye, P3), 1.0); poly('metal_toolbox', 0.38, (-0.88, Ye, P3), math.pi)
    z = 0
    for i in range(3):
        t = poly('old_tyre', 0.62, (0, 0, 0), 0)
        t.rotation_euler = (math.radians(90) if False else 0, 0, i * 0.8)
        bpy.context.view_layer.update()
        pts = [bpy.data.objects[n].matrix_world @ Vector(c) for n in t['malhas'] for c in bpy.data.objects[n].bound_box]
        alt = max(p.z for p in pts) - min(p.z for p in pts)
        if alt > 0.4:   # o modelo vem em pé: deita
            t.children[0].rotation_euler.x = math.radians(90)
            bpy.context.view_layer.update()
            pts = [bpy.data.objects[n].matrix_world @ Vector(c) for n in t['malhas'] for c in bpy.data.objects[n].bound_box]
            c = sum(pts, Vector()) / len(pts)
            t.children[0].location += Vector((-c.x, -c.y, -min(p.z for p in pts)))
            alt = max(p.z for p in pts) - min(p.z for p in pts)
        t.location = (2.12 + (0, 0.02, -0.015)[i], FRENTE + 0.5, z)
        z += alt * 0.97


def v_veterinarias(r):
    g = poly('concrete_cat_statue', 0.40, (-1.10, Yb, B), math.pi + 0.35, tom='#D9A066')
    poly('wooden_bowl_01', 0.30, (0.98, Yb + 0.02, B), 0)
    poly('baseball_01', 0.10, (0.62, Yb + 0.08, B), 0.4, tom='#C6F04A')
    poly('long_life_food', 0.17, (0.30, Yb + 0.04, B), 0.2, so=['tomatoes', 'beans'], tom='#9ED7DE')
    ossinho((-0.22, Yb + 0.12, B), 0.4)
    for i, (x, c) in enumerate(((-1.38, '#2BA8B8'), (-1.10, '#F1A93B'), (-0.80, '#E4573F'))):
        saco((x, Ye, P1), c, 0.30)
    frascos(P2, [-1.44, -1.30, -1.16, -1.02, -0.88, -0.74], ['#F1F0E4', '#2BA8B8', '#0F4C59', '#F1A93B'], (0.17, 0.25), 5)
    ponha(K.importa('toalha', 0.36), (-1.24, Ye, P3)); poly('potted_plant_04', 0.27, (-0.78, Ye, P3), 0.2)
    poly('potted_plant_02', 0.98, (2.02, FRENTE + 0.44, 0), 1.4)


def ossinho(pos, giro):
    raiz = K.vazio('osso', pos)
    raiz.rotation_euler.z = giro
    m = K.liso('osso', '#EAD9B8', 0.5)
    K.caixa('meio', (0.10, 0.03, 0.024), (0, 0, 0.014), m, 0.011, 4, pai=raiz)
    for x in (-0.055, 0.055):
        for y in (-0.016, 0.016):
            o = K.liga(bpy.data.objects.new('ponta', K._esfera('ponta', 0.021, m)))
            o.parent, o.location = raiz, (x, y, 0.017)


def saco(pos, cor, h):
    """Saco de ração: fronha estufada, com faixa clara."""
    n, v, f = 14, [], []
    larg, prof = h * 0.68, h * 0.30
    for j in range(n + 1):
        t = j / n
        gordo = math.sin(math.pi * min(1, max(0, t * 0.92 + 0.08))) ** 0.45
        for i in range(24):
            a = 2 * math.pi * i / 24
            c, s = math.cos(a), math.sin(a)
            q = 0.55
            v.append((larg / 2 * math.copysign(abs(c) ** q, c) * (0.93 + 0.07 * gordo), prof / 2 * math.copysign(abs(s) ** q, s) * gordo + 0.001, t * h))
    for j in range(n):
        for i in range(24):
            k = (i + 1) % 24
            f.append((j * 24 + i, j * 24 + k, (j + 1) * 24 + k, (j + 1) * 24 + i))
    o = K.malha('saco', v, f, K.liso('saco', cor, 0.35, verniz=0.4))
    o.location = pos
    K.caixa('rotulo', (larg * 0.66, 0.004, h * 0.34), (pos[0], pos[1] + prof / 2 + 0.003, pos[2] + h * 0.5), K.liso('rotulo', '#F6F1E4', 0.5), 0.002)


def v_mercadinhos(r):
    def caixote(x, y, z, fruta, tam, n, sem, k=0.52):
        poly('plastic_crate_02', k, (x, y, z), 0)
        rnd = random.Random(sem)
        for i in range(n):
            g = ponha(K.importa(*fruta[1:]), (0, 0, 0)) if fruta[0] == 'K' else poly(fruta[1], fruta[2], (0, 0, 0))
            col, lin_ = i % 5, (i // 5) % 3
            g.location = (x - k * 0.40 + col * k * 0.20 + rnd.uniform(-0.008, 0.008), y - k * 0.24 + lin_ * k * 0.24, z + k * 0.43 + (i // 15) * tam * 0.6)
            g.rotation_euler = (rnd.uniform(-0.6, 0.6), rnd.uniform(-0.6, 0.6), rnd.uniform(0, 6))
    poly('plastic_crate_02', 0.60, (2.10, FRENTE + 0.36, 0), 0)
    caixote(2.10, FRENTE + 0.36, 0.30, ('P', 'food_apple_01', 0.096), 0.09, 15, 2, 0.60)
    caixote(2.36, FRENTE + 0.82, 0.0, ('K', 'lemon', 0.09), 0.09, 15, 4, 0.52)
    poly('CashRegister_01', 0.50, (-1.06, Yb, B), math.pi)
    poly('bananas', 0.30, (1.10, Yb + 0.04, B), 0.6)
    for i, (x, y) in enumerate(((0.70, 0.05), (0.60, 0.10), (0.64, 0.0))):
        poly('food_avocado_01', 0.13, (x, Yb + y, B), i * 1.7)
    for i, (x, y) in enumerate(((0.34, 0.08), (0.24, 0.12), (0.27, 0.02))):
        poly('food_apple_01', 0.095, (x, Yb + y, B), i)
    ponha(K.importa('food_lime_01', 0.07), (-0.10, Yb + 0.10, B)); ponha(K.importa('lemon', 0.08), (-0.22, Yb + 0.13, B), 1)
    for i, x in enumerate((-1.42, -1.28, -1.14, -1.0, -0.86, -0.72)):
        poly('long_life_food', 0.24 if i % 2 else 0.2, (x, Ye, P1), 0.1 * i, so=[('tomatoes', 'milk', 'beans')[i % 3]])
    for i, x in enumerate((-1.44, -1.33, -1.22)):
        poly('wine_bottles_01', 0.33, (x, Ye, P2), i * 1.1, so=[('alsace', 'burgundy', 'bordeaux')[i]])
    poly('cardboard_box_01', 0.36, (-0.86, Ye, P2), 0.1)
    frascos(P3, [-1.44, -1.30, -1.16, -1.02, -0.88, -0.74], ['#E3C02E', '#C8402A', '#1D5A38', '#FBF3D6'], (0.19, 0.27), 9)


def v_mazzi(r):
    livros(P1, -1.5, -0.62, ['#0A5CFC', '#0C1D49', '#EEF2F8', '#00B8FD'], semente=3)
    poly('potted_plant_04', 0.44, (-1.10, Yb, B), 0.2)


VITRINE = {k[2:]: v for k, v in globals().items() if k.startswith('v_')}


def cabe_no_balcao(retrato):
    """Diminui o que está no balcão, na frente da tela, até caber embaixo dela."""
    x0, x1 = (TELA_RETRATO if retrato else TELA)[:2]
    bpy.context.view_layer.update()
    for raiz in [o for o in bpy.data.objects if o.parent is None and B - 0.01 < o.location.z < B + 0.12 and -0.85 < o.location.y < -0.15]:
        pecas = [o for o in [raiz, *raiz.children_recursive] if o.type in ('MESH', 'CURVE')]
        if not pecas:
            continue
        pts = [o.matrix_world @ Vector(c) for o in pecas for c in o.bound_box]
        topo, meio = max(p.z for p in pts), (min(p.x for p in pts) + max(p.x for p in pts)) / 2
        if x0 - 0.12 < meio < x1 + 0.1 and topo > TOPO + 0.004:
            k = (TOPO - B) / (topo - B)
            raiz.scale = tuple(v * k for v in raiz.scale)
            raiz.location.z = B + (raiz.location.z - B) * k


def tira_da_calcada():
    """Em pé, a porta ocupa a largura toda: planta, cadeira e caixote sairiam cortados. O poste da barbearia fica."""
    bpy.context.view_layer.update()
    for raiz in [o for o in bpy.data.objects if o.parent is None and o.name in FORA]:
        for o in [*raiz.children_recursive, raiz]:
            bpy.data.objects.remove(o)


FORA = set()


def cena(ramo, a):
    r = RAMOS[ramo]
    K.limpar()
    fachada(r)
    rua(r, a.noite)
    luminarias(a.noite)
    if a.fechada:
        eixo, laminas = K.porta(L - 0.04, A + 0.1, None, 1, virada=-1)
        marca = None
        if ramo == 'mazzi':
            marca = dict(arquivo=os.path.join(MARCA, 'completa-branca.png'), prop=1064 / 4188)
        laminas[0].data.materials.clear()
        laminas[0].data.materials.append(K.tinta('tinta-porta', r['porta'], marca=marca, porta=eixo, marca_z=1.40, marca_larg=2.3, gasto=0.18, da_rua=True))
    if not a.fechada or a.noite:
        interior(r, a.tela, a.retrato)
    antes = {o.name for o in bpy.data.objects}
    VITRINE.get(ramo, v_mazzi)(r)
    bpy.context.view_layer.update()
    FORA.clear()
    FORA.update(o.name for o in bpy.data.objects if o.name not in antes and o.parent is None and o.location.y > FRENTE + 0.2 and not o.name.startswith('poste'))
    cabe_no_balcao(a.retrato)
    if a.retrato:
        tira_da_calcada()
    if a.noite:
        K.rua('cobblestone_street_night', 200, 0.35)
        K.painel((-3.4, 4.6, 4.2), (0.5, 0, 1.4), (1.8, 1.8), 60, '#7FA8FF', 'lua')
        K.painel((4.6, 5.4, 4.6), (2.6, 0, 1.9), (2.2, 2.2), 150, '#C9D6FF', 'poste-da-rua')
    else:
        K.rua('pretville_street', 40, 0.75)
        K.sol((-0.62, -1.0, -0.66), 4.6, '#FFE6C6', 1.1)
        if a.retrato:
            folhagem((4.4, 5.2, 7.4), (0.6, 0.5, 0.5), 120, 5)
        else:
            folhagem((8.1, 5.2, 6.6), (0.75, 0.5, 0.42), 130, 5)
        folhagem((1.6, 5.0, 3.1), (0.4, 0.4, 0.3), 46, 9)
    # câmera de frente; o enquadramento sai do deslocamento da lente
    q = [int(x) for x in a.quadro.split('x')]
    prop = q[1] / q[0]
    dist = 9.5
    cam, alvo = K.camera(36 * dist / a.faixa if prop <= 1 else 36 * dist / (a.faixa * prop), 8, None)
    cam.constraints.clear()
    cam.data.dof.use_dof = False
    cam.location = (0, FRENTE + dist, 1.55)
    cam.rotation_euler = (math.radians(90), 0, math.radians(180))
    maior = max(1, prop)
    cam.data.shift_x = -(a.centro - 0.5) / maior
    alt_m = a.faixa * prop
    cam.data.shift_y = (a.chao + alt_m / 2 - 1.55) / (a.faixa * maior)
    return cam, q


def retangulo(cam, x0, x1, y, z0, z1):
    s = bpy.context.scene
    a, b = world_to_camera_view(s, cam, Vector((x1, y, z0))), world_to_camera_view(s, cam, Vector((x0, y, z1)))
    return [round(100 * v, 3) for v in (a.x, 1 - b.y, b.x - a.x, b.y - a.y)]


def principal():
    ap = argparse.ArgumentParser()
    ap.add_argument('ramos')
    ap.add_argument('--saida', required=True)
    ap.add_argument('--fechada', action='store_true')
    ap.add_argument('--noite', action='store_true')
    ap.add_argument('--retrato', action='store_true')
    ap.add_argument('--quadro', default=None)
    ap.add_argument('--centro', type=float, default=None)
    ap.add_argument('--faixa', type=float, default=None)
    ap.add_argument('--chao', type=float, default=-0.42)
    ap.add_argument('--amostras', type=int, default=128)
    ap.add_argument('--escala', type=int, default=100)
    ap.add_argument('--exposicao', type=float, default=0.0)
    ap.add_argument('--tela', default=None)
    a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
    a.quadro = a.quadro or ('1080x1800' if a.retrato else '2000x1125')
    a.centro = a.centro or (0.5 if a.retrato else 0.71)
    a.faixa = a.faixa or (3.9 if a.retrato else 6.88)
    os.makedirs(a.saida, exist_ok=True)
    nomes = [n for n in RAMOS if n != 'mazzi'] if a.ramos == 'todos' else a.ramos.split(',')
    for ramo in nomes:
        cam, q = cena(ramo, a)
        K.configurar('', 1, 1, a.amostras, a.escala, q[0], q[1], borrao=False, exposicao=a.exposicao)
        s = bpy.context.scene
        s.render.use_overwrite = True
        s.render.filepath = os.path.abspath(os.path.join(a.saida, f"{ramo}{'-porta' if a.fechada else ''}{'-noite' if a.noite else ''}{'-cel' if a.retrato else ''}.png"))
        bpy.context.view_layer.update()
        tl = TELA_RETRATO if a.retrato else TELA
        print('RETANGULOS', ramo, json.dumps(dict(porta=retangulo(cam, -1.535, 1.535, 0.035, 0.0, A), placa=retangulo(cam, PLACA[0], PLACA[1], FRENTE + 0.075, PLACA[2], PLACA[3]), tela=retangulo(cam, tl[0], tl[1], plano_da_tela(a.retrato), tl[2], tl[3]))))
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    principal()
