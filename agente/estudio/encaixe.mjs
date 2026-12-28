// Onde a porta de aço corta a tela do sistema: entre as palavras, e não por cima delas.
import { LETRAS } from './acervo.mjs';

const PERSPECTIVA = 2300; // a mesma de .cena3d (paginas.mjs)
const RESPIRO = 10; // entre a borda da porta e a letra mais perto, em px da captura

/** De que altura até que altura (px a partir do centro do foco) a borda da porta pega cada trecho de letra que aparece na página, e quanto ele pesa. */
export function alturasComLetra(nome, { tam: [l, a], foco: [fx, fy], s, giro }) {
  const [sx, sy, sz] = giro.map((g) => Math.sin((g * Math.PI) / 180));
  const [cx, cy, cz] = giro.map((g) => Math.cos((g * Math.PI) / 180));
  const naPagina = (x, y) => { // o que scale() rotateX() rotateY() rotateZ() do CSS fazem com um ponto da captura (o scale não mexe na profundidade)
    const [u, v] = [(x / 100) * l - fx, (y / 100) * a - fy];
    const perto = (PERSPECTIVA * s) / (PERSPECTIVA - (sx * sz - cx * sy * cz) * u - (sx * cz + cx * sy * sz) * v);
    return [perto * cy * (cz * u - sz * v), perto * ((cx * sz + sx * sy * cz) * u + (cx * cz - sx * sy * sz) * v)];
  };
  const larga = 100 / LETRAS[nome].length;
  return LETRAS[nome].flatMap((faixas, i) => faixas.flatMap(([de, ate, atras]) => {
    const cantos = [i, i + 1].flatMap((c) => [naPagina(c * larga, de), naPagina(c * larga, ate)]);
    const [xs, ys] = [0, 1].map((n) => cantos.map((c) => c[n]));
    return Math.max(...xs) > -540 && Math.min(...xs) < 540 ? [[Math.min(...ys), Math.max(...ys), atras ? 0.1 : 1]] : []; // cortar o que está apagado atrás de uma janela quase não se nota
  }));
}

/**
 * Tamanho (`s`) e altura (`meio`, o y do centro do foco) para a borda da porta (`corte`) não cortar palavra: o lugar livre mais perto do
 * `centro` ou, se não há, a tela até 20% menor. Sem lugar livre, o que pega menos letra. `folga(s)`: quanto o foco pode subir e descer.
 */
export function encaixar(nome, { s, corte, centro, folga, ...tela }) {
  const quer = corte - centro;
  const longe = (k) => Math.abs(k - quer);
  let melhor = { pega: Infinity };
  for (let encolhe = 0; encolhe <= 10; encolhe++) {
    const menor = s * (1 - encolhe * 0.02);
    const letras = alturasComLetra(nome, { ...tela, s: menor }).map(([de, ate, peso]) => [de - RESPIRO * menor, ate + RESPIRO * menor, peso]);
    for (const k of [quer, ...letras.flatMap(([de, ate]) => [de, ate])].filter((x) => longe(x) <= folga(menor)).sort((x, y) => longe(x) - longe(y))) {
      const pega = letras.reduce((soma, [de, ate, peso]) => (k > de && k < ate ? soma + peso : soma), 0);
      if (pega < melhor.pega) melhor = { pega, s: menor, meio: corte - k };
      if (!pega) return melhor;
    }
  }
  return melhor;
}
