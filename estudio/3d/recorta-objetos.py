"""PNG do Blender → webp do acervo: esvanece a sombra comprida, corta a sobra e anota onde o objeto pisa.

python estudio/3d/recorta-objetos.py <pasta dos PNG> [nome,nome]
objetos.json: l e a (px do arquivo), centro (x do meio do objeto), pe (y em que ele toca o balcão), corpo (altura sem a sombra).
"""
import json
import pathlib
import sys

import numpy as np
from PIL import Image, ImageFilter

RAIZ = pathlib.Path(__file__).resolve().parents[2] / 'agente' / 'estudio' / 'acervo' / 'objetos'
# ramos em que o objeto faz sentido ("comum" serve a todos) e o que ele é, para quem escolhe
QUEM = {
    'balanca': (['restaurante'], 'balança de quilo com um prato feito e 0,586 kg no visor'),
    'prato': (['restaurante'], 'prato feito'),
    'nota': (['restaurante'], 'notinha impressa da balança, com peso, valor e código de barras'),
    'maquininha': (['comum'], 'maquininha de cartão'),
    'cadeado': (['comum'], 'cadeado fechado, de latão'),
    'registradora': (['restaurante'], 'caixa registradora antiga'),
    'calculadora': (['comum'], 'calculadora de mesa'),
    'caderno': (['comum'], 'fichário de papel'),
    'prancheta': (['comum'], 'prancheta com uma lista de conferir, três itens marcados'),
    'relogio': (['comum'], 'relógio de parede marcando dez e dez'),
    'despertador': (['comum'], 'despertador de mesa'),
    'campainha': (['comum'], 'campainha de recepção, daquelas de bater com a mão'),
    'papelao': (['comum'], 'caixa de papelão fechada, a mercadoria que chegou'),
    'espera': (['comum'], 'cadeira vazia, de sala de espera'),
    'piso': (['comum'], 'cavalete amarelo de piso molhado, fim do expediente'),
    'caixote': (['restaurante'], 'caixote de madeira'),
    'vinho': (['restaurante'], 'garrafas de vinho'),
    'lousa': (['restaurante'], 'lousa de calçada com "Prato vazio 420 g" a giz'),
    'planta': (['comum'], 'vaso de planta'),
    'toalha': (['clinica', 'spa'], 'toalha dobrada'),
    'velas': (['spa'], 'velas'),
    'pedras': (['spa'], 'pedras empilhadas'),
    'frascos': (['clinica', 'spa'], 'frascos de cosmético sem rótulo'),
    'barbearia': (['barbearia'], 'poste listrado, pincel, pomada e navalha'),
    'cadeira': (['barbearia'], 'cadeira de barbeiro'),
    'chave': (['comum'], 'chave de latão'),
    'sacola': (['restaurante'], 'sacola de papel do delivery, com a comanda do pedido grampeada'),
}


def main():
    origem = pathlib.Path(sys.argv[1])
    pes = json.loads((origem / 'pes.json').read_text()) if (origem / 'pes.json').exists() else {}
    RAIZ.mkdir(parents=True, exist_ok=True)
    saida = RAIZ / 'objetos.json'
    ficha = json.loads(saida.read_text(encoding='utf8')) if saida.exists() else {}
    for nome in (sys.argv[2].split(',') if len(sys.argv) > 2 else QUEM):
        im = Image.open(origem / f'{nome}.png').convert('RGBA')
        a = np.asarray(im).astype(np.float32)
        h, w = a.shape[:2]
        d = np.minimum.reduce([np.broadcast_to(np.arange(w), (h, w)), np.broadcast_to(np.arange(w)[::-1], (h, w)), np.broadcast_to(np.arange(h)[:, None], (h, w)), np.broadcast_to(np.arange(h)[::-1][:, None], (h, w))])
        cheio = a[..., 3] > 250
        some = np.clip(d / (w * 0.12), 0, 1)
        some = some * some * (3 - 2 * some)
        # a sombra morre com a distância do objeto: comprida, ela terminaria num corte reto na borda da foto
        perto = Image.fromarray((cheio * 255).astype(np.uint8)).resize((w // 8, h // 8), Image.BILINEAR).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(w / 8 * 0.055)).resize((w, h), Image.BILINEAR)
        some *= np.clip(np.asarray(perto).astype(np.float32) / 255 * 2.2, 0, 1)
        a[..., 3] = np.where(cheio, a[..., 3], a[..., 3] * some)
        ys, xs = np.nonzero(a[..., 3] > 5)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        oy, ox = np.nonzero(cheio)
        pe = pes.get(nome, 0) * h or oy.max()
        rec = Image.fromarray(a[y0:y1, x0:x1].astype(np.uint8), 'RGBA')
        rec.save(RAIZ / f'{nome}.webp', quality=88, method=6)
        ramos, mostra = QUEM[nome]
        ficha[nome] = dict(ramos=ramos, mostra=mostra, l=int(x1 - x0), a=int(y1 - y0), centro=int((ox.min() + ox.max()) / 2 - x0), pe=int(pe - y0), corpo=int(pe - oy.min()))
        print(nome, ficha[nome], (RAIZ / f'{nome}.webp').stat().st_size // 1024, 'KB')
    saida.write_text(json.dumps(dict(sorted(ficha.items())), ensure_ascii=False, indent=1) + '\n', encoding='utf8', newline='\n')


main()
