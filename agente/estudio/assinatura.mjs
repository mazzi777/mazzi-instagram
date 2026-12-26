// Impressão digital de cada peça: a ideia, o formato, a abertura, as funções, o material que ela usou e o que está escrito nela.
// Duas peças com as palavras trocadas e a mesma impressão são o mesmo post; com as mesmas palavras e outro rótulo, também.
// Vale no plano (antes de escrever) e na peça pronta.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { ARGUMENTOS, PILARES, argumentoDe, teclaDoPapel } from './pilares.mjs';
import { FORMATOS } from './formatos.mjs';
import { tipoDeGancho } from './gancho.mjs';
import { LIMITE_SIMILARIDADE, similaridade } from '../checagens/repeticao.mjs';

const FEED = new Set(['carrossel', 'imagem', 'reel']);
const dias = (a, b) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86400000);

/** A impressão de uma peça da agenda. As de antes do estúdio não têm `estudio`: o que dá para saber sai do texto e do tipo. */
export function assinaturaDe(p) {
  const e = p.estudio ?? {};
  return {
    dia: p.dia, id: p.id, tipo: p.tipo, ramo: p.ramo ?? null, gancho: p.gancho ?? '', legenda: p.legenda ?? '', tema: p.tema ?? '', fatos: [...(p.fatos ?? []), ...(e.oficio ?? [])], reserva: p.origem === 'reserva',
    formato: e.formato ?? `antigo-${p.tipo}`, pilar: e.pilar ?? null, argumento: e.argumento ?? argumentoDe(`${p.gancho} ${p.tema}`),
    tipoGancho: tipoDeGancho(p.gancho ?? ''), abertura: e.abertura ?? (p.visual ? `antigo-${p.visual.layout}` : null), material: [...(e.telas ?? []), ...(e.clipes ?? []), ...(e.objetos ?? [])], ...(e.trilha ? { trilha: e.trilha } : {}),
  };
}

/**
 * Todas as peças das agendas (feed e stories), da mais nova para a mais velha. A mesma peça em duas pastas conta uma vez; a do
 * ensaio que só tem o mesmo id de uma da semana de verdade é outra peça.
 */
export function historico(raizes) {
  const vistas = new Set();
  const pecas = [];
  for (const raiz of [raizes].flat()) {
    const base = path.join(raiz, 'semanas');
    if (!existsSync(base)) continue;
    for (const semana of readdirSync(base)) {
      const f = path.join(base, semana, 'agenda.json');
      if (!existsSync(f)) continue;
      let agenda;
      try { agenda = JSON.parse(readFileSync(f, 'utf8')); } catch { continue; }
      for (const p of agenda.pecas ?? []) {
        const chave = `${semana}/${p.id}/${p.dia}/${p.gancho}`;
        if (!p.dia || !p.gancho || vistas.has(chave)) continue;
        vistas.add(chave);
        pecas.push(assinaturaDe(p));
      }
    }
  }
  return pecas.sort((a, b) => b.dia.localeCompare(a.dia) || String(b.id).localeCompare(String(a.id)));
}
export const doFeed = (pecas) => pecas.filter((p) => FEED.has(p.tipo));

const jaccard = (a, b) => { const A = new Set(a); const B = new Set(b); if (!A.size || !B.size) return null; const comum = [...A].filter((x) => B.has(x)).length; return comum / (A.size + B.size - comum); };
const igual = (a, b) => (a == null || b == null ? null : Number(a === b));
const PESOS = { argumento: 0.25, formato: 0.2, fatos: 0.2, tipoGancho: 0.1, abertura: 0.1, material: 0.1, ramo: 0.05 };
const NOMES = { argumento: 'a mesma ideia', formato: 'o mesmo formato', fatos: 'a mesma função', tipoGancho: 'o mesmo tipo de gancho', abertura: 'a mesma abertura', material: 'as mesmas telas e objetos', ramo: 'o mesmo ramo' };

/** De 0 a 1, com o que coincide. O que uma das duas não sabe (peça antiga, ou plano que ainda não tem abertura) sai da conta. */
export function semelhanca(a, b) {
  const partes = { argumento: igual(a.argumento, b.argumento), formato: igual(a.formato, b.formato), fatos: jaccard(a.fatos, b.fatos), tipoGancho: igual(a.tipoGancho, b.tipoGancho), abertura: igual(a.abertura, b.abertura), material: jaccard(a.material ?? [], b.material ?? []), ramo: igual(a.ramo, b.ramo) };
  if (a.argumento === 'outro') partes.argumento = null; // peça antiga sem ideia conhecida
  if (b.argumento === 'outro') partes.argumento = null;
  let soma = 0;
  let total = 0;
  for (const [k, v] of Object.entries(partes)) if (v !== null) { soma += v * PESOS[k]; total += PESOS[k]; }
  return { nota: total ? soma / total : 0, em: Object.entries(partes).filter(([, v]) => v > 0.5).map(([k]) => NOMES[k]) };
}
/** Quanto uma peça nova pode se parecer com uma que saiu há tantos dias. Depois de 6 semanas, pode voltar. */
export const limiteDeSemelhanca = (idade) => (idade <= 14 ? 0.62 : idade <= 28 ? 0.75 : idade <= 42 ? 0.88 : Infinity);

/** A legenda sem o que se repete de propósito: as hashtags e o crédito dos modelos 3D. */
const soTexto = (legenda = '') => legenda.replace(/^Modelos 3D: .*$/gm, '').replace(/#[\p{L}\p{N}_]+/gu, '').trim();
// Medido nas 41 legendas do perfil até 24/12/2026: as recicladas dão 1,00; as do molde antigo, umas com as outras, até 0,76;
// duas peças diferentes do mesmo ramo, até 0,64.
const LEGENDA_REPETIDA = 0.7;
const GANCHO_REPETIDO = 0.9;
const qual = (o) => `${o.guardada ? 'guardada na reserva' : `de ${o.dia}`} ("${o.gancho}")`;
/** O que está escrito já saiu? Vale entre feed e stories e em qualquer época; gancho só parecido, por 6 semanas. */
function textoRepetido(nova, o, idade) {
  const [a, b] = [soTexto(nova.legenda), soTexto(o.legenda)];
  if (a && b && similaridade(a, b) >= LEGENDA_REPETIDA) return `a legenda é quase a mesma da peça ${qual(o)}: conte outra coisa`;
  const gancho = similaridade(nova.gancho ?? '', o.gancho ?? '');
  if (gancho >= GANCHO_REPETIDO || (gancho >= LIMITE_SIMILARIDADE && idade <= 42)) return `o gancho é quase o da peça ${qual(o)}: escreva outro`;
  return null;
}

/** Numa peça de ofício, a regra é a aula: ensinar a mesma em 6 semanas é repetir o post, com qualquer gancho e em qualquer formato. */
export const DESCANSO_DA_REGRA = 42;
function mesmaAula(nova, o, idade) {
  if (nova.pilar !== 'oficio' || o.pilar !== 'oficio' || idade >= DESCANSO_DA_REGRA) return null;
  const regra = nova.fatos.find((f) => f.startsWith('of.') && o.fatos.includes(f));
  return regra ? `a regra ${regra} já foi a aula da peça ${qual(o)}: ensine outra coisa` : null;
}

/** Motivos de repetição contra o histórico (e contra as outras peças do plano). A estrutura só compara feed com feed e stories com stories. */
export function motivosDeRepeticao(nova, outras) {
  const grupo = FEED.has(nova.tipo);
  const m = [];
  for (const o of outras) {
    if (o.dia === nova.dia && o.id === nova.id) continue;
    const idade = Math.abs(dias(nova.dia, o.dia));
    const conteudo = textoRepetido(nova, o, idade) ?? mesmaAula(nova, o, idade);
    if (conteudo) { m.push(conteudo); continue; }
    if (FEED.has(o.tipo) !== grupo) continue;
    const { nota, em } = semelhanca(nova, o);
    if (nota >= limiteDeSemelhanca(idade)) m.push(`parecida demais com a ${qual(o)}: ${em.join(', ')}`);
  }
  return m.slice(0, 3);
}

/** Stories só têm três linguagens: não dá para descansar dias. O que não pode é o conjunto de antes ou o de depois ser igual. */
function vizinhoIgual(nova, outras) {
  const stories = outras.filter((o) => o.tipo === 'stories' && o.dia !== nova.dia && Math.abs(dias(nova.dia, o.dia)) <= 7).sort((a, b) => a.dia.localeCompare(b.dia));
  return [stories.findLast((o) => o.dia < nova.dia), stories.find((o) => o.dia > nova.dia)].find((o) => o?.formato === nova.formato);
}

/**
 * Descanso de pilar, ideia, formato e clipe no feed; nos stories, a linguagem que muda de um conjunto para o outro.
 * `outras`: histórico + peças já aceitas da semana.
 * Se tudo o que o formato aceita está em descanso, quem planeja escolhe outro: aqui só se diz o que não pode.
 */
export function motivosDeDescanso(nova, outras) {
  if (!FEED.has(nova.tipo)) {
    const v = vizinhoIgual(nova, outras);
    return v ? [`os stories de ${v.dia} já são "${nova.formato}": dois conjuntos seguidos na mesma linguagem parecem o mesmo post, use outra`] : [];
  }
  const m = [];
  const feed = doFeed(outras).filter((o) => !(o.dia === nova.dia && o.id === nova.id));
  const perto = (cond, limite) => feed.find((o) => cond(o) && Math.abs(dias(nova.dia, o.dia)) < limite);
  const p = nova.pilar && perto((o) => o.pilar === nova.pilar, PILARES[nova.pilar].descanso);
  if (p) m.push(`pilar "${nova.pilar}" saiu em ${p.dia}: descansa ${PILARES[nova.pilar].descanso} dias`);
  const a = perto((o) => o.argumento === nova.argumento, ARGUMENTOS[nova.argumento]?.descanso ?? 0);
  if (a) m.push(`a ideia "${nova.argumento}" (${ARGUMENTOS[nova.argumento].ideia}) saiu em ${a.dia}: descansa ${ARGUMENTOS[nova.argumento].descanso} dias`);
  const f = perto((o) => o.formato === nova.formato, FORMATOS[nova.formato]?.descanso ?? 0);
  if (f) m.push(`formato "${nova.formato}" saiu em ${f.dia}: descansa ${FORMATOS[nova.formato].descanso} dias`);
  return m;
}

/**
 * Reserva inédita: das peças prontas, só as que não lembram nada das últimas 6 semanas, primeiro as que não quebram descanso e
 * as menos parecidas com o que saiu. Vazio = ninguém posta (melhor que repetir).
 */
export function menosParecidas(prontas, item, pecas) {
  const olhar = (r) => {
    const nova = { ...assinaturaDe(r), dia: item.dia, id: item.id };
    const doGrupo = pecas.slice(0, 40).filter((o) => FEED.has(o.tipo) === FEED.has(nova.tipo));
    return { r, repete: motivosDeRepeticao(nova, pecas).length, cansa: motivosDeDescanso(nova, pecas).length, perto: Math.max(0, ...doGrupo.map((o) => semelhanca(nova, o).nota)), outroRamo: Number(r.ramo !== item.ramo) };
  };
  return prontas.map(olhar).filter((x) => !x.repete).sort((a, b) => a.cansa - b.cansa || a.outroRamo - b.outroRamo || a.perto - b.perto).map((x) => x.r);
}

/** A peça foi planejada com uma ideia e o texto voltou para a de sempre (o papel que se perde)? */
export function desviouDaIdeia(argumento, texto) {
  const n = teclaDoPapel(texto);
  return argumento !== 'registro-perdido' && n >= 3 ? [`a ideia da peça é "${ARGUMENTOS[argumento]?.ideia ?? argumento}", mas o texto bate ${n} vezes na tecla do papel, do caderno ou da memória que falha (a ideia mais repetida do perfil): tire`] : [];
}

/** Escolhe por código o que é forma (abertura, luz): o que faz mais tempo que não aparece. */
export function menosUsada(opcoes, pecas, formato) {
  const ultima = (o) => pecas.find((p) => p.formato === formato && p.abertura === o)?.dia ?? '';
  return [...opcoes].sort((a, b) => ultima(a).localeCompare(ultima(b)))[0];
}
