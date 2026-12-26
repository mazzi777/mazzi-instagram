"""Corta, limpa e mistura os sons do estúdio (gravações CC0 do Freesound) para agente/estudio/acervo/sons.

python estudio/sons.py <pasta com os mp3 e o fontes.json> [saida]      (env FFMPEG)
Cada efeito é uma lista de camadas: (gravação, início s, duração s, atraso s, ganho dB, filtros do ffmpeg).
O pico final fica em -3 dBFS (ambiente: -20 LUFS aprox.), então quem monta o vídeo só escolhe o volume relativo.
"""
import json
import os
import re
import subprocess
import sys

ORIGEM = sys.argv[1]
SAIDA = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'agente', 'estudio', 'acervo', 'sons')
FF = os.environ.get('FFMPEG', 'ffmpeg')

EFEITOS = {
    # a porta sobe devagar (cinema), sobe rápido e desce batendo (transição), e só a batida
    'porta-sobe': [('porta-abre-velha', 1.15, 3.0, 0, 0, 'afade=t=in:d=0.05,afade=t=out:st=2.4:d=0.6'), ('porta-corrente', 5.2, 2.6, 0.05, -13, 'highpass=f=900,afade=t=in:d=0.2,afade=t=out:st=1.8:d=0.8')],
    'porta-rapida-sobe': [('porta-corrente', 5.6, 0.55, 0, -5, 'highpass=f=260,afade=t=in:d=0.02,afade=t=out:st=0.22:d=0.33'), ('porta-abre-velha', 1.5, 0.6, 0, 0, 'afade=t=out:st=0.25:d=0.35')],
    'porta-rapida-desce': [('porta-corrente', 7.1, 0.42, 0, -7, 'highpass=f=260,afade=t=in:d=0.18,afade=t=out:st=0.36:d=0.06'), ('porta-fecha-an', 3.36, 0.75, 0.33, 0, 'afade=t=out:st=0.3:d=0.45')],
    'porta-desce': [('porta-fecha-velha', 1.9, 1.5, 0, -2, 'afade=t=in:d=0.25,afade=t=out:st=1.35:d=0.15'), ('porta-corrente', 8.0, 1.4, 0.05, -15, 'highpass=f=900,afade=t=in:d=0.5,afade=t=out:st=1.3:d=0.1'), ('porta-fecha-an', 3.36, 1.6, 1.42, 1, 'afade=t=out:st=0.7:d=0.9')],
    'porta-bate': [('porta-fecha-an', 3.36, 1.3, 0, 0, 'afade=t=out:st=0.45:d=0.85')],
    'lampada': [('interruptor-2', 2.88, 0.5, 0, 0, 'highpass=f=180,afade=t=out:st=0.2:d=0.3')],
    'prato': [('prato-2', 0.47, 0.95, 0, 0, 'highpass=f=90,afade=t=out:st=0.5:d=0.45')],
    'impressora': [('impressora-2', 0.22, 1.5, 0, 0, 'highpass=f=160,afade=t=in:d=0.02,afade=t=out:st=1.4:d=0.1')],
    'bip': [('bip', 3.96, 0.34, 0, 0, 'highpass=f=1700,afade=t=in:d=0.01,afade=t=out:st=0.2:d=0.14')],
    'digitando': [('digita-2', 1.72, 1.0, 0, 0, 'highpass=f=500,afade=t=out:st=0.85:d=0.15')],
    'gaveta': [('gaveta', 0.92, 1.3, 0, 0, 'highpass=f=80,afade=t=out:st=0.9:d=0.4')],
    'ambiente-manha': [('rua-manha', 5.0, 12.0, 0, 0, 'highpass=f=140,afade=t=in:d=0.6,afade=t=out:st=10.5:d=1.5')],
    'ambiente-noite': [('grilos', 0.4, 12.0, 0, 0, 'highpass=f=700,afade=t=in:d=0.6,afade=t=out:st=10.5:d=1.5')],
}


def roda(args):
    r = subprocess.run([FF, '-hide_banner', '-nostats', *args], capture_output=True, text=True, encoding='utf8', errors='ignore')
    if r.returncode:
        raise SystemExit(r.stderr[-600:])
    return r.stderr


os.makedirs(SAIDA, exist_ok=True)
fontes = json.load(open(os.path.join(ORIGEM, 'fontes.json'), encoding='utf8'))
creditos = {}
for nome, camadas in EFEITOS.items():
    entradas, grafo = [], []
    for i, (arq, ini, dur, atraso, ganho, filtros) in enumerate(camadas):
        entradas += ['-ss', str(ini), '-t', str(dur), '-i', os.path.join(ORIGEM, f'{arq}.mp3')]
        grafo.append(f'[{i}:a]aformat=sample_rates=48000:channel_layouts=mono,{filtros},volume={ganho}dB,adelay={int(atraso * 1000)}[c{i}]')
    mistura = ';'.join(grafo) + ';' + ''.join(f'[c{i}]' for i in range(len(camadas))) + f'amix=inputs={len(camadas)}:normalize=0:duration=longest[m]'
    tmp = os.path.join(SAIDA, f'{nome}.tmp.wav')
    roda(['-y', *entradas, '-filter_complex', mistura, '-map', '[m]', tmp])
    pico = float(re.search(r'max_volume: (-?[\d.]+) dB', roda(['-i', tmp, '-af', 'volumedetect', '-f', 'null', '-'])).group(1))
    alvo = -9 if nome.startswith('ambiente') else -3
    roda(['-y', '-i', tmp, '-af', f'volume={alvo - pico}dB', '-c:a', 'libvorbis', '-q:a', '5', os.path.join(SAIDA, f'{nome}.ogg')])
    os.remove(tmp)
    creditos[nome] = sorted({fontes[c[0]]['pagina'] for c in camadas})
    print(f'{nome:20s} pico original {pico:6.1f} dB  {os.path.getsize(os.path.join(SAIDA, nome + ".ogg")) // 1024} KB')
json.dump(creditos, open(os.path.join(SAIDA, 'fontes.json'), 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=1)
