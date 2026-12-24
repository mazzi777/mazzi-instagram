# Tomadas 3D da Mazzi. Cada função monta uma cena e devolve (quadros). Uso:
#   blender -b --factory-startup -noaudio -P estudio/3d/tomadas.py -- <tomada> --quadros 1-90 --amostras 96 --escala 100 --saida pasta/
# --quadros aceita faixa (1-90) ou lista (10,30,60): lista serve para conferir quadros parados.
import argparse
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
import kit as K  # noqa: E402

MARCA = os.path.join(K.RECURSOS, 'marca')
TELAS3D = os.path.join(K.RECURSOS, 'telas')  # telas animadas, feitas por estudio/telas/anima.py
CELULAR = os.environ.get('TELAS_CELULAR', os.path.join(K.RECURSOS, 'telas-celular')).replace(os.sep, '/')  # estudio/telas/capturar.mjs
# Telas reais do sistema, capturadas nas contas de demonstração (dados fictícios).
TELAS = os.environ.get('TELAS_SISTEMA', os.path.normpath(os.path.join(K.RECURSOS, '..', 'motion-graphics', 'public', 'vendas'))).replace(os.sep, '/')


# ---------------------------------------------------------------- o que fica em cima do balcão de cada ramo
def objetos_clinica(z, Y):
    ambar = K.vidro('ambar', '#C9742B', 0.03, 1.5)
    borracha, rose = K.liso('borracha-cg', '#15171C', 0.55), K.liso('rose', '#E9B7A8', 0.25, 0.9)
    s = K.importa('serum', 0.165); s.location = (-0.055, Y + 0.02, z)
    K.acabamento(s, lambda n: ambar if 'lass' in n else borracha if 'ubber' in n else rose)
    creme = K.liso('creme', '#F4F0EC', 0.22, verniz=0.8)
    p = K.importa('pote', 0.095); p.location = (0.075, Y - 0.04, z); p.rotation_euler.z = 0.5
    K.acabamento(p, lambda n: creme)
    f = K.importa('frasco', 0.075); f.location = (0.16, Y + 0.1, z)
    return Vector((-0.01, Y - 0.02, z + 0.075))


def objetos_restaurante(z, Y):
    # inclinado para a lente, como em foto de comida: assim o prato mostra o que tem dentro
    pf = K.prato_feito((0.0, Y - 0.02, z + 0.040), 0.150, 0.0)
    pf.rotation_euler = (math.radians(17), 0, 0.12)
    l = K.importa('food_lime_01', 0.056); l.location = (0.165, Y + 0.13, z); l.rotation_euler = (1.3, 0.1, 1.0)
    c = K.importa('yellow_onion', 0.078); c.location = (-0.17, Y + 0.14, z)
    return Vector((0.0, Y - 0.08, z + 0.05))


def pedras(pos, k=1.0):
    """Pedras quentes empilhadas, cada uma apoiada na de baixo."""
    basalto = K.liso('basalto', '#17151C', 0.28, verniz=0.7)
    x, y, z = pos
    for i, tam in enumerate((0.115, 0.098, 0.08, 0.062)):
        p = K.importa('pedra', tam * k); K.acabamento(p, lambda n: basalto)
        p.location = (x + (-1) ** i * 0.003 * k, y, z); p.rotation_euler.z = i * 1.3
        bpy.context.view_layer.update()
        pts = [bpy.data.objects[n].matrix_world @ Vector(c) for n in p['malhas'] for c in bpy.data.objects[n].bound_box]
        z += (max(q.z for q in pts) - min(q.z for q in pts)) * 0.9


def objetos_spa(z, Y):
    t = K.importa('toalha', 0.30); t.location = (0.0, Y + 0.02, z); t.rotation_euler.z = 0.25
    pedras((0.0, Y + 0.01, z + 0.052))
    v = K.importa('velas', 0.11); v.location = (0.2, Y + 0.12, z)
    return Vector((0.0, Y - 0.02, z + 0.10))


def objetos_barbearia(z, Y):
    K.poste_barbeiro((0.105, Y + 0.13, z), 0.29, (0, 120))
    K.pincel((-0.062, Y + 0.02, z), 1.45)
    K.pote_pomada((-0.135, Y + 0.10, z), 0.034)
    K.navalha((-0.035, Y - 0.135, z + 0.001), 150, 0.16, 1.0)
    return Vector((-0.04, Y - 0.05, z + 0.06))


OBJETOS = dict(clinica=objetos_clinica, restaurante=objetos_restaurante, spa=objetos_spa, barbearia=objetos_barbearia)


# ---------------------------------------------------------------- tomadas
def abertura(mundo, lente=60, giro_rua=70, hdri='pretville_street', letreiro=None):
    """De dentro da loja: a porta sobe, a luz da manhã corre pelo balcão e acende os objetos do ofício por trás.
    O balcão fica perto da porta: as lâminas continuam no quadro (metade de cima) e o sol baixo alcança os objetos."""
    m = K.MUNDOS[mundo]
    Y = -0.66
    K.loja(mundo)
    eixo, laminas = K.porta(mat=None)
    pinta = K.tinta('tinta-porta', m['porta'], marca=letreiro, porta=eixo, **(letreiro or {}).get('onde', {}))
    laminas[0].data.materials.clear(); laminas[0].data.materials.append(pinta)
    K.mover_porta(eixo, laminas, [(1, 0.70), (6, 0.74), (46, 1.33), (52, 1.30), (90, 1.31)])
    z = K.balcao(mundo, (0, Y))
    foco = K.vazio('foco', OBJETOS[mundo](z, Y))
    K.rua(hdri, giro_rua, 1.5)
    K.sol((0.34, -1.0, -0.20), 11.0, m['luz'])
    K.painel((0, 0.35, 1.2), (0, -1, 1.2), (3.0, 2.4), 1, nome='portal', portal=True)
    K.painel((-1.1, Y - 1.4, 2.0), (0, Y, 1.05), (1.0, 1.0), {'restaurante': 34, 'barbearia': 20}.get(mundo, 10), '#FFF1DE' if mundo == 'restaurante' else m['recheio'], 'recheio')
    K.poeira((0, Y, 1.25), (1.3, 1.0, 0.7), 220, 5, 120)
    cam, alvo = K.camera(lente, 2.8, foco)
    cam.location.z = z + 0.17
    K.chave(cam, 'location', [(1, -0.07), (90, 0.05)], 'LINEAR', 0)
    K.chave(cam, 'location', [(1, Y - 1.06), (90, Y - 0.94)], 'LINEAR', 1)
    alvo.location = (0.0, Y + 0.1, z + 0.125)
    return 90


def fechamento(mundo='mazzi', logo='completa-branca', chaves=((1, 1.75), (8, 1.72), (44, 0.0, 'QUAD', 'EASE_IN'), (48, 0.035), (52, 0.0)), acende=62, fim=150):
    """De fora, à noite: a porta desce, corta a luz da loja na calçada molhada e a luminária acende a marca pintada."""
    m = K.MUNDOS[mundo]
    larg, alt = 2.5, 2.62
    K.loja(mundo, larg, alt, 3.2)
    eixo, laminas = K.porta(larg, alt, None, 18, virada=-1)
    marca = dict(arquivo=os.path.join(MARCA, f'{logo}.png'), prop=1064 / 4188)
    pinta = K.tinta('tinta-porta', m['porta'], marca=marca, porta=eixo, marca_z=1.42, marca_larg=1.86, gasto=0.25, da_rua=True)
    laminas[0].data.materials.clear(); laminas[0].data.materials.append(pinta)
    K.mover_porta(eixo, laminas, list(chaves))
    # calçada molhada
    chao = K.textura('calcada', 'concrete_floor_worn_001', 1.4, tom='#8A93A6', aspereza=0.16, verniz=1.0)
    K.caixa('calcada', (9, 5, 0.1), (0, 2.75, -0.052), chao)
    # a loja acesa por dentro
    dentro = [K.painel((x, -1.6, 2.35), (x, -1.4, 0), (0.9, 0.9), 85, m['luz'], 'dentro') for x in (-0.6, 0.6)]
    K.balcao(mundo if mundo != 'mazzi' else 'barbearia', (0, -1.9), (1.9, 0.5))
    K.prateleiras(-3.0)
    # luminária de parede sobre a porta
    preto = K.liso('luminaria', '#0C0F16', 0.35, 0.8)
    for x in (-0.62, 0.62):
        K.torno('cupula', [(0.012, 0.10), (0.035, 0.095), (0.115, 0.0), (0.111, 0.0), (0.033, 0.088), (0.012, 0.092)], preto, 48, pos=(x, 0.52, alt + 0.30))
        K.caixa('braco', (0.018, 0.30, 0.018), (x, 0.40, alt + 0.39), preto, 0.004)
        l = K.painel((x, 0.50, alt + 0.33), (x * 0.9, 0.06, 1.15), (0.10, 0.10), 0, '#FFE2B8', 'spot')
        K.chave(l.data, 'energy', [(1, 0), (acende, 0), (acende + 1, 30), (acende + 3, 4), (acende + 6, 60)], 'CONSTANT')
        bulbo = K.emissor('bulbo', '#FFDCA8', 0)
        K.liga(bpy.data.objects.new('bulbo', K._esfera('bulbo', 0.026, bulbo))).location = (x, 0.52, alt + 0.325)
        es = bulbo.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
        for q, v in ((1, 0), (acende, 0), (acende + 1, 14), (acende + 3, 2), (acende + 6, 30)):
            es.default_value = v; es.keyframe_insert('default_value', frame=q)
        for fc in bulbo.node_tree.animation_data.action.fcurves:
            for k in fc.keyframe_points:
                k.interpolation = 'CONSTANT'
    K.rua('cobblestone_street_night', 200, 0.30)
    K.painel((-2.6, 3.2, 3.2), (0, 0, 1.4), (1.6, 1.6), 26, '#7FA8FF', 'lua')
    foco = K.vazio('foco', (0, 0.02, 1.4))
    cam, alvo = K.camera(40, 5.6, foco)
    cam.location = (0, 4.75, 1.02)
    K.chave(cam, 'location', [(1, 4.95), (fim, 4.35)], 'LINEAR', 1)
    alvo.location = (0, 0, 1.55)
    return fim


def celular_balcao(mundo, imagem, giro=-0.32, forca=1.0, fim=90, aberta=1.31):
    """O celular no balcão, ao lado das ferramentas do ofício, com a tela real do sistema. Câmera em trilho curto."""
    m = K.MUNDOS[mundo]
    Y = -0.66
    K.loja(mundo)
    eixo, laminas = K.porta(mat=K.tinta('tinta-porta', m['porta']))
    eixo.location.z = aberta
    z = K.balcao(mundo, (0, Y))
    fone = K.celular(imagem, (0, Y - 0.06, z), forca)
    fone.scale = (1.25,) * 3
    fone.rotation_euler.z = giro
    if mundo == 'barbearia':
        K.poste_barbeiro((0.16, Y + 0.24, z), 0.29, (0, 120))
        K.pincel((-0.115, Y + 0.12, z), 1.45)
        K.pote_pomada((0.125, Y + 0.05, z), 0.034)
    elif mundo == 'restaurante':
        pf = K.prato_feito((-0.02, Y + 0.24, z + 0.012), 0.135, 0.35)
        pf.rotation_euler.x = math.radians(5)
    elif mundo == 'clinica':
        objetos_clinica(z, Y + 0.24)
    else:
        objetos_spa(z, Y + 0.26)
    foco = K.vazio('foco', (0.0, Y - 0.08, z + 0.01))
    K.rua('pretville_street', 70, 1.5)
    K.sol((0.34, -1.0, -0.24), 8.0, m['luz'])
    K.painel((0, 0.35, 1.2), (0, -1, 1.2), (3.0, 2.4), 1, nome='portal', portal=True)
    K.painel((-0.9, Y - 1.2, 2.1), (0, Y, z), (1.2, 1.2), 9, m['recheio'], 'recheio')
    cam, alvo = K.camera(62, 4.5, foco)
    K.chave(cam, 'location', [(1, 0.10), (fim, -0.02)], 'LINEAR', 0)
    K.chave(cam, 'location', [(1, Y - 0.56), (fim, Y - 0.50)], 'LINEAR', 1)
    K.chave(cam, 'location', [(1, z + 0.40), (fim, z + 0.46)], 'LINEAR', 2)
    alvo.location = (0.0, Y + 0.0, z + 0.02)
    return fim


def noite_agenda(fim=390):
    """Barbearia fechada, 23h41. O celular sobe na frente da porta e o cliente marca sozinho (telas reais, animadas)."""
    m = K.MUNDOS['barbearia']
    larg, alt = 2.5, 2.62
    K.loja('barbearia', larg, alt, 1.2, teto=False)
    eixo, laminas = K.porta(larg, alt, None, 2, virada=-1)
    marca = dict(arquivo=os.path.join(MARCA, 'letreiro-barbearia.png'), prop=0.28)
    laminas[0].data.materials.clear()
    laminas[0].data.materials.append(K.tinta('tinta-porta', '#2C8C69', marca=marca, porta=eixo, marca_z=1.62, marca_larg=1.62, marca_cor='#F6E7CB', gasto=0.4, da_rua=True))
    K.caixa('calcada', (9, 6, 0.1), (0, 3.2, -0.052), K.textura('calcada', 'concrete_floor_worn_001', 1.4, tom='#8A93A6', aspereza=0.16, verniz=1.0))
    preto = K.liso('luminaria', '#0C0F16', 0.35, 0.8)
    for x in (-0.62, 0.62):
        K.torno('cupula', [(0.012, 0.10), (0.035, 0.095), (0.115, 0.0), (0.111, 0.0), (0.033, 0.088), (0.012, 0.092)], preto, 48, pos=(x, 0.52, alt + 0.30))
        K.caixa('braco', (0.018, 0.30, 0.018), (x, 0.40, alt + 0.39), preto, 0.004)
        K.painel((x, 0.50, alt + 0.33), (x * 0.9, 0.06, 1.15), (0.10, 0.10), 70, '#FFDFAE', 'spot')
        K.liga(bpy.data.objects.new('bulbo', K._esfera('bulbo', 0.026, K.emissor('bulbo', '#FFDCA8', 30)))).location = (x, 0.52, alt + 0.325)
    pb = K.poste_barbeiro((-1.02, 0.42, 1.30), 0.62, (0, fim))
    K.painel((-1.02, 1.1, 1.7), (-1.02, 0.42, 1.6), (0.3, 0.3), 6, '#FFE9CC', 'luz-poste')
    K.rua('cobblestone_street_night', 200, 0.30)
    # o celular, de frente para a lente (câmera em +y olhando para -y)
    C = Vector((0, 4.30, 1.42))
    mao = K.vazio('mao')
    fone = K.celular(os.path.join(TELAS3D, 'agendar'), inicio=40)
    fone.parent = mao
    fone.rotation_euler.z = math.pi
    fone.location = (0, 0, 0)
    # (quadro, x, distância da lente, z relativo, inclinação, giro) — giro em graus
    passos = [(1, 0.03, 0.40, -0.30, 26, -30), (22, 0.03, 0.40, -0.30, 26, -30), (46, 0.0, 0.335, -0.016, 4, -16), (92, -0.003, 0.318, -0.012, 3, -9),
              (104, 0.0, 0.300, -0.010, -2, 12), (132, 0.002, 0.294, -0.010, -2, 9), (146, 0.003, 0.290, -0.012, 5, -13), (180, 0.002, 0.283, -0.012, 4, -9),
              (194, 0.0, 0.292, -0.010, 2, 10), (246, 0.0, 0.284, -0.008, 1, 6), (258, 0.0, 0.310, -0.016, 3, -7), (300, 0.0, 0.302, -0.016, 2, -3), (fim, 0.0, 0.292, -0.016, 2, 2)]
    for q, x, d, z, inc, gir in passos:
        mao.location = (C.x - x, C.y - d, C.z + z)
        mao.rotation_euler = (math.radians(-90 + inc), 0, math.radians(gir))
        mao.keyframe_insert('location', frame=q)
        mao.keyframe_insert('rotation_euler', frame=q)
    for fc in mao.animation_data.action.fcurves:
        for k in fc.keyframe_points:
            k.interpolation, k.easing = 'BEZIER', 'AUTO'
            k.handle_left_type = k.handle_right_type = 'AUTO_CLAMPED'
    # luz que acompanha o aparelho: recorte frio de um lado, quente do outro
    K.painel((0.55, 4.05, 1.85), (0, 3.95, 1.42), (0.35, 0.7), 3.2, '#9CC4FF', 'recorte-frio')
    K.painel((-0.50, 3.75, 1.55), (0, 3.95, 1.42), (0.25, 0.7), 2.6, '#FFC98A', 'recorte-quente')
    cam, alvo = K.camera(50, 2.0, None)
    cam.data.shift_y = -0.065  # sobe o quadro: o rodapé do Instagram cobre os últimos 380 px
    cam.data.dof.use_dof = True
    cam.location = C
    alvo.location = (0, 0, 1.46)
    for q, d in ((1, 4.25), (30, 4.25), *((q, d - 0.004) for q, _, d, *_ in passos if q >= 46)):  # o foco anda junto com o aparelho
        cam.data.dof.focus_distance = d
        cam.data.dof.keyframe_insert('focus_distance', frame=q)
    for q, f_ in ((1, 2.0), (40, 2.8), (60, 4.0)):
        cam.data.dof.aperture_fstop = f_
        cam.data.dof.keyframe_insert('aperture_fstop', frame=q)
    return fim


def torre_restaurante(fim=540):
    """O caminho de um prato, em corte: quatro andares empilhados no quadro vertical. Pesou, imprimiu, cobrou, fechou.
    Os números são os da conta de demonstração: 0,586 kg x R$ 69,90 = R$ 40,96; o dia fechou em R$ 287,11."""
    W, H, D, E = 0.62, 0.80, 0.40, 0.022
    base = [i * (H + E) for i in range(4)]  # 0 = térreo
    creme, marinho = K.liso('creme', '#F7ECD8', 0.5), K.liso('marinho', '#0B1A3C', 0.45, verniz=0.2)
    azul, ciano = K.liso('azul', '#0A5CFC', 0.3, verniz=0.6), K.liso('ciano', '#00B8FD', 0.3, verniz=0.6)
    fundos = ['#0B1A3C', '#C9741C', '#F0B33F', '#E8932B']
    for i, z in enumerate(base):
        parede = K.liso(f'fundo{i}', fundos[i], 0.7)
        K.caixa('fundo', (W, 0.02, H), (0, D + 0.01, z + H / 2), parede)
        for s in (-1, 1):
            K.caixa('lateral', (0.004, D, H), (s * (W / 2 - 0.002), D / 2, z + H / 2), parede)
        K.caixa('chao', (W, D, 0.004), (0, D / 2, z + 0.002), parede)
        K.caixa('laje', (W + 2 * E, D + 0.03, E), (0, D / 2, z - E / 2), creme, 0.003)
    K.caixa('laje', (W + 2 * E, D + 0.03, E), (0, D / 2, base[3] + H + E / 2), creme, 0.003)
    for s in (-1, 1):
        K.caixa('coluna', (E, D + 0.03, 4 * (H + E)), (s * (W + E) / 2, D / 2, 2 * (H + E) - E), creme, 0.003)
    K.caixa('rua', (9, 9, 0.02), (0, 0, -E - 0.01), K.liso('rua', '#E9A53C', 0.8))
    K.caixa('ceu', (9, 0.02, 9), (0, 3.0, 4.4), K.liso('ceu', '#E9A53C', 0.9))
    # letreiros em volume, na parede de cada andar
    topo = H - 0.215
    K.letras('Pesou.', (-0.265, D - 0.012, base[3] + topo), 0.190, marinho, 0.016)
    K.letras('Imprimiu.', (-0.268, D - 0.012, base[2] + topo + 0.02), 0.136, marinho, 0.016)
    K.letras('Cobrou.', (-0.265, D - 0.012, base[1] + topo), 0.160, creme, 0.016)
    K.letras('Fechou.', (-0.265, D - 0.012, base[0] + topo), 0.166, creme, 0.016)
    # 3º andar: a balança
    z = base[3] + 0.004
    bal = K.balanca((0, 0.17, z), os.path.join(TELAS3D, 'visor'), 0.0, inicio=22)
    bal.scale = (1.28,) * 3
    pf = K.prato_feito((0, 0.19, 0), 0.150, 0.25)
    repouso = z + (0.085 + 0.0005) * 1.28
    for q, v in ((1, repouso + 1.05), (24, repouso + 1.05)):
        pf.location.z = v; pf.keyframe_insert('location', index=2, frame=q)
    for q in range(25, 41):  # queda livre de verdade
        t = (q - 24) / 30
        v = repouso + 1.05 - 0.5 * 9.81 * t * t
        pf.location.z = max(repouso, v); pf.keyframe_insert('location', index=2, frame=q)
        if v <= repouso:
            bate = q
            break
    for k, v in ((2, 0.016), (4, 0.0), (6, 0.005), (8, 0.0)):
        pf.location.z = repouso + v; pf.keyframe_insert('location', index=2, frame=bate + k)
    pf.rotation_euler.x = math.radians(9)
    prato = bpy.data.objects[bal['prato']]
    for k, v in ((0, 0.081), (1, 0.074), (4, 0.082), (7, 0.079), (10, 0.080)):
        prato.location.z = v; prato.keyframe_insert('location', index=2, frame=bate + k)
    # 2º andar: a impressora e a nota da balança
    z = base[2] + 0.004
    K.caixa('impressora', (0.30, 0.17, 0.155), (0, 0.17, z + 0.0775), K.liso('impressora', '#20242C', 0.35, verniz=0.4), 0.020, 5)
    K.caixa('fenda', (0.225, 0.010, 0.002), (0, 0.130, z + 0.1555), K.liso('fenda', '#020305', 0.9))
    K.caixa('led', (0.014, 0.003, 0.006), (0.105, 0.0845, z + 0.115), K.emissor('led', '#59F0A0', 6), 0.001)
    larg = 0.205
    nota = K.vazio('nota-eixo')
    folha = K.nota(os.path.join(TELAS, 'restaurante', 'balanca-nota.jpg').replace(os.sep, '/'), (0, 0, 0), larg, 864 / 660, nota, 0.006)
    alt = larg * 864 / 660
    x0, y0 = 0.0, 0.130
    imp = 126  # quadro em que a impressão começa
    nota.location = (x0, y0, z + 0.150 - alt); nota.keyframe_insert('location', frame=1); nota.keyframe_insert('location', frame=imp)
    for i in range(1, 13):  # o papel sobe aos trancos, linha por linha
        nota.location.z = z + 0.150 - alt + (alt + 0.002) * i / 12
        nota.keyframe_insert('location', frame=imp + i * 2.4)
    solta = imp + 44
    # a nota salta da impressora e cai para o caixa, girando
    z1 = base[1] + 0.004
    # frente da laje, mergulho e pouso apoiada no monitor
    for q, p in ((solta, (0, y0, z + 0.152)), (solta + 7, (0, -0.06, z + 0.175)), (solta + 13, (0.02, -0.16, z + 0.02)), (solta + 24, (0.10, -0.15, z1 + 0.30)), (solta + 32, (0.145, 0.085, z1 + 0.035)), (solta + 35, (0.145, 0.095, z1 + 0.002))):
        nota.location = p; nota.keyframe_insert('location', frame=q)
    for q, r in ((solta, (0, 0, 0)), (solta + 7, (-14, 0, 6)), (solta + 24, (26, 10, 24)), (solta + 35, (-13, 0, -14))):
        nota.rotation_euler = [math.radians(a) for a in r]; nota.keyframe_insert('rotation_euler', frame=q)
    for q, e in ((solta + 13, 1.0), (solta + 32, 0.78)):
        nota.scale = (e, e, e); nota.keyframe_insert('scale', frame=q)
    # 1º andar: o caixa
    chega = solta + 35
    mon = K.monitor(os.path.join(TELAS3D, 'caixa'), (-0.055, 0.235, z1), 0.455, giro=0.0, inicio=chega - 2)
    laser = K.caixa('laser', (0.13, 0.0008, 0.0022), (0, 0, 0), K.emissor('laser', '#FF2A1A', 26))
    laser.parent = nota
    for q, v, vis in ((1, 0.19, True), (chega + 1, 0.19, False), (chega + 11, 0.07, False), (chega + 12, 0.07, True)):
        laser.location = (0, -0.010, v); laser.keyframe_insert('location', frame=q)
        laser.hide_render = vis; laser.keyframe_insert('hide_render', frame=q)
    # térreo: as formas de pagamento do dia viram barras
    z0 = base[0] + 0.004
    desce2 = chega + 122
    K.letras('R$ 287,11', (-0.262, D - 0.012, base[0] + topo - 0.125), 0.094, ciano, 0.010)
    for i, (nome, v) in enumerate((('Pix', 166.83), ('Dinheiro', 59.78), ('Crédito', 33.0), ('Débito', 27.5))):
        x = -0.2175 + i * 0.145
        h = 0.335 * v / 166.83
        b = K.caixa('barra', (0.108, 0.12, h), (0, 0, h / 2), azul if i % 2 == 0 else ciano, 0.004, 3)
        eixo_b = K.vazio('barra-eixo', (x, 0.20, z0)); b.parent = eixo_b
        ini = desce2 + 10 + i * 4
        for q, e in ((1, 0.004), (ini, 0.004), (ini + 9, 1.10), (ini + 13, 0.97), (ini + 17, 1.0)):
            eixo_b.scale = (1, 1, e); eixo_b.keyframe_insert('scale', frame=q)
        K.letras(nome, (x, 0.045, z0 + 0.012), 0.0315, creme, 0.004, 'Bricolage-Media', 'CENTER', chanfro=0.0003)
    # os vizinhos: a mesma rua tem clínica, spa e barbearia. Só aparecem quando a câmera recua.
    def vizinho(lado, cores, pecas):
        cx = lado * (W + 2 * E + 0.10)
        for i, zb in enumerate(base):
            parede = K.liso('viz', cores[i], 0.7)
            K.caixa('fundo', (W, 0.02, H), (cx, D + 0.01, zb + H / 2), parede)
            for s in (-1, 1):
                K.caixa('lateral', (0.004, D, H), (cx + s * (W / 2 - 0.002), D / 2, zb + H / 2), parede)
            K.caixa('chao', (W, D, 0.004), (cx, D / 2, zb + 0.002), parede)
            K.caixa('laje', (W + 2 * E, D + 0.03, E), (cx, D / 2, zb - E / 2), creme, 0.003)
            pecas[i]((cx, 0.20, zb + 0.004))
        K.caixa('laje', (W + 2 * E, D + 0.03, E), (cx, D / 2, base[3] + H + E / 2), creme, 0.003)
        for s in (-1, 1):
            K.caixa('coluna', (E, D + 0.03, 4 * (H + E)), (cx + s * (W + E) / 2, D / 2, 2 * (H + E) - E), creme, 0.003)

    def modelo(nome, tam, regra=None):
        def poe(p):
            o = K.importa(nome, tam); o.location = p
            if regra:
                K.acabamento(o, regra)
        return poe

    ambar, louca = K.vidro('ambar', '#C9742B', 0.03, 1.5), K.liso('louca-viz', '#F4F0EC', 0.22, verniz=0.8)
    vizinho(-1, ['#4B3F86', '#1C4E7E', '#9B8AE0', '#4A9BE0'], [
        modelo('velas', 0.34), modelo('pote', 0.34, lambda n: louca), lambda p: pedras(p, 2.7),
        modelo('serum', 0.52, lambda n: ambar if 'lass' in n else marinho if 'ubber' in n else creme)])
    vizinho(1, ['#1C4538', '#23795A', '#C07A45', '#2C8C69'], [
        lambda p: K.pote_pomada(p).__setattr__('scale', (4.2,) * 3), lambda p: K.pincel(p, 4.4), lambda p: K.importa('toalha', 0.42).__setattr__('location', p),
        lambda p: K.poste_barbeiro(p, 0.60, (0, fim))])
    # no fim a câmera recua, mostra os quatro andares de uma vez, e a porta de aço da Mazzi fecha o quadro
    recua = desce2 + 62
    desce_porta = recua + 50
    altura = 4 * (H + E)
    zc = altura / 2 + 0.03
    eixo, laminas = K.porta(1.9, 3.1, None, 2)
    laminas[0].data.materials.clear()
    marca = dict(arquivo=os.path.join(MARCA, 'completa-branca.png'), prop=1064 / 4188)
    laminas[0].data.materials.append(K.tinta('tinta-porta', '#0A5CFC', marca=marca, porta=eixo, marca_z=1.62, marca_larg=0.78, gasto=0.15))
    eixo.location.y = -3.0
    # forro atrás das lâminas: sem ele, a luz da cena passava pelos encaixes e riscava a porta em movimento
    forro = K.caixa('forro', (1.9, 0.01, 3.1), (0, 0.05, 1.55), K.liso('forro', '#0A3FB0', 0.7)); forro.parent = eixo
    pe = zc - 1.40
    K.mover_porta(eixo, laminas, [(1, pe + 3.4), (desce_porta, pe + 3.0), (desce_porta + 32, pe, 'QUAD', 'EASE_IN'), (desce_porta + 36, pe + 0.03), (desce_porta + 40, pe)])
    # luz: sol duro de um lado, céu claro do outro
    K.rua('photo_studio_01', 30, 0.55)
    K.sol((0.46, 1.0, -0.30), 4.4, '#FFE9CF', 1.0)
    K.painel((-1.6, -2.6, 2.4), (0, 0.1, 1.6), (1.4, 3.4), 60, '#FFF3E2', 'frente')
    cam, alvo = K.camera(70, 11, None)
    cam.data.dof.use_dof = False
    meio = [b + H * 0.48 for b in base]
    perto, longe = -2.18, -6.95
    plano = [(1, meio[3] + 0.05, perto), (24, meio[3], perto), (bate, meio[3], perto + 0.03), (118, meio[3], perto + 0.06),
             (130, meio[2], perto), (solta + 4, meio[2], perto + 0.05), (solta + 30, meio[1], perto), (chega + 116, meio[1], perto + 0.07),
             (desce2 + 10, meio[0], perto), (recua, meio[0], perto + 0.05), (recua + 34, zc, longe), (fim, zc, longe + 0.45)]
    for q, zc, y in plano:
        cam.location = (0, y, zc); cam.keyframe_insert('location', frame=q)
        alvo.location = (0, 0.2, zc); alvo.keyframe_insert('location', frame=q)
    for ob in (cam, alvo):
        for fc in ob.animation_data.action.fcurves:
            for k in fc.keyframe_points:
                k.interpolation = 'BEZIER'
                k.handle_left_type = k.handle_right_type = 'AUTO_CLAMPED'
    print('MARCOS', dict(bate=bate, impressao=imp, solta=solta, chega=chega, barras=desce2 + 10, recua=recua, porta=desce_porta, fechou=desce_porta + 32))
    return fim


TOMADAS = {
    'abertura-clinica': lambda: abertura('clinica'),
    'abertura-restaurante': lambda: abertura('restaurante'),
    'abertura-spa': lambda: abertura('spa'),
    'abertura-barbearia': lambda: abertura('barbearia'),
    'fechamento': fechamento,
    'noite-agenda': noite_agenda,
    'torre-restaurante': torre_restaurante,
    'celular-barbearia': lambda: celular_balcao('barbearia', CELULAR + '/dono-agenda.png'),
    'celular-restaurante': lambda: celular_balcao('restaurante', CELULAR + '/restaurantes-delivery.png', 0.28),
    'celular-clinica': lambda: celular_balcao('clinica', CELULAR + '/clinicas-hoje.png', 0.30),
    'celular-spa': lambda: celular_balcao('spa', CELULAR + '/spas-oficina.png', -0.30),
}


def principal():
    ap = argparse.ArgumentParser()
    ap.add_argument('tomada')
    ap.add_argument('--quadros', default='')
    ap.add_argument('--amostras', type=int, default=96)
    ap.add_argument('--escala', type=int, default=100)
    ap.add_argument('--exposicao', type=float, default=0.0)
    ap.add_argument('--recorte', default='', help='x0,x1,y0,y1 em fração do quadro (y a partir de baixo): refaz só um pedaço, para consertar um detalhe sem refazer a tomada')
    ap.add_argument('--saida', required=True)
    a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
    K.limpar()
    fim = TOMADAS[a.tomada]()
    pasta = os.path.abspath(a.saida)
    os.makedirs(pasta, exist_ok=True)
    K.configurar(os.path.join(pasta, f'{a.tomada}-'), 1, fim, a.amostras, a.escala, exposicao=a.exposicao)
    s = bpy.context.scene
    if a.recorte:
        s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = (float(v) for v in a.recorte.split(','))
        s.render.use_border = s.render.use_crop_to_border = True
    if ',' in a.quadros or (a.quadros and '-' not in a.quadros):
        for q in (int(x) for x in a.quadros.split(',')):
            s.frame_set(q)
            s.render.filepath = os.path.join(pasta, f'{a.tomada}-{q:04d}.png')
            bpy.ops.render.render(write_still=True)
    else:
        if a.quadros:
            s.frame_start, s.frame_end = (int(x) for x in a.quadros.split('-'))
        bpy.ops.render.render(animation=True)


principal()
