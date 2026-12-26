"""Porta de aço fechada em tela cheia, na cor de cada ramo: fundo do letreiro, transição dos vídeos e fecho das peças.

blender -b --factory-startup -noaudio -P estudio/3d/portas.py -- todos --luz dia,noite --saida pasta
Além das cores dos ramos, sai a mesma porta em creme e em tinta escura: o texto "pintado" é essa imagem recortada na
forma das letras (background-clip: text), então o relevo das lâminas passa por dentro da letra.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import kit as K

CORES = {'clinica': '#4A9BE0', 'restaurante': '#E8A33B', 'spa': '#9B8AE0', 'barbearia': '#23795A', 'mazzi': '#0A5CFC', 'creme': '#F6EFE2', 'tinta': '#0C1428'}
LARG, ALT = 1080, 2060  # 1920 de porta, a soleira e uma folga transparente embaixo


def luzes(qual):
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']:
        bpy.data.objects.remove(o, do_unlink=True)
    if qual == 'dia':
        K.rua('photo_studio_01', 30, 0.55)
        K.sol((0.46, 1.0, -0.42), 3.6, '#FFE9CF', 1.0)
        K.painel((-1.5, -2.4, 2.3), (0, 0, 1.0), (1.2, 3.0), 42, '#FFF3E2', 'frente')
    else:
        K.rua('photo_studio_01', 30, 0.05)
        for x in (-0.34, 0.34):
            K.painel((x, -1.25, 2.55), (x * 0.8, 0.0, 0.75), (0.16, 0.16), 34, '#FFE2B8', 'luminaria')
        K.painel((-2.2, -2.9, 1.2), (0, 0, 0.7), (1.6, 1.8), 26, '#8FB2FF', 'lua')


def principal():
    p = argparse.ArgumentParser()
    p.add_argument('cores')
    p.add_argument('--luz', default='dia,noite')
    p.add_argument('--saida', required=True)
    p.add_argument('--amostras', type=int, default=128)
    p.add_argument('--escala', type=int, default=100)
    a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])
    nomes = list(CORES) if a.cores == 'todos' else a.cores.split(',')
    os.makedirs(a.saida, exist_ok=True)
    K.limpar()
    eixo, laminas = K.porta(1.9, 2.6, None, 2)
    cam, alvo = K.camera(70, 11, None)
    cam.data.dof.use_dof = False
    metro = 1.05  # largura da porta que cabe nos 1080 px
    zc = (ALT / LARG) * metro / 2 - 0.022
    cam.location, alvo.location = (0, -3.95, zc), (0, 0.2, zc)
    for luz in a.luz.split(','):
        luzes(luz)
        for nome in nomes:
            laminas[0].data.materials.clear()
            laminas[0].data.materials.append(K.tinta(f'porta-{nome}', CORES[nome], gasto=0.12))
            K.configurar(os.path.join(a.saida, f'{nome}-{luz}'), 1, 1, a.amostras, a.escala, LARG, ALT, borrao=False, transparente=True, visual='AgX - Medium High Contrast')
            bpy.context.scene.render.use_overwrite = True
            bpy.context.scene.render.filepath = os.path.join(os.path.abspath(a.saida), f'{nome}-{luz}.png')
            bpy.ops.render.render(write_still=True)
            print('PORTA', nome, luz, flush=True)


principal()
