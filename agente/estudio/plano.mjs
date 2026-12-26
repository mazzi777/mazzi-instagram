// Plano da semana do estúdio. O modelo escolhe a ideia; o código cobra a estratégia: pilares diferentes, ideias e formatos
// descansados, gancho de tipo variado, sistema de verdade na tela e nada parecido com o que já saiu.
import { z } from 'zod';
import { dataMais } from '../../publicar/validar.mjs';
import { HORARIOS, RAMOS } from '../lib/schemas.mjs';
import { dobrar } from '../lib/texto.mjs';
import { contextoMarca } from '../etapas/contexto.mjs';
import { idsDoPlano, regrasDoPlano, usoDasFuncoes } from '../etapas/planejar.mjs';
import { cardapioDeTelas, HORA_DA_TELA, objetosPara, telasPara } from './acervo.mjs';
import { doFeed, motivosDeDescanso, motivosDeRepeticao } from './assinatura.mjs';
import { FATOS_DO_OFICIO, FORMATOS, formatosProntos, funcoesQueMostra } from './formatos.mjs';
import { checarGanchoEstudio, palavrasGastas, tipoDeGancho, TIPOS_DE_GANCHO } from './gancho.mjs';
import { datas, descansando, formatosDaSemana, telasEsquecidas } from './oportunidades.mjs';
import { ARGUMENTOS, PILARES } from './pilares.mjs';

const chaves = (o) => Object.keys(o);

/** A base do produto com os fatos do ofício juntos: para o código e para o juiz, são afirmações com fonte como as outras. */
export const comOficio = (produto) => ({ ...produto, funcoes: [...produto.funcoes, ...FATOS_DO_OFICIO.map((f) => ({ id: f.id, ramo: f.ramos.length > 1 ? 'comum' : f.ramos[0], status: 'no_ar', fato: `(regra do ofício, não é função do sistema) ${f.fato} Fonte: ${f.fonte}.`, fonte: f.link }))] });

const campos = (formatos) => ({
  formato: z.enum(formatos), pilar: z.enum(chaves(PILARES)), argumento: z.enum(chaves(ARGUMENTOS)),
  ramo: z.enum([...RAMOS, 'comum']), objetivo: z.enum(['conversa', 'alcance']), tema: z.string().min(3).max(80), gancho: z.string().min(4).max(60),
  angulo: z.string().min(20).max(500), fatos: z.array(z.string()).max(6),
});
export const planoEstudio = (formatos) => z.object({
  pecas: z.array(z.object({ dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), horario: z.enum(HORARIOS), ...campos(formatos), exploracao: z.boolean() })).min(4).max(12),
  porque: z.string().max(1200),
});

const comTipo = (p) => ({ ...p, tipo: FORMATOS[p.formato].tipo });
const assinatura = (p, k) => ({ dia: p.dia, id: `plano-${k}`, tipo: p.tipo, ramo: p.ramo, gancho: p.gancho, fatos: p.fatos, formato: p.formato, pilar: p.pilar, argumento: p.argumento, tipoGancho: tipoDeGancho(p.gancho), abertura: null, material: [] });

/**
 * Regras de uma peça do plano contra `antes` (o que já saiu e o que já foi aceito) e `guardadas` (o que está pronto na reserva: só não pode
 * ser feito de novo). A da reserva não tem dia certo: o descanso e o tipo de gancho se conferem no uso.
 */
function regrasDaPeca(p, k, { antes, guardadas = [], telas, novidades = [], reserva = false }) {
  const f = FORMATOS[p.formato];
  const m = [];
  if (!f.pilares.includes(p.pilar)) m.push(`o formato ${p.formato} serve aos pilares ${f.pilares.join(', ')}, não a ${p.pilar}`);
  if (!PILARES[p.pilar].objetivos.includes(p.objetivo)) m.push(`pilar ${p.pilar} tem objetivo ${PILARES[p.pilar].objetivos.join(' ou ')}`);
  if (p.pilar === 'lancamento' && !p.fatos.some((x) => novidades.some((n) => n.id === x))) m.push('lançamento só com função que acabou de entrar na base');
  if (['demonstracao', 'lancamento'].includes(p.pilar) && !telas.some((t) => t.funcoes.some((x) => p.fatos.includes(x)))) m.push('demonstração precisa de uma função que tenha tela no acervo');
  const mostra = funcoesQueMostra(p.formato, p.ramo, telas);
  if (mostra && !p.fatos.some((x) => mostra.has(x))) m.push(`em ${p.ramo}, este formato só tem material pronto para ${[...mostra].join(', ') || 'nenhuma função'}: troque o formato ou a função`);
  if (p.pilar === 'oficio' && p.tipo === 'carrossel' && !p.fatos.some((x) => x.startsWith('of.')) && !/\d/.test(p.angulo)) m.push('peça de ofício cita um fato "of.…" ou traz a conta no ângulo');
  if (p.ramo !== 'comum' && p.fatos.some((x) => x.startsWith('of.') && !FATOS_DO_OFICIO.find((o) => o.id === x)?.ramos.includes(p.ramo))) m.push('o fato do ofício é de outro ramo');
  const nova = assinatura(p, k);
  const recentes = p.tipo === 'stories' ? [] : doFeed(antes);
  m.push(...checarGanchoEstudio(p.gancho, { max: f.gancho, recentes, variedade: p.tipo !== 'stories' && !reserva }).motivos, ...motivosDeRepeticao(nova, [...antes, ...guardadas]), ...(reserva ? [] : motivosDeDescanso(nova, antes)));
  antes.unshift(nova);
  return m.map((x) => `${reserva ? '' : `${p.dia} `}${p.formato} ("${p.gancho}"): ${x}`);
}

/** Regras do plano. `pecas`: histórico (assinatura.mjs). Devolve os motivos (vazio = aceito). */
export function regrasDoPlanoEstudio(plano, { semana, desde = semana, config, produto, pecas, guardadas = [], novidades = [], telas }) {
  const lista = plano.pecas.map(comTipo).sort((a, b) => a.dia.localeCompare(b.dia) || a.horario.localeCompare(b.horario));
  const m = regrasDoPlano({ ...plano, pecas: lista }, { semana, desde, config, produto: comOficio(produto), formatos: [...new Set(lista.map((p) => p.tipo))] });
  const feed = lista.filter((p) => p.tipo !== 'stories');
  for (const tipo of ['carrossel', 'reel']) if (!feed.some((p) => p.tipo === tipo)) m.push(`falta pelo menos um ${tipo}`);
  if (new Set(feed.map((p) => p.pilar)).size < Math.min(3, feed.length)) m.push('o feed da semana precisa de pelo menos 3 pilares diferentes');
  if (!feed.some((p) => p.pilar === 'demonstracao')) m.push('falta uma peça de demonstração (o sistema de verdade funcionando)');
  if (lista.filter((p) => p.argumento === 'registro-perdido').length > 1) m.push('a ideia "registro-perdido" aparece no máximo uma vez na semana, somando feed e stories');
  const antes = [...pecas.filter((p) => p.dia < (lista[0]?.dia ?? semana))];
  lista.forEach((p, k) => m.push(...regrasDaPeca(p, k, { antes, guardadas, telas, novidades })));
  return [...new Set(m)];
}

const linhas = (xs) => xs.map((x) => `- ${x}`).join('\n') || '- nada';

/** ". Só tem material pronto para: clinica (…), restaurante (…)", nos formatos que dependem de tela com passos ou de clipe. */
function soMostra(formato, ramos, telas) {
  const de = ramos.map((r) => [r, funcoesQueMostra(formato, r, telas)]).filter(([, f]) => f?.size);
  return de.length ? `. Só tem material pronto para: ${de.map(([r, f]) => `${r} (${[...f].join(', ')})`).join('; ')}` : '';
}

/** O que o diretor de criação tem na mão: pilares, ideias, formatos livres, regra do gancho, o que saiu, telas, objetos e fatos. */
function cardapio({ semana, produto, pecas, guardadas = [], formatos, telas }) {
  const uso = usoDasFuncoes(produto, pecas.filter((p) => p.dia >= dataMais(semana, -42)));
  const gastas = [...palavrasGastas(doFeed(pecas))];
  const nunca = telasEsquecidas(telas, pecas).filter((t) => !t.ultima).map((t) => t.id);
  return `PILARES (para que a peça existe):
${linhas(Object.entries(PILARES).map(([k, v]) => `${k} (objetivo ${v.objetivos.join(' ou ')}; momento da pessoa: ${v.momento}): ${v.trabalho}`))}

IDEIAS (o argumento por trás):
${linhas(Object.entries(ARGUMENTOS).map(([k, v]) => `${k}: ${v.ideia}`))}

FORMATOS LIVRES NESTA SEMANA (cada um é uma linguagem; escolha pelo que a ideia precisa MOSTRAR):
${linhas(formatos.map((id) => `${id} [${FORMATOS[id].tipo}; pilares: ${FORMATOS[id].pilares.join(', ')}; gancho até ${FORMATOS[id].gancho} letras]: ${FORMATOS[id].linguagem}${soMostra(id, produto.ramos, telas)}`))}

GANCHO: "gancho" é a frase da capa, já pronta para sair. Tipos: ${Object.entries(TIPOS_DE_GANCHO).map(([k, v]) => `${k} = ${v}`).join('; ')}. No feed, o tipo muda de uma peça para a outra (nunca igual ao das 2 anteriores). Um gancho bom põe uma imagem na cabeça e deixa uma pergunta aberta sem precisar do "seu… sumiu?". Teste: se ele serve para qualquer sistema de gestão, jogue fora. (Os exemplos entre aspas já foram usados: não copie.)${gastas.length ? ` Palavras gastas, proibidas no gancho: ${gastas.join(', ')}.` : ''}

AS ÚLTIMAS PEÇAS:
${linhas(pecas.slice(0, 16).map((p) => `${p.dia} · ${p.formato}${p.pilar ? ` · ${p.pilar}` : ''} · ideia ${p.argumento} · "${p.gancho}"`))}
${guardadas.length ? `
JÁ PRONTAS NA RESERVA, para o dia em que uma peça reprovar (pode ser nesta semana: a sua ideia é outra, não uma versão delas):
${linhas(guardadas.map((p) => `${p.formato} · ${p.pilar} · ideia ${p.argumento}${p.fatos.length ? ` · ${p.fatos.join(', ')}` : ''} · "${p.gancho}"`))}
` : ''}
Telas que o perfil nunca mostrou: ${nunca.join(', ') || 'nenhuma'}
Uso de cada função nas últimas 6 semanas (prefira as esquecidas): ${uso.map((u) => `${u.id} ${u.vezes}`).join('; ')}

TELAS REAIS NO ACERVO (o que dá para mostrar de verdade). ${HORA_DA_TELA}
${cardapioDeTelas(telas)}

OBJETOS 3D PARA O BALCÃO: ${objetosPara('comum', produto.ramos).map((o) => `${o.id} (${o.mostra})`).join('; ')}

FATOS DO OFÍCIO, COM FONTE (para ensinar; cite o id em "fatos"):
${linhas(FATOS_DO_OFICIO.map((o) => `${o.id} [${o.ramos.join(', ')}]: ${o.fato} (${o.fonte})`))}

COMO ENTREGAR CADA PEÇA
- "tema": o assunto em poucas palavras. "angulo": a cena ou o raciocínio completo, do gancho ao fim, com o que aparece na tela e o que a pessoa leva embora (até 500 letras). É daqui que o redator escreve.
- "fatos": ids da base que a peça vai afirmar (funções e "of.…"); vazio só em peça de marca, posição ou situação que não fala do produto.
- Só existe o que está na base: não amplie função, não prometa resultado, não fale de preço nem de "grátis".
- Clínica fala da gestão (agenda, ficha, termo, retorno, lote, comissão), nunca de procedimento nem de resultado.`;
}

export function promptPlanoEstudio({ semana, desde = semana, config, produto, pecas, guardadas, formatos, telas, estadoResumo, novidades = [] }) {
  const f = config.frequencia;
  const fim = dataMais(semana, 6);
  return `Monte a pauta do Instagram @mazzisystems de ${semana} (segunda) a ${fim} (domingo).${desde > semana ? ` A semana já começou: nada antes de ${desde}.` : ''}

Quantidade: ${f.feedMin} a ${f.feedMax} peças de feed (no máximo 1 por dia, com pelo menos 1 reel e 1 carrossel) e stories em ${f.storiesDiasMin} a ${f.storiesDiasMax} dias (1 conjunto por dia). Os ramos ativos (${produto.ramos.join(', ')}) aparecem no feed. Uns ${Math.round(f.objetivoConversa * 100)}% do feed com objetivo "conversa". Uns ${Math.round(f.exploracao * 100)}% com exploracao=true. Horários: ${HORARIOS.join(', ')}.

O PROBLEMA QUE VOCÊ RESOLVE: durante seis semanas o perfil publicou a mesma peça com palavras trocadas: "o papel, o caderno ou a memória que falha", em pergunta de capa, sem nunca mostrar o sistema. O alcance caiu para uns 10. Cada peça desta semana tem uma razão própria para existir: alguém que não conhece a Mazzi pararia nela, e quem viu a de ontem não acharia que é a mesma.

O QUE OS NÚMEROS DIZEM:
${estadoResumo || 'Ainda sem dados suficientes.'}
(Peça de formato "antigo-…" é do molde aposentado: aprenda com ela o assunto, o horário e o que fez alguém mandar para outra pessoa, não para descartar um formato novo.)

OPORTUNIDADES
Datas até duas semanas à frente:
${linhas(datas(desde, dataMais(fim, 7)).map((d) => `${d.dia} (${d.ramo}): ${d.ideia}`))}${novidades.length ? `\nFunções que acabaram de entrar no ar:\n${linhas(novidades.map((n) => `${n.id}: ${n.fato}`))}` : ''}

DESCANSANDO (não use antes da data; pilar e ideia, só no feed; regra do ofício, nem nos stories):
${linhas(descansando({ pecas, semana }).map((d) => `${d.tipo} ${d.nome}: livre em ${d.livre}`))}

${cardapio({ semana, produto, pecas, guardadas, formatos, telas })}
- As peças de stories não repetem a ideia do feed da mesma semana, e o formato muda de um conjunto para o seguinte.
Antes de responder, passe o plano inteiro na ferramenta conferir_plano e só entregue com aceito=true. Em "porque", explique a semana em poucas linhas: o que cada peça faz que a outra não faz.`;
}

/** Pede um plano ao diretor de criação e insiste até as regras do código aceitarem (3 vezes). Ele tem as mesmas regras como ferramenta. */
async function pedirPlano({ raiz, etapa, schema, prompt, regras, config, produto, cerebro }) {
  const conferir = {
    name: 'conferir_plano',
    description: 'Confere o plano inteiro com as regras do código (pilares, descanso, repetição, tipo de gancho, fatos, dias). Devolve aceito=true ou a lista do que corrigir.',
    shape: schema.shape,
    handler: async (plano) => { const motivos = regras(plano); return { content: [{ type: 'text', text: JSON.stringify({ aceito: motivos.length === 0, corrigir: motivos.slice(0, 25) }, null, 1) }] }; },
  };
  const sistema = `Você é o diretor de criação do Instagram da Mazzi Systems: decide o que merece ser feito e por quê.\n\n${contextoMarca(raiz, produto, { regras: 'agente/prompts/estudio.md' })}`;
  let recusado = '';
  let motivos = [];
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    const pedido = { etapa, modelo: config.modelos.planejador, sistema, prompt: prompt + recusado, schema, effort: config.esforco?.planejador ?? 'medium' };
    let plano;
    try {
      plano = await cerebro.pedir({ ...pedido, ferramentas: [conferir], maxTurns: 16 });
    } catch (e) {
      if (e.parar) throw e; // limite, teto ou login: para a rodada
      plano = await cerebro.pedir({ ...pedido, etapa: `${etapa}:sem-ferramenta` });
    }
    motivos = regras(plano);
    if (!motivos.length) return { plano, tentativas: tentativa };
    recusado = `\n\nSEU PLANO ANTERIOR FOI RECUSADO. Mantenha o que está bom e corrija:\n${linhas(motivos)}\n\nPLANO ANTERIOR:\n${JSON.stringify(plano)}`;
  }
  throw new Error(`plano recusado 3 vezes: ${motivos.join('; ')}`);
}

/** A frequência da semana com o que é só do estúdio (config.frequencia.estudio) por cima. */
export const doEstudio = (config) => ({ ...config, frequencia: { ...config.frequencia, ...config.frequencia.estudio } });

/** Mesmo contrato do planejarSemana: { plano, tentativas }, com ids e tipo em cada peça. */
export async function planejarEstudio({ raiz, semana, desde = semana, config: geral, produto, cerebro, pecas, guardadas = [], estadoResumo = '', novidades = [], ocupados = new Set() }) {
  const config = doEstudio(geral);
  const telas = produto.ramos.flatMap((r) => telasPara(r, produto));
  const formatos = formatosDaSemana({ ramos: produto.ramos, pecas, semana });
  const ctx = { semana, desde, config, produto, pecas, guardadas, novidades, telas };
  const { plano, tentativas } = await pedirPlano({
    raiz, etapa: 'planejar', schema: planoEstudio(formatos), config, produto, cerebro,
    prompt: promptPlanoEstudio({ ...ctx, formatos, estadoResumo }), regras: (p) => regrasDoPlanoEstudio(p, ctx),
  });
  return { plano: { ...plano, pecas: idsDoPlano({ pecas: plano.pecas.map(comTipo) }, ocupados) }, tentativas };
}

const ocupa = (tipo, pedido) => tipo === pedido || (pedido === 'carrossel' && tipo === 'imagem');
export function regrasDaReserva(plano, { tipos, pecas, telas }) {
  const lista = plano.pecas.map(comTipo);
  const antes = [...pecas];
  const m = lista.flatMap((p, k) => [
    ...(ocupa(p.tipo, tipos[k]) ? [] : [`peça ${k + 1}: precisa ser ${tipos[k]}, e ${p.formato} é ${p.tipo}`]),
    ...regrasDaPeca({ ...p, dia: pecas[0]?.dia ?? '2026-01-01' }, k, { antes, telas, reserva: true }),
  ]);
  return [...new Set(m)];
}
/** Ideias para o banco de peças inéditas, uma por tipo pedido: valem daqui a meses e não lembram nada do que já saiu nem do que está guardado. */
export async function planejarReserva({ raiz, semana, tipos, config, produto, cerebro, pecas, recusadas = new Set() }) {
  const telas = produto.ramos.flatMap((r) => telasPara(r, produto));
  const formatos = formatosProntos(produto.ramos).filter((f) => tipos.some((t) => ocupa(FORMATOS[f].tipo, t)));
  const { plano } = await pedirPlano({
    raiz, etapa: 'planejar:reserva', schema: z.object({ pecas: z.array(z.object(campos(formatos))).length(tipos.length) }), config, produto, cerebro,
    regras: (p) => regrasDaReserva(p, { tipos, pecas, telas }),
    prompt: `O Instagram @mazzisystems guarda peças prontas para o dia em que uma da semana reprova. Cada uma sai UMA vez só, em qualquer mês do ano. Invente ${tipos.length}, nesta ordem de tipo: ${tipos.join(', ')}.

São as peças que ainda serão boas daqui a seis meses: uma conta, uma regra do ofício, uma função mostrada por inteiro, uma cena da loja. Nada de data, estação, "essa semana", novidade ou lançamento.${recusadas.size ? ` Já foram tentadas e reprovaram no último mês: ${[...recusadas].join(', ')}.` : ''}

${cardapio({ semana, produto, pecas, formatos, telas })}
Antes de responder, passe as ${tipos.length} na ferramenta conferir_plano e só entregue com aceito=true.`,
  });
  return plano.pecas.map(comTipo).map((p) => ({ ...p, chave: dobrar(p.tema).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) }));
}
