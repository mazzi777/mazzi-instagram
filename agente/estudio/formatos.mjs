// Catálogo de formatos do estúdio. Cada formato é uma linguagem própria: o que o redator preenche (`campos`), o que o código cobra
// (`regras`), o que os juízes leem (`texto`) e o que entra na montagem (`montar`, que vai para reels.mjs ou paginas.mjs).
// Formato novo = uma entrada aqui + a composição. `descanso`: dias até o mesmo formato voltar ao feed. `estado: 'pausado'` tira de circulação.
import { z } from 'zod';
import { DINHEIRO } from '../checagens/direcao.mjs';
import { estimarFala, estimarVideo } from '../lib/tempos.mjs';
import { CLIPES, OBJETOS, TELAS, temClipe } from './acervo.mjs';
import { conferirConta, conferirNumero, valorDe } from './conta.mjs';
import OFICIO from './oficio.json' with { type: 'json' };

export const FATOS_DO_OFICIO = OFICIO.fatos;
const doOficio = (id) => FATOS_DO_OFICIO.find((f) => f.id === id);

const s = (max, min = 2) => z.string().min(min).max(max);
const legenda = z.string().min(40).max(2200);
const alt_text = z.string().min(20).max(1000);
const enumDe = (ids) => z.enum(ids.length ? ids : ['nenhum']);
/** Campos de uma tela real: qual, em que passo do fluxo e que área fica em destaque. */
const daTela = (telas) => ({ tela: enumDe(telas), passo: z.number().int().min(1).max(7).optional(), foco: s(20).optional() });

// ------------------------------------------------------------------------------------------------ o que os juízes leem
const verTela = ({ tela, passo }) => { const t = TELAS[tela]; return t ? `[TELA REAL DO SISTEMA com a etiqueta "Tela real, dados de exemplo" (CARTÃO EXEMPLO): ${t.mostra}${t.passos ? `; neste momento: ${t.passos[(passo ?? 1) - 1].mostra}` : ''}]` : ''; };
const verObjeto = (o) => (o ? `[no balcão, em 3D: ${OBJETOS[o]?.mostra ?? o}]` : '');
const verFonte = (id) => (doOficio(id) ? `[a página traz a fonte: ${doOficio(id).fonte}]` : '');
const junta = (...xs) => xs.flat().filter(Boolean).join('\n');
const comLegenda = (c, partes) => junta(partes, c.legenda && `\nLEGENDA:\n${c.legenda}`);
/** A nota vem entre colchetes; o número e a frase ficam fora, porque quem diz se a frase é conta ou estatística inventada é o juiz. */
const CONTA_DE_EXEMPLO = '[CARTÃO EXEMPLO: embaixo está impresso "Conta de exemplo: refaça com os seus números."; o código refez a aritmética]';
const VER_PAGINA = {
  numero: (p) => junta(!p.fato && CONTA_DE_EXEMPLO, p.numero, p.texto, verFonte(p.fato), verObjeto(p.objeto)),
  conta: (p) => junta(CONTA_DE_EXEMPLO, p.titulo, p.linhas.map((l) => `${l.rotulo} = ${l.valor}`), `${p.total.rotulo} = ${p.total.valor}`, verObjeto(p.objeto)),
  texto: (p) => junta(p.titulo, p.texto, verFonte(p.fato), verObjeto(p.objeto)),
  lista: (p) => junta(p.titulo, p.itens.map((i) => `- ${i}`)),
  tela: (p) => junta(p.titulo, verTela(p)),
  compara: (p) => junta(['antes', 'depois'].map((k) => `${p[k].rotulo}: ${p[k].itens.join('; ')}`)),
};

// ------------------------------------------------------------------------------------------------ regras que se repetem
const repetidos = (xs) => xs.filter((x, i) => xs.indexOf(x) !== i);
const semDinheiro = (textos) => textos.filter((t) => DINHEIRO.test(t ?? '')).map((t) => `valor em dinheiro fora de conta de exemplo: "${t}"`);
const horaEmMinutos = (h) => { const m = /^(\d{1,2})h(\d{2})?$/.exec(h.trim()); return m && +m[1] < 24 && +(m[2] ?? 0) < 60 ? +m[1] * 60 + +(m[2] ?? 0) : null; };

const CENAS = { aberta: 'de dia, loja aberta, com o sistema na tela do balcão', descendo: 'fim do expediente, a porta de aço já pela metade', noite: 'de noite, porta fechada e a placa acesa' };

const PAGINA = {
  numero: z.object({ tipo: z.literal('numero'), numero: s(9, 1), texto: s(120, 8), objeto: z.string(), formula: s(60, 1).optional(), fato: z.string().optional() }),
  conta: z.object({ tipo: z.literal('conta'), titulo: s(38), linhas: z.array(z.object({ rotulo: s(24), valor: s(12, 1) })).min(2).max(4), total: z.object({ rotulo: s(22), valor: s(11, 1) }), formula: s(60, 3), objeto: z.string().optional() }),
  texto: z.object({ tipo: z.literal('texto'), titulo: s(44), texto: s(170, 20), objeto: z.string().optional(), fato: z.string().optional() }),
  lista: z.object({ tipo: z.literal('lista'), titulo: s(36), itens: z.array(s(46)).min(3).max(5), objeto: z.string().optional() }),
  compara: z.object({ tipo: z.literal('compara'), antes: z.object({ rotulo: s(16), itens: z.array(s(42)).min(2).max(3) }), depois: z.object({ rotulo: s(16), itens: z.array(s(42)).min(2).max(3) }) }),
};

export const FORMATOS = {
  // ---------------------------------------------------------------------------------------------- reels
  'tela-viva': {
    tipo: 'reel', pilares: ['demonstracao', 'situacao', 'lancamento', 'convite'], descanso: 3, voz: true, gancho: 44, telas: 'do-item',
    aberturas: (ramo) => ['porta', 'fachada', ...[`abertura-${ramo}`].filter(temClipe)],
    linguagem: 'reel narrado de 20 a 40 s: a voz conta uma cena enquanto o sistema de verdade funciona na tela, com a câmera chegando perto de cada clique',
    campos: ({ telas }) => ({ gancho: s(44, 6), batidas: z.array(z.object({ fala: s(120), tela: enumDe(telas).optional(), passo: z.number().int().min(1).max(7).optional(), foco: s(20).optional() })).min(5).max(9), fecho: s(48, 6), legenda }),
    guia: `"gancho" é a frase PINTADA na porta de aço (até 44 letras). "batidas" são as falas, uma por ideia:
- a 1ª fala diz o gancho em voz alta (até 6 palavras, 3 segundos), sem tela;
- no máximo na 3ª fala o sistema já está na tela ("tela"), e pelo menos duas falas têm tela. Falas seguidas da mesma tela viram um plano só: use "passo" para a tela ANDAR (o clique acontece sozinho no meio da fala) e "foco" para a câmera chegar na área;
- cada fala traz uma coisa que a anterior não disse, com no máximo 16 palavras; misture falas de 3 palavras com falas de 12;
- a última fala é a chamada, ligada à cena, sem tela. "fecho" é a plaquinha do final (até 48 letras).
Escreva para o ouvido: números por extenso quando a voz fala ("vinte e três e quarenta e um"), sem sigla difícil, sem parêntese.`,
    regras(c) {
      const m = [];
      const n = c.batidas.length;
      const falas = c.batidas.map((b) => b.fala);
      if (c.batidas[0].tela) m.push('a 1ª fala é a do gancho, com a porta fechada: tire a "tela" dela');
      if (c.batidas[n - 1].tela) m.push('a última fala é a chamada, com a porta da marca: tire a "tela" dela');
      if (c.batidas.findIndex((b) => b.tela) > 2 || !c.batidas.some((b) => b.tela)) m.push('o sistema aparece tarde demais: ponha "tela" até a 3ª fala');
      if (c.batidas.filter((b) => b.tela).length < 2) m.push('pelo menos duas falas precisam de "tela"');
      if (new Set(c.batidas.map((b) => b.tela).filter(Boolean)).size > 3) m.push('mais de 3 telas diferentes vira vitrine de recursos: fique em uma ou duas');
      if (estimarFala(falas[0]) > 3) m.push(`a 1ª fala leva ${estimarFala(falas[0]).toFixed(1)} s (máximo 3 s)`);
      falas.forEach((f, i) => { if (estimarFala(f) > 6.2) m.push(`a fala ${i + 1} leva ${estimarFala(f).toFixed(1)} s: divida em duas`); });
      const total = estimarVideo(falas);
      if (total < 18.5) m.push(`o vídeo daria ${total.toFixed(0)} s: falta uma fala com informação nova (mínimo 20 s)`);
      if (total > 40) m.push(`o vídeo daria ${total.toFixed(0)} s: corte (máximo 40 s)`);
      return [...m, ...semDinheiro([c.gancho, c.fecho])];
    },
    texto: (c) => comLegenda(c, [`PINTADO NA PORTA: ${c.gancho}`, ...c.batidas.map((b) => junta(`NARRAÇÃO: ${b.fala}`, b.tela && verTela(b))), `PLAQUINHA DO FINAL: ${c.fecho}`]),
    corrido: (c) => `${c.batidas.map((b) => b.fala).join(' ')}\n${c.legenda}`,
    frases: (c) => c.batidas.map((b) => b.fala),
    montar: (c, { abertura }) => ({ ...c, abertura }),
  },
  letreiro: {
    tipo: 'reel', pilares: ['situacao', 'oficio', 'comparacao', 'posicao'], descanso: 5, gancho: 34, telas: 'do-item', duracaoMin: 12,
    linguagem: 'reel sem voz de 12 a 24 s: cada frase é uma porta de aço que cai ou se recolhe na batida da música',
    campos: ({ telas }) => ({ gancho: s(34, 4), portas: z.array(z.object({ texto: s(34), apoio: s(60).optional(), tela: enumDe(telas).optional(), passo: z.number().int().min(1).max(7).optional(), foco: s(20).optional() })).min(4).max(7), fecho: s(48, 6), legenda }),
    guia: `Tipografia que bate no ritmo: a frase inteira cabe numa porta (até 34 letras) e é lida em 2 segundos. É um raciocínio que anda, não uma lista:
- "gancho" é a 1ª porta; depois 4 a 7 "portas", cada uma respondendo ou contrariando a anterior;
- "apoio" (até 60 letras) é uma plaquinha embaixo da frase, só quando ela precisa de um dado a mais;
- uma porta pode abrir para o sistema de verdade: "tela" com "passo" e "foco" (no máximo duas, nunca a 1ª). Porta com tela não tem "apoio";
- a última porta fecha o raciocínio; "fecho" é a plaquinha da marca.`,
    regras(c) {
      const m = [];
      if (c.portas.filter((p) => p.tela).length > 2) m.push('no máximo duas portas abrem para o sistema');
      if (c.portas[0].tela) m.push('a primeira porta depois do gancho ainda não mostra o sistema');
      const iguais = repetidos([c.gancho, ...c.portas.map((p) => p.texto)].map((t) => t.toLowerCase()));
      if (iguais.length) m.push(`frase repetida: "${iguais[0]}"`);
      return [...m, ...semDinheiro([c.gancho, c.fecho, ...c.portas.flatMap((p) => [p.texto, p.apoio])])];
    },
    texto: (c) => comLegenda(c, [`PORTA 1: ${c.gancho}`, ...c.portas.map((p, i) => junta(`PORTA ${i + 2}: ${p.texto}`, p.tela ? verTela(p) : p.apoio)), `PLAQUINHA DO FINAL: ${c.fecho}`]),
    corrido: (c) => c.legenda,
    frases: (c) => [c.gancho, ...c.portas.map((p) => p.texto)],
    montar: (c) => ({ ...c, portas: c.portas.map((p) => (p.tela ? { ...p, apoio: undefined } : p)) }),
  },
  filme: {
    tipo: 'reel', pilares: ['marca'], descanso: 42, gancho: 44, duracaoMin: 12,
    pronto: (ramos) => temClipe('fechamento') && ramos.every((r) => temClipe(`abertura-${r}`) && temClipe(`celular-${r}`)),
    linguagem: 'reel cinematográfico em 3D, sem voz: as portas da rua sobem, o sistema aparece no balcão de cada loja, a noite cai e a porta da Mazzi fecha',
    campos: () => ({ gancho: s(44, 8), virada: s(40, 6), fecho: s(48, 6), legenda }),
    guia: `É o filme da marca: pouca palavra, muita imagem. "gancho" (até 44 letras) aparece na porta fechada, antes do sol; depois o celular de cada loja mostra a tela dela, com a palavra que já vem na cena; "virada" (até 40 letras) muda o sentido do gancho; "fecho" fica embaixo do letreiro aceso. Sem pergunta, sem dor, sem lista de recursos.`,
    regras: (c) => semDinheiro([c.gancho, c.virada, c.fecho]),
    texto: (c) => comLegenda(c, [`NA PORTA FECHADA: ${c.gancho}`, '[CENA 3D: a porta de cada loja sobe e o celular no balcão mostra a tela do sistema, com uma palavra que diz que tela é]', `VIRADA: ${c.virada}`, `NO LETREIRO ACESO: ${c.fecho}`]),
    corrido: (c) => c.legenda,
    frases: (c) => [c.gancho, c.virada, c.fecho],
    montar: (c) => c,
  },
  maquete: {
    tipo: 'reel', pilares: ['demonstracao', 'bastidor'], descanso: 21, descansoDoClipe: 90, gancho: 34, duracaoMin: 12,
    pronto: (ramos) => clipesDeMaquete(ramos).length > 0,
    linguagem: 'reel 3D sem voz: uma maquete em plano-sequência mostra o caminho inteiro de uma coisa (um prato, um pedido) por dentro do sistema',
    campos: ({ ramo }) => ({ clipe: enumDe(clipesDeMaquete([ramo])), gancho: s(34, 6), fecho: s(48, 6), legenda }),
    guia: `O filme já existe e já traz as palavras dele; você escreve o "gancho" que abre (até 34 letras, o nome do que se vai ver), o "fecho" e a legenda, que conta o caminho com calma, etapa por etapa, com as palavras da base. Quando o objetivo é conversa, o "fecho" faz o convite ("Quer isso no seu balcão? Link na bio.").`,
    regras: (c) => semDinheiro([c.gancho, c.fecho]),
    texto: (c) => comLegenda(c, [`ABERTURA: ${c.gancho}`, `[MAQUETE 3D com valores de EXEMPLO: ${CLIPES[c.clipe].mostra}. Palavras na cena: ${CLIPES[c.clipe].palavras.join(' ')}]`, `PLAQUINHA DO FINAL: ${c.fecho}`]),
    corrido: (c) => c.legenda,
    frases: (c) => [c.gancho, c.fecho],
    montar: (c) => c,
  },
  // ---------------------------------------------------------------------------------------------- carrosséis
  editorial: {
    tipo: 'carrossel', pilares: ['oficio', 'situacao', 'comparacao', 'bastidor'], descanso: 3, gancho: 44, telas: 'do-item',
    linguagem: 'carrossel de revista: capa com um objeto 3D no balcão, páginas que alternam número gigante, conta na notinha, texto, lista para salvar, comparação e tela real',
    campos: ({ telas, objetos }) => {
      const obj = enumDe(objetos);
      const fatos = enumDe(FATOS_DO_OFICIO.map((f) => f.id));
      return {
        gancho: s(44, 6), objeto: obj,
        paginas: z.array(z.union([
          PAGINA.numero.extend({ objeto: obj, fato: fatos.optional() }), PAGINA.conta.extend({ objeto: obj.optional() }), PAGINA.texto.extend({ objeto: obj.optional(), fato: fatos.optional() }), PAGINA.lista.extend({ objeto: obj.optional() }),
          z.object({ tipo: z.literal('tela'), titulo: s(44), ...daTela(telas) }), PAGINA.compara,
        ])).min(4).max(6),
        fecho: s(40, 6), pede: s(64, 8), legenda, alt_text,
      };
    },
    guia: `"gancho" é o título da capa (até 44 letras) e "objeto" fica no balcão embaixo dele: escolha o que PROVA o gancho. Depois 4 a 6 "paginas"; varie os tipos, nunca dois iguais seguidos:
- numero: um número gigante (até 9 caracteres) + o que ele quer dizer (até 120 letras) + objeto. Se for conta, mande "formula" e escreva no texto cada número que entrou nela; se for regra do ofício, mande "fato" (o número tem que estar no fato);
- conta: título, 2 a 4 linhas {rotulo, valor} e o total, com "formula" que o código refaz (só números, + - × ÷; ex.: 30*100/1000*69,90). Todo número da fórmula aparece numa linha;
- texto: título (até 44) + até 170 letras. Se afirmar uma regra, mande "fato": a fonte sai impressa na página;
- lista: 3 a 5 coisas para conferir HOJE no próprio negócio (até 46 letras cada) + objeto. É a página que a pessoa salva;
- tela: o sistema de verdade com um título curto ("tela", "passo", "foco");
- compara: a mesma tarefa de dois jeitos, item contra item ("antes" e "depois", rótulo até 16 letras).
A pessoa aprende alguma coisa mesmo sem contratar nada. "fecho" é a frase da porta fechada (até 40) e "pede" é a chamada na plaquinha (até 64).`,
    regras(c, { item }) {
      const m = [];
      const tipos = c.paginas.map((p) => p.tipo);
      tipos.forEach((t, i) => { if (i && t === tipos[i - 1]) m.push(`páginas ${i + 1} e ${i + 2} são do mesmo tipo (${t})`); });
      if (new Set(tipos).size < 3) m.push('use pelo menos 3 tipos de página');
      if (item?.pilar === 'comparacao' && !tipos.includes('compara')) m.push('peça de comparação precisa de uma página "compara"');
      if (item?.pilar === 'oficio' && !c.paginas.some((p) => p.fato || p.tipo === 'conta')) m.push('peça de ofício precisa de um fato com fonte ou de uma conta');
      c.paginas.forEach((p, i) => {
        const onde = `página ${i + 2}: `;
        if (p.tipo === 'conta') m.push(...conferirConta({ linhas: p.linhas.map((l) => l.valor), total: p.total.valor, formula: p.formula }).map((x) => onde + x));
        if (p.tipo === 'numero') {
          if (p.fato) { const n = valorDe(p.numero)?.valor; if (n == null || !(doOficio(p.fato).fato.match(/\d+/g) ?? []).map(Number).includes(n)) m.push(`${onde}o número "${p.numero}" não está no fato ${p.fato}`); }
          else if (!p.formula) m.push(`${onde}número sem "formula" nem "fato": de onde ele saiu?`);
          else m.push(...conferirNumero(p).map((x) => onde + x));
        }
        if (['texto', 'lista', 'compara', 'tela'].includes(p.tipo)) m.push(...semDinheiro([p.titulo, p.texto, ...(p.itens ?? []), ...(p.antes?.itens ?? []), ...(p.depois?.itens ?? [])]).map((x) => onde + x));
      });
      return [...m, ...semDinheiro([c.gancho, c.fecho, c.pede])];
    },
    texto: (c) => comLegenda(c, [`CAPA: ${c.gancho}`, verObjeto(c.objeto), ...c.paginas.map((p, i) => `\nPÁGINA ${i + 2}\n${VER_PAGINA[p.tipo](p)}`), `\nÚLTIMA PÁGINA: ${c.fecho}\n${c.pede}`]),
    corrido: (c) => c.legenda,
    frases: (c) => [c.gancho, ...c.paginas.map((p) => p.titulo ?? p.texto ?? '')],
    montar: (c) => ({ capa: { titulo: c.gancho, objeto: c.objeto }, paginas: c.paginas.map((p) => ({ ...p, fonte: doOficio(p.fato)?.fonte })), fecho: { titulo: c.fecho, pede: c.pede } }),
  },
  'passo-na-tela': {
    tipo: 'carrossel', pilares: ['demonstracao', 'lancamento'], descanso: 10, gancho: 44, telas: 'com-passos',
    linguagem: 'carrossel passo a passo: a mesma tela do sistema mudando de verdade, um passo por página',
    campos: ({ telas, objetos }) => ({ gancho: s(44, 6), tela: enumDe(telas), passos: z.array(z.object({ titulo: s(40), passo: z.number().int().min(1).max(7), foco: s(20).optional() })).min(3).max(5), fecho: s(40, 6), objeto: enumDe(objetos), pede: s(64, 8), legenda, alt_text }),
    guia: `Uma função do primeiro toque ao resultado. "gancho" na capa, com o último passo já aparecendo embaixo da porta; escolha UMA "tela" e 3 a 5 "passos" dela em ordem ("passo" é o número do passo na lista de telas); o título de cada um diz o que a mão faz ("O prato sobe na balança"), até 40 letras. "fecho" (até 40) é a frase da porta fechada, "objeto" é o que fica na frente dela (o que sobra na mão no fim da história) e "pede" (até 64) é a chamada na plaquinha.`,
    regras(c) {
      const m = [];
      const total = TELAS[c.tela]?.passos?.length ?? 1;
      const ordem = c.passos.map((p) => p.passo);
      if (ordem.some((p, i) => i && p <= ordem[i - 1])) m.push('os passos têm que andar para a frente, sem repetir');
      if (ordem.some((p) => p > total)) m.push(`a tela ${c.tela} só tem ${total} passos`);
      return [...m, ...semDinheiro([c.gancho, c.fecho, c.pede, ...c.passos.map((p) => p.titulo)])];
    },
    texto: (c) => comLegenda(c, [`CAPA: ${c.gancho}`, ...c.passos.map((p, i) => `\nPÁGINA ${i + 2}: ${i + 1}. ${p.titulo}\n${verTela({ tela: c.tela, passo: p.passo })}`), `\nÚLTIMA PÁGINA: ${c.fecho}\n${c.pede}`, verObjeto(c.objeto)]),
    corrido: (c) => c.legenda,
    frases: (c) => [c.gancho, ...c.passos.map((p) => p.titulo)],
    montar: (c) => ({ capa: { titulo: c.gancho }, tela: c.tela, passos: c.passos, fecho: { titulo: c.fecho, pede: c.pede }, objeto: c.objeto }),
  },
  // ---------------------------------------------------------------------------------------------- imagem única
  cartaz: {
    tipo: 'imagem', pilares: ['marca', 'posicao', 'convite'], descanso: 10, gancho: 44, fachada: true,
    linguagem: 'imagem única: a fachada da loja em 3D como cartaz de rua, com uma frase na parede e a marca na placa',
    campos: () => ({ gancho: s(44, 6), cena: z.enum(Object.keys(CENAS)), legenda, alt_text }),
    guia: `Uma frase só, que se lê de longe ("gancho", até 44 letras), pintada na parede da loja. "cena" é a loja que PROVA a frase: ${Object.entries(CENAS).map(([k, v]) => `"${k}" (${v})`).join(', ')}. O argumento inteiro fica na legenda.`,
    regras: (c) => semDinheiro([c.gancho]),
    texto: (c) => comLegenda(c, [`NA PAREDE DA LOJA: ${c.gancho}`, `[cena em 3D: ${CENAS[c.cena]}]`]),
    corrido: (c) => c.legenda,
    frases: (c) => [c.gancho],
    montar: (c) => ({ titulo: c.gancho, cena: c.cena }),
  },
  bancada: {
    tipo: 'imagem', pilares: ['posicao', 'convite'], descanso: 10, gancho: 44,
    linguagem: 'imagem única: uma frase pintada na porta de aço e um objeto do ofício no balcão, em tamanho grande',
    campos: ({ objetos }) => ({ gancho: s(44, 6), objeto: enumDe(objetos), pede: s(64, 8), legenda, alt_text }),
    guia: `A frase ("gancho", até 44 letras) e o "objeto" dizem a mesma coisa por dois caminhos: um sem o outro perde a graça. "pede" (até 64 letras) é a plaquinha. O argumento fica na legenda, com começo, meio e fim.`,
    regras: (c) => semDinheiro([c.gancho, c.pede]),
    texto: (c) => comLegenda(c, [`NA PORTA: ${c.gancho}`, verObjeto(c.objeto), `PLAQUINHA: ${c.pede}`]),
    corrido: (c) => c.legenda,
    frases: (c) => [c.gancho],
    montar: (c) => ({ titulo: c.gancho, objeto: c.objeto, pede: c.pede }),
  },
  // ---------------------------------------------------------------------------------------------- stories
  'dia-da-loja': {
    tipo: 'stories', pilares: ['situacao', 'demonstracao', 'marca'], descanso: 5, gancho: 44, fachada: true, telas: 'do-ramo',
    linguagem: 'stories: um dia de loja, do abrir ao fechar; a cada quadro a porta sobe mais um pouco e mostra a tela daquela hora',
    campos: ({ telas }) => ({ hora: s(5, 2), gancho: s(44, 6), quadros: z.array(z.object({ hora: s(5, 2), titulo: s(48, 6), ...daTela(telas) })).min(3).max(4), fecho: z.object({ hora: s(5, 2), titulo: s(40, 6) }), pede: s(64, 8) }),
    guia: `"hora" (como 7h50) e "gancho" na rua, com a loja fechada; 3 ou 4 "quadros" com hora, título (até 48 letras) e a "tela" que aquela hora pede (telas diferentes); "fecho" à noite, com hora e título; "pede" é a chamada. As horas andam para a frente. O título diz o que a pessoa faz ou vê naquela hora, não o nome do recurso.`,
    regras(c) {
      const m = [];
      const horas = [c.hora, ...c.quadros.map((q) => q.hora), c.fecho.hora].map(horaEmMinutos);
      if (horas.includes(null)) m.push('escreva as horas como 7h50 ou 18h');
      else if (horas.some((h, i) => i && h <= horas[i - 1])) m.push('as horas têm que andar para a frente');
      if (repetidos(c.quadros.map((q) => q.tela)).length) m.push('cada quadro mostra uma tela diferente');
      return [...m, ...semDinheiro([c.gancho, c.pede, c.fecho.titulo, ...c.quadros.map((q) => q.titulo)])];
    },
    texto: (c) => junta(`QUADRO 1 (${c.hora}, loja fechada): ${c.gancho}`, c.quadros.map((q, i) => `QUADRO ${i + 2} (${q.hora}): ${q.titulo}\n${verTela(q)}`), `ÚLTIMO QUADRO (${c.fecho.hora}, noite): ${c.fecho.titulo}\n${c.pede}`),
    corrido: (c) => [c.gancho, ...c.quadros.map((q) => q.titulo), c.fecho.titulo, c.pede].join('\n'),
    frases: (c) => [c.gancho, ...c.quadros.map((q) => q.titulo)],
    montar: (c) => ({ capa: { hora: c.hora, titulo: c.gancho }, quadros: c.quadros, fecho: { ...c.fecho, pede: c.pede } }),
  },
  'pergunta-na-porta': {
    tipo: 'stories', pilares: ['posicao', 'oficio', 'situacao'], descanso: 6, gancho: 56,
    linguagem: 'stories: uma pergunta de dono para dono pintada na porta, os dois lados dela e o que a Mazzi pensa',
    campos: ({ objetos }) => { const lado = z.object({ titulo: s(34), texto: s(120, 12), objeto: enumDe(objetos) }); return { gancho: s(56, 10), lados: z.array(lado).length(2), posicao: z.object({ titulo: s(36), texto: s(130, 12) }), pede: s(64, 8) }; },
    guia: `"gancho" é uma pergunta que divide donos de negócio (até 56 letras, com "?"), sem resposta óbvia. "lados": os dois jeitos de pensar, cada um defendido a sério (título até 34, texto até 120), com um "objeto" no balcão que diz a mesma coisa sem palavra (dois diferentes). "posicao": de que lado a Mazzi fica e por quê. "pede": convide a responder ("Me responde aqui nesse story").`,
    regras: (c) => [...(c.gancho.trim().endsWith('?') ? [] : ['o gancho deste formato é uma pergunta']), ...(c.lados[0].objeto === c.lados[1].objeto ? ['os dois lados têm o mesmo objeto no balcão: cada um mostra o seu'] : []), ...semDinheiro([c.gancho, c.pede, c.posicao.titulo, c.posicao.texto, ...c.lados.flatMap((l) => [l.titulo, l.texto])])],
    texto: (c) => junta(`QUADRO 1: ${c.gancho}`, c.lados.map((l, i) => junta(`QUADRO ${i + 2}: ${l.titulo}`, l.texto, verObjeto(l.objeto))), `QUADRO 4: ${c.posicao.titulo}\n${c.posicao.texto}`, `QUADRO 5: ${c.pede}`),
    corrido: (c) => [c.gancho, ...c.lados.flatMap((l) => [l.titulo, l.texto]), c.posicao.titulo, c.posicao.texto, c.pede].join('\n'),
    frases: (c) => [c.gancho, ...c.lados.map((l) => l.titulo), c.posicao.titulo],
    montar: (c) => c,
  },
  'um-minuto': {
    tipo: 'stories', pilares: ['demonstracao', 'lancamento', 'bastidor'], descanso: 4, gancho: 44, telas: 'com-passos',
    linguagem: 'stories: uma função inteira em 3 ou 4 toques, com a tela de verdade embaixo da porta',
    campos: ({ telas }) => ({ gancho: s(44, 6), tela: enumDe(telas), passos: z.array(z.object({ titulo: s(44, 6), passo: z.number().int().min(1).max(7), foco: s(20).optional() })).min(2).max(4), fecho: s(36, 6), pede: s(64, 8) }),
    guia: `Uma função só. "gancho" na porta fechada (até 44 letras); escolha UMA "tela" e 2 a 4 "passos" em ordem, com o título dizendo o que a mão faz ou o que aparece (até 44); "fecho" e "pede" na porta da marca.`,
    regras: (c) => FORMATOS['passo-na-tela'].regras(c),
    texto: (c) => junta(`QUADRO 1: ${c.gancho}`, c.passos.map((p, i) => `QUADRO ${i + 2}: ${p.titulo}\n${verTela({ tela: c.tela, passo: p.passo })}`), `ÚLTIMO QUADRO: ${c.fecho}\n${c.pede}`),
    corrido: (c) => [c.gancho, ...c.passos.map((p) => p.titulo), c.fecho, c.pede].join('\n'),
    frases: (c) => [c.gancho, ...c.passos.map((p) => p.titulo)],
    montar: (c) => c,
  },
};

/** Clipes que são um filme inteiro sozinhos (já trazem as palavras e o final da marca). */
export const clipesDeMaquete = (ramos) => Object.entries(CLIPES).filter(([id, k]) => k.final && ramos.includes(k.ramo) && temClipe(id)).map(([id]) => id);

/** Formatos que dá para produzir hoje, com o material que está no acervo, para os ramos liberados. */
export const formatosProntos = (ramos) => Object.keys(FORMATOS).filter((id) => FORMATOS[id].estado !== 'pausado' && (FORMATOS[id].pronto?.(ramos) ?? true));

const temPassos = (t) => t.passos?.length > 2;
/** Formatos que só mostram o que já está pronto no acervo: as funções que cada um consegue mostrar neste ramo. `null` = serve qualquer função. */
export function funcoesQueMostra(formato, ramo, telas) {
  if (formato === 'maquete') return new Set(clipesDeMaquete([ramo]).flatMap((c) => CLIPES[c].funcoes));
  if (FORMATOS[formato].telas === 'com-passos') return new Set(telas.filter((t) => temPassos(t) && (ramo === 'comum' || t.ramo === ramo)).flatMap((t) => t.funcoes));
  return null;
}

/** Telas que o redator pode usar nesta peça, conforme o formato. */
export function telasDaPeca(formato, item, telas) {
  const f = FORMATOS[formato];
  if (!f.telas) return [];
  const doItem = telas.filter((t) => t.funcoes.some((x) => item.fatos.includes(x)));
  if (f.telas === 'com-passos') return doItem.filter(temPassos);
  if (f.telas === 'do-ramo') return telas;
  return doItem.length ? doItem : telas;
}

/** Passo que não existe vira o último; área que não existe some: detalhe que o código resolve sem gastar uma tentativa. */
export function acertarTelas(v) {
  if (Array.isArray(v)) return v.map(acertarTelas);
  if (!v || typeof v !== 'object') return v;
  const o = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null).map(([k, x]) => [k, acertarTelas(x)]));
  const t = TELAS[o.tela];
  if (!t) { if (typeof o.tela === 'string') { delete o.tela; delete o.passo; delete o.foco; } return o; }
  if (o.passo) { if (t.passos) o.passo = Math.min(o.passo, t.passos.length); else delete o.passo; }
  if (o.foco && !t.areas[o.foco]) delete o.foco;
  if (Array.isArray(o.passos)) o.passos = o.passos.map((p) => { const q = { ...p }; if (q.foco && !t.areas[q.foco]) delete q.foco; return q; });
  return o;
}

/** O que a peça usou do acervo (vai para a agenda e entra na conta da repetição). */
export function materialDe(c) {
  const usa = { telas: new Set(), objetos: new Set(), clipes: new Set() };
  const anda = (v) => { if (Array.isArray(v)) v.forEach(anda); else if (v && typeof v === 'object') { if (TELAS[v.tela]) usa.telas.add(v.tela); if (OBJETOS[v.objeto]) usa.objetos.add(v.objeto); if (CLIPES[v.clipe]) usa.clipes.add(v.clipe); Object.values(v).forEach(anda); } };
  anda(c);
  return Object.fromEntries(Object.entries(usa).map(([k, v]) => [k, [...v]]));
}
/** Funções que as telas e os clipes de uma peça mostram (o que ela afirma sem escrever). */
export const funcoesDoMaterial = ({ telas = [], clipes = [] }) => [...new Set([...telas.flatMap((t) => TELAS[t]?.funcoes ?? []), ...clipes.flatMap((k) => CLIPES[k]?.funcoes ?? [])])];
