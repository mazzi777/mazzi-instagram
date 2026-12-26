"""Leva os renders das fachadas (fachadas.sh) para arquivos leves de site e de peça.

python estudio/3d/exportar-fachadas.py <pasta dos PNG> <pasta de saída> [ramo ...]

Para cada ramo saem, em WebP (o AVIF não ficou menor nestas imagens): <ramo> e <ramo>-cel (loja aberta), <ramo>-porta e <ramo>-porta-cel (só a porta de
aço, para deslizar por cima), <ramo>-noite e <ramo>-noite-cel (fechada, placa acesa), <ramo>-rua e <ramo>-rua-porta
(a loja sozinha, para a rua com todos os ramos). E cores.json, com a cor medida da parede de cada um.
O sol do render deixa a parede acinzentada: a cor volta por saturação só no matiz da própria parede.
"""
import colorsys, json, pathlib, sys
import numpy as np
from PIL import Image

RAMOS = 'clinicas restaurantes spas barbearias mercadinhos veterinarias oficinas personal imobiliarias advocacia contabilidade mazzi'.split()
# Quanto a parede ganha de cor além do resto da imagem (que ganha 1,25).
PAREDE = {'clinicas': 1.45, 'restaurantes': 1.35, 'spas': 1.5, 'barbearias': 1.3, 'mercadinhos': 1.35, 'veterinarias': 1.75,
          'oficinas': 1.25, 'personal': 1.9, 'imobiliarias': 2.1, 'advocacia': 1.4, 'contabilidade': 1.95, 'mazzi': 2.3}
PORTA = {'pc': (49.115, 25.017, 43.77, 63.366), 'cel': (11.393, 55.356, 77.214, 37.727)}
# Reflexo de um ponto de luz que escapa embaixo da placa (x0, y0, x1, y1 em %): coberto com a parede do lado.
PONTO = {'pc': (78.4, 21.0, 80.6, 22.7), 'cel': (63.0, 52.8, 66.8, 54.2)}
RUA = (46.2, 4.6, 97.0, 92.2)  # a loja sozinha, da placa à calçada


def hsv(rgb):
    mx, mn = rgb.max(-1), rgb.min(-1)
    d = np.where(mx - mn == 0, 1e-6, mx - mn)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    return h


def cor(im, matiz, forca):
    """Saturação 1,25 em tudo e `forca` em quem tem o matiz da parede (janela de 40°, com transição)."""
    a = np.asarray(im, dtype=np.float32) / 255
    dist = np.abs((hsv(a) - matiz + .5) % 1 - .5) * 360
    perto = np.clip((60 - dist) / 25, 0, 1)[..., None]
    k = 1.25 + (forca - 1.25) * perto
    cinza = (a * (.299, .587, .114)).sum(-1, keepdims=True)
    return Image.fromarray((np.clip(cinza + (a - cinza) * k, 0, 1) * 255 + .5).astype(np.uint8))


def rec(im, r):
    w, h = im.size
    return im.crop((round(r[0] / 100 * w), round(r[1] / 100 * h), round((r[0] + r[2]) / 100 * w), round((r[1] + r[3]) / 100 * h)))


def tapa(im, q):
    w, h = im.size
    x0, y0, x1, y1 = (round(v / 100 * (w if i % 2 == 0 else h)) for i, v in enumerate(q))
    im.paste(im.crop((x1, y0, x1 + x1 - x0, y1)), (x0, y0))
    return im


def grava(im, saida, nome, largura, qualidade=80):
    if im.width > largura:
        im = im.resize((largura, round(im.height * largura / im.width)), Image.LANCZOS)
    im.save(saida / f'{nome}.webp', quality=qualidade, method=6)
    return round((saida / f'{nome}.webp').stat().st_size / 1024)


def borda(arquivo):
    """Nove cores ao longo da borda de cima do quadro: com elas o site continua a parede para além da imagem."""
    im = Image.open(arquivo).convert('RGB')
    f = im.crop((0, 0, im.width, 6)).resize((9, 1), Image.BOX)
    return ','.join('#%02X%02X%02X' % f.getpixel((i, 0)) for i in range(9))


def main():
    origem, saida = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    saida.mkdir(parents=True, exist_ok=True)
    arq = saida / 'cores.json'
    cores = json.loads(arq.read_text()) if arq.exists() else {}
    for r in sys.argv[3:] or RAMOS:
        abre = lambda suf: Image.open(origem / f'{r}{suf}.png').convert('RGB')
        tem = lambda suf: (origem / f'{r}{suf}.png').exists()
        dia = abre('')
        w, h = dia.size
        m = np.asarray(dia.crop((round(.03 * w), round(.30 * h), round(.34 * w), round(.62 * h))), dtype=np.float32).reshape(-1, 3).mean(0) / 255
        matiz = colorsys.rgb_to_hsv(*m)[0]
        g = lambda im: cor(im, matiz, PAREDE[r])
        peso = {}
        dia = tapa(g(dia), PONTO['pc'])
        peso[''] = grava(dia, saida, r, 1920)
        c = np.asarray(dia.crop((round(.03 * w), round(.30 * h), round(.34 * w), round(.62 * h)))).reshape(-1, 3).mean(0)
        cores[r] = '#%02X%02X%02X' % tuple(round(v) for v in c)
        rua = lambda im: im.crop((round(RUA[0] / 100 * w), round(RUA[1] / 100 * h), round(RUA[2] / 100 * w), round(RUA[3] / 100 * h)))
        peso['-rua'] = grava(rua(dia), saida, f'{r}-rua', 720, 76)
        if tem('-cel'):
            cel = tapa(g(abre('-cel')), PONTO['cel'])
            peso['-cel'] = grava(cel, saida, f'{r}-cel', 1080, 78)
            t = np.asarray(cel.crop((0, 0, cel.width, round(.03 * cel.height)))).reshape(-1, 3).mean(0)
            cores[f'{r}-topo'] = '#%02X%02X%02X' % tuple(round(v) for v in t)
        if tem('-porta'):
            p = rec(g(abre('-porta')), PORTA['pc'])
            peso['-porta'] = grava(p, saida, f'{r}-porta', 876, 74)
            peso['-rua-porta'] = grava(p, saida, f'{r}-rua-porta', 620, 70)
        if tem('-porta-cel'):
            peso['-porta-cel'] = grava(rec(g(abre('-porta-cel')), PORTA['cel']), saida, f'{r}-porta-cel', 834, 74)
        for suf, nome, larg in (('-porta-noite', '-noite', 1920), ('-porta-noite-cel', '-noite-cel', 1080)):
            if tem(suf):
                n = abre(suf)
                peso[nome] = grava(cor(n, matiz, 1.3), saida, r + nome, larg, 78)
                if nome == '-noite':
                    v = np.asarray(n.crop((round(.03 * w), round(.12 * h), round(.34 * w), round(.62 * h)))).reshape(-1, 3).mean(0)
                    cores[f'{r}-noite'] = '#%02X%02X%02X' % tuple(round(x) for x in v)
        for nome in ('', '-noite'):
            if (saida / f'{r}{nome}.webp').exists():
                cores[f'{r}{nome}-borda'] = borda(saida / f'{r}{nome}.webp')
        print(r, cores[r], ' '.join(f'{k or "dia"}={v}k' for k, v in peso.items()), flush=True)
    arq.write_text(json.dumps(cores, indent=1, sort_keys=True) + '\n', newline='\n')


main()
