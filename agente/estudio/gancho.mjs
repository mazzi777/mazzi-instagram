// Gancho do estúdio. A régua antiga (checagens/gancho.mjs) dava 100 para "Seu caixa ainda fecha no caderno?" e reprovava
// "Quanto vale um grama?" (39) e "23h41. Porta fechada. Agenda aberta." (51): só passava pergunta com "seu" e uma perda, e o
// feed virou a mesma pergunta por seis semanas. Aqui o código só barra o que é ruim de verdade e cobra variedade de TIPO;
// quem julga se o gancho é bom é o editor, olhando a capa pronta.
import { ABERTURAS_FRACAS, ELIMINATORIOS, IMPERATIVOS } from '../checagens/gancho.mjs';
import { concretos, dobrar, minusculas, palavras } from '../lib/texto.mjs';

// Além dos objetos de lib/texto.mjs: o que também é concreto na loja, no salão e na recepção.
const CENA = new Set(['porta', 'portas', 'loja', 'balcão', 'grama', 'gramas', 'gaveta', 'chave', 'placa', 'vitrine', 'cadeira', 'espelho', 'toalha', 'salão', 'mesa', 'cardápio',
  'garrafa', 'recibo', 'assinatura', 'dedo', 'toque', 'senha', 'minuto', 'minutos', 'segundo', 'segundos', 'hora', 'manhã', 'tarde', 'noite', 'madrugada', 'sistema', 'computador', 'teclado',
  'prontuário', 'backup', 'cópia', 'letra', 'dinheiro', 'moeda', 'luz', 'campainha', 'interfone', 'crachá', 'cargo', 'funcionário', 'funcionária', 'garçom', 'gerente', 'dono', 'dona',
  // gestos de balcão e de recepção: também dá para ver
  'pesa', 'pesar', 'cobra', 'cobrar', 'serve', 'servir', 'assina', 'assinar', 'digita', 'digitar', 'imprime', 'imprimir']);

export const TIPOS_DE_GANCHO = {
  pergunta: 'uma pergunta que a pessoa quer responder ("Quanto vale um grama?")',
  hora: 'uma hora do dia que já é a cena ("23h41. Porta fechada. Agenda aberta.")',
  numero: 'um número que surpreende ("Dez dias. É quanto vale o seu orçamento.")',
  ordem: 'uma ordem curta ("Pese um prato vazio.")',
  negacao: 'um não que contraria o costume ("Ninguém devia ver tudo.")',
  contraste: 'duas frases que se chocam ("O prato pesa. O caixa já sabe.")',
  cena: 'uma imagem dita sem explicar ("Toda manhã, alguém levanta uma porta.")',
};

/** O tipo do gancho pela forma da frase (não pelo que o redator disse que é). */
export function tipoDeGancho(texto = '') {
  const t = texto.trim();
  const ps = minusculas(palavras(t));
  if (/(?<!\d)\d{1,2}h(?:\d{2})?(?!\p{L})|meio-dia|meia-noite/iu.test(t.split(/[.!?]/)[0])) return 'hora';
  if (/\?\s*$/.test(t)) return 'pergunta';
  if (/^(?:não|nunca|ninguém|nada|nenhum|nenhuma|sem|chega)(?!\p{L})/iu.test(t)) return 'negacao';
  if (/\d/.test(ps.slice(0, 3).join(' ')) || concretos(ps.slice(0, 2).join(' ')).falados.length) return 'numero';
  if (IMPERATIVOS.has(ps[0]) || ORDENS.has(ps[0])) return 'ordem';
  if ((t.match(/[^.!?]+[.!?]/g) ?? []).length === 2 || /(?<!\p{L})(?:mas|já|antes d[eoa])(?!\p{L})/iu.test(t)) return 'contraste';
  return 'cena';
}
const ORDENS = new Set(['pese', 'pesa', 'olhe', 'olha', 'pergunte', 'pergunta', 'conte', 'abra', 'feche', 'levante', 'baixe', 'guarde', 'guarda', 'escolha', 'teste', 'testa', 'compare', 'compara', 'tire', 'tira', 'ponha', 'põe', 'deixe', 'deixa', 'separe', 'some', 'divida', 'troque', 'repare', 'repara']);

/**
 * { ok, tipo, motivos }. `recentes`: ganchos do feed, do mais novo ao mais velho ([{ gancho }]). `max`: letras que cabem no formato.
 * O tipo não repete o das 2 últimas peças do feed nem passa de 3 nas 6 últimas.
 */
export function checarGanchoEstudio(texto, { max = 60, recentes = [], variedade = true } = {}) {
  const t = texto.trim();
  const ps = minusculas(palavras(t));
  const tipo = tipoDeGancho(t);
  const motivos = [];
  if ([...t].length > max) motivos.push(`gancho com ${[...t].length} letras (cabem ${max} neste formato)`);
  if (ps.length < 2) motivos.push('gancho de uma palavra só não diz do que se trata');
  if (!concretos(t).total && !ps.some((p) => CENA.has(p)) && !/\d/.test(t)) motivos.push('gancho sem nada que dê para ver: nenhum objeto, hora, número ou lugar');
  motivos.push(...ELIMINATORIOS.filter(([re]) => new RegExp(re.source, re.flags.replace('g', '')).test(t)).map(([, m]) => m));
  const comeco = ps.slice(0, 3).join(' ');
  const fraca = ABERTURAS_FRACAS.find((f) => comeco === f || comeco.startsWith(`${f} `));
  if (fraca) motivos.push(`gancho abre com "${fraca}", que não carrega nada`);
  if (variedade) {
    const tipos = recentes.slice(0, 6).map((r) => tipoDeGancho(r.gancho));
    if (tipos.slice(0, 2).includes(tipo)) motivos.push(`gancho do tipo "${tipo}", igual a uma das 2 últimas peças do feed: use outro (${Object.keys(TIPOS_DE_GANCHO).filter((x) => !tipos.slice(0, 2).includes(x)).join(', ')})`);
    else if (tipos.filter((x) => x === tipo).length >= 3) motivos.push(`gancho do tipo "${tipo}" já apareceu 3 vezes nas 6 últimas peças do feed`);
    const gastas = palavrasGastas(recentes);
    const usa = [...new Set(ps.map(dobrar))].filter((p) => gastas.has(p));
    if (usa.length) motivos.push(`gancho com palavra gasta (${usa.join(', ')}: em 3 ou mais dos últimos 12 ganchos); diga de outro jeito`);
  }
  return { ok: motivos.length === 0, tipo, motivos };
}

const COMUNS = new Set(['voce', 'seu', 'sua', 'seus', 'suas', 'para', 'pra', 'com', 'sem', 'que', 'nao', 'mais', 'isso', 'esse', 'essa', 'quando', 'quem', 'qual', 'cada', 'antes', 'depois', 'todo', 'toda', 'dia', 'mes', 'mazzi', 'caixa', 'agenda', 'cliente', 'paciente', 'balanca', 'prato', 'estoque', 'corte', 'barbeiro']);
/** Palavras que apareceram em 3 ou mais dos últimos 12 ganchos do feed (menos as do próprio ofício, que sempre voltam). */
export function palavrasGastas(recentes) {
  const conta = new Map();
  for (const r of recentes.slice(0, 12)) for (const p of new Set(minusculas(palavras(r.gancho ?? '')).map(dobrar))) if (p.length >= 4 && !COMUNS.has(p)) conta.set(p, (conta.get(p) ?? 0) + 1);
  return new Set([...conta].filter(([, n]) => n >= 3).map(([p]) => p));
}
