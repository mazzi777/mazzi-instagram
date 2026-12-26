// Uma peça do estúdio, do texto ao arquivo pronto: escrever → código → juízes de texto → montar → medir → diretor de arte.
// Reprovou, volta para o redator com os motivos (config.checagens.regeracoes vezes). Esgotou: reserva inédita, ou ninguém posta.
import { rmSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { validarPeca } from '../../publicar/validar.mjs';
import { ErroLimite, ErroTeto, ErroToken } from '../cerebro.mjs';
import { capturar } from '../imagens/capturar.mjs';
import { escolherTrilha, montarFilme } from '../ferramentas/montar_video.mjs';
import { ffprobe } from '../ferramentas/binarios.mjs';
import { creditos } from './acervo.mjs';
import { historico, menosUsada, motivosDeRepeticao } from './assinatura.mjs';
import { FORMATOS, materialDe } from './formatos.mjs';
import { tipoDeGancho } from './gancho.mjs';
import { COMPOSICOES } from './paginas.mjs';
import { checarTextoEstudio, escreverEstudio } from './escrita.mjs';
import { juizesDoEstudio } from './juizes.mjs';
import { comOficio } from './plano.mjs';
import { medirVideo, revisarEstudio, RevisaoEstudio } from './revisao.mjs';

const CLIMA = { marca: 'groove', demonstracao: 'groove', situacao: 'groove', oficio: 'calmo', bastidor: 'calmo' };

/** Entrada da agenda: o formato do publicador + a impressão digital da peça em `estudio`. */
export function entradaDoEstudio(item, conteudo, { arquivos, texto, abertura, tentativa, video }) {
  const f = FORMATOS[item.formato];
  const credito = creditos(oQueUsa(item, texto.material, video));
  return {
    id: item.id, dia: item.dia, horario: item.horario, tipo: f.tipo, arquivos,
    tema: `${item.ramo} · ${item.tema}`, gancho: conteudo.gancho, ramo: item.ramo, objetivo: item.objetivo,
    ia: Boolean(f.voz), origem: 'agente', fatos: texto.fatos, tentativas: tentativa,
    estudio: {
      formato: item.formato, pilar: item.pilar, argumento: item.argumento, tipoGancho: tipoDeGancho(conteudo.gancho), ...(abertura ? { abertura } : {}),
      telas: video?.ficha.telas ?? texto.material.telas, clipes: video?.ficha.clipes ?? texto.material.clipes, objetos: texto.material.objetos,
      ...(texto.oficio.length ? { oficio: texto.oficio } : {}), ...(video ? { duracao_s: video.duracao, ...(video.trilha ? { trilha: video.trilha } : {}) } : {}),
    },
    ...(f.tipo === 'stories' ? {} : { legenda: credito ? comCredito(conteudo.legenda, credito) : conteudo.legenda, ...(conteudo.alt_text ? { alt_text: conteudo.alt_text } : {}) }),
    ...(video ? { capa_ms: video.capa_ms, ...(f.duracaoMin ? { duracao_min: f.duracaoMin } : {}) } : {}),
  };
}
/** Tudo do acervo que aparece na peça, com a fachada da rua: num reel, quem sabe é a montagem. */
const oQueUsa = (item, material, video) => ({ objetos: material.objetos, ...(video ? { clipes: video.ficha.clipes, fachadas: video.ficha.fachadas } : { fachadas: FORMATOS[item.formato].fachada ? [item.ramo] : [] }) });
/** A licença CC BY dos modelos 3D pede o crédito: ele entra antes das hashtags. */
function comCredito(legenda, credito) {
  const m = /\n*((?:#[\p{L}\p{N}_]+\s*)+)$/u.exec(legenda);
  const corpo = (m ? legenda.slice(0, m.index) : legenda).trimEnd();
  return `${corpo}\n\n${credito}${m ? `\n\n${m[1].trim()}` : ''}`;
}

const limpar = (pasta, prefixo) => { if (existsSync(pasta)) for (const n of readdirSync(pasta)) if (n.startsWith(`${prefixo}-`) || n.startsWith(`${prefixo}.`)) rmSync(path.join(pasta, n), { force: true }); };

/** Monta as imagens ou o vídeo. Devolve { arquivos, quadros (para o juiz), tecnica[], video?, limpar() }. */
export async function montarMidia(item, conteudo, { semana, pasta, abertura, produto, pecas = [], registrar = () => {}, navegador, semente = `${semana}/${item.id}`, ...fns }) {
  const f = FORMATOS[item.formato];
  const montado = f.montar(conteudo, { abertura, item });
  const nome = `${semana}-${item.id}`;
  limpar(pasta, nome);
  if (f.tipo !== 'reel') {
    // stories não têm legenda: o crédito dos modelos 3D vai na última imagem
    const credito = f.tipo === 'stories' ? creditos(oQueUsa(item, materialDe(conteudo))) : '';
    const paginas = COMPOSICOES[item.formato](montado, { ramo: item.ramo, semente, credito });
    const arquivos = await (fns.capturar ?? capturar)(paginas.map((html, i) => ({ html, formato: f.tipo === 'stories' ? 'story' : f.tipo, arquivo: path.join(pasta, `${nome}-${String(i + 1).padStart(2, '0')}.jpg`) })), { navegador });
    return { arquivos, quadros: arquivos, tecnica: (arquivos.problemas ?? []).map((p) => `diagramação: ${p}`), limpar: () => {} };
  }
  const destino = path.join(pasta, `${nome}.mp4`);
  const video = await (fns.montarFilme ?? montarFilme)({
    formato: item.formato, conteudo: montado, item: { ...item, semana }, destino, clima: CLIMA[item.pilar] ?? 'energetico', ramos: produto?.ramos,
    ...(fns.trilha ? { trilha: escolherTrilha({ id: fns.trilha, semente }) } : {}), evitarTrilhas: pecas.map((p) => p.trilha).filter(Boolean).slice(0, 4), log: (l) => registrar({ tipo: 'tentativa', peca: `${semana}/${item.id}`, detalhe: l }),
  });
  const some = () => video.trabalho && rmSync(video.trabalho, { recursive: true, force: true });
  if (!video.arquivo) return { arquivos: [], quadros: [], tecnica: video.motivos, limpar: some };
  return { arquivos: [destino], quadros: video.quadros, tecnica: [...video.motivos, ...(fns.medirVideo ?? medirVideo)(destino, video)], video, limpar: some };
}

/** Mesmo contrato do produzirPeca: { status: 'aprovada' | 'reserva' | 'pulada', entrada?, motivos? }. */
export async function produzirPecaEstudio(item, ctx, usarReserva) {
  const { raiz, saida = raiz, semana, produto, config, cerebro, registrar } = ctx;
  const pasta = path.join(saida, 'semanas', semana);
  const onde = `${semana}/${item.id}`;
  const f = FORMATOS[item.formato];
  const pecas = (ctx.pecas ?? historico([...new Set([raiz, saida])])).filter((p) => !(p.dia === item.dia && p.id === item.id));
  const juizes = juizesDoEstudio(cerebro, config);
  const juizFinal = cerebro.juiz(RevisaoEstudio, 'juiz:arte', config.modelos.juizVisual, config.esforco?.juizVisual);
  const abertura = f.aberturas ? menosUsada(f.aberturas(item.ramo), pecas, item.formato) : null;
  const base = comOficio(produto);
  const podeAfirmar = item.fatos.map((id) => `- ${id}: ${base.funcoes.find((x) => x.id === id)?.fato ?? '?'}`).join('\n');
  const maxTentativas = 1 + (cerebro.economico() ? 0 : config.checagens.regeracoes);
  let motivos = [];
  let anterior = null;
  for (let tentativa = 1; tentativa <= maxTentativas; tentativa++) {
    try {
      const conteudo = await escreverEstudio({ raiz, item, produto, cerebro, config, pecas, motivosAnteriores: motivos, anterior });
      anterior = conteudo;
      const abre = conteudo.cena ?? abertura; // no cartaz, a cena é ideia, e quem escolhe é o redator
      const texto = await checarTextoEstudio({ item, conteudo, produto, ...juizes, config, pecas });
      registrar({ tipo: 'tentativa', peca: onde, notas: texto.notas, motivos: texto.motivos, detalhe: `tentativa ${tentativa}: texto (${item.formato})` });
      if (!texto.ok) { motivos = texto.motivos; continue; }

      const midia = await montarMidia(item, conteudo, { semana, pasta, abertura: abre, produto, pecas, registrar, navegador: ctx.navegador, ...(ctx.fns ?? {}) });
      try {
        const entrada = entradaDoEstudio(item, conteudo, { arquivos: midia.arquivos.map((a) => path.basename(a)), texto, abertura: abre, tentativa, video: midia.video });
        if (f.tipo === 'reel' && !ctx.sondar) process.env.FFPROBE ??= ffprobe();
        const tecnica = midia.arquivos.length ? [...midia.tecnica, ...validarPeca(pasta, semana, entrada, { agente: true, ...(ctx.sondar ? { sondar: ctx.sondar } : {}) })] : midia.tecnica;
        const rev = tecnica.length ? { motivos: [], notas: {} } : await revisarEstudio(midia.quadros, { juiz: juizFinal, item, conteudo, texto: f.texto(conteudo), pecas, fatos: podeAfirmar, limites: config.checagens.estudio });
        const repetida = motivosDeRepeticao({ ...item, tipo: f.tipo, gancho: conteudo.gancho, legenda: conteudo.legenda, tipoGancho: entrada.estudio.tipoGancho, abertura: abre, material: [...entrada.estudio.telas, ...entrada.estudio.clipes, ...entrada.estudio.objetos] }, pecas);
        motivos = [...tecnica, ...rev.motivos, ...repetida];
        registrar({ tipo: motivos.length ? 'tentativa' : 'aprovada', peca: onde, notas: { ...texto.notas, ...rev.notas }, motivos, detalhe: `tentativa ${tentativa}: ${f.tipo === 'reel' ? 'vídeo' : 'imagens'} (${item.formato}${abre ? `, abre em ${abre}` : ''})` });
        if (!motivos.length) return { status: 'aprovada', entrada };
      } finally {
        midia.limpar();
      }
    } catch (e) {
      if (e instanceof ErroTeto || e instanceof ErroLimite || e instanceof ErroToken) throw e;
      motivos = [`erro na produção: ${e.message}`];
      registrar({ tipo: 'erro', peca: onde, motivos, detalhe: `tentativa ${tentativa}` });
    }
  }
  limpar(pasta, `${semana}-${item.id}`);
  registrar({ tipo: 'reprovada', peca: onde, motivos });
  return { ...(await usarReserva(item, { ...ctx, pecas }, motivos)), motivos };
}
