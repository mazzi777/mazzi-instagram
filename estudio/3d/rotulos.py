"""O que vai escrito nos objetos 3D: o visor da balança, o giz da lousa, a folha da prancheta e o relógio sem marca de fábrica.

python estudio/3d/rotulos.py      (grava em marketing/estudio-3d/rotulos; RECURSOS_3D muda a pasta)
"""
import os
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

RAIZ = pathlib.Path(__file__).resolve().parents[2]
RECURSOS = pathlib.Path(os.environ.get('RECURSOS_3D', RAIZ.parents[1] / 'marketing' / 'estudio-3d'))
SAIDA = RECURSOS / 'rotulos'
sys.path.insert(0, str(RAIZ / 'estudio' / 'telas'))
from anima import FONTE, digito  # o mesmo dígito do visor animado



def visor():
    im = Image.new('RGB', (900, 220), (5, 9, 14))
    d = ImageDraw.Draw(im)
    x = 116
    for i, c in enumerate('0586'):
        digito(d, x, 34, 96, 152, c, (120, 214, 255), (14, 24, 34))
        if i == 0:
            d.polygon([(x + 106, 166), (x + 126, 166), (x + 118, 206), (x + 104, 206)], fill=(120, 214, 255))
            x += 20
        x += 126
    d.text((x + 10, 118), 'kg', font=FONTE, fill=(120, 214, 255))
    im.save(SAIDA / 'visor.png')


def lousa():
    """Giz: a letra perde tinta no grão da lousa."""
    im = Image.new('L', (900, 760), 0)
    d = ImageDraw.Draw(im)
    for texto, y, tam in (('Prato vazio', 60, 196), ('420 g', 330, 330)):
        f = ImageFont.truetype(str(RECURSOS / 'fontes' / 'Caveat.ttf'), tam)  # licença OFL (Google Fonts)
        f.set_variation_by_axes([700])
        d.text((450 - d.textlength(texto, font=f) / 2, y), texto, font=f, fill=235)
    d.line([(250, 300), (660, 288)], fill=200, width=9)
    a = np.asarray(im).astype(np.float32)
    grao = np.asarray(Image.fromarray(np.random.default_rng(7).integers(0, 256, (380, 450), np.uint8)).resize((900, 760), Image.BICUBIC)).astype(np.float32) / 255
    a *= np.clip(0.55 + grao * 0.75, 0, 1)
    Image.merge('RGBA', [Image.new('L', im.size, v) for v in (246, 243, 234)] + [Image.fromarray(a.astype(np.uint8))]).save(SAIDA / 'lousa.png')


def ficha():
    im = Image.new('RGB', (840, 1140), '#FBFAF6')
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((90, 190, 520, 236), 10, fill='#1B2130')
    for i in range(7):
        y = 340 + i * 102
        d.rounded_rectangle((90, y, 146, y + 56), 10, outline='#1B2130', width=7)
        if i < 3:
            d.line([(100, y + 26), (116, y + 44), (152, y - 6)], fill='#0A5CFC', width=11, joint='curve')
        d.rounded_rectangle((190, y + 18, 190 + (470, 380, 520, 430, 350, 500, 400)[i], y + 38), 8, fill='#B9C0CC')
    im.save(SAIDA / 'ficha.png')


def comanda():
    """A via do pedido grampeada na sacola do delivery (os mesmos dados de exemplo da tela)."""
    im = Image.new('RGB', (560, 760), '#FCFBF7')
    d = ImageDraw.Draw(im)
    f = lambda t: ImageFont.truetype(str(RECURSOS / 'fontes' / 'Bricolage-ExtraBold.ttf'), t)
    m = lambda t: ImageFont.truetype(str(RECURSOS / 'fontes' / 'Bricolage-Media.ttf'), t)
    d.text((44, 40), 'Pedido', font=m(50), fill='#1B2130')
    d.text((516 - d.textlength('0131', font=f(92)), 8), '0131', font=f(92), fill='#1B2130')
    d.line([(44, 138), (516, 138)], fill='#1B2130', width=5)
    for i, (a, b) in enumerate((('2x Marmitex', '49,80'), ('1x Refrigerante', '6,50'), ('Entrega', '5,00'))):
        d.text((44, 176 + i * 70), a, font=m(38), fill='#1B2130')
        d.text((516 - d.textlength(b, font=m(38)), 176 + i * 70), b, font=m(38), fill='#1B2130')
    for x in range(44, 516, 22):
        d.line([(x, 410), (x + 12, 410)], fill='#1B2130', width=4)
    d.text((44, 452), 'Total', font=m(50), fill='#1B2130')
    d.text((516 - d.textlength('61,30', font=f(84)), 430), '61,30', font=f(84), fill='#1B2130')
    d.text((44, 590), 'Camila Rocha', font=f(44), fill='#1B2130')
    d.text((44, 650), 'Rua Goiás, 88, apto 32', font=m(38), fill='#1B2130')
    im.save(SAIDA / 'comanda.png')


def relogio():
    im = Image.open(RECURSOS / 'poly' / 'wall_clock' / 'textures' / 'wall_clock_diff_1k.jpg').convert('RGB')
    im.paste(im.crop((312, 606, 374, 664)), (248, 606))  # a marca de fábrica some embaixo do próprio mostrador
    im.save(SAIDA / 'relogio.png')


def piso():
    """O cavalete original vem escrito em inglês."""
    im = Image.open(RECURSOS / 'poly' / 'WetFloorSign_01' / 'textures' / 'WetFloorSign_01_diff_1k.jpg').convert('RGB')
    amarelo = im.getpixel((600, 500))

    def faixa(t, largura):
        """A palavra desenhada grande e espremida na largura que cabe na chapa."""
        f = ImageFont.truetype(str(RECURSOS / 'fontes' / 'Bricolage-Condensada.ttf'), 160)
        x0, y0, x1, y1 = f.getbbox(t)
        g = Image.new('RGB', (x1 - x0, y1 - y0), amarelo)
        ImageDraw.Draw(g).text((-x0, -y0), t, font=f, fill=(32, 30, 22))
        m = Image.new('RGB', (150, 40), amarelo)
        m.paste(g.resize((largura, 29), Image.LANCZOS), ((150 - largura) // 2, 5))
        return m
    for giro, cuidado, molhado, bolas in ((180, (54, 594), (54, 392), (70, 330, 192, 384)), (90, (128, 817), (328, 817), (380, 832, 436, 956))):
        im.paste(Image.new('RGB', (bolas[2] - bolas[0], bolas[3] - bolas[1]), amarelo), bolas[:2])
        for t, largura, onde in (('CUIDADO', 112, cuidado), ('PISO MOLHADO', 142, molhado)):
            im.paste(faixa(t, largura).rotate(giro, expand=True), onde)
    im.save(SAIDA / 'piso.png')


if __name__ == '__main__':
    SAIDA.mkdir(parents=True, exist_ok=True)
    visor(), lousa(), ficha(), comanda(), relogio(), piso()
