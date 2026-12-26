// O redator do estúdio: um pedido por formato, com o cardápio de telas e objetos, e a conferência do texto.
// Primeiro o código (de graça), depois os juízes. O redator tem a mesma conferência do código como ferramenta.
import { z } from 'zod';
import { checarHumano } from '../checagens/humano.mjs';
import { checarLegenda } from '../checagens/legenda.mjs';
import { palavrasProibidas } from '../checagens/nunca.mjs';
import { DINHEIRO } from '../checagens/direcao.mjs';
import { contextoMarca } from '../etapas/contexto.mjs';
import { limparTexto, REGUA_VOZ } from '../etapas/escrever.mjs';
import { cardapioDeTelas, HORA_DA_TELA, objetosPara, telasPara } from './acervo.mjs';
import { desviouDaIdeia, doFeed, motivosDeRepeticao } from './assinatura.mjs';
import { acertarTelas, FATOS_DO_OFICIO, FORMATOS, funcoesDoMaterial, materialDe, telasDaPeca } from './formatos.mjs';
import { checarGanchoEstudio, tipoDeGancho } from './gancho.mjs';
import { julgarTexto } from './juizes.mjs';
import { ARGUMENTOS, PILARES } from './pilares.mjs';
import { comOficio } from './plano.mjs';

/** Tudo o que o redator pode usar nesta peça. */
export function materialDaPeca(item, produto) {
  const telas = telasDaPeca(item.formato, item, telasPara(item.ramo, produto));
  const objetos = objetosPara(item.ramo, produto.ramos);
  const ids = { ramo: item.ramo, telas: telas.map((t) => t.id), objetos: objetos.map((o) => o.id) };
  return { telas, objetos, schema: z.object(FORMATOS[item.formato].campos(ids)) };
}

export function promptEstudio(item, { produto, pecas = [], motivosAnteriores = [], anterior = null } = {}) {
  const f = FORMATOS[item.formato];
  const { telas, objetos } = materialDaPeca(item, produto);
  const base = comOficio(produto);
  const fatos = item.fatos.map((id) => `- ${id}: ${base.funcoes.find((x) => x.id === id)?.fato ?? '(fora da base: não use)'}`).join('\n');
  const usaObjeto = /objeto/.test(f.guia);
  const chamada = item.objetivo === 'conversa'
    ? 'A chamada da peça é para o WhatsApp (link na bio), ligada à cena: "Quer ver isso na sua recepção? Chama no WhatsApp, link na bio." Nunca prometa o que vem depois (demonstração, teste, prazo).'
    : 'A chamada da peça pede para salvar OU para mandar para alguém, dizendo para quê ("Salva esse post para conferir antes do almoço de amanhã." ou "Manda para quem fecha o caixa com você."). Um pedido só; nada de WhatsApp.';
  return `Escreva esta peça para o Instagram @mazzisystems.

FORMATO: ${item.formato} (${f.tipo}). ${f.linguagem}.
${f.guia}

A PEÇA
Pilar: ${item.pilar} (${PILARES[item.pilar].trabalho}). A pessoa está em: ${PILARES[item.pilar].momento}.
Ideia por trás: ${ARGUMENTOS[item.argumento].ideia}.
Ramo: ${item.ramo}. Objetivo: ${item.objetivo}.
Tema: ${item.tema}
Ângulo: ${item.angulo}
Gancho do plano: "${item.gancho}" (tipo ${tipoDeGancho(item.gancho)}). Já passou na régua: use este, ou um melhor do mesmo tipo.

O QUE PODE AFIRMAR (só isto, com estas palavras; não amplie, não some função, não prometa resultado):
${fatos || '- nada sobre o produto: a peça fala do ofício e da loja, não de função.'}
${telas.length ? `\nTELAS REAIS (use o id em "tela"; "passo" e "foco" só do que está listado aqui). ${HORA_DA_TELA}\n${cardapioDeTelas(telas)}\n` : ''}${usaObjeto ? `\nOBJETOS 3D (use o id em "objeto"): ${objetos.map((o) => `${o.id} (${o.mostra})`).join('; ')}\n` : ''}
COMO A MAZZI ESCREVE AQUI
- Uma ideia, do gancho ao fim. Cada quadro diz algo que o anterior não disse; se tirar um quadro não fizer falta, tire.
- Objeto, hora, gesto, número: o que dá para ver. Nada de "organização", "praticidade", "controle", "gestão eficiente", nem frase que sirva para qualquer sistema.
- A imagem mostra e o texto completa. Se a tela já mostra "R$ 40,96", o texto não repete o valor: diz o que aconteceu.
- Quem conclui é o dono. Mostre o que aparece; não diga que ele vai economizar, nunca mais errar ou ganhar tempo.
- Sem deboche de quem usa papel, e não volte à ideia de que o papel, o caderno ou a memória falha (foi a de quase todo post de novembro e dezembro).
- Nada de travessão, "não é só X, é Y", trinca de adjetivos, pergunta retórica de uma palavra, "chega de", "simples assim".
- Dinheiro só em conta de exemplo ou dentro da tela real. Nunca preço da Mazzi, nem "grátis", "desconto" ou "promoção".${item.ramo === 'clinica' ? '\n- Clínica: recepção, agenda, ficha, termo, retorno, lote. Nunca o procedimento, nunca resultado estético, nunca medo sobre saúde.' : ''}
${f.tipo === 'stories' ? `\n${chamada}` : `\nLEGENDA: a 1ª linha (até 125 letras) puxa a leitura e NÃO repete o gancho da imagem: continua ele. Depois 3 a 6 frases curtas que acrescentam o que a peça não disse, uma chamada só e até 3 hashtags no fim. Sem valor em R$ na legenda.
${chamada}${f.campos.toString().includes('alt_text') ? '\n"alt_text": o que se vê na capa, em uma ou duas frases, para quem não enxerga.' : ''}`}
${REGUA_VOZ.replace('Meça o texto corrido com a ferramenta medir_texto antes de responder.', '')}
AS ÚLTIMAS PEÇAS (a sua não pode lembrar nenhuma):
${pecas.slice(0, 10).map((p) => `- ${p.dia} · ${p.formato} · "${p.gancho}"`).join('\n') || '- nenhuma'}

Antes de responder, passe a peça inteira na ferramenta conferir_peca e só entregue com aceita=true.${motivosAnteriores.length ? `\n\nA VERSÃO ANTERIOR FOI REPROVADA. Corrija tudo isto (sugestão não libera função que não está em "o que pode afirmar"):\n${motivosAnteriores.map((m) => `- ${m}`).join('\n')}` : ''}${anterior ? `\n\nVERSÃO ANTERIOR (mantenha o que não foi apontado; mude só o necessário):\n${JSON.stringify(anterior)}` : ''}`;
}

/** O que o código confere sem gastar juiz: regras do formato, contas, gancho, legenda, voz, palavras proibidas e repetição. */
export function conferirTexto(item, c, { config, pecas = [] }) {
  const f = FORMATOS[item.formato];
  const lim = config.checagens;
  const stories = f.tipo === 'stories';
  const motivos = [...f.regras(c, { item })];
  const gancho = checarGanchoEstudio(c.gancho, { max: f.gancho, recentes: doFeed(pecas).filter((p) => p.dia < item.dia), variedade: !stories && !item.reserva });
  motivos.push(...gancho.motivos);
  if (!stories) {
    motivos.push(...checarLegenda(c.legenda).motivos);
    if (DINHEIRO.test(c.legenda)) motivos.push('legenda com valor em dinheiro (deixe o número para a imagem)');
    const primeira = c.legenda.trim().split('\n')[0].toLowerCase().replace(/[^\p{L}\d ]/gu, '');
    if (primeira === c.gancho.toLowerCase().replace(/[^\p{L}\d ]/gu, '')) motivos.push('a 1ª linha da legenda repete o gancho da imagem: continue a ideia em vez de repetir');
    const pedeZap = /whats/iu.test(c.legenda);
    if (item.objetivo === 'conversa' && !pedeZap) motivos.push('objetivo conversa: a chamada da legenda é para o WhatsApp, link na bio');
    if (item.objetivo === 'alcance' && pedeZap) motivos.push('objetivo alcance: a chamada é para salvar ou mandar para alguém, não para o WhatsApp');
  }
  const humano = checarHumano(f.corrido(c), { ...lim.humano, semVariacao: stories || Boolean(f.voz) });
  motivos.push(...humano.motivos);
  const tudo = f.texto(c);
  motivos.push(...palavrasProibidas(`${tudo}\n${c.alt_text ?? ''}`), ...desviouDaIdeia(item.argumento, tudo.replace(/\[[^\]]*\]/g, '')));
  const material = materialDe(c);
  const nova = { dia: item.dia, id: item.id, tipo: f.tipo, ramo: item.ramo, gancho: c.gancho, legenda: c.legenda, fatos: item.fatos, formato: item.formato, pilar: item.pilar, argumento: item.argumento, tipoGancho: gancho.tipo, abertura: null, material: Object.values(material).flat() };
  motivos.push(...motivosDeRepeticao(nova, pecas));
  return { motivos: [...new Set(motivos)], notas: { humano: humano.nota }, tudo, material };
}

const ferramentaPeca = (schema, item, ctx) => ({
  name: 'conferir_peca',
  description: 'Confere a peça inteira com as regras do código (formato, contas, gancho, legenda, voz, palavras proibidas, repetição). Devolve aceita=true ou a lista do que corrigir.',
  shape: schema.shape,
  handler: async (peca) => { const { motivos, notas } = conferirTexto(item, acertarTelas(limparTexto(peca)), ctx); return { content: [{ type: 'text', text: JSON.stringify({ aceita: motivos.length === 0, corrigir: motivos, nota_de_voz: notas.humano }, null, 1) }] }; },
});

/** Escreve a peça (uma tentativa). */
export async function escreverEstudio({ raiz, item, produto, cerebro, config, pecas = [], motivosAnteriores = [], anterior = null }) {
  const { schema } = materialDaPeca(item, produto);
  const conteudo = await cerebro.pedir({
    etapa: `escrever:${item.formato}`, modelo: config.modelos.redator, effort: config.esforco?.redator ?? 'medium', maxTurns: 10,
    sistema: `Você é o redator do estúdio da Mazzi Systems. Conhece balcão e recepção por dentro e escreve como gente, em português do Brasil.\n\n${contextoMarca(raiz, produto, { regras: 'agente/prompts/estudio.md' })}`,
    prompt: promptEstudio(item, { produto, pecas, motivosAnteriores, anterior }), schema, ferramentas: [ferramentaPeca(schema, item, { config, pecas })],
  });
  return acertarTelas(limparTexto(conteudo));
}

/** Código primeiro; só o que passou vai para os juízes de fatos e de marca. Devolve { ok, motivos, notas, fatos, oficio, material }. */
export async function checarTextoEstudio({ item, conteudo, produto, juizFatos, juizMarca, config, pecas = [] }) {
  const r = conferirTexto(item, conteudo, { config, pecas });
  if (r.motivos.length) return { ok: false, motivos: r.motivos, notas: r.notas, fatos: [], oficio: [], material: r.material };
  const { motivos, ids } = await julgarTexto(r.tudo, { item, base: comOficio(produto), material: r.material, juizFatos, juizMarca });
  const todos = [...new Set([...ids, ...funcoesDoMaterial(r.material)])];
  const doOficio = new Set(FATOS_DO_OFICIO.map((f) => f.id));
  return { ok: motivos.length === 0, motivos, notas: r.notas, fatos: todos.filter((id) => !doOficio.has(id)), oficio: todos.filter((id) => doOficio.has(id)), material: r.material };
}
