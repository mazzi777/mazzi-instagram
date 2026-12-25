// Conta que aparece numa peça é conferida pelo código, não pelo modelo: o redator manda a fórmula junto e o total tem que bater.

/** Avalia "420/1000*69,90": números, + - × ÷ e parênteses, nada mais. */
export function calcular(formula) {
  const s = formula.replace(/\s+/g, '').replace(/×|x/gi, '*').replace(/÷/g, '/').replace(/,/g, '.');
  if (/\d\.\d{3}(?!\d)(?=[^.]|$)/.test(formula)) throw new Error('escreva o milhar sem ponto (1000, não 1.000)');
  let i = 0;
  const expr = () => { let v = termo(); while (s[i] === '+' || s[i] === '-') v = s[i++] === '+' ? v + termo() : v - termo(); return v; };
  const termo = () => { let v = fator(); while (s[i] === '*' || s[i] === '/') v = s[i++] === '*' ? v * fator() : v / fator(); return v; };
  const fator = () => {
    if (s[i] === '(') { i++; const v = expr(); if (s[i++] !== ')') throw new Error('parêntese sem fechar'); return v; }
    const m = /^\d+(?:\.\d+)?/.exec(s.slice(i));
    if (!m) throw new Error(`não entendi "${s.slice(i, i + 8) || 'o fim'}"`);
    i += m[0].length;
    return Number(m[0]);
  };
  const v = expr();
  if (i < s.length) throw new Error(`não entendi "${s.slice(i, i + 8)}"`);
  if (!Number.isFinite(v)) throw new Error('divisão por zero');
  return v;
}

/** Todos os números de um texto: "30 pratos a R$ 1.258,20" → [{ valor: 30, casas: 0 }, { valor: 1258.2, casas: 2 }]. */
const valoresDe = (texto = '') => (texto.match(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g) ?? []).map((n) => ({ valor: Number(n.replace(/\./g, '').replace(',', '.')), casas: (n.split(',')[1] ?? '').length }));
/** "R$ 1.258,20" → { valor: 1258.2, casas: 2 }; sem número → null. */
export const valorDe = (texto) => valoresDe(texto)[0] ?? null;

const CONVERSOES = new Set([1000, 100, 60]); // grama para quilo, porcento, minuto para hora
const numerosDa = (formula) => (formula.replace(/,/g, '.').match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

/** O total bate com a fórmula, e o leitor vê na página todos os números que entraram nela. Devolve os motivos. */
export function conferirConta({ linhas = [], total, formula }) {
  let certo;
  try { certo = calcular(formula ?? ''); } catch (e) { return [`conta "${formula ?? ''}": ${e.message}`]; }
  const dito = valorDe(total);
  if (!dito) return [`conta: o total "${total}" não tem número`];
  const m = [];
  if (Math.abs(certo - dito.valor) > 0.5 * 10 ** -dito.casas + 1e-9) m.push(`conta errada: ${formula} dá ${certo.toFixed(2).replace('.', ',')}, e a página diz "${total}"`);
  const naPagina = linhas.map((l) => valorDe(l)?.valor).filter((v) => v != null);
  const usados = numerosDa(formula);
  const escondidos = usados.filter((n) => !CONVERSOES.has(n) && !naPagina.includes(n));
  if (linhas.length && escondidos.length) m.push(`conta: ${escondidos.join(' e ')} entra na fórmula mas não aparece nas linhas da página`);
  else if (linhas.length && !usados.some((n) => naPagina.includes(n))) m.push('conta: nenhuma linha da página traz um número da fórmula');
  const sobrando = naPagina.filter((n) => !usados.includes(n));
  if (sobrando.length) m.push(`conta: a linha com ${sobrando.join(' e ')} não entra na fórmula`);
  return m;
}

/** O número gigante de uma página sai de uma conta que o leitor refaz: tem operação, e cada parcela está no texto da página. Sem isso é estatística sem fonte. */
export function conferirNumero({ numero, texto, formula }) {
  const m = conferirConta({ total: numero, formula });
  if (m.length) return m;
  if (!/[-+*/×÷x]/i.test(formula)) return [`o número "${numero}" não sai de conta nenhuma (a fórmula só repete ele): mostre a conta ou use um fato com fonte`];
  const ditos = valoresDe(texto).map((v) => v.valor);
  const parcelas = numerosDa(formula);
  const escondidos = parcelas.filter((n) => !CONVERSOES.has(n) && !ditos.includes(n));
  if (escondidos.length) return [`número: ${escondidos.join(' e ')} entra na fórmula mas não está no texto da página: quem lê precisa ver de onde "${numero}" saiu`];
  // 60/100*100 só tem número de conversão: é o "60%" de uma pesquisa que não existe, disfarçado de conta.
  return parcelas.some((n) => ditos.includes(n)) ? [] : [`o número "${numero}" não sai de nada que está na página: escreva as parcelas no texto, ou use um fato com fonte`];
}
