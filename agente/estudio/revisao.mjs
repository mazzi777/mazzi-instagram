// A última porta: o diretor de arte do estúdio olha a peça PRONTA (imagens ou quadros do vídeo) e o código mede o vídeo.
// Uma chamada só: (1) defeitos que alguém veria no celular, (2) notas de 0 a 10 em oito critérios, (3) ética médica (CFM).
import { spawnSync } from 'node:child_process';
import { z } from 'zod';
import { ProblemaVisual, separarVisuais } from '../checagens/visual.mjs';
import { trechoNaPeca } from '../checagens/editor.mjs';
import { ffmpeg } from '../ferramentas/binarios.mjs';
import { ARGUMENTOS, PILARES } from './pilares.mjs';
import { FORMATOS } from './formatos.mjs';

/** Nomes que aparecem nas telas e placas: negócios inventados para demonstração. */
export const FICTICIOS = ['Clínica Bella', 'Sabor da Vila', 'Spa Lótus', 'Navalha Barbearia', 'Restaurante Demonstração', 'Clínica Demonstração', 'Mazzi', 'Mazzi Systems'];

export const CRITERIOS = {
  gancho: 'a primeira imagem faz parar e dá vontade de ver a próxima? Dá para entender em 2 segundos do que se trata?',
  ideia: 'tem uma ideia própria, com começo, meio e fim, ou é uma frase que serve para qualquer sistema de gestão?',
  hierarquia: 'o olho sabe onde ir primeiro em cada imagem? Uma coisa manda e o resto acompanha?',
  legibilidade: 'tudo o que precisa ser lido se lê num celular, no tempo em que fica na tela?',
  formato: 'a peça usa o que este formato tem de melhor (tela de verdade, objeto, porta, conta, movimento) para MOSTRAR a ideia, ou a imagem é só fundo para texto?',
  humano: 'soa como gente que conhece balcão e recepção? Nota baixa para frase de efeito vazia, clichê, cadência de robô, palavra que o dono não usa.',
  novidade: 'comparando com AS ÚLTIMAS PEÇAS, traz ideia, estrutura e imagem novas? Mesma ideia com outras palavras é 4 ou menos.',
  encerramento: 'o fim fecha o que o começo abriu, com UMA chamada clara e ligada à cena?',
};
const NOMES = Object.keys(CRITERIOS);

export const RevisaoEstudio = z.object({
  problemas: z.array(ProblemaVisual),
  notas: z.object(Object.fromEntries(NOMES.map((c) => [c, z.number().int().min(0).max(10)]))),
  sugestoes: z.array(z.object({ criterio: z.enum(NOMES), imagem: z.number().int().min(1).nullable(), motivo: z.string().min(3) })),
  cfm: z.array(z.object({ trecho: z.string().min(3), motivo: z.string().min(3) })),
});

const TAREFA = `Você é o diretor de arte e o editor-chefe do Instagram da Mazzi Systems (sistema de gestão para clínicas de estética, restaurantes pequenos e barbearias). Não há ninguém depois de você: o que passar vai ao ar.

A LINGUAGEM DA MARCA (é assim de propósito; não aponte como defeito): a peça é uma loja. A porta de aço ondulada traz letras pintadas, no alto ou na imagem inteira; o balcão atravessa o carrossel com objetos 3D; cada ramo tem a sua cor de parede e de porta. O logotipo da Mazzi aparece pintado na porta. A tela do sistema é DE VERDADE, com a etiqueta "Tela real, dados de exemplo"; os nomes que aparecem são inventados para demonstração (${FICTICIOS.join(', ')} e as pessoas dentro das telas).

PARTE 1, "problemas": só o que uma pessoa veria como defeito no celular, um por linha, com o número da imagem. "bloqueia": true quando é defeito mesmo; false quando você acha aceitável.
- texto cortado, encostado na borda, um em cima do outro, ou que não dá para ler;
- erro de português, palavra grudada, letra estranha;
- tela do sistema grande e legível sem a etiqueta "Tela real, dados de exemplo" em NENHUMA imagem da peça (uma vez basta);
- nome de empresa ou pessoa de verdade, marca de terceiros em destaque, rosto identificável;
- objeto 3D atravessando outro, flutuando ou deformado; imagem vazia ou quebrada;
- a marca Mazzi não aparece em nenhuma imagem.
Num REEL as imagens são quadros parados: porta no meio do caminho, letra sendo pintada, legenda no meio da frase e leve borrão de movimento são o efeito, não defeito.

PARTE 2, "notas": inteiro de 0 a 10 em cada critério. Régua: 5 = correto e esquecível; 7 = um bom estúdio assinaria; 9 = as pessoas mandariam para um amigo. Use a régua inteira, sem dó: nota alta em tudo não ajuda ninguém.
${NOMES.map((c) => `- ${c}: ${CRITERIOS[c]}`).join('\n')}
Em "sugestoes", para cada nota abaixo de 7, diga em uma frase o que o redator muda (texto, ordem, tela, objeto escolhido). Só vale o que está em O QUE A PEÇA PODE AFIRMAR. Cor, fonte e tamanho são do sistema: não sugira.

PARTE 3, "cfm": só no que a peça diz de clínica, paciente ou procedimento (Resolução CFM 2.336/2023). Copie os trechos que EXISTEM no texto e que prometem ou insinuam resultado de procedimento, descrevem paciente real ou antes e depois, usam medo ou urgência sobre saúde, superlativo ou garantia, ou falam de preço de procedimento. Falar da gestão da clínica é permitido. Sem problema: lista vazia.`;

/** Reprova: algum critério abaixo do piso, média baixa, defeito visível ou trecho de CFM que esteja mesmo no texto. */
export function motivosDaRevisao(r, { texto, limites }) {
  const { bloqueiam, avisos } = separarVisuais(r.problemas);
  const media = NOMES.reduce((s, c) => s + r.notas[c], 0) / NOMES.length;
  const baixos = NOMES.filter((c) => r.notas[c] < Math.max(limites.minimo, limites.pisos?.[c] ?? 0));
  const motivos = [...bloqueiam];
  if (baixos.length || media < limites.media - 1e-9) {
    const fracos = baixos.length ? baixos : NOMES.filter((c) => r.notas[c] < 7);
    motivos.push(`diretor de arte: média ${media.toFixed(1)} (mínima ${limites.media}); ${NOMES.map((c) => `${c} ${r.notas[c]}`).join(', ')}`,
      ...r.sugestoes.filter((s) => fracos.includes(s.criterio)).map((s) => `${s.criterio} ${r.notas[s.criterio]}/10${s.imagem ? `, imagem ${s.imagem}` : ''}: ${s.motivo}`));
  }
  motivos.push(...r.cfm.filter((c) => trechoNaPeca(c.trecho, texto)).map((c) => `ética médica (CFM) em "${c.trecho}": ${c.motivo}`));
  return { motivos, media, avisos };
}

export async function revisarEstudio(imagens, { juiz, item, conteudo, texto, pecas = [], fatos = '', limites }) {
  const f = FORMATOS[item.formato];
  const pedido = `PEÇA: ${item.formato} (${f.linguagem})
Pilar ${item.pilar}: ${PILARES[item.pilar].trabalho}. Ideia: ${ARGUMENTOS[item.argumento].ideia}. Objetivo: ${item.objetivo}. Ramo: ${item.ramo}.
${f.tipo === 'reel' ? 'As imagens são quadros do vídeo, em ordem; a primeira é o começo.' : 'As imagens estão em ordem; a primeira é a capa.'}

TEXTO COMPLETO:
${texto}

O QUE A PEÇA PODE AFIRMAR:
${fatos || '(nada sobre o produto)'}

AS ÚLTIMAS PEÇAS DO PERFIL:
${pecas.slice(0, 12).map((p) => `- ${p.dia} · ${p.formato} · ideia ${p.argumento} · "${p.gancho}"`).join('\n') || '(sem histórico)'}`;
  try {
    const r = await juiz(TAREFA, pedido, imagens);
    const { motivos, media, avisos } = motivosDaRevisao(r, { texto, limites });
    return { ok: motivos.length === 0, motivos, avisos, notas: { ...Object.fromEntries(NOMES.map((c) => [`arte_${c}`, r.notas[c]])), arte_media: +media.toFixed(1) }, conteudo };
  } catch (e) {
    if (e.parar) throw e; // limite, teto ou login: para a rodada, não reprova a peça
    return { ok: false, motivos: [`revisão final falhou (${e.message}): na dúvida, não posta`], notas: {} };
  }
}

/** Defeitos que se medem: tela preta, imagem congelada e silêncio no meio do vídeo. O fim (a porta da marca) pode parar. */
export function medirVideo(arquivo, { duracao }, { rodar = spawnSync } = {}) {
  const r = rodar(ffmpeg(), ['-hide_banner', '-nostats', '-i', arquivo, '-vf', 'blackdetect=d=0.35:pix_th=0.05,freezedetect=n=0.0006:d=1.5', '-af', 'silencedetect=n=-48dB:d=1.2', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.error || r.status !== 0) return [`vídeo: não deu para medir (${r.error?.code ?? `ffmpeg saiu com ${r.status}`}): na dúvida, não posta`];
  return lerMedidas(`${r.stderr ?? ''}`, duracao);
}
export function lerMedidas(log, duracao) {
  const pares = (ini, fim) => { const a = [...log.matchAll(ini)].map((m) => Number(m[1])); const b = [...log.matchAll(fim)].map((m) => Number(m[1])); return a.map((x, i) => [x, b[i] ?? duracao]); };
  const fimLivre = duracao - 3.2;
  const m = [];
  for (const [a, b] of pares(/black_start:([\d.]+)/g, /black_end:([\d.]+)/g)) m.push(`vídeo: tela preta de ${a.toFixed(1)} a ${b.toFixed(1)} s`);
  for (const [a, b] of pares(/freeze_start: ?([\d.]+)/g, /freeze_end: ?([\d.]+)/g)) if (a < fimLivre) m.push(`vídeo: imagem parada de ${a.toFixed(1)} a ${b.toFixed(1)} s`);
  for (const [a, b] of pares(/silence_start: ?(-?[\d.]+)/g, /silence_end: ?([\d.]+)/g)) if (a < fimLivre) m.push(`vídeo: silêncio de ${Math.max(0, a).toFixed(1)} a ${b.toFixed(1)} s`);
  return m;
}
