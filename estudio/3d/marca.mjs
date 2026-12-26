// Gera as imagens e os SVGs da marca usados nas tomadas 3D, a partir dos traços oficiais (agente/video/motion/logo.js).
// Uso: node estudio/3d/marca.mjs <pasta-destino>
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import * as L from '../../agente/video/motion/logo.js';

const destino = process.argv[2];
mkdirSync(destino, { recursive: true });
const g = (d, fill) => `<g transform="${L.T}"><path fill="${fill}" d="${d}"/></g>`;
const svg = (vb, corpo) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${corpo}</svg>`;
const SIMBOLO = '0 0 1270 1064';
const COMPLETA = '0 0 4188 1064';
const arquivos = {
  'simbolo.svg': svg(SIMBOLO, g(L.MARK_DARK, '#111927') + g(L.MARK_BLUE, '#0A5CFC')),
  'completa-branca.svg': svg(COMPLETA, [L.MARK_DARK, L.MARK_BLUE, L.WORD_DARK, L.WORD_BLUE].map((d) => g(d, '#FFFFFF')).join('')),
  'completa-clara.svg': svg(COMPLETA, g(L.MARK_DARK, '#FFFFFF') + g(L.MARK_BLUE, '#4C9BFF') + g(L.WORD_DARK, '#FFFFFF') + g(L.WORD_BLUE, '#4C9BFF')),
  'simbolo-branco.svg': svg(SIMBOLO, g(L.MARK_DARK, '#FFFFFF') + g(L.MARK_BLUE, '#FFFFFF')),
};
for (const [n, s] of Object.entries(arquivos)) writeFileSync(path.join(destino, n), s);
const nav = await chromium.launch({ channel: 'msedge' });
for (const [n, larg, prop] of [['completa-branca', 3000, 1064 / 4188], ['completa-clara', 3000, 1064 / 4188], ['simbolo-branco', 1600, 1064 / 1270]]) {
  const p = await nav.newPage({ viewport: { width: larg, height: Math.round(larg * prop) } });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${arquivos[`${n}.svg`]}`);
  await p.screenshot({ path: path.join(destino, `${n}.png`), omitBackground: true });
  await p.close();
}
await nav.close();
console.log('marca pronta em', destino);
