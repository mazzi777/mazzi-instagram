// Máquina de estado de cada peça (SPEC 6.3):
// escrever → G1–G5/G8 → G9a direção de arte (código) → imagens ou reel (voz, legenda, vídeo) → G6 técnica + G7 visual
// + G9b editor (na mesma chamada do G7: notas de qualidade com as últimas peças do perfil e ética médica) → aprovada.
// A direção de arte (G9a) roda antes dos juízes pagos: reprovar ali não gasta Claude além do redator.
// Reprovou: regera com os motivos (até config.checagens.regeracoes vezes). Esgotou: reserva. Sem reserva: pulada, e tenta de novo no
// dia seguinte (uma rodada por dia) até a data dela passar.
// Tudo vai para registro/AAAA-MM-DD.jsonl. Retomável: o plano fica em semanas/SEMANA/plano.json e
// a rodada diária produz o que ainda falta.
// `raiz` é o repositório (guias, base); `saida` é onde vão semanas/, registro/ e uso/ (no ensaio: ensaio/).
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync, rmSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { validarPeca, dataMais } from '../publicar/validar.mjs';
import { ErroLimite, ErroTeto, ErroToken } from './cerebro.mjs';
import { escreverPeca, checarTexto, juizesDeTexto, textoDaPeca, fatosDaPeca } from './etapas/escrever.mjs';
import { checarDirecao, aplicarFundos, capasRecentes } from './checagens/direcao.mjs';
import { checarRevisao, RevisaoFinal } from './checagens/editor.mjs';
import { capturar, paginasDaPeca } from './imagens/capturar.mjs';
import { montarReel } from './ferramentas/montar_video.mjs';
import { ffprobe } from './ferramentas/binarios.mjs';
import { Registro, validar } from './lib/schemas.mjs';
import { situacao, guardar, pautasEvergreen, escolherPautas, lerReserva } from './reserva.mjs';
import { produzirPecaEstudio } from './estudio/producao.mjs';
import { planejarReserva } from './estudio/plano.mjs';
import { assinaturaDe, historico } from './estudio/assinatura.mjs';

export const FORMATOS_COM_IMAGEM = ['carrossel', 'imagem', 'stories'];
export const FORMATOS_PRODUZIDOS = [...FORMATOS_COM_IMAGEM, 'reel'];
// Quadro do gancho como capa do reel (thumb_offset da Meta, em ms).
const CAPA_REEL_MS = 1000;

export function criarRegistro(raiz, agora = () => new Date()) {
  return (entrada) => {
    const e = validar(Registro, { em: agora().toISOString(), ...entrada }, 'registro');
    const pasta = path.join(raiz, 'registro');
    mkdirSync(pasta, { recursive: true });
    appendFileSync(path.join(pasta, `${e.em.slice(0, 10)}.jsonl`), `${JSON.stringify(e)}\n`);
  };
}

const lerJson = (f, padrao) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : padrao);
const gravarJson = (f, d) => { mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, `${JSON.stringify(d, null, 2)}\n`); };

/** Entrada da agenda (formato do publicador) a partir do item do plano e do conteúdo escrito. */
function entradaAgenda(item, conteudo, arquivos, fatos, tentativa, visual = null) {
  const e = {
    id: item.id, dia: item.dia, horario: item.horario, tipo: item.tipo, arquivos,
    tema: `${item.ramo} · ${item.tema}`, gancho: conteudo.gancho, ramo: item.ramo, objetivo: item.objetivo,
    ia: false, origem: 'agente', fatos, tentativas: tentativa, ...(visual ? { visual } : {}),
  };
  if (item.tipo !== 'stories') Object.assign(e, { legenda: conteudo.legenda, ...(conteudo.alt_text ? { alt_text: conteudo.alt_text } : {}) });
  return e;
}

/**
 * Apaga as mídias de uma peça na pasta da semana (slides e vídeo, inclusive o .parcial de um ffmpeg que caiu).
 * Roda antes de cada tentativa: a 1ª com 8 slides e a 2ª com 6 deixariam o 07 e o 08 sobrando no repositório.
 */
export function limparPeca(pasta, semana, id) {
  if (!existsSync(pasta)) return;
  for (const f of readdirSync(pasta)) if (f.startsWith(`${semana}-${id}-`) || f.startsWith(`${semana}-${id}.`)) rmSync(path.join(pasta, f), { force: true });
}

/** Reel: voz + legenda + vídeo. Devolve { arquivos, entrada, tecnica[], quadros[], limpar() }. */
async function produzirReel(item, conteudo, texto, tentativa, { semana, pasta, ctx }) {
  const destino = path.join(pasta, `${semana}-${item.id}.mp4`);
  limparPeca(pasta, semana, item.id);
  const m = await (ctx.montarReel ?? montarReel)({ roteiro: conteudo, item: { ...item, semana }, destino, log: (l) => ctx.registrar({ tipo: 'tentativa', peca: `${semana}/${item.id}`, detalhe: l }) });
  const limpar = () => m.trabalho && rmSync(m.trabalho, { recursive: true, force: true });
  if (!m.arquivo) return { arquivos: [], tecnica: m.motivos, quadros: [], limpar };
  const legenda = conteudo.legenda;
  // Voz sintética realista: etiqueta de IA obrigatória pela política da Meta (SPEC 8.4).
  const entrada = { ...entradaAgenda(item, { ...conteudo, legenda }, [path.basename(destino)], texto.fatos, tentativa, { layout: 'reel', fundo: 'video' }), ia: true, capa_ms: CAPA_REEL_MS };
  if (!ctx.sondar) process.env.FFPROBE ??= ffprobe(); // o validador do publicador mede o vídeo com ele
  const tecnica = [...validarPeca(pasta, semana, entrada, { agente: true, ...(ctx.sondar ? { sondar: ctx.sondar } : {}) }), ...m.motivos];
  return { arquivos: [destino], entrada, tecnica, quadros: m.quadros, limpar, voz: m.motor };
}

/**
 * Produz uma peça. ctx: { raiz, saida, semana, produto, config, cerebro, usados, hoje, registrar, reserva, navegador }
 * Devolve { status: 'aprovada'|'reserva'|'pulada', entrada? }. ErroTeto/ErroLimite/ErroToken sobem (param a rodada).
 */
export async function produzirPeca(item, ctx) {
  const { raiz, saida = raiz, semana, produto, config, cerebro, usados, hoje, registrar } = ctx;
  const pasta = path.join(saida, 'semanas', semana);
  const onde = `${semana}/${item.id}`;
  if (ctx.soReserva) return usarReserva(item, ctx, ['modo só reserva (sem Claude)']);
  if (item.formato && config.estudio) return produzirPecaEstudio(item, ctx, usarReserva); // desligado no meio da semana, a peça sai pelo molde anterior
  const juizes = juizesDeTexto(cerebro);
  const juizFinal = cerebro.juiz(RevisaoFinal, 'juiz:visual', config.modelos.juizVisual);
  // As últimas capas do feed (antes do dia desta peça): a capa nova não repete, e o editor julga a novidade com elas.
  // O real vem antes do ensaio: no modo ensaio, uma capa de ensaio não esconde a do feed de verdade.
  const capas = ctx.capas ?? capasRecentes([...new Set([raiz, saida])], { antesDe: item.dia, limite: 10 });
  // Para a "novidade" o editor vê TUDO o que já está na agenda (feed e stories, inclusive os outros dias desta semana),
  // não só as capas de antes: o ig-revisor pegou um story repetindo o tema de outro story da mesma semana.
  const recentes = ctx.recentes ?? capasRecentes([...new Set([raiz, saida])], { limite: 12, comStories: true }).filter((r) => !(r.dia === item.dia && r.id === item.id));
  const revisar = (imagens, conteudo, contexto) => checarRevisao(imagens, { juiz: juizFinal, contexto, texto: textoDaPeca(item.tipo, conteudo), item, recentes, limites: config.checagens.editor, fatos: fatosDaPeca(item, produto) });
  const maxTentativas = 1 + (cerebro.economico() ? 0 : config.checagens.regeracoes);
  let motivos = [];
  let arquivos = [];
  let anterior = null; // a versão reprovada volta para o redator corrigir só o apontado

  if (!FORMATOS_PRODUZIDOS.includes(item.tipo)) {
    registrar({ tipo: 'reprovada', peca: onde, motivos: [`formato ${item.tipo} ainda não é produzido`] });
    return usarReserva(item, ctx, [`formato ${item.tipo} ainda não é produzido`]);
  }

  for (let tentativa = 1; tentativa <= maxTentativas; tentativa++) {
    try {
      const conteudo = await escreverPeca({ raiz, item, produto, cerebro, config, motivosAnteriores: motivos, anterior, capas, usados, hoje });
      // O gancho que vai para a agenda e o log é o que aparece na capa (a nota do gancho, G3, também julga ele).
      const capaTitulo = item.tipo === 'carrossel' ? conteudo.slides?.[0]?.titulo : item.tipo === 'stories' ? conteudo.quadros?.[0]?.titulo : item.tipo === 'imagem' ? conteudo.titulo : null;
      if (capaTitulo) conteudo.gancho = capaTitulo;
      anterior = conteudo;
      // G9a: direção de arte por código, antes dos juízes pagos e do navegador.
      const direcao = checarDirecao(item.tipo, conteudo, { capas });
      if (direcao.length) {
        motivos = direcao;
        registrar({ tipo: 'tentativa', peca: onde, motivos, detalhe: `tentativa ${tentativa}: direção de arte` });
        continue;
      }
      const texto = await checarTexto({ item, conteudo, produto, ...juizes, usados, hoje, config });
      registrar({ tipo: 'tentativa', peca: onde, notas: texto.notas, motivos: texto.motivos, detalhe: `tentativa ${tentativa}: texto` });
      if (!texto.ok) { motivos = texto.motivos; continue; }

      if (item.tipo === 'reel') {
        const r = await produzirReel(item, conteudo, texto, tentativa, { semana, pasta, ctx });
        arquivos = r.arquivos;
        try {
          const rev = r.tecnica.length ? { motivos: [], notas: {} } : await revisar(r.quadros, conteudo, `reel · ${conteudo.gancho} (quadros do vídeo)`);
          Object.assign(texto.notas, rev.notas);
          motivos = [...r.tecnica, ...rev.motivos];
        } finally {
          r.limpar();
        }
        registrar({ tipo: motivos.length ? 'tentativa' : 'aprovada', peca: onde, notas: texto.notas, motivos, detalhe: `tentativa ${tentativa}: vídeo (voz ${r.voz ?? 'nenhuma'})` });
        if (!motivos.length) return { status: 'aprovada', entrada: r.entrada };
        continue;
      }

      const { conteudo: pintado, visual: desenho } = aplicarFundos(item.tipo, conteudo, { capas });
      const paginas = paginasDaPeca({ semana, id: item.id, tipo: item.tipo, ramo: item.ramo, objetivo: item.objetivo, conteudo: pintado, pasta });
      limparPeca(pasta, semana, item.id);
      arquivos = await (ctx.capturar ?? capturar)(paginas, { navegador: ctx.navegador });
      const entrada = entradaAgenda(item, conteudo, arquivos.map((a) => path.basename(a)), texto.fatos, tentativa, desenho);
      const tecnica = [...validarPeca(pasta, semana, entrada, { agente: true }), ...(arquivos.problemas ?? []).map((p) => `diagramação: ${p}`)];
      const rev = tecnica.length ? { motivos: [], notas: {} } : await revisar(arquivos, conteudo, `${item.tipo} · ${conteudo.gancho}`);
      Object.assign(texto.notas, rev.notas);
      motivos = [...tecnica, ...rev.motivos];
      registrar({ tipo: motivos.length ? 'tentativa' : 'aprovada', peca: onde, notas: texto.notas, motivos, detalhe: `tentativa ${tentativa}: imagens` });
      if (!motivos.length) return { status: 'aprovada', entrada };
    } catch (e) {
      if (e instanceof ErroTeto || e instanceof ErroLimite || e instanceof ErroToken) throw e;
      motivos = [`erro na produção: ${e.message}`];
      registrar({ tipo: 'erro', peca: onde, motivos, detalhe: `tentativa ${tentativa}` });
    }
  }
  for (const a of arquivos) rmSync(a, { force: true });
  limparPeca(pasta, semana, item.id);
  registrar({ tipo: 'reprovada', peca: onde, motivos });
  return { ...(await usarReserva(item, ctx, motivos)), motivos };
}

async function usarReserva(item, ctx, motivos) {
  const onde = `${ctx.semana}/${item.id}`;
  // A reserva também foge da capa das últimas peças do feed (prefere a que não repete; na falta, usa a que tem).
  const capas = ctx.capas ?? capasRecentes([...new Set([ctx.raiz, ctx.saida ?? ctx.raiz])], { antesDe: item.dia, limite: 6 }).filter((c) => c.layout !== 'reel').slice(0, 2);
  // Tema e funções das últimas 3 semanas e da própria semana (o ig-revisor pegou a reserva repetindo os dois).
  const recentes = capasRecentes([...new Set([ctx.raiz, ctx.saida ?? ctx.raiz])], { limite: 40, comStories: true }).filter((x) => x.dia >= dataMais(item.dia, -21));
  // As que a semana ainda vai produzir também contam: a reserva de hoje não pode ser a ideia de amanhã.
  const pecas = [...(ctx.porVir ?? []), ...(ctx.pecas ?? historico([...new Set([ctx.raiz, ctx.saida ?? ctx.raiz])]))];
  const r = ctx.reserva ? await ctx.reserva.pegar({ tipo: item.tipo, item, semana: ctx.semana, hoje: ctx.hoje, capas, usados: ctx.usados ?? [], recentes, pecas }) : null;
  if (r) {
    ctx.registrar({ tipo: 'reserva', peca: onde, motivos, detalhe: `usou a reserva ${r.origemId}` });
    return { status: 'reserva', entrada: r.entrada };
  }
  ctx.registrar({ tipo: 'pulada', peca: onde, motivos, detalhe: 'sem reserva válida: na dúvida, não posta' });
  return { status: 'pulada' };
}

/** A impressão digital das peças do plano que ainda não ficaram prontas, menos a da vez. Só o estúdio diz a ideia e o formato antes. */
const porVir = (plano, prontas, item, desde) => plano.pecas.filter((p) => p.formato && p.id !== item.id && !prontas.has(p.id) && p.dia >= desde)
  .map((p) => assinaturaDe({ ...p, estudio: { formato: p.formato, pilar: p.pilar, argumento: p.argumento } }));

/** Grava a peça na agenda da semana (cria a agenda do agente se precisar). */
export function gravarNaAgenda(saida, semana, entrada) {
  const f = path.join(saida, 'semanas', semana, 'agenda.json');
  const agenda = lerJson(f, { semana, produtor: 'agente', pecas: [] });
  if (agenda.produtor !== 'agente') throw new Error(`semanas/${semana}/agenda.json não é do agente (é da rotina): não mexo`);
  agenda.pecas = [...agenda.pecas.filter((p) => p.id !== entrada.id), entrada].sort((a, b) => a.dia.localeCompare(b.dia) || (a.horario ?? '').localeCompare(b.horario ?? ''));
  gravarJson(f, agenda);
}

/**
 * SPEC 6.2.3: confere de novo as peças prontas de `desde` a `ate` que ainda não começaram a sair. Mídia sumida ou
 * quebrada, ou função que saiu do ar na base: a peça sai da agenda e volta para o plano, e o diário refaz
 * (ou usa a reserva). Devolve os ids refeitos com o motivo.
 */
export function revalidarAgenda({ raiz, saida = raiz, semana, desde, ate, registrar, sondar }) {
  const dir = path.join(saida, 'semanas', semana);
  const fAgenda = path.join(dir, 'agenda.json');
  const fPlano = path.join(dir, 'plano.json');
  if (!existsSync(fAgenda) || !existsSync(fPlano) || agendaAlheia(saida, semana)) return [];
  const agenda = lerJson(fAgenda, null);
  const plano = lerJson(fPlano, null);
  const publicado = lerJson(path.join(dir, 'publicado.json'), {});
  const noAr = new Set(lerJson(path.join(raiz, 'agente', 'base', 'produto.json'), { funcoes: [] }).funcoes.filter((f) => f.status === 'no_ar').map((f) => f.id));
  const refeitas = [];
  for (const p of agenda.pecas) {
    if (p.dia < desde || p.dia > ate || publicado[p.id]) continue;
    if (p.tipo === 'reel' && !sondar) process.env.FFPROBE ??= ffprobe();
    const motivos = [
      ...validarPeca(dir, semana, p, { agente: true, ...(sondar ? { sondar } : {}) }),
      ...(p.fatos ?? []).filter((f) => !noAr.has(f)).map((f) => `a função ${f} não está mais no ar na base`),
    ];
    if (!motivos.length) continue;
    refeitas.push({ id: p.id, motivos });
    limparPeca(dir, semana, p.id);
    const item = plano.pecas.find((x) => x.id === p.id);
    if (item) { delete item.situacao; delete item.tentada_em; }
    registrar({ tipo: 'reprovada', peca: `${semana}/${p.id}`, motivos, detalhe: 'ficou inválida depois de aprovada: volta para ser refeita' });
  }
  if (refeitas.length) {
    const fora = new Set(refeitas.map((r) => r.id));
    agenda.pecas = agenda.pecas.filter((p) => !fora.has(p.id));
    gravarJson(fAgenda, agenda);
    gravarJson(fPlano, plano);
  }
  return refeitas;
}

/**
 * Assume a agenda de outro produtor (rotina, Windsor) quando TUDO nela já foi publicado: ela passa a ser do agente
 * e as peças antigas ficam como histórico (métricas, ganchos usados). Com qualquer peça ainda por sair, não assume.
 */
export function assumirSemana(saida, semana, hoje) {
  const dir = path.join(saida, 'semanas', semana);
  const agenda = lerJson(path.join(dir, 'agenda.json'), null);
  if (!agenda || agenda.produtor === 'agente') return false;
  const publicado = lerJson(path.join(dir, 'publicado.json'), {});
  const faltam = agenda.pecas.filter((p) => !publicado[p.id]?.completo).map((p) => p.id);
  if (faltam.length) throw new Error(`semanas/${semana}: a agenda antiga ainda tem peça por sair (${faltam.join(', ')}): não assumo`);
  gravarJson(path.join(dir, 'agenda.json'), { ...agenda, produtor: 'agente', assumida_em: hoje, produtor_anterior: agenda.produtor ?? 'rotina' });
  return true;
}

/** A pasta da semana já tem agenda de outro produtor (rotina antiga, Windsor)? Aí o agente não mexe em nada. */
export function agendaAlheia(saida, semana) {
  const f = path.join(saida, 'semanas', semana, 'agenda.json');
  return existsSync(f) && lerJson(f, {}).produtor !== 'agente';
}

/**
 * Plano que gastou e não saiu (as regras recusaram, resposta fora do formato) usa o modelo mais caro: uma tentativa por dia. Nas
 * outras rodadas do dia o aviso é o mesmo, para o workflow não fechar a issue como resolvida nem comentar de novo.
 */
export async function planoUmaVezPorDia({ saida, semana, hoje, cerebro }, planejar) {
  const f = path.join(saida, 'semanas', semana, 'plano-falhou.json');
  const falhou = lerJson(f, null);
  if (falhou?.dia === hoje) throw new Error(falhou.mensagem);
  const antes = cerebro.gastoSemana();
  try {
    const r = await planejar();
    rmSync(f, { force: true });
    return r;
  } catch (e) {
    if (!e.parar && cerebro.gastoSemana() > antes) gravarJson(f, { dia: hoje, mensagem: e.message });
    throw e;
  }
}

/**
 * Produz as peças do plano que ainda não estão na agenda, com dia entre `desde` e `ate`. A que já foi pulada hoje espera amanhã.
 * Para ao bater no teto ou no limite do plano (a próxima rodada continua).
 */
export async function produzirPendentes({ desde, ate, ...ctx }) {
  const { raiz, saida = raiz, semana, registrar, hoje } = ctx;
  // Semana da rotina antiga ou do Windsor: não é erro (o diário passa por elas até a 1ª semana do agente), só não mexe.
  if (agendaAlheia(saida, semana)) return { feitas: [], parou: null, alheia: true };
  const fPlano = path.join(saida, 'semanas', semana, 'plano.json');
  const plano = lerJson(fPlano, null);
  if (!plano) return { feitas: [], parou: null };
  const agenda = lerJson(path.join(saida, 'semanas', semana, 'agenda.json'), { pecas: [] });
  const prontas = new Set(agenda.pecas.map((p) => p.id));
  const feitas = [];
  for (const item of plano.pecas) {
    if (prontas.has(item.id) || (item.tentada_em && item.tentada_em === hoje) || item.dia < desde || item.dia > ate) continue;
    try {
      // A que já reprovou em outro dia só volta ao Claude com metade do uso da semana livre: a outra metade é do plano e da
      // produção da semana seguinte. Sem essa folga, só a reserva.
      const semFolga = item.tentada_em && ctx.cerebro.gastoSemana() >= ctx.config.uso.tetoSemanalUsd / 2;
      const daVez = { ...ctx, porVir: porVir(plano, prontas, item, desde) };
      const r = semFolga ? await usarReserva(item, daVez, ['já reprovou em outro dia e o uso da semana passou da metade']) : await produzirPeca(item, daVez);
      if (r.entrada) { gravarNaAgenda(saida, semana, r.entrada); prontas.add(item.id); }
      // G8 também dentro da rodada: o próximo gancho da semana não pode repetir este.
      if (r.entrada?.gancho) ctx.usados?.push({ data: item.dia, gancho: r.entrada.gancho });
      item.situacao = r.status;
      if (r.status === 'pulada') item.tentada_em = hoje; else delete item.tentada_em;
      gravarJson(fPlano, plano);
      feitas.push({ id: item.id, status: r.status, ...(r.motivos ? { motivos: r.motivos } : {}) });
    } catch (e) {
      registrar({ tipo: 'erro', peca: `${semana}/${item.id}`, motivos: [e.message], detalhe: e.constructor.name });
      return { feitas, parou: e };
    }
  }
  return { feitas, parou: null };
}

/**
 * Sem Claude (limite do plano ou modo só reserva): as peças de `desde` a `ate` que ainda não estão prontas
 * entram do banco reserva. Devolve { cobertas[], descobertas[] }. A descoberta continua pendente: quando o Claude voltar, é produzida.
 */
export async function cobrirComReserva({ desde, ate, ...ctx }) {
  const { saida = ctx.raiz, semana } = ctx;
  const fPlano = path.join(saida, 'semanas', semana, 'plano.json');
  const plano = lerJson(fPlano, null);
  if (!plano || agendaAlheia(saida, semana)) return { cobertas: [], descobertas: [] };
  const prontas = new Set(lerJson(path.join(saida, 'semanas', semana, 'agenda.json'), { pecas: [] }).pecas.map((p) => p.id));
  const cobertas = [];
  const descobertas = [];
  for (const item of plano.pecas) {
    if (prontas.has(item.id) || item.dia < desde || item.dia > ate) continue;
    const r = await usarReserva(item, { ...ctx, porVir: porVir(plano, prontas, item, desde) }, ['sem Claude nesta rodada']);
    if (r.entrada) { gravarNaAgenda(saida, semana, r.entrada); prontas.add(item.id); item.situacao = r.status; cobertas.push(item.id); } else descobertas.push(item.id);
  }
  gravarJson(fPlano, plano);
  return { cobertas, descobertas };
}

/**
 * Repõe o banco reserva aos poucos (SPEC 8.5): produz até `maximo` peças evergreen do formato que falta,
 * pelo mesmo laço de qualidade, numa pasta temporária, e guarda as aprovadas em <banco>/reserva/.
 * ctx igual ao de produzirPeca + { banco (pasta do banco), semana (só para nomes e dia) }.
 */
export async function encherReserva({ banco, maximo = 1, ...ctx }) {
  const { produto, hoje, semana, cerebro, config } = ctx;
  const jaSairam = config.estudio ? historico([...new Set([ctx.raiz, ctx.saida ?? ctx.raiz])]) : [];
  // Renova o banco até ter o mínimo de peças no visual novo (as do molde antigo seguem como última opção).
  const falta = situacao(banco, { produto, hoje, inedita: Boolean(config.estudio), pecas: jaSairam }).faltamNovas;
  if (!falta.length || cerebro.economico()) return [];
  const tipos = falta.slice(0, maximo);
  // Pauta que reprovou nas últimas 4 semanas fica no fim da fila (revisão da PR #20: sem isso, com o banco cheio de
  // agenda/caixa, as poucas pautas de função ausente voltariam toda semana mesmo reprovando).
  const recusadas = pautasRecusadas(ctx.saida ?? ctx.raiz, { desde: dataMais(hoje, -28) });
  let pautas;
  let pecas;
  if (config.estudio) {
    // O que está guardado e ainda não saiu conta como peça desta semana: a reserva também não se repete.
    const guardadas = lerReserva(banco).filter((r) => r.estudio && !r.usada_em?.length).map((r) => ({ ...assinaturaDe(r), dia: semana, id: r.rid }));
    pecas = [...guardadas, ...jaSairam];
    pautas = await planejarReserva({ raiz: ctx.raiz, semana, tipos, config, produto, cerebro, pecas, recusadas });
  } else {
    // Semente = número da semana: pauta que reprovou não volta na semana seguinte só porque o banco não cresceu.
    const semente = Math.floor(Date.parse(`${semana}T12:00:00Z`) / (7 * 86400000));
    pautas = escolherPautas(pautasEvergreen(produto), { banco: lerReserva(banco), quantas: tipos.length, semente, recusadas });
  }
  const feitas = [];
  for (const [k, tipo] of tipos.entries()) {
    const pauta = pautas[k];
    if (!pauta) break;
    const { chave, ...dados } = pauta;
    const item = {
      id: `R${k + 1}`, dia: semana, horario: '07:40', tipo, objetivo: 'conversa', exploracao: false, reserva: true, ...dados,
      angulo: `${pauta.angulo} (Peça de reserva: precisa valer daqui a meses. Nada de data, "essa semana", novidade ou lançamento.)`,
    };
    const tmp = mkdtempSync(path.join(tmpdir(), 'mazzi-reserva-'));
    try {
      // Peça de reserva vai ao ar daqui a semanas: não é comparada com as capas e peças de hoje (capas: []).
      const r = await produzirPeca(item, { ...ctx, saida: tmp, reserva: null, soReserva: false, capas: [], recentes: [], ...(pecas ? { pecas } : {}) });
      // O id leva a pauta: duas rodadas no mesmo dia nunca gravam por cima uma da outra.
      const rid = `${hoje}-${tipo}-${chave}`;
      if (r.status === 'aprovada') {
        guardar(banco, r.entrada, path.join(tmp, 'semanas', semana), { rid, hoje });
        ctx.registrar({ tipo: 'aprovada', peca: `reserva/${rid}`, detalhe: `banco reserva: ${pauta.tema}` });
      } else {
        // Reprovada não entra no banco (nem conta como válida). O produzirPeca já registrou a reprovação (R1, R2...);
        // aqui fica só a pauta, como "tentativa", para a próxima rodada não repeti-la (e o relatório não contar duas vezes).
        ctx.registrar({ tipo: 'tentativa', peca: `reserva/${rid}`, motivos: r.motivos ?? [], detalhe: `banco reserva: pauta [${chave}] ${r.status}, não entrou no banco` });
      }
      feitas.push({ tipo, status: r.status, tema: pauta.tema });
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
  return feitas;
}

/** Chaves das pautas de reserva que reprovaram desde `desde` (lidas do registro). */
export function pautasRecusadas(saida, { desde }) {
  const pasta = path.join(saida, 'registro');
  if (!existsSync(pasta)) return new Set();
  const chaves = new Set();
  for (const f of readdirSync(pasta).filter((n) => n.endsWith('.jsonl') && n.slice(0, 10) >= desde)) {
    for (const linha of readFileSync(path.join(pasta, f), 'utf8').split('\n')) {
      const m = linha.includes('"reserva/') && linha.match(/banco reserva: pauta \[([a-z0-9-]+)\]/);
      if (m) chaves.add(m[1]);
    }
  }
  return chaves;
}

export const fimDaSemana = (semana) => dataMais(semana, 6);
