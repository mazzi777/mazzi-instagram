// Por que a peça existe (pilar) e qual é a ideia por trás dela (argumento). Trocar as palavras não faz um post novo: o que o
// planejador e a última checagem cobram é que o pilar, o argumento e a forma descansem antes de voltar.

/** `objetivos`: o que o pilar pode pedir. `momento`: em que ponto da compra a pessoa está. `descanso`: dias até o próximo do mesmo pilar no feed. */
export const PILARES = {
  marca: { objetivos: ['alcance'], momento: 'descoberta', descanso: 14, trabalho: 'fazer o dono se reconhecer no dia da loja e guardar o nome Mazzi. Quase sem produto, nunca uma lista de recursos' },
  demonstracao: { objetivos: ['conversa'], momento: 'consideração', descanso: 2, trabalho: 'mostrar UMA função acontecendo na tela de verdade, do primeiro toque ao resultado' },
  oficio: { objetivos: ['alcance'], momento: 'descoberta', descanso: 4, trabalho: 'ensinar algo que serve até para quem nunca vai contratar: uma conta, uma regra com fonte, uma conferência para fazer hoje' },
  situacao: { objetivos: ['conversa', 'alcance'], momento: 'consideração', descanso: 5, trabalho: 'estudar uma situação do balcão ou da recepção por dentro: quem está lá, o que acontece, em que hora a conta aparece' },
  comparacao: { objetivos: ['conversa'], momento: 'consideração', descanso: 14, trabalho: 'pôr dois jeitos de fazer a MESMA tarefa lado a lado, passo contra passo, sem deboche de quem usa papel' },
  bastidor: { objetivos: ['alcance', 'conversa'], momento: 'confiança', descanso: 10, trabalho: 'abrir a máquina: como a Mazzi guarda, protege, conversa com a balança ou separa o que cada pessoa vê' },
  posicao: { objetivos: ['alcance'], momento: 'descoberta', descanso: 7, trabalho: 'dizer o que a Mazzi pensa sobre tocar um negócio pequeno, com um argumento de que alguém pode discordar' },
  lancamento: { objetivos: ['conversa', 'alcance'], momento: 'consideração', descanso: 7, trabalho: 'apresentar uma função que acabou de entrar no ar' },
  convite: { objetivos: ['conversa'], momento: 'decisão', descanso: 7, trabalho: 'chamar para conversar quem já acompanha: direto, com um motivo, sem rodeio' },
};

/** A ideia por trás. `descanso` em dias; `registro-perdido` descansa mais porque foi a ideia de quase tudo entre 16/11 e 27/12/2026. */
export const ARGUMENTOS = {
  'registro-perdido': { descanso: 45, ideia: 'o papel, o caderno ou a memória que falha' },
  'conta-exata': { descanso: 12, ideia: 'um número pequeno que vira um número grande' },
  'ritmo-do-atendimento': { descanso: 12, ideia: 'a fila, o telefone, os minutos do balcão e da recepção' },
  'quem-faz-o-que': { descanso: 14, ideia: 'cargo, responsabilidade, o que cada pessoa vê' },
  'quem-volta': { descanso: 12, ideia: 'o cliente que some, o retorno, o pacote pela metade' },
  'abrir-e-fechar': { descanso: 12, ideia: 'o ritual do dia da loja: a porta, o caixa, a luz' },
  'decisao-do-dono': { descanso: 12, ideia: 'comprar, escolher, mudar de rumo com o número na mão' },
  'como-funciona': { descanso: 5, ideia: 'a função passo a passo, sem drama' },
  'regra-do-jogo': { descanso: 10, ideia: 'o que a lei ou o órgão pede e quase ninguém lembra' },
  'por-dentro': { descanso: 14, ideia: 'como o sistema é feito e cuidado' },
  'escolher-sistema': { descanso: 21, ideia: 'o que perguntar antes de contratar qualquer sistema' },
  'cara-do-negocio': { descanso: 21, ideia: 'o capricho, a marca, como o cliente vê a loja' },
};

const PAPEL = /(?<![\p{L}])(?:cadern(?:o|inho)s?|papel(?:zinho)?|papéis|planilhas?|rascunho|bilhete|post-?its?|de cabeça|na memória|sumi(?:u|ram|r|ndo)|some[m]?|esquec\p{L}+|perd(?:eu|eram|ido|ida)|cadê|anotad[oa]|anotou|letra ruim)(?![\p{L}])/giu;
/** Quantas vezes o texto bate na tecla do papel que se perde. */
export const teclaDoPapel = (texto) => (texto.match(PAPEL) ?? []).length;
/** Peça antiga não guardava o argumento: o texto dela diz se era a ideia de sempre. */
export const argumentoDe = (texto = '') => (teclaDoPapel(texto) ? 'registro-perdido' : 'outro');
