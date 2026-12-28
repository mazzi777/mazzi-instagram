# Onde há letra em cada foto de tela: a porta de aço usa para não cortar palavra (agente/estudio/encaixe.mjs).
# Uso: python estudio/telas/letras.py agente/estudio/acervo/telas   (acervo.mjs já chama depois de fotografar)
# letras.json: vinte colunas por foto; em cada uma, as faixas [de, até] em % da altura onde há letra. [de, até, 1]: letra da tela apagada atrás de uma janela aberta.
import glob, json, os, sys
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

def letras(f):
    cor = np.asarray(Image.open(f).convert('RGB'))[:, ::2].astype(np.int16); h, w = cor.shape[:2]
    px = h / (760 if w * 2 > h else 844)  # um ponto da tela, em linhas da foto
    b = cor[:, :w // 30 * 30].reshape(h, -1, 30, 3); fundo = np.median(b, axis=2, keepdims=True)
    tinta = (np.abs(b - fundo).mean(axis=3) > 45).reshape(h, -1)  # destoa do fundo à volta
    cinza = (np.ptp(fundo, axis=3) < 25) & (fundo.mean(axis=3) > 110) & (fundo.mean(axis=3) < 190)
    atras = np.repeat(cinza, 30, axis=2).reshape(h, -1)
    n = int(34 * px); soma = np.cumsum(np.vstack([np.zeros((1, tinta.shape[1]), int), tinta]), axis=0)
    reto = soma[n:] - soma[:-n] == n; marca = np.zeros((h + 1, tinta.shape[1]), int)
    marca[:len(reto)] += reto; marca[n:n + len(reto)] -= reto
    tinta &= np.cumsum(marca, axis=0)[:h] == 0  # risco vertical mais alto que qualquer letra é borda de caixa ou barra de gráfico
    def faixas(coluna):
        juntas = []
        for y in np.flatnonzero(coluna.sum(axis=1) >= 2):
            if juntas and y - juntas[-1][1] <= 3 * px: juntas[-1][1] = int(y)
            else: juntas.append([int(y), int(y)])
        return [[round(d / h * 100, 1), round((t + 1) / h * 100, 1)] for d, t in juntas if t - d >= 3 * px]
    vivas, apagadas = (np.array_split(m, 20, axis=1) for m in (tinta & ~atras, tinta & atras))
    return os.path.basename(f)[:-5], [faixas(v) + [[*x, 1] for x in faixas(a)] for v, a in zip(vivas, apagadas)]

if __name__ == '__main__':
    pasta = sys.argv[1]
    with ThreadPoolExecutor(4) as fila: tudo = list(fila.map(letras, sorted(glob.glob(f'{pasta}/*.webp'))))
    with open(f'{pasta}/letras.json', 'w', encoding='utf8', newline='\n') as s:
        s.write('{\n' + ',\n'.join(f'{json.dumps(k)}: {json.dumps(v, separators=(",", ":"))}' for k, v in tudo) + '\n}\n')
