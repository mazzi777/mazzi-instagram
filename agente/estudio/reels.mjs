// Do conteúdo escrito para a linha do tempo do filme (props de video/filme/Filme.jsx). Só decide: quadro, câmera, texto e som.
// Tudo em quadros a 30 por segundo. A mesma semente dá sempre o mesmo filme; sementes diferentes mudam ângulo, porta e final.
import { sorteio } from '../video/motion/roteiro.mjs';
import { CLIPES, TELAS, imagensDaTela, temArea } from './acervo.mjs';
import { encaixar } from './encaixe.mjs';
import { PORTA, mundoDe, pinturaDe } from './identidade.mjs';
import { emLinhas, frasesDaVoz } from './linhas.mjs';

export const FPS = 30;
const q = (s) => Math.round(s * FPS);
const lim = (v, a, b) => Math.min(b, Math.max(a, v));

/** Compasso da trilha: começa numa batida perto do trecho com energia; `em(k)` é o quadro da batida k. */
export function compasso(trilha, duracaoS = 45) {
  if (!trilha) return { inicio: 0, batida: 15, em: (k) => Math.round(k * 15) };
  const periodo = 60 / trilha.bpm;
  const alvo = Math.min(trilha.inicio_energia, Math.max(0, trilha.duracao - duracaoS - 2));
  const inicio = (trilha.fase ?? 0) + Math.max(0, Math.round((alvo - (trilha.fase ?? 0)) / periodo)) * periodo;
  const batida = (periodo * FPS) * (trilha.bpm > 110 ? 1 : 0.5); // trilha lenta: conta o meio-tempo
  return { inicio, batida, em: (k) => Math.round(k * batida) };
}
/** A batida mais perto do quadro, se estiver a até `folga` quadros (senão o corte segue a fala). */
const naBatida = (c, f, folga = 4) => { const b = c.em(Math.round(f / c.batida)); return Math.abs(b - f) <= folga ? b : f; };

const som = (arquivo, f, volume, extra = {}) => ({ arquivo, f: Math.max(0, f), volume, ...extra });
const PORTA_DESCE = 13; // o som da porta rápida bate 13 quadros depois de começar
const bateSom = (f, volume = 0.8) => som('porta-rapida-desce', f - PORTA_DESCE, volume, { dur: 40 });

/** Âncoras de um clipe tocado reto: do quadro `ini` até o fim dele, na velocidade `vel`, e depois parado. */
const reto = (id, dur, ini = 0, vel = 1) => { const fim = CLIPES[id].quadros - 2; const anda = Math.min(dur, Math.floor((fim - ini) / vel)); return [[0, ini], [anda, Math.round(ini + anda * vel)]]; };

/**
 * "Escolhe o corte {toque1} e o horário {toque3}": tira as marcas do texto falado e diz depois de qual palavra cada uma vem.
 * A ação do clipe (marca do acervo) cai no fim dessa palavra.
 */
export function lerFala(fala) {
  const marcas = [];
  let n = 0;
  const texto = fala.split(/\s+/).filter((p) => { const m = /^\{(\w+)\}[.,!?:;]?$/.exec(p); if (m) { marcas.push({ id: m[1], palavra: n - 1 }); return false; } if (/[\p{L}\d]/u.test(p)) n++; return true; }).join(' ');
  return { texto, marcas };
}

/** O final de toda peça: a porta da marca fechada, o logotipo pintado e a chamada na plaquinha. Três jeitos, pela semente. */
function final({ de, duracao, fecho, ramo, r, cai = 10 }) {
  // a porta do ramo só anoitece se a tinta dela é clara (letra escura sumiria no escuro); senão entra a porta creme, de dia
  const doRamo = pinturaDe(mundoDe(ramo)) === 'creme' ? mundoDe(ramo) : 'creme';
  const porta = ['comum', doRamo, 'tinta'][Math.floor(r() * 3)];
  const bate = de + cai;
  return {
    plano: { de, ate: duracao, tipo: 'porta', mundo: porta, luz: 'dia', chega: cai, entra: { tipo: 'cai', dur: cai }, anoitece: porta === 'creme' ? undefined : cai + 26, marca: { x: 110, y: 640, largura: 860, de: cai + 3 }, aproxima: [1, 1.03] },
    texto: { de, ate: duracao, tipo: 'plaquinha', camada: 'alto', mundo: porta, linhas: emLinhas(fecho, { max: 26, linhas: 2 }), x: 90, largura: 900, y: 965, tam: 60, alinha: 'center', de_: 0 },
    sons: [bateSom(bate, 0.95), ...(porta === 'creme' ? [] : [som('lampada', bate + 24, 0.5, { dur: 15 })])],
    bate, jeito: `final-${porta}`,
  };
}

// ------------------------------------------------------------------------------------------------ tela viva (com voz)
const POSES = [[8, -20, 2.4], [6, 17, -2], [9, -14, 1.6], [5, 20, -1.4]];
const PERTO = [[4, 8, -1], [3, -9, 1.2], [5, 6, -0.6], [3, -7, 0.8]];
const JANELA = [66, 236, 948, 900];
const CHEGADA = { cel: [0, 0, 100, 50], pc: [20, 4, 62, 84] }; // o enquadramento de quando a tela aparece
const RECORTE = { cel: [100, 46], pc: [37, 54] }; // quanto da tela cabe perto de um clique
const lista = (r, xs) => xs[Math.floor(r() * xs.length)];
const dentro = ([x, y], [ax, ay, l, a]) => x > ax + 2 && x < ax + l - 2 && y > ay + 2 && y < ay + a - 2;
/** Para onde a câmera olha num clique: a menor área marcada que o contém (num tamanho bom de ler) ou um recorte em volta dele. */
function areaDoToque([x, y], t) {
  const [l, a] = RECORTE[t.tipo];
  const marcadas = Object.values(t.areas).filter((k) => dentro([x, y], k) && k[2] >= l * 0.6 && k[2] <= l * 1.35 && k[3] <= a * 1.25);
  return marcadas.sort((p, q2) => p[2] * p[3] - q2[2] * q2[3])[0] ?? [lim(x - l / 2, 0, 100 - l), lim(y - a / 2, 0, 100 - a), l, a];
}

/** Um plano de tela: as falas seguidas da mesma tela viram um plano só; a câmera vai para o foco da fala e segue cada clique. */
function planoDeTela({ id, falas, de, ate, mundo, r, entra, janela = JANELA }) {
  const t = TELAS[id];
  const imagens = imagensDaTela(id);
  let agora = falas[0].ja ?? 1;
  const passos = [{ f: 0, img: imagens[agora - 1] }];
  const camera = [{ f: 0, area: CHEGADA[t.tipo], giro: lista(r, POSES), janela }];
  const toques = [];
  const realces = [];
  const sons = [];
  const olhar = (f, area, viagem = 18) => { const antes = camera.at(-1); if (antes.area === area) return; camera.push({ f: Math.max(f, antes.f + 9), area, giro: lista(r, PERTO), janela, viagem: Math.min(viagem, Math.max(9, f - antes.f)) }); };
  falas.forEach((b, i) => {
    const ini = b.de - de;
    const dur = b.ate - b.de;
    const alvo = Math.min(b.passo ?? agora, imagens.length);
    const foco = temArea(t, b.foco, alvo) ? t.areas[b.foco] : undefined;
    const n = Math.max(0, alvo - agora);
    const primeiroToque = n ? t.passos[agora - 1].toque : null;
    if (foco && (!primeiroToque || dentro(primeiroToque, foco))) olhar(ini + (i === 0 ? 20 : 12), foco);
    const ritmo = !foco && t.areas[t.passos?.[alvo - 1]?.olha] ? 0.6 : 0.72; // o último passo mostra outro canto da tela: sobra tempo para ler
    let livre = foco ? ini + (i === 0 ? 23 : 15) : null; // de quando até quando a área fica descolada da tela
    for (let k = 1; k <= n; k++) {
      const f = ini + Math.round(n === 1 ? dur * 0.45 : 16 + ((dur * ritmo - 16) * k) / n);
      const { toque } = t.passos[agora - 1];
      if (toque) {
        const vista = camera.at(-1).area;
        if (!dentro(toque, vista) || vista === CHEGADA[t.tipo]) olhar(f - 9, foco && dentro(toque, foco) ? foco : areaDoToque(toque, t));
        toques.push({ f: f - 4, em: toque });
        sons.push(som('sfx/clique-1.ogg', de + f - 4, 0.5, { dur: 12 }));
      }
      agora++;
      const novo = t.passos[agora - 1];
      passos.push({ f, img: imagens[agora - 1] });
      if (novo.som) sons.push(som(novo.som, de + f - (novo.som === 'prato' ? 6 : 0), { bip: 0.35, digitando: 0.4 }[novo.som] ?? 0.7, { dur: 40 }));
      if (t.areas[novo.olha] && !(foco && k === n)) olhar(f + 12, t.areas[novo.olha], 12); // o que mudou está em outro canto: a câmera só sai depois do toque
      if (livre !== null) livre = Math.max(livre, f + 5); // a área só descola quando a tela já mudou
    }
    if (foco && camera.at(-1).area !== foco) { olhar(Math.max(livre - 2, camera.at(-1).f + 12), foco); livre = camera.at(-1).f + 3; }
    if (!foco && !n && i === 0) olhar(ini + 34, t.tipo === 'pc' ? [24, 6, 46, 66] : [0, 0, 100, 44]); // sem foco: aproxima devagar
    if (livre !== null && ini + dur - 6 - livre >= 14) realces.push({ de: livre, ate: ini + dur - 5, area: foco });
  });
  return { plano: { de, ate, tipo: 'tela', formato: t.tipo, mundo, luz: 'dia', passos, camera, toques, realces, entra }, sons, agora };
}

/** Título na parede da fachada: o maior corpo que cabe entre a área segura e as luminárias da placa, com o mínimo de linhas. */
function naParede(texto, max = 168) {
  const opcoes = [1, 2, 3, 4].map((n) => {
    const linhas = emLinhas(texto, { max: 0, linhas: n });
    const cabe = Math.min(max, 440 / (linhas.length * 0.94));
    return { linhas, cabe: Math.floor(cabe), nota: Math.min(cabe, 880 / (Math.max(...linhas.map((l) => l.length)) * 0.53)) * (1 - 0.12 * linhas.length) };
  });
  const { linhas, cabe } = opcoes.sort((a, b) => b.nota - a.nota)[0];
  return { linhas, x: 84, y: 236, max: cabe, cor: '#F6EFE2' };
}

/** O gancho pintado na porta: a primeira metade já está lá no quadro 0; o resto é pintado enquanto a pessoa lê. */
function ganchoPintado(texto, { y = 700, alto = 880, ancora = 'meio' } = {}) {
  const linhas = emLinhas(texto, { max: 11, linhas: 5 });
  const fim = linhas.findIndex((l) => /[.!?:,]$/.test(l)) + 1;
  const prontas = fim > 0 && fim < linhas.length ? fim : Math.max(1, Math.ceil(linhas.length / 2));
  const de = 9;
  return { pintado: { linhas, y, alto, ancora, max: 300, prontas, de }, legivel: de + (linhas.length - prontas - 1) * 5 + 14 };
}

/**
 * c: { gancho, abertura: 'porta'|'fachada'|id de clipe, batidas: [{ fala, tela?, passo?, foco? }], fecho }. A 1ª fala é do gancho e a
 * última é da chamada. voz: { inicios, duracoes } em segundos; palavras: do alinhamento.
 */
export function telaViva(c, { ramo, voz, palavras, trilha, semente }) {
  const r = sorteio(semente);
  const mundo = mundoDe(ramo);
  const comp = compasso(trilha, voz.inicios.at(-1) + voz.duracoes.at(-1) + 2);
  const n = c.batidas.length;
  const inicio = voz.inicios.map((s, i) => (i === 0 ? 0 : naBatida(comp, q(s) - 4)));
  const fimVoz = q(voz.inicios.at(-1) + voz.duracoes.at(-1));
  const duracao = Math.max(fimVoz + 26, inicio[n - 1] + 78, 20 * FPS + 1);
  const falas = c.batidas.map((b, i) => ({ ...b, de: inicio[i], ate: i < n - 1 ? inicio[i + 1] : duracao }));
  const planos = [];
  const portas = [];
  const textos = [];
  const sons = [som('ambiente-manha', 0, 0.16, { dur: Math.min(duracao, 350), some: 60 })];
  const linhas = emLinhas(c.gancho, { max: 14, linhas: 4 });

  // abertura: a primeira fala com tela encerra o que abriu (um clipe pode cobrir várias falas)
  const k0 = Math.max(1, falas.findIndex((b) => b.tela || b.clipe));
  const corte = falas[k0].de;
  const clipe = CLIPES[c.abertura];
  let entra;
  let capa = 14;
  if (clipe) {
    // cada marca citada na fala vira uma âncora: a ação do clipe cai na palavra
    const ancoras = [[0, 0]];
    falas.slice(0, k0).forEach((b, i) => lerFala(b.fala).marcas.forEach((m) => {
      const p = palavras.filter((x) => x.batida === i)[Math.max(0, m.palavra)];
      const alvo = p && clipe.marcas?.[m.id] ? [q((p.inicio + p.fim) / 2), clipe.marcas[m.id]] : null;
      if (alvo && alvo[0] > ancoras.at(-1)[0] + 6 && alvo[1] > ancoras.at(-1)[1]) {
        if (ancoras.length === 1) { const espera = Math.max(0, alvo[0] - Math.round(alvo[1] / 0.95)); if (espera > 4) ancoras.push([espera, 0]); } // segura a 1ª imagem até a ação ficar em ritmo natural
        ancoras.push(alvo);
      }
    }));
    const [uf, uc] = ancoras.at(-1);
    const resta = Math.min(corte + 24 - uf, clipe.quadros - 2 - uc);
    if (resta > 0) ancoras.push([uf + resta, uc + resta]);
    planos.push({ de: 0, ate: corte, tipo: 'clipe', arquivo: c.abertura, ancoras, escala: [1.04, 1.1] });
    textos.push({ de: 0, ate: falas[0].ate, linhas, x: 84, y: 250, max: clipe.gancho ?? 150, entra: 'lamina', cor: '#F6EFE2', de_: -4, sombra: '0 4px 20px rgba(3,7,18,0.45)' });
    entra = { tipo: 'lamina', dur: 13 };
    sons.push(som('sfx/whoosh-1.ogg', corte - 4, 0.35, { dur: 25 }));
    const real = (m) => { const i = ancoras.findIndex(([, x]) => x >= m); if (i < 1) return null; const [f0, c0] = ancoras[i - 1], [f1, c1] = ancoras[i]; return Math.round(f0 + ((m - c0) / Math.max(1, c1 - c0)) * (f1 - f0)); };
    for (const s of SONS_DO_CLIPE[c.abertura]?.(clipe.marcas) ?? []) { const f = s.f === 0 ? 0 : real(s.f); if (f !== null && f < corte) sons.push({ ...s, f, dur: s.f === 0 ? corte : s.dur }); }
    if (clipe.marcas?.digita) {
      // sai com o toque no horário: na página seguinte o botão "Confirmar horário" fica embaixo dela (volta na próxima tela)
      textos.push({ de: Math.max(falas[0].ate, real(clipe.marcas.tela)) + 6, ate: real(clipe.marcas.toque3) + 4, tipo: 'etiqueta', texto: 'Tela real, dados de exemplo', y: clipe.placa + 196 });
    }
  } else if (c.abertura === 'fachada') {
    planos.push({ de: 0, ate: corte, tipo: 'fachada', ramo: mundo, luz: 'dia', porta: [{ f: 0, alto: 0 }, { f: 10, alto: 0 }, { f: Math.min(52, corte - 8), alto: 1 }], tela: TELAS[falas[k0].tela]?.tipo === 'pc' ? imagensDaTela(falas[k0].tela)[0] : TELA_NA_LOJA[mundo], zoom: [1, 1.12] });
    textos.push({ de: 0, ate: corte, ...naParede(c.gancho), entra: 'lamina' });
    if (planos[0].tela) textos.push({ de: 24, ate: corte, tipo: 'etiqueta', texto: 'Tela real, dados de exemplo', y: 1500 });
    sons.push(som('porta-sobe', 8, 0.6, { dur: 70 }));
    entra = { tipo: 'lamina', dur: 13 };
    capa = Math.min(56, corte - 6);
  } else {
    // porta: ela sobe e descobre a tela
    const g = ganchoPintado(c.gancho);
    portas.push({ desce: -40, bate: -30, sobe: corte - 5, fim: corte + 11, mundo, luz: 'dia', pintado: g.pintado, farol: 2 });
    capa = g.legivel;
    sons.push(som('porta-rapida-sobe', corte - 5, 0.8, { dur: 24 }));
  }

  // telas (e clipes no meio): falas seguidas da mesma tela são um plano só
  const meio = falas.slice(k0, n - 1);
  const grupos = [];
  for (const b of meio) {
    const id = b.tela ?? b.clipe ?? grupos.at(-1)?.id; // fala sem imagem própria segue na anterior
    if (grupos.at(-1)?.id !== id) grupos.push({ id, clipe: !b.tela && Boolean(b.clipe), falas: [] });
    grupos.at(-1).falas.push(b);
  }
  const ja = {};
  grupos.forEach((g, k) => {
    const de = k === 0 && !entra ? corte - 6 : g.falas[0].de;
    g.falas[0].ja = ja[g.id];
    const jeito = k === 0 ? entra : { tipo: ['empurra', 'lamina'][Math.floor(r() * 2)], dur: 13 };
    if (k > 0) sons.push(som('sfx/whoosh-2.ogg', de - 3, 0.3, { dur: 25 }));
    if (g.clipe) {
      const ate = g.falas.at(-1).ate;
      planos.push({ de, ate, tipo: 'clipe', arquivo: g.id, ancoras: reto(g.id, ate - de + 22), escala: [1.02, 1.07], entra: k === 0 && !entra ? undefined : jeito });
      if (g.id.startsWith('abertura-')) sons.push(som('porta-sobe', de + 2, 0.6, { dur: 80 }));
      return;
    }
    const p = planoDeTela({ id: g.id, falas: g.falas, de, ate: g.falas.at(-1).ate, mundo: ramo === 'comum' ? mundoDe(TELAS[g.id].ramo) : mundo, r, entra: jeito });
    ja[g.id] = p.agora;
    planos.push(p.plano);
    sons.push(...p.sons);
  });
  // a etiqueta fica enquanto houver tela: telas seguidas dividem a mesma
  const comTela = planos.filter((p) => p.tipo === 'tela').map((p) => [p.de, p.ate]);
  comTela.filter(([de]) => !comTela.some(([, ate]) => ate === de)).forEach(([de]) => {
    let ate = de;
    for (let p; (p = comTela.find(([d]) => d === ate)); ) [, ate] = p;
    textos.push({ de: de + 16, ate, tipo: 'etiqueta', texto: 'Tela real, dados de exemplo' });
  });

  // fechamento
  const f = final({ de: falas[n - 1].de - 3, duracao, fecho: c.fecho, ramo, r });
  planos.push(f.plano);
  // no final, a plaquinha com a chamada entra junto com a última frase e assume o lugar da legenda
  const frases = frasesDaVoz(palavras, { ate: duracao - 6 });
  if (clipe?.placa) for (const x of frases) if (x.de < corte) x.y = clipe.placa;
  const noFim = frases.filter((x) => x.de >= f.bate - 6);
  const chamada = noFim.length > 1 ? noFim[1].de : f.bate + 12;
  textos.push({ ...f.texto, de_: chamada - f.texto.de });
  sons.push(...f.sons);
  return acabar({
    duracao, mundo, planos, portas, textos, sons,
    frases: frases.filter((x) => x.de < f.bate - 6 || (noFim.length > 1 && x === noFim[0])).map((x) => ({ ...x, ate: x === noFim[0] ? chamada : Math.min(x.ate, f.bate - 2) })),
    voz: 'narracao.wav', musica: trilha ? { arquivo: 'trilha.mp3', inicio: comp.inicio, volume: 0.17, some: 30 } : null,
    batidas: [{ f: f.bate, forca: 1 }],
  }, { capa, abertura: clipe ? 'clipe' : c.abertura === 'fachada' ? 'fachada' : 'porta', fecho: f.jeito, clipes: [...(clipe ? [c.abertura] : []), ...grupos.filter((g) => g.clipe).map((g) => g.id)], telas: grupos.filter((g) => !g.clipe).map((g) => g.id) });
}

// ------------------------------------------------------------------------------------------------ letreiro (sem voz)
const TELA_NA_LOJA = { clinica: 'clinica-agenda-pc', restaurante: 'restaurante-caixa-pc', barbearia: 'barbearia-agenda-pc', comum: 'clinica-agenda-pc' }; // o que aparece no monitor da fachada
/** A porta parada em `borda` cobre o alto da tela: em cada parada da câmera, a janela se acerta para ela passar entre as palavras. */
const embaixoDaPorta = ({ formato, passos, camera }, borda) => camera.map((c, i) => {
  const tam = formato === 'pc' ? [2832, 1824] : [1170, 2532];
  const [x, y, l, a] = c.area.map((v, n) => (v / 100) * tam[n % 2]);
  const [jx, jy, jl, ja] = c.janela;
  const { img } = passos.findLast((p) => p.f < (camera[i + 1]?.f ?? Infinity));
  const { s, meio } = encaixar(img, { tam, foco: [x + l / 2, y + a / 2], giro: c.giro, s: Math.min(jl / l, ja / a, formato === 'pc' ? 1.25 : 1.15), corte: borda, centro: jy + ja / 2, folga: (e) => Math.max(0, (ja - a * e) / 2) });
  return { ...c, janela: [jx + (jl - l * s) / 2, meio - (a * s) / 2, l * s, a * s] };
});
/**
 * c: { gancho, portas: [{ texto, apoio? } | { texto, tela, foco? }], fecho }: cada frase é uma porta que cai, ou que se recolhe e
 * mostra a próxima, na batida da música. Com `tela`, a porta abre para o sistema de verdade, com a frase pintada na porta que ficou no meio do caminho.
 */
export function letreiro(c, { ramo, trilha, semente }) {
  const r = sorteio(semente);
  const mundo = mundoDe(ramo);
  const comp = compasso(trilha, 30);
  const cores = [mundo, ...(r() < 0.5 ? ['creme', 'tinta'] : ['tinta', 'creme'])];
  const frases = [{ texto: c.gancho }, ...c.portas];
  // tempo de leitura de cada porta, arredondado para batidas inteiras
  const dura = frases.map((p) => Math.max(2, Math.round(lim(1.05 + 0.27 * `${p.texto} ${p.apoio ?? ''}`.trim().split(/\s+/).length + (p.tela ? 0.9 : 0), 1.5, 3.8) * FPS / comp.batida)));
  // uma frase sem apoio sai da porta e vai para a parede da fachada, para o olho respirar
  const soltas = frases.map((p, i) => (i > 1 && i < frases.length - 1 && !p.apoio && !p.tela ? i : -1)).filter((i) => i > 0);
  const respiro = frases.length >= 5 && soltas.length ? lista(r, soltas) : -1;
  const planos = [];
  const textos = [];
  const sons = [];
  const batidas = [];
  const telas = [];
  const CAI = 9;
  const SOBE = 12;
  let k = 0;
  let cor = 0;
  let recolhe = false; // a porta anterior se recolhe (em vez de outra cair por cima)
  let capa = 14;
  frases.forEach((p, i) => {
    const bate = comp.em(k);
    const de = i === 0 ? 0 : bate - (recolhe ? 5 : CAI);
    k += dura[i];
    const troca = comp.em(k); // a batida em que a próxima entra
    const proxima = frases[i + 1];
    const recolheAgora = Boolean(proxima) && i !== respiro && !p.tela && (Boolean(proxima.tela) || (i + 1 !== respiro && r() < 0.45));
    const ate = troca - (recolheAgora ? 5 : CAI);
    const sobe = recolheAgora ? [ate - de, SOBE] : undefined;
    if (recolheAgora) sons.push(som('porta-rapida-sobe', ate, 0.8, { dur: 24 }));
    const entra = recolhe || i === 0 ? undefined : { tipo: 'cai', dur: CAI };
    if (i === respiro) {
      planos.push({ de, ate, tipo: 'fachada', ramo: mundo, luz: 'dia', tela: TELA_NA_LOJA[mundo], porta: [{ f: 0, alto: 0 }, { f: 6, alto: 0 }, { f: 34, alto: 1 }], zoom: [1.02, 1.14], entra: { tipo: 'lamina', dur: 12 } });
      textos.push({ de: de + 4, ate: ate + 4, ...naParede(p.texto), entra: 'lamina' });
      if (TELA_NA_LOJA[mundo]) textos.push({ de: de + 14, ate: ate + 1, tipo: 'etiqueta', texto: 'Tela real, dados de exemplo', y: 1500 });
      sons.push(som('porta-sobe', de + 4, 0.55, { dur: 60 }));
    } else if (p.tela) {
      const t = planoDeTela({ id: p.tela, falas: [{ de, ate, foco: p.foco, passo: p.passo }], de, ate, mundo, r, entra: recolhe ? undefined : { tipo: 'lamina', dur: 12 }, janela: [66, 670, 948, 780] });
      const pe = 606; // a porta do ramo para no meio do caminho, com a frase pintada, e o sistema aparece embaixo
      planos.push({ ...t.plano, camera: embaixoDaPorta(t.plano, pe), meiaPorta: { base: pe, pintado: { linhas: emLinhas(p.texto, { max: 14, linhas: 3 }), y: PORTA.altura - 176, ancora: 'base', alto: 300, max: 190, prontas: 9 } } });
      telas.push(p.tela);
      sons.push(...t.sons);
      textos.push({ de: de + 16, ate: ate + 1, tipo: 'etiqueta', texto: 'Tela real, dados de exemplo', y: pe - 74 }); // na soleira da porta, como nos carrosséis
    } else {
      const curta = p.texto.trim().split(/\s+/).length <= 2;
      const linhas = curta ? p.texto.trim().split(/\s+/) : emLinhas(p.texto, { max: 11, linhas: 5 });
      const y = p.apoio ? 1110 : lista(r, [860, 760, 960]);
      const g = i === 0 ? ganchoPintado(p.texto, { y: 800, alto: 940 }) : null;
      if (g) capa = g.legivel;
      const naHora = !g && r() < 0.35;
      planos.push({ de, ate, tipo: 'porta', mundo: cores[cor++ % cores.length], luz: 'dia', chega: entra ? CAI : 0, entra, sobe, atras: recolhe ? 12 : 0, farol: i === 0 ? 2 : undefined, aproxima: [1, 1.05],
        pintado: g?.pintado ?? { linhas, y, alto: 860, ancora: p.apoio ? 'base' : 'meio', max: 300, prontas: naHora ? 0 : linhas.length, de: (entra ? CAI : 5) + 2, entreLinhas: 4 } });
      if (entra) { batidas.push({ f: bate, forca: 1 }); sons.push(bateSom(bate, 0.85)); }
      if (p.apoio) textos.push({ de: bate, ate: ate + 3, tipo: 'plaquinha', mundo, linhas: emLinhas(p.apoio, { max: 30, linhas: 2 }), y: 1160, tam: 54, de_: 8 });
    }
    recolhe = recolheAgora;
  });
  const bate = comp.em(k);
  const duracao = Math.max(bate + 78, 12 * FPS);
  const f = final({ de: bate - 10, duracao, fecho: c.fecho, ramo, r });
  planos.push(f.plano);
  textos.push({ ...f.texto, de_: 22 });
  sons.push(...f.sons, som('ambiente-manha', 0, 0.14, { dur: 340, some: 60 }));
  batidas.push({ f: f.bate, forca: 1.15 });
  return acabar({ duracao, mundo, planos, textos, sons, batidas, musica: trilha ? { arquivo: 'trilha.mp3', inicio: comp.inicio, volume: 0.5, some: 36 } : null }, { capa, abertura: 'porta-pintada', fecho: f.jeito, clipes: [], telas, portas: frases.length });
}

// ------------------------------------------------------------------------------------------------ filme (cinema 3D, sem voz)
const ABERTURAS = ['clinica', 'restaurante', 'spa', 'barbearia'];
/** c: { gancho, virada, fecho }: a cidade abre as portas, o sistema aparece no balcão de cada loja, a noite cai. */
export function filme(c, { ramo, trilha, semente, ramos = ABERTURAS }) {
  const r = sorteio(semente);
  const comp = compasso(trilha, 24);
  const lojas = ramo === 'comum' ? ramos : [mundoDe(ramo)];
  const b = (n) => comp.em(n);
  const compassoDe = Math.max(1, Math.round(15 / comp.batida)); // meio segundo, em batidas
  const t0 = b(Math.round(66 / comp.batida)); // a porta fechada com o gancho
  const planos = [];
  const textos = [];
  const sons = [som('ambiente-manha', 0, 0.34, { dur: 360, some: 90 })];
  planos.push({ de: 0, ate: t0, tipo: 'porta', mundo: 'comum', luz: 'dia', pintado: ganchoPintado(c.gancho, { y: 800 }).pintado, aproxima: [1.0, 1.045] });
  const portas = [{ desce: -40, bate: -30, sobe: t0 - 4, fim: t0 + 13, mundo: 'comum', luz: 'dia', farol: 6 }];
  // as portas das lojas sobem como se fossem uma só: cada corte continua a altura da anterior
  let f = t0;
  const passo = b(2 * compassoDe) || 30;
  const trechos = lojas.length > 1 ? [[4, 0.95], [22, 0.95], [38, 0.95], [50, 0.95]] : [[0, 0.9]];
  lojas.forEach((l, i) => {
    const [ini, vel] = trechos[Math.min(i, trechos.length - 1)];
    const dur = i === lojas.length - 1 ? Math.min(passo * 2, Math.floor((88 - ini) / vel)) : passo;
    planos.push({ de: f, ate: f + dur, tipo: 'clipe', arquivo: `abertura-${l}`, ancoras: reto(`abertura-${l}`, dur, ini, vel), escala: [1.0 + i * 0.012, 1.03 + i * 0.012] });
    if (i) sons.push(som('sfx/impacto-1.ogg', f - 1, 0.22, { dur: 20 }));
    f += dur;
  });
  portas[0].pintado = planos[0].pintado;
  planos[0].tipo = 'cor';
  sons.push(som('porta-sobe', t0 - 4, 0.95, { dur: 88 }));
  // o sistema no balcão: um celular por loja, com a palavra da tela que ele mostra
  const noBalcao = f;
  lojas.forEach((l, i) => {
    const id = `celular-${l}`;
    const dur = lojas.length === 1 ? Math.min(passo * 2, 54) : i === lojas.length - 1 ? passo + 8 : passo;
    planos.push({ de: f, ate: f + dur, tipo: 'clipe', arquivo: id, ancoras: reto(id, dur, 4), escala: [1.0, 1.05] });
    textos.push({ de: f, ate: f + dur, linhas: [CLIPES[id].palavra], x: 84, y: 250, max: 215, entra: 'lamina', cor: '#F6EFE2', sombra: '0 6px 25px rgba(3,7,18,0.5)' });
    sons.push(som('sfx/clique-2.ogg', f, 0.4, { dur: 12 }));
    f += dur;
  });
  textos.push({ de: noBalcao + 6, ate: f, tipo: 'etiqueta', texto: 'Tela real, dados de exemplo', y: 1500 });
  // a virada: a porta da própria loja sobe e o sistema está lá dentro. Depois, a noite
  const viraEm = f;
  const naLoja = TELA_NA_LOJA[mundoDe(ramo)];
  planos.push({ de: f, ate: f + passo * 2, tipo: 'fachada', ramo: mundoDe(ramo), luz: 'dia', tela: naLoja, porta: [{ f: 0, alto: 0 }, { f: 3, alto: 0 }, { f: 30, alto: 1 }], zoom: [1.0, 1.1] });
  textos.push({ de: f, ate: f + passo * 2, ...naParede(c.virada), entra: 'palavra' });
  if (naLoja) textos.push({ de: f + 26, ate: f + passo * 2, tipo: 'etiqueta', texto: 'Tela real, dados de exemplo', y: 1500 });
  sons.push(som('porta-rapida-sobe', f + 2, 0.8, { dur: 24 }));
  f += passo * 2;
  const fim = f;
  planos.push({ de: fim, ate: fim + 146, tipo: 'clipe', arquivo: 'fechamento', ancoras: reto('fechamento', 146), escala: [1, 1.02] });
  textos.push({ de: fim + CLIPES.fechamento.marcas.luz + 6, ate: fim + 146, tipo: 'plaquinha', camada: 'alto', mundo: 'comum', linhas: emLinhas(c.fecho, { max: 26, linhas: 2 }), x: 90, largura: 900, y: 1190, tam: 54, alinha: 'center' });
  sons.push(som('porta-desce', fim - 1, 1, { dur: 92 }), som('lampada', fim + CLIPES.fechamento.marcas.luz, 0.7, { dur: 15 }), som('ambiente-noite', fim + 40, 0.3, { dur: 106, some: 30 }));
  void r;
  return acabar({ duracao: fim + 146, mundo: mundoDe(ramo), planos, portas, textos, sons, batidas: [{ f: fim + CLIPES.fechamento.marcas.bate, forca: 0.7 }], musica: trilha ? { arquivo: 'trilha.mp3', inicio: comp.inicio, volume: 0.52, some: 40, sobe: 20, baixa: [[t0 - 2, t0 + 16], [viraEm, viraEm + 4], [fim + 30, fim + 60]] } : null },
    { capa: 40, abertura: 'porta-e-lojas', fecho: 'fechamento-3d', clipes: [...lojas.map((l) => `abertura-${l}`), ...lojas.map((l) => `celular-${l}`), 'fechamento'], telas: [] });
}

// ------------------------------------------------------------------------------------------------ maquete (clipe 3D com marcas, sem voz)
const SONS_DO_CLIPE = {
  'torre-restaurante': (m) => [som('prato', m.prato - 4, 0.95, { dur: 28 }), som('impressora', m.imprime, 0.8, { dur: 45 }), som('sfx/whoosh-3.ogg', m.solta, 0.35, { dur: 28 }), som('bip', m.bip, 0.6, { dur: 11 }), som('sfx/clique-1.ogg', m.toque1, 0.55, { dur: 12 }), som('sfx/clique-2.ogg', m.toque2, 0.55, { dur: 12 }), som('gaveta', m.toque2 + 6, 0.45, { dur: 38 }), som('sfx/subida.ogg', m.barras, 0.28, { dur: 45 }), som('porta-desce', m.fecha - 45, 0.95, { dur: 90 })],
  'noite-agenda': (m) => [som('ambiente-noite', 0, 0.5, { dur: 360, some: 60 }), ...[m.toque1, m.toque2, m.toque3, m.toque4].map((f, i) => som(`sfx/clique-${(i % 3) + 1}.ogg`, f, 0.5, { dur: 12 })), som('digitando', m.digita, 0.55, { dur: 30 }), som('sfx/confirma.ogg', m.visto, 0.5, { dur: 30 })],
};
/** c: { clipe, gancho, legendas?: [{ em: marca, texto }], fecho }: um clipe inteiro, com frases curtas nas marcas dele (se a cena já não tem as palavras). */
export function maquete(c, { ramo, trilha, semente }) {
  const r = sorteio(semente);
  const cl = CLIPES[c.clipe];
  const comp = compasso(trilha, 26);
  const planos = [{ de: 0, ate: cl.quadros - 2, tipo: 'clipe', arquivo: c.clipe, ancoras: reto(c.clipe, cl.quadros) }];
  // a cena que já tem palavras em 3D pede o gancho numa linha só, separado delas
  const linhas = cl.palavras ? [c.gancho] : emLinhas(c.gancho, { max: 14, linhas: 3 });
  const marcas = (cl.palavras ? [] : c.legendas ?? []).map((l) => ({ ...l, f: cl.marcas[l.em] })).sort((a, b) => a.f - b.f);
  const textos = [{ de: 0, ate: Math.min(marcas[0]?.f ?? 92, 96), linhas, x: 84, y: cl.palavras ? 306 : 236, max: cl.palavras ? 100 : 158, entra: 'lamina', cor: '#F6EFE2', de_: -4, sombra: '0 4px 22px rgba(3,7,18,0.4)' }];
  marcas.forEach((l, i) => textos.push({ de: l.f + 2, ate: marcas[i + 1]?.f ?? cl.quadros - 8, linhas: emLinhas(l.texto, { max: 14, linhas: 2 }), x: 84, y: 250, max: 190, entra: 'lamina', cor: '#F6EFE2', sombra: '0 4px 22px rgba(3,7,18,0.4)' }));
  if (cl.marcas.tela) textos.push({ de: cl.marcas.tela + 6, ate: cl.marcas.tela + 110, tipo: 'etiqueta', texto: 'Tela real, dados de exemplo', y: 1500 });
  const sonsDoClipe = SONS_DO_CLIPE[c.clipe]?.(cl.marcas) ?? [];
  const musica = trilha ? { arquivo: 'trilha.mp3', inicio: comp.inicio, volume: 0.42, some: 36 } : null;
  if (cl.final) {
    const duracao = cl.quadros + 46;
    planos[0].ate = duracao;
    textos.push({ de: cl.marcas.fecha + 16, ate: duracao, tipo: 'plaquinha', camada: 'alto', mundo: 'comum', linhas: emLinhas(c.fecho, { max: 26, linhas: 2 }), x: 90, largura: 900, y: 1010, tam: 60, alinha: 'center' });
    return acabar({ duracao, mundo: mundoDe(ramo), planos, textos, sons: sonsDoClipe, batidas: [], musica }, { capa: 12, abertura: 'maquete', fecho: 'final-da-cena', clipes: [c.clipe], telas: [] });
  }
  const duracao = cl.quadros + 74;
  const f = final({ de: cl.quadros - 12, duracao, fecho: c.fecho, ramo, r });
  planos.push(f.plano);
  textos.push({ ...f.texto, de_: 22 });
  return acabar({ duracao, mundo: mundoDe(ramo), planos, textos, sons: [...sonsDoClipe, ...f.sons], batidas: [{ f: f.bate, forca: 1 }], musica },
    { capa: 12, abertura: 'maquete', fecho: f.jeito, clipes: [c.clipe], telas: [] });
}

/**
 * Últimos retoques comuns: o atraso de entrada dos textos (de_) vira a prop `de` do componente, sem confundir com o quadro da linha
 * do tempo. As fachadas entram na ficha porque têm modelos 3D de terceiros no balcão, e a legenda precisa dar o crédito.
 */
function acabar(props, ficha) {
  const textos = props.textos.map(({ de_, ...t }) => ({ ...t, atraso: de_ ?? 0 }));
  return { props: { ...props, textos }, ficha: { ...ficha, fachadas: [...new Set(props.planos.filter((p) => p.tipo === 'fachada').map((p) => p.ramo))] } };
}
export const MONTAGENS = { 'tela-viva': telaViva, letreiro, filme, maquete };
