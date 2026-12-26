// De onde vem a pauta: o calendário do dono, as funções que acabaram de chegar, o que o perfil ainda não mostrou e o que está
// descansando. Tudo sai do repositório; o agente não pesquisa na internet sozinho (texto de fora poderia mandar nele).
import { dataMais } from '../../publicar/validar.mjs';
import { ARGUMENTOS, PILARES } from './pilares.mjs';
import { FATOS_DO_OFICIO, FORMATOS, clipesDeMaquete, formatosProntos } from './formatos.mjs';
import { DESCANSO_DA_REGRA, doFeed } from './assinatura.mjs';

const FIXAS = [
  ['01-02', 'comum', 'primeiros dias úteis do ano: arrumar a casa, conferir estoque e validade, combinar os cargos da equipe'],
  ['03-15', 'comum', 'Dia do Consumidor: o que a lei pede de quem pesa, cobra e faz orçamento'],
  ['05-01', 'comum', 'Dia do Trabalho: a equipe, os cargos, a comissão'],
  ['06-12', 'restaurante', 'Dia dos Namorados: casa cheia, pedido por telefone, caixa andando'],
  ['08-11', 'restaurante', 'Dia do Garçom'],
  ['09-15', 'comum', 'Dia do Cliente: quem volta, quem faz tempo que não vem'],
  ['10-05', 'comum', 'Dia da Micro e Pequena Empresa'],
  ['12-24', 'comum', 'véspera de Natal: fechar mais cedo'],
  ['12-31', 'comum', 'último dia do ano: o fechamento do ano'],
];
const domingo = (ano, mes, n) => { const d = new Date(Date.UTC(ano, mes - 1, 1)); return `${ano}-${String(mes).padStart(2, '0')}-${String(1 + ((7 - d.getUTCDay()) % 7) + 7 * (n - 1)).padStart(2, '0')}`; };
/** Páscoa (Meeus/Butcher). */
function pascoa(a) {
  const c = Math.floor(a / 100), g = a % 19, e = a % 100;
  const h = (19 * g + c - Math.floor(c / 4) - Math.floor((c - Math.floor((c + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (c % 4) + 2 * Math.floor(e / 4) - h - (e % 4)) % 7;
  const m = Math.floor((g + 11 * h + 22 * l) / 451);
  const x = h + l - 7 * m + 114;
  return `${a}-${String(Math.floor(x / 31)).padStart(2, '0')}-${String((x % 31) + 1).padStart(2, '0')}`;
}
const moveis = (a) => [
  [dataMais(pascoa(a), -47), 'comum', 'Carnaval: abrir ou fechar, escala da equipe'],
  [dataMais(pascoa(a), -2), 'restaurante', 'Sexta-feira Santa: peixe e casa cheia'],
  [domingo(a, 5, 2), 'comum', 'Dia das Mães: agenda disputada na clínica, salão cheio no almoço'],
  [domingo(a, 8, 2), 'restaurante', 'Dia dos Pais: almoço cheio'],
];

/** Datas do ofício do dono entre `desde` e `ate`, mais a virada de mês (a hora de fechar o mês que passou). */
export function datas(desde, ate) {
  const anos = [...new Set([desde.slice(0, 4), ate.slice(0, 4)])].map(Number);
  const todas = anos.flatMap((a) => [...FIXAS.map(([d, r, t]) => [`${a}-${d}`, r, t]), ...moveis(a), ...Array.from({ length: 12 }, (_, m) => [`${a}-${String(m + 1).padStart(2, '0')}-01`, 'comum', 'virou o mês: fechar o mês que passou, comissões, vendas menos compras'])]);
  return todas.filter(([d]) => d >= desde && d <= ate).sort((x, y) => x[0].localeCompare(y[0])).map(([dia, ramo, ideia]) => ({ dia, ramo, ideia }));
}

const livreEm = (pecas, cond, dias) => { const u = pecas.find(cond); return u && dias ? dataMais(u.dia, dias) : ''; };

/** Formatos que cabem na semana: com material pronto e sem estar em descanso até o domingo dela. */
export function formatosDaSemana({ ramos, pecas, semana }) {
  const fim = dataMais(semana, 6);
  const feed = doFeed(pecas).filter((p) => p.dia < semana);
  return formatosProntos(ramos).filter((id) => {
    const f = FORMATOS[id];
    if (livreEm(feed, (p) => p.formato === id, f.descanso) > fim) return false;
    return !f.descansoDoClipe || clipesDeMaquete(ramos).some((c) => livreEm(feed, (p) => p.material.includes(c), f.descansoDoClipe) <= fim);
  });
}

/** O que está descansando na semana, com a data em que volta a poder: pilares e ideias no feed, regras do ofício em tudo. */
export function descansando({ pecas, semana }) {
  const antes = pecas.filter((p) => p.dia < semana);
  const ate = (lista, cond, dias) => { const d = livreEm(lista, cond, dias); return d > semana ? d : ''; };
  return [
    ...Object.entries(PILARES).map(([k, v]) => ['pilar', k, ate(doFeed(antes), (p) => p.pilar === k, v.descanso)]),
    ...Object.entries(ARGUMENTOS).map(([k, v]) => ['ideia', k, ate(doFeed(antes), (p) => p.argumento === k, v.descanso)]),
    ...FATOS_DO_OFICIO.map(({ id }) => ['regra', id, ate(antes, (p) => p.pilar === 'oficio' && p.fatos.includes(id), DESCANSO_DA_REGRA)]),
  ].filter(([, , d]) => d).map(([tipo, nome, livre]) => ({ tipo, nome, livre }));
}

/** Telas do acervo que o perfil ainda não mostrou (ou mostrou há mais tempo), primeiro as nunca vistas. */
export function telasEsquecidas(telas, pecas) {
  const ultima = (id) => pecas.find((p) => p.material.includes(id))?.dia ?? '';
  return telas.map((t) => ({ id: t.id, ultima: ultima(t.id) })).sort((a, b) => a.ultima.localeCompare(b.ultima));
}
