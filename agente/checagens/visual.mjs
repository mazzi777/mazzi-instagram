// G7: o juiz olha as imagens prontas (slides, quadros ou 6 quadros do reel) e responde num checklist.
// Qualquer erro do juiz reprova. Na dúvida, não posta.
import { z } from 'zod';

// `bloqueia` (03/12/2026): o juiz às vezes listava algo e ele mesmo dizia "basta", "sem problema real" ou "legível,
// porém fraco" (12 de 52 apontamentos entre 21/11 e 03/12). Só o que ele marca como bloqueante reprova; o resto vira
// aviso no registro.
export const ProblemaVisual = z.object({ imagem: z.number().int().min(1), problema: z.string().min(3), bloqueia: z.boolean() });
export const ProblemasVisuais = z.object({ problemas: z.array(ProblemaVisual) });

/** Separa o que reprova do que só fica de aviso. Sem o campo (resposta antiga), conta como bloqueante. */
export function separarVisuais(problemas = []) {
  const linha = (p) => `visual (imagem ${p.imagem}): ${p.problema}`;
  return { bloqueiam: problemas.filter((p) => p.bloqueia !== false).map(linha), avisos: problemas.filter((p) => p.bloqueia === false).map(linha) };
}

export const TAREFA_JUIZ_VISUAL = `Você confere as imagens de uma peça do Instagram da Mazzi Systems antes de ir ao ar.
As imagens vêm na ordem (1, 2, 3...). Aponte só problemas reais, um por linha, dizendo o número da imagem:
1. texto cortado, saindo da imagem ou encostado na borda;
2. texto sobreposto a outro texto ou ao cartão;
3. erro de português ou palavra quebrada;
4. texto pequeno demais ou com pouco contraste para ler no celular;
5. falta o @mazzisystems;
6. cartão de interface sem o selo "EXEMPLO";
7. qualquer coisa que pareça print de sistema real, dado de pessoa real, nome de cliente ou marca de outra empresa;
8. imagem vazia, quebrada ou com caractere estranho (quadrado, interrogação no lugar de acento);
9. pessoa com o rosto identificável em destaque no vídeo de fundo (pode mão, objeto, lugar, pessoa de costas ou desfocada);
10. legenda ou texto difícil de ler sobre o vídeo de fundo;
11. palavras grudadas, sem o espaço entre elas (ex.: "Tácobrada?O caixa", "entrasozinho").
Se estiver tudo certo, devolva a lista vazia.

Para cada problema, diga em "bloqueia" se ele impede a peça de ir ao ar:
- bloqueia = true: alguém no celular veria o erro (texto cortado, sobreposto, ilegível, erro de português, palavras grudadas,
  imagem quebrada), falta o selo "EXEMPLO" num cartão de interface, falta o @mazzisystems na PEÇA INTEIRA, ou os itens 7 e 9.
- bloqueia = false: o que você mesmo acha aceitável ("legível, porém fraco", "dava para melhorar", "basta", "ok").
O @mazzisystems precisa aparecer em pelo menos UMA imagem da peça: num reel, no último quadro já basta. Não aponte a falta dele
imagem por imagem. Selo "EXEMPLO" presente e legível, mesmo discreto, não é problema. Nunca liste algo para dizer que está certo.

Se forem quadros de um REEL (vídeo): a legenda de baixo acende palavra por palavra no tempo da fala. Num quadro parado ela
pode estar no meio da frase, e as palavras ainda não faladas aparecem um pouco mais apagadas: isso é o efeito, NÃO é texto
cortado nem falta de contraste. A frase grande do alto e a legenda podem repetir as mesmas palavras: também não é problema.
Num reel, aponte só texto saindo da tela, sobreposto, ilegível de verdade, erro de português na frase grande, ou os itens 5 a 9.`;

/** juiz(tarefa, texto, imagens) → { problemas } */
export async function checarVisual(imagens, { juiz, contexto = '' } = {}) {
  if (!juiz) return { ok: false, motivos: ['juiz visual indisponível: checagem incompleta'] };
  try {
    const { problemas } = await juiz(TAREFA_JUIZ_VISUAL, contexto || 'Confira as imagens.', imagens);
    const { bloqueiam: motivos, avisos } = separarVisuais(problemas);
    return { ok: motivos.length === 0, motivos, avisos };
  } catch (e) {
    if (e.parar) throw e; // limite, teto ou login: para a rodada, não reprova a peça
    return { ok: false, motivos: [`juiz visual falhou (${e.message}): na dúvida, não posta`] };
  }
}
