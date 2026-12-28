// O acervo da marca: clipes 3D, telas reais do sistema, portas, fachadas e sons. Tudo já aprovado a olho; o agente só escolhe.
// Telas novas: estudio/telas/acervo.mjs. Clipes novos: estudio/3d/fila.sh. Créditos: estudio/CREDITOS.md.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PASTA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'acervo');
export const TELAS = JSON.parse(readFileSync(path.join(PASTA, 'telas', 'telas.json'), 'utf8'));
/** Onde há letra em cada captura (estudio/telas/letras.py mede): vinte colunas, cada uma com as faixas [de, até] em % da altura. A porta corta a tela fora delas. */
export const LETRAS = JSON.parse(readFileSync(path.join(PASTA, 'telas', 'letras.json'), 'utf8'));
/** Objetos 3D soltos, com sombra e sem fundo (estudio/3d/objetos.py): entram no balcão dos carrosséis. */
export const OBJETOS = JSON.parse(readFileSync(path.join(PASTA, 'objetos', 'objetos.json'), 'utf8'));

// `quadros` a 30 por segundo. `marcas`: o quadro em que cada coisa acontece (som e texto entram nele). `funcoes`: o que o clipe afirma.
// `palavra`: o que a tela do celular mostra (o texto por cima tem que combinar com ela); `palavras`: textos que já existem dentro da cena 3D; `gancho`: corpo máximo do título em cima de um clipe que já tem letreiro;
// `placa`: altura da placa da voz quando o meio do quadro é o celular (ela não pode tapar o toque); `final`: o clipe já termina na porta da Mazzi com o logotipo.
export const CLIPES = {
  'abertura-clinica': { ramo: 'clinica', quadros: 90, funcoes: [], mostra: 'a porta da clínica sobe e a luz da manhã entra na recepção' },
  'abertura-restaurante': { ramo: 'restaurante', quadros: 90, funcoes: [], mostra: 'a porta do restaurante sobe e a luz entra no salão, com a balança no balcão' },
  'abertura-spa': { ramo: 'spa', quadros: 90, funcoes: [], mostra: 'a porta do spa sobe, com toalhas, pedras e velas' },
  'abertura-barbearia': { ramo: 'barbearia', quadros: 90, funcoes: [], mostra: 'a porta da barbearia sobe, com o poste listrado e as ferramentas no balcão' },
  'celular-clinica': { ramo: 'clinica', quadros: 60, palavra: 'Agenda.', funcoes: ['clin.agenda'], mostra: 'celular no balcão da clínica com o dia da agenda na tela' },
  'celular-restaurante': { ramo: 'restaurante', quadros: 60, palavra: 'Pedidos.', funcoes: ['rest.delivery.teclado'], mostra: 'celular no balcão do restaurante com os pedidos do dia' },
  'celular-spa': { ramo: 'spa', quadros: 60, palavra: 'Turmas.', funcoes: ['spa.oficinas'], mostra: 'celular na bancada do spa com a oficina e quem já pagou' },
  'celular-barbearia': { ramo: 'barbearia', quadros: 60, palavra: 'Equipe.', funcoes: ['barb.agenda'], mostra: 'celular na bancada da barbearia com a agenda do dia' },
  fechamento: { ramo: 'comum', quadros: 150, funcoes: [], marcas: { bate: 44, luz: 62 }, mostra: 'a porta azul da Mazzi desce, bate, e o letreiro acende' },
  'torre-restaurante': { ramo: 'restaurante', quadros: 540, palavras: ['Pesou.', 'Imprimiu.', 'Cobrou.', 'Fechou.'], final: true, funcoes: ['rest.balanca', 'rest.caixa', 'rest.relatorios'], marcas: { prato: 38, imprime: 126, solta: 170, chega: 205, tela: 205, bip: 216, toque1: 247, toque2: 288, barras: 337, porta: 439, fecha: 471 }, mostra: 'o caminho de um prato numa maquete: balança, nota, caixa, relatório e a porta fechando' },
  'noite-agenda': { ramo: 'barbearia', quadros: 390, gancho: 104, placa: 1350, funcoes: ['barb.agendamento-online'], marcas: { tela: 40, toque1: 84, toque2: 127, toque3: 176, digita: 195, toque4: 241, visto: 260 }, mostra: 'barbearia fechada à noite; o celular sobe na frente da porta e o cliente marca sozinho' },
};
export const temClipe = (id) => existsSync(path.join(PASTA, 'clipes', `${id}.mp4`));

/** As imagens de uma tela: uma só, ou uma por passo do fluxo. */
export const imagensDaTela = (id) => (TELAS[id].passos ? TELAS[id].passos.map((_, i) => `${id}-${i + 1}`) : [id]);

/** Telas que uma peça pode mostrar: do ramo dela e só com função que está no ar na base do produto. */
export function telasPara(ramo, produto) {
  const noAr = new Set(produto.funcoes.filter((f) => f.status === 'no_ar').map((f) => f.id));
  return Object.entries(TELAS).filter(([, t]) => (ramo === 'comum' ? produto.ramos.includes(t.ramo) : t.ramo === ramo) && t.funcoes.every((f) => noAr.has(f))).map(([id, t]) => ({ id, ...t }));
}

/** Objetos que combinam com o ramo (os "comuns" servem a todos). A peça "comum" usa os dos ramos liberados (`ramos`), nunca os de um que o perfil ainda não divulga. */
export const objetosPara = (ramo, ramos = []) => {
  const serve = new Set(['comum', ...(ramo === 'comum' ? ramos : [ramo])]);
  return Object.entries(OBJETOS).filter(([, o]) => o.ramos.some((r) => serve.has(r))).map(([id, o]) => ({ id, ...o }));
};

// Modelos 3D de terceiros com licença CC BY 4.0: ela pede o nome do autor em cada peça que os mostra. O resto é feito em casa
// ou CC0. Endereço de cada modelo em estudio/CREDITOS.md.
const AUTORES = { arroz: 'Fridqeir', fritas: 'Devden', brigadeiro: 'MagicGo', serum: 'Ideekay_012', pote: 'kasihduamonika', frasco: 'kaco6446', toalha: 'mbautistaa860', pedra: 'artel_3D', velas: 'emarshall', almofada: 'juyo' };
const NA_CENA = { clinica: ['serum', 'pote', 'frasco'], restaurante: ['arroz'], spa: ['toalha', 'pedra', 'velas'] };
const MODELOS = {
  clipes: { ...Object.fromEntries(Object.entries(NA_CENA).flatMap(([r, m]) => [[`abertura-${r}`, m], [`celular-${r}`, m]])), 'torre-restaurante': ['arroz', 'velas', 'pote', 'pedra', 'serum', 'toalha'] },
  objetos: { balanca: ['arroz'], prato: ['arroz'], frascos: ['serum', 'frasco'], toalha: ['toalha'], velas: ['velas'], pedras: ['pedra'] },
  fachadas: { clinica: ['serum', 'toalha'], restaurante: ['arroz', 'fritas', 'brigadeiro'], spa: ['toalha', 'velas', 'almofada', 'pedra'], barbearia: ['toalha'] },
};
/** "Modelos 3D: Fulano e Beltrano (Sketchfab, CC BY 4.0)", ou '' quando não há nada de terceiros. */
export function creditos(usa) {
  const nomes = [...new Set(Object.entries(MODELOS).flatMap(([tipo, mapa]) => (usa[tipo] ?? []).flatMap((id) => mapa[id] ?? [])))].map((m) => AUTORES[m]);
  return nomes.length ? `Modelos 3D: ${nomes.join(', ').replace(/, ([^,]+)$/, ' e $1')} (Sketchfab, CC BY 4.0)` : '';
}

/** A área existe na tela e aparece nesse passo? (A janela que abre por cima tapa o resto, e só existe enquanto está aberta.) */
export const temArea = (t, area, passo = 1) => Boolean(t.areas[area]) && (t.so?.[area]?.includes(passo) ?? true);

/** A lista de telas como o redator lê: id, o que mostra, passos e áreas. */
/** Vai junto do cardápio: a foto foi tirada num dia, e a peça sai em outro. */
export const HORA_DA_TELA = 'A data, a hora e os itens que aparecem na tela são fixos: o texto não precisa citar, mas não pode dizer outros (a agenda de 28 de dezembro não serve para a véspera de Natal, nem para "a primeira segunda do ano"; se quem está acabando na tela é o feijão, não é o refrigerante).';
export const cardapioDeTelas = (telas) => telas.map((t) => `- ${t.id} (${t.tipo === 'pc' ? 'computador' : 'celular'}; funções ${t.funcoes.join(', ')}): ${t.mostra}.${t.passos ? ` Passos: ${t.passos.map((p, i) => `${i + 1} ${p.mostra}`).join('; ')}.` : ''}${Object.keys(t.areas).length ? ` Áreas para o foco: ${Object.keys(t.areas).map((a) => (t.so?.[a] ? `${a} (passo ${t.so[a].join(', ')})` : a)).join(', ')}.` : ''}`).join('\n');
