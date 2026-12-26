// Quebra de linha de título e de legenda da voz: por palavra, com as linhas parecidas de tamanho (sem palavra sozinha no fim).

/** Divide em no máximo `linhas` linhas de até `max` letras (palavra maior que isso fica sozinha na linha dela). */
export function emLinhas(texto, { max = 13, linhas = 5 } = {}) {
  const p = texto.trim().split(/\s+/);
  const tam = (i, j) => p.slice(i, j).join(' ').length;
  // fim de frase no meio da linha: melhor quebrar ali; linha que acaba em "o" ou "de": melhor descer a palavra
  const defeito = (i, j) => p.slice(i, j - 1).filter((x) => /[.!?:]$/.test(x)).length * 90 + (j < p.length && FRACA.test(p[j - 1]) ? 22 : 0);
  let melhor = null;
  for (let n = 1; n <= Math.min(linhas, p.length); n++) {
    // custo = soma dos quadrados das sobras: equilibra as linhas
    const custo = Array.from({ length: n + 1 }, () => new Array(p.length + 1).fill(Infinity));
    const corte = Array.from({ length: n + 1 }, () => new Array(p.length + 1).fill(0));
    custo[0][0] = 0;
    for (let k = 1; k <= n; k++) for (let j = k; j <= p.length; j++) for (let i = k - 1; i < j; i++) {
      const c = custo[k - 1][i] + tam(i, j) ** 2 + defeito(i, j);
      if (c < custo[k][j]) { custo[k][j] = c; corte[k][j] = i; }
    }
    const r = [];
    for (let k = n, j = p.length; k > 0; k--) { r.unshift(p.slice(corte[k][j], j).join(' ')); j = corte[k][j]; }
    melhor = r;
    if (r.every((l) => l.length <= max || !l.includes(' '))) break;
  }
  return melhor;
}

/**
 * Quebra para letreiro: entre 1 e 5 linhas, a que deixa a menor letra maior quando cada linha enche a largura. Mais uma linha
 * só se a letra crescer de verdade (5%): no empate, ela só deixaria uma palavrinha sozinha no meio do título.
 * A letra da marca tem em média 0,53 do corpo de largura; a medida exata é feita na hora de desenhar.
 */
export function emCartaz(texto, { largura = 948, alto = 860, max = 300, altura = 0.92, folga = 0.53 } = {}) {
  const p = texto.trim().split(/\s+/);
  let melhor = { nota: -1, linhas: p };
  for (let n = 1; n <= Math.min(5, p.length); n++) {
    const linhas = emLinhas(texto, { max: 0, linhas: n });
    const tams = linhas.map((l) => Math.min(max, largura / (l.length * folga)));
    const k = Math.min(1, alto / tams.reduce((s, t) => s + t * altura, 0));
    const pendura = linhas.slice(0, -1).reduce((s, l) => s + (FRACA.test(l) ? 0.3 : FRACA.test(l.split(' ').at(-1)) ? 0.06 : 0), 0); // palavrinha sozinha na linha é o pior caso
    const nota = Math.min(...tams) * k * (1 - pendura);
    if (nota > melhor.nota * 1.05) melhor = { nota, linhas };
  }
  return melhor.linhas;
}

/** Palavra que pede a próxima ("o", "de", "que"): linha ou placa que termina nela fica pendurada. */
const FRACA = /^(?:[aeo]s?|à|às|e|ou|de|d[aeo]s?|n[ao]s?|em|um|uma|que|se|me|te|com|sem|por|pra|para|pro|já|não|mais|seu|sua|cada)$/i;

/** Uma fala em pedaços de até 2 linhas: corta na pontuação, sem palavra solta e sem deixar "o" ou "de" pendurado no fim. */
function emPedacos(ps, porLinha) {
  const letras = (i, j) => ps.slice(i, j).reduce((n, x) => n + x.texto.length + 1, -1);
  const custo = [0];
  const corte = [0];
  for (let j = 1; j <= ps.length; j++) {
    custo[j] = Infinity;
    for (let i = j - 1; i >= 0; i--) {
      const l = letras(i, j);
      if (l > porLinha * 1.8 && j - i > 1) break;
      const fim = ps[j - 1].texto;
      const c = custo[i] + 6 + ((l - porLinha * 1.25) / 9) ** 2
        + (j === ps.length || /[.!?:;]$/.test(fim) ? 0 : /,$/.test(fim) ? 1 : FRACA.test(fim) ? 16 : 9)
        + ps.slice(i, j - 1).filter((x) => /[.!?]$/.test(x.texto)).length * 8
        + (j - i < 3 && !(/[.!?]$/.test(fim) && (i === 0 || /[.!?]$/.test(ps[i - 1].texto))) ? 9 : 0);
      if (c < custo[j]) { custo[j] = c; corte[j] = i; }
    }
  }
  const r = [];
  for (let j = ps.length; j > 0; j = corte[j]) r.unshift(ps.slice(corte[j], j));
  return r;
}

/**
 * Frases da placa: cada fala em pedaços de até 2 linhas, com o quadro em que cada palavra é dita.
 * `palavras`: [{ texto, batida, inicio, fim }] em segundos (alinhar.mjs).
 */
export function frasesDaVoz(palavras, { fps = 30, porLinha = 24, ate = Infinity } = {}) {
  const falas = [];
  for (const p of palavras) (falas.at(-1)?.[0].batida === p.batida ? falas.at(-1) : (falas.push([]), falas.at(-1))).push(p);
  const pedacos = falas.flatMap((f) => emPedacos(f, porLinha));
  return pedacos.map((ps, i) => {
    const prox = pedacos[i + 1]?.[0];
    const fim = ps.at(-1).fim;
    const de = Math.round((ps[0].inicio - 0.06) * fps);
    const ateQuadro = Math.round((prox && prox.inicio - fim < 0.9 ? prox.inicio - 0.06 : fim + 0.5) * fps);
    return { de, ate: Math.min(ate, ateQuadro), linhas: emLinhas(ps.map((x) => x.texto).join(' '), { max: porLinha, linhas: 2 }), palavras: ps.map((x) => Math.round(x.inicio * fps)) };
  }).filter((f) => f.ate > f.de);
}
