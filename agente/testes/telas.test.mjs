// As fotos das telas (agente/estudio/acervo/telas). Fora do estudio.test.mjs porque este teste abre as fotos de verdade, com o ffmpeg.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { imagensDaTela, PASTA, TELAS, temArea } from '../estudio/acervo.mjs';
import { ffmpeg } from '../ferramentas/binarios.mjs';

const TAMANHO = { pc: [2832, 1824], cel: [1170, 2532] };

test('telas: a borda de cada área de destaque passa num vão, sem cortar letra nem levar um pedaço de outra janela', async () => {
  const bin = ffmpeg();
  const fila = Object.entries(TELAS).flatMap(([id, t]) => imagensDaTela(id).map((nome, i) => ({ t, nome, passo: i + 1 })));
  const ruins = [];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let x = fila.shift(); x; x = fila.shift()) {
      const { t, nome, passo } = x;
      const [l, a] = TAMANHO[t.tipo];
      const { stdout: foto } = await promisify(execFile)(bin, ['-v', 'error', '-i', path.join(PASTA, 'telas', `${nome}.webp`), '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], { encoding: 'buffer', maxBuffer: 1 << 24 });
      assert.equal(foto.length, l * a, `${nome}: tamanho`);
      for (const [area, [ax, ay, al, aa]] of Object.entries(t.areas)) {
        if (!temArea(t, area, passo)) continue;
        const [x0, y0, x1, y1] = [ax * l, ay * a, (ax + al) * l, (ay + aa) * a].map((v) => Math.round(v / 100));
        const linha = (y) => Array.from({ length: x1 - x0 }, (_, k) => foto[y * l + x0 + k]);
        const coluna = (c) => Array.from({ length: y1 - y0 }, (_, k) => foto[(y0 + k) * l + c]);
        const lados = [linha(y0), coluna(x0), ...(y1 < a ? [linha(y1 - 1)] : []), ...(x1 < l ? [coluna(x1 - 1)] : [])]; // na beirada da foto, quem corta é a própria tela
        const corta = Math.max(...lados.map((v) => { const meio = v.toSorted((p, q) => p - q)[v.length >> 1]; return v.filter((c) => Math.abs(c - meio) > 30).length / v.length; }));
        if (corta > 0.04) ruins.push(`${nome} ${area}: ${Math.round(corta * 100)}% da borda`); // até 4%: os cantos redondos de uma janela
      }
    }
  }));
  assert.deepEqual(ruins, []);
});
