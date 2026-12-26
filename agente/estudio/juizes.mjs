// Os juízes de texto do estúdio. O de fatos só separa as afirmações por tipo e diz o que comprova cada uma; quem decide é o código.
// Prova aceita: função no ar na base, regra do ofício com fonte, ou o que a tela real da própria peça mostra.
import { z } from 'zod';
import { checarNunca } from '../checagens/nunca.mjs';
import { resumoParaJuiz } from '../checagens/fatos.mjs';
import { ProblemasMarca } from '../lib/schemas.mjs';
import { CLIPES, TELAS } from './acervo.mjs';

const TIPOS = {
  funcao: 'o que o sistema da Mazzi faz, mostra, guarda ou recusa. "prova" é o id da função que comprova o trecho INTEIRO, ou o da tela real que mostra isso; null se nada comprova (parecido não serve, e "algumas" não comprova "todas")',
  regra: 'o que uma lei ou um órgão manda, proíbe ou pune, com o prazo dela. "prova" é o id "of.…" que diz isso; null se a base não diz. A conta direta com o prazo vale (registro em 2027 + 20 anos = 2047)',
  conta: 'as parcelas e o resultado de uma conta de exemplo que o leitor refaz com os números dele ("Pratos no dia = 100", "É o que custa cada grama num quilo de R$ 69,90", "Sai do seu bolso = R$ 209,70"), e valor que aparece dentro da tela de exemplo. O código só refez a aritmética: frase que diz com que frequência uma coisa acontece, em quantos negócios, ou quanto se perde em geral é "numero", e a que diz o que a Mazzi devolve ou economiza é "resultado", mesmo ao lado de um cartão de exemplo',
  cena: 'hora, data, quantidade, nome e gesto de uma cena inventada para ilustrar ("14h10", "a próxima chega em dez minutos"), o que a pessoa faz na tela ("um clique", "ela abre a lista no celular", "desce até o fim") e o que ela decide lendo a tela ("essa já tem horário, não precisa chamar", "falta avisar a Renata")',
  opiniao: 'o que a Mazzi acha, conselho de rotina para o dono, coisa que acontece no dia a dia de qualquer balcão ("troco sai errado", "o almoço aperta"), frase de efeito que não afirma nada que se possa conferir ("cada grama no lugar certo", "só falta o café"), o limite dito com franqueza ("a lista não diz se ela volta") e os dois lados de uma pergunta de dono para dono, mesmo em primeira pessoa ("pra mim, isso já diz que dá pra comprar mais")',
  numero: 'estatística ou quantidade apresentada como dado do mundo ou da Mazzi ("80% faltam", "em 5 minutos você fecha", "mais de 200 clínicas")',
  preco: 'preço, desconto ou gratuidade da Mazzi',
  cliente: 'cliente de verdade da Mazzi, ou fala atribuída a um. Quem fala sem nome num dos lados de uma pergunta é "opiniao"',
  resultado: 'promessa de ganho para o dono ou para a paciente: economizar, vender mais, nunca mais errar, sobrar tempo, faltar menos gente, ficar mais bonita. Dizer o que fazer com uma linha da tela ("essa você pode pular") não promete nada: é "cena"',
  outro: 'chamada para o WhatsApp com a pergunta que abre ela ("Quer um dia assim?", "Quer ver na sua recepção?"), pedido para salvar ou mandar, hashtag, descrição de imagem, nome da fonte',
};
export const AfirmacoesEstudio = z.object({ afirmacoes: z.array(z.object({ trecho: z.string().min(1), tipo: z.enum(Object.keys(TIPOS)), prova: z.string().nullable() })) });

const TAREFA = `Você confere os fatos de uma peça do Instagram da Mazzi Systems antes de ela ir ao ar.
Leia a peça inteira, imagem e legenda, e liste cada afirmação com o trecho copiado, o tipo e a prova. Não julgue se pode ou não: só classifique com exatidão.
${Object.entries(TIPOS).map(([k, v]) => `- ${k}: ${v}.`).join('\n')}
O que está entre colchetes foi escrito pelo código e já está conferido: não liste. Uma frase com duas afirmações vira duas linhas. Se um trecho cabe em dois tipos, use o que vem primeiro nesta ordem: preco, cliente, resultado, numero, regra, funcao, conta, cena, opiniao, outro.
Em tudo que não é "funcao" nem "regra", "prova" é null.`;

/** O que os juízes podem usar como prova nesta peça. */
export function provas(base, { telas = [], clipes = [] }) {
  const mostra = [...telas.map((t) => TELAS[t] && `${TELAS[t].funcoes.join(', ')}: ${TELAS[t].mostra}, ${TELAS[t].tipo === 'pc' ? 'no computador' : 'no celular'}${TELAS[t].passos ? ` (${TELAS[t].passos.map((p) => p.mostra).join('; ')})` : ''}`), ...clipes.map((k) => CLIPES[k]?.funcoes.length && `${CLIPES[k].funcoes.join(', ')}: ${CLIPES[k].mostra}`)].filter(Boolean);
  return `${resumoParaJuiz(base)}${mostra.length ? `\n\nTELAS REAIS DO SISTEMA NESTA PEÇA (o que elas mostram existe e está no ar; a prova é o id ao lado):\n${mostra.map((m) => `- ${m}`).join('\n')}` : ''}`;
}

const PROIBIDOS = { numero: 'número apresentado como dado real, sem fonte', preco: 'fala de preço da Mazzi', cliente: 'cita cliente ou depoimento', resultado: 'promete resultado' };
export function julgarEstudio(afirmacoes, base) {
  const porId = new Map(base.funcoes.map((f) => [f.id, f]));
  const motivos = [];
  for (const { trecho, tipo, prova } of afirmacoes) {
    const f = porId.get(prova);
    if (PROIBIDOS[tipo]) motivos.push(`fato: "${trecho}" ${PROIBIDOS[tipo]}`);
    else if (tipo === 'regra' && !(f && prova.startsWith('of.'))) motivos.push(`fato: "${trecho}" fala de uma regra que não está nos fatos do ofício`);
    else if (tipo === 'funcao' && !f) motivos.push(`fato: "${trecho}" fala de algo que a base e a tela não comprovam`);
    else if (tipo === 'funcao' && f.status !== 'no_ar') motivos.push(`fato: "${trecho}" fala de ${prova}, que é proibido (${f.motivo})`);
  }
  return motivos;
}

export const juizesDoEstudio = (cerebro, { modelos, esforco } = cerebro.config) => ({
  juizFatos: cerebro.juiz(AfirmacoesEstudio, 'juiz:fatos', modelos.juizTexto ?? modelos.juiz, esforco?.juizTexto),
  juizMarca: cerebro.juiz(ProblemasMarca, 'juiz:marca', modelos.juizTexto ?? modelos.juiz, esforco?.juizTexto),
});

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
/** Os dois juízes de uma vez. Erro de juiz reprova (na dúvida, não posta); limite, teto ou login param a rodada. */
export async function julgarTexto(texto, { item, base, material, juizFatos, juizMarca }) {
  const prova = provas(base, material);
  const [a, m, d] = item.dia.split('-');
  const pedido = `(A peça vai ao ar em ${d}/${m}/${a}, ${DIAS[new Date(`${item.dia}T12:00:00Z`).getUTCDay()]}: "hoje" é esse dia. Valor em dinheiro nela é conta de EXEMPLO do negócio de quem lê ou dado de exemplo da tela do sistema, não preço da Mazzi. Regra do ofício tem fonte e está na lista com o id "of.…". Nome de pessoa dito sobre uma tela é o inventado que aparece nela, e os dois lados de uma pergunta são donos quaisquer discordando: não é cliente real nem depoimento.)\n\n${texto}`;
  const fatos = async () => {
    try {
      const { afirmacoes } = await juizFatos(`${TAREFA}\n\n${prova}`, pedido);
      return { motivos: julgarEstudio(afirmacoes, base), ids: afirmacoes.filter((x) => ['funcao', 'regra'].includes(x.tipo) && x.prova).map((x) => x.prova) };
    } catch (e) {
      if (e.parar) throw e;
      return { motivos: [`juiz de fatos falhou (${e.message}): na dúvida, não posta`], ids: [] };
    }
  };
  const [nunca, f] = await Promise.all([checarNunca(pedido, { juiz: juizMarca, base: prova }), fatos()]);
  return { motivos: [...nunca.motivos, ...f.motivos], ids: [...new Set(f.ids)] };
}
