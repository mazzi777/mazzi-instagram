# Sequências de imagem para as telas dos aparelhos 3D (o Blender lê a pasta como textura animada).
# As telas são as reais do sistema, nas contas de demonstração, com dados fictícios. O que se anima é o uso:
# toque, digitação, troca de tela, contagem do visor. Nada é inventado na interface.
#   python estudio/telas/anima.py agendar <saida>     fluxo do agendamento da barbearia no celular
#   python estudio/telas/anima.py visor <saida>       visor da balança: 0,000 -> 0,586 kg
#   python estudio/telas/anima.py caixa <saida>       caixa do restaurante no monitor
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
TELAS = os.environ.get('TELAS_SISTEMA', os.path.normpath(os.path.join(AQUI, '..', '..', '..', '..', 'marketing', 'motion-graphics', 'public', 'vendas')))
CAIXA = os.environ.get('TELAS_CAIXA', os.path.normpath(os.path.join(AQUI, '..', '..', '..', '..', 'marketing', 'estudio-3d', 'telas-caixa')))  # estudio/telas/capturar.mjs <pasta> caixa
CELULAR = os.environ.get('TELAS_CELULAR', os.path.normpath(os.path.join(AQUI, '..', '..', '..', '..', 'marketing', 'estudio-3d', 'telas-celular')))  # estudio/telas/capturar.mjs


def suave(t):
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 4


def meio(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def abre(nome, tam):
    return Image.open(os.path.join(TELAS, nome)).convert('RGB').resize(tam, Image.LANCZOS)


def toque(im, x, y, f, dur=12):
    """Dedo: o círculo encolhe até encostar e solta uma onda."""
    if f < 0 or f > dur + 8:
        return im
    cam = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(cam)
    W = im.size[0]
    if f <= dur:
        t = meio(f / dur)
        r = W * (0.075 - 0.030 * t)
        d.ellipse((x - r, y - r, x + r, y + r), fill=(15, 23, 42, int(70 + 60 * t)), outline=(255, 255, 255, int(200 * t)), width=max(2, W // 200))
    else:
        t = (f - dur) / 8
        r = W * (0.045 + 0.09 * suave(t))
        d.ellipse((x - r, y - r, x + r, y + r), outline=(15, 23, 42, int(150 * (1 - t))), width=max(2, W // 130))
    return Image.alpha_composite(im.convert('RGBA'), cam).convert('RGB')


def aperta(im, caixa, forca, raio):
    """O alvo escurece um pouco quando o dedo encosta."""
    if forca <= 0:
        return im
    m = Image.new('L', im.size, 0)
    ImageDraw.Draw(m).rounded_rectangle(caixa, raio, fill=int(255 * 0.16 * forca))
    return Image.composite(Image.new('RGB', im.size, (15, 23, 42)), im, m)


def desliza(a, b, t):
    """Tela nova entra pela direita; a antiga recua e escurece, como no celular."""
    W, H = a.size
    t = suave(t)
    fundo = Image.new('RGB', a.size, (12, 16, 24))
    fundo.paste(Image.blend(a, Image.new('RGB', a.size, (12, 16, 24)), 0.35 * t), (int(-W * 0.28 * t), 0))
    x = int(W * (1 - t))
    sombra = Image.new('L', a.size, 0)
    ImageDraw.Draw(sombra).rectangle((x - W // 16, 0, x, H), fill=int(110 * (1 - t)))
    fundo = Image.composite(Image.new('RGB', a.size, (0, 0, 0)), fundo, sombra.filter(ImageFilter.GaussianBlur(W // 40)))
    fundo.paste(b, (x, 0))
    return fundo


def salva(quadros, saida):
    os.makedirs(saida, exist_ok=True)
    for i, q in enumerate(quadros, 1):
        q.save(os.path.join(saida, f't-{i:04d}.jpg'), quality=93, subsampling=0)
    # o Blender pede o quadro 0 antes de a tela começar: fica parada na primeira imagem
    quadros[0].save(os.path.join(saida, 't-0000.jpg'), quality=93, subsampling=0)
    print(len(quadros), 'quadros em', saida)


def agendar(saida, W=780):
    H = round(W * 2532 / 1170)
    alvos = json.load(open(os.path.join(CELULAR, 'alvos.json')))
    cel = lambda n: Image.open(os.path.join(CELULAR, f'{n}.png')).convert('RGB').resize((W, H), Image.LANCZOS)
    t = {i: cel(f'ag-{i}') for i in range(1, 6)}
    # o link da tela 5 é de uma conta de demonstração, mas não precisa aparecer inteiro
    x0, y0, x1, y1 = (int(v) for v in (W * 0.085, H * 0.578, W * 0.92, H * 0.672))
    t[5].paste(t[5].crop((x0, y0, x1, y1)).filter(ImageFilter.GaussianBlur(W / 55)), (x0, y0))

    def alvo(i):
        a = alvos[f'ag-{i}']
        return (a['x'] * W, a['y'] * H, (a['x'] + a['w']) * W, (a['y'] + a['h']) * H)

    q = []
    escura = Image.new('RGB', (W, H), (2, 3, 6))
    for f in range(8):  # acende
        q.append(Image.blend(escura, t[1], suave(f / 7)))

    def passo(i, espera, base=None):
        base = base or t[i]
        c = alvo(i)
        cx, cy = (c[0] + c[2]) / 2, (c[1] + c[3]) / 2
        for _ in range(espera):
            q.append(base)
        for f in range(17):
            im = aperta(base, c, meio((f - 7) / 5), W // 45)
            q.append(toque(im, cx, cy, f, 10))
        for f in range(1, 13):
            q.append(desliza(base, t[i + 1], f / 12))

    passo(1, 26)
    passo(2, 14)
    passo(3, 20)
    # digitação: a tela 4 com os campos vazios vai recebendo o texto
    vazio = cel('ag-4-vazia')
    campo = [(W * (a['x'] + 0.012), H * (a['y'] + 0.006), W * (a['x'] + a['w'] - 0.012), H * (a['y'] + a['h'] - 0.006)) for a in (alvos['nome'], alvos['whats'])]
    q[-12:] = [desliza(t[3], vazio, f / 12) for f in range(1, 13)]
    larg = [W * 0.290, W * 0.335]
    atual = vazio
    for c, l in zip(campo, larg):
        for f in range(1, 15):
            im = atual.copy()
            ImageDraw.Draw(im).rectangle(c, fill=(255, 255, 255))  # o exemplo cinza some na primeira letra
            x = int(c[0] + (l + W * 0.012) * round(f / 14 * 12) / 12)
            im.paste(t[4].crop((int(c[0]), int(c[1]), x, int(c[3]))), (int(c[0]), int(c[1])))
            if f % 6 < 4 and f < 14:
                ImageDraw.Draw(im).rectangle((x + 1, c[1] + H * 0.009, x + 3, c[3] - H * 0.009), fill=(15, 23, 42))
            q.append(im)
        atual = q[-1]
    passo(4, 8, t[4])
    # a tela 5 entra com o visto se desenhando
    cx, cy, r = W * 0.5, H * 0.1325, W * 0.064
    limpo = t[5].copy()
    ImageDraw.Draw(limpo).ellipse((cx - r, cy - r, cx + r, cy + r), fill=t[5].getpixel((int(cx), int(cy + r * 1.35))))
    q[-12:] = [desliza(t[4], limpo, f / 12) for f in range(1, 13)]
    for f in range(1, 13):
        e = suave(f / 12) * (1 + 0.12 * math.sin(math.pi * f / 12))
        corte = t[5].crop((int(cx - r), int(cy - r), int(cx + r), int(cy + r)))
        n = max(2, int(2 * r * e))
        im = limpo.copy()
        im.paste(corte.resize((n, n), Image.LANCZOS), (int(cx - n / 2), int(cy - n / 2)))
        q.append(im)
    q += [t[5]] * 40
    salva(q, saida)


FONTE = ImageFont.truetype(os.path.join(os.environ.get('RECURSOS_3D', os.path.normpath(os.path.join(AQUI, '..', '..', '..', '..', 'marketing', 'estudio-3d'))), 'fontes', 'Bricolage-Media.ttf'), 72)
SEG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', ' ': ''}


def digito(d, x, y, w, h, n, cor, apagado):
    e = h * 0.105
    g = {
        'a': [(x + e, y), (x + w - e, y), (x + w - 2 * e, y + e), (x + 2 * e, y + e)],
        'd': [(x + 2 * e, y + h - e), (x + w - 2 * e, y + h - e), (x + w - e, y + h), (x + e, y + h)],
        'g': [(x + 1.6 * e, y + h / 2 - e / 2), (x + w - 1.6 * e, y + h / 2 - e / 2), (x + w - e, y + h / 2), (x + w - 1.6 * e, y + h / 2 + e / 2), (x + 1.6 * e, y + h / 2 + e / 2), (x + e, y + h / 2)],
        'f': [(x, y + e * 0.7), (x + e, y + 1.7 * e), (x + e, y + h / 2 - e), (x, y + h / 2 - e * 0.3)],
        'b': [(x + w, y + e * 0.7), (x + w - e, y + 1.7 * e), (x + w - e, y + h / 2 - e), (x + w, y + h / 2 - e * 0.3)],
        'e': [(x, y + h / 2 + e * 0.3), (x + e, y + h / 2 + e), (x + e, y + h - 1.7 * e), (x, y + h - e * 0.7)],
        'c': [(x + w, y + h / 2 + e * 0.3), (x + w - e, y + h / 2 + e), (x + w - e, y + h - 1.7 * e), (x + w, y + h - e * 0.7)],
    }
    for k, p in g.items():
        d.polygon(p, fill=cor if k in SEG[n] else apagado)


def visor(saida, chega=20, fim=60, W=900, H=220):
    """0,000 kg até 0,586 kg, passando do ponto e assentando como balança de verdade."""
    q = []
    for f in range(fim):
        if f < chega:
            g = 0
        else:
            t = f - chega
            g = 586 * (1 - math.exp(-t / 3.2) * math.cos(t * 0.75))
            g = 586 if t > 22 else max(0, g)
        im = Image.new('RGB', (W, H), (5, 9, 14))
        d = ImageDraw.Draw(im)
        s = f'{int(round(g)):04d}'
        x = 116
        for i, c in enumerate(s):
            digito(d, x, 34, 96, 152, c, (120, 214, 255), (14, 24, 34))
            if i == 0:
                d.polygon([(x + 106, 166), (x + 126, 166), (x + 118, 206), (x + 104, 206)], fill=(120, 214, 255))  # vírgula
                x += 20
            x += 126
        d.text((x + 10, 118), 'kg', font=FONTE, fill=(120, 214, 255))  # sem luzes de estado: ao lado do número elas se leem como sinal de menos
        q.append(im)
    salva(q, saida)


def caixa(saida, W=1440, H=900):
    """Caixa do restaurante. O quadro fecha no pedaço que interessa: a tela inteira não se lê no celular de quem assiste."""
    t = [Image.open(os.path.join(CAIXA, f'caixa-{i}.png')).convert('RGB') for i in range(4)]
    alvos = json.load(open(os.path.join(CAIXA, 'alvos.json')))
    LW, LH = t[0].size
    VENDA, RECEBER = (0.205, 0.162, 0.515), (0.235, 0.235, 0.530)

    def corta(im, a, b=None, k=0.0):
        x, y, l = a if b is None else tuple(p + (q_ - p) * suave(k) for p, q_ in zip(a, b))
        return im.crop((int(x * LW), int(y * LH), int((x + l) * LW), int((y + l) * LH))).resize((W, H), Image.LANCZOS)

    def ponto(alvo, a):
        b = alvos[alvo]
        return (b['x'] + b['w'] / 2 - a[0]) / a[2] * W, (b['y'] + b['h'] / 2 - a[1]) / a[2] * H

    v0, v1, v3 = (corta(t[i], VENDA) for i in (0, 1, 3))
    r2 = corta(t[2], RECEBER)
    q = [v0] * 14
    for f in range(1, 7):
        q.append(Image.blend(v0, v1, meio(f / 6)))
    q += [v1] * 14
    x, y = ponto('caixa-1', VENDA)
    for f in range(17):
        q.append(toque(v1, x, y, f, 10))
    for f in range(1, 11):
        q.append(corta(Image.blend(t[1], t[2], min(1, f / 5)), VENDA, RECEBER, f / 10))
    q += [r2] * 14
    x, y = ponto('caixa-2', RECEBER)
    for f in range(17):
        q.append(toque(r2, x, y, f, 10))
    for f in range(1, 11):
        q.append(corta(Image.blend(t[2], t[3], min(1, f / 5)), RECEBER, VENDA, f / 10))
    q += [v3] * 40
    salva(q, saida)


if __name__ == '__main__':
    {'agendar': agendar, 'visor': visor, 'caixa': caixa}[sys.argv[1]](sys.argv[2])
