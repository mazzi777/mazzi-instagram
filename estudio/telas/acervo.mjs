// Fotografa as telas que o Instagram pode mostrar (sistema LOCAL, contas fictícias) e anota onde fica cada parte delas,
// para a câmera dos vídeos e o recorte dos carrosséis saberem aonde ir. Sai em agente/estudio/acervo/telas.
//   SESSOES=…/sessoes.json node estudio/telas/acervo.mjs [saida] [filtro,filtro]
// O fluxo "barbearia-marcar" (o cliente marcando sozinho) vem de capturar.mjs, que o 3D também usa.
// `olha`: a área que cada passo mostra quando o conteúdo não pede outra. Fotografe com a base recém-povoada: um lembrete já
// enviado numa rodada anterior faria o passo 1 nascer "Enviado".
// Clínica: os serviços aparecem com nome neutro (a regra da marca proíbe procedimento e resultado nos posts).
// As telas de um dia da clínica (hoje, agenda, retornos) precisam ser do mesmo dia, com as mesmas pessoas: uma peça mostra duas delas.
// Foram feitas com HOJE=2026-12-28 e a API ligada com o relógio nessa segunda-feira (a tela Hoje segue a data do servidor). Nunca com data
// futura: a peça sairia antes do dia da foto, e a conta dos dias de atraso não fecharia para quem assiste.
// respiros.json: as faixas em branco de cada foto, para a porta de aço cortar a tela entre duas linhas, nunca no meio de uma palavra.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const [, , saida = 'agente/estudio/acervo/telas', filtro = ''] = process.argv;
const BASE = process.env.SISTEMA_URL ?? 'http://localhost:5173';
if (!['localhost', '127.0.0.1'].includes(new URL(BASE).hostname)) throw new Error('Só roda contra o sistema local.');
const S = JSON.parse(readFileSync(process.env.SESSOES, 'utf8'));
const HOJE = '2026-12-23', AMANHECE = process.env.HOJE ?? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()), SEMANA = '2027-01-12', DIA = '2026-12-29';
const MANHA = `${AMANHECE}T08:12`, ALMOCO = `${HOJE}T12:40`;
const AMANHA = new Date(Date.parse(`${AMANHECE}T12:00:00Z`) + 864e5); // o lembrete sai com a data de verdade; na foto, uma terça comum (e não um feriado)
const diaDe = (d) => `${new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' }).format(d)}, ${new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(d)}`;
const NEUTROS = [[diaDe(AMANHA), 'terça-feira, 12/01'], [encodeURIComponent(diaDe(AMANHA)), encodeURIComponent('terça-feira, 12/01')], ['Toxina botulínica 100U', 'Sérum hidratante'], ['Toxina botulínica', 'Avaliação'], ['Preenchimento labial', 'Hidratação facial'], ['Bioestimulador', 'Drenagem'], ['Lentes de resina', 'Consulta de retorno'], ['Anamnese: estética, HOF e odontologia', 'Anamnese da clínica'], ['bioestimulador de colágeno', 'atendimento'], [/http:\/\/localhost:\d+/g, 'https://mazzisystems.onrender.com'], [/http%3A%2F%2Flocalhost%3A\d+/g, 'https%3A%2F%2Fmazzisystems.onrender.com'], ['HOF', 'estética']];
// O servidor carimba com o relógio de verdade; a foto se passa noutra hora. O que foi criado depois da hora da cena entra, na mesma
// ordem, nos 20 minutos antes dela: a nota do almoço não pode dizer 01:49.
const naHoraDaCena = (corpo, cena, agora = Date.now()) => corpo.replace(/"(createdAt|paidAt|signedAt)":"([^"]+)"/g, (tudo, campo, ts) => {
  const t = Date.parse(ts), idade = agora - t;
  return t > cena && idade > -60e3 ? `"${campo}":"${new Date(cena - 1200e3 * (1 - Math.exp(-Math.max(0, idade) / 3600e3))).toISOString()}"` : tudo;
});
const CSS = '.trial-banner, .toast, .toaster { display: none !important; } * { caret-color: transparent !important; scrollbar-width: none !important; } ::-webkit-scrollbar { display: none !important; }';
const TAM = { cel: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, pc: { viewport: { width: 1180, height: 760 }, deviceScaleFactor: 2.4 } };

const vai = async (p, rota, espera = 900) => { await p.goto(rota, { waitUntil: 'domcontentloaded' }); await p.waitForLoadState('networkidle', { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(espera); };
const ate = async (p, titulo, folga = 24) => {
  await p.evaluate(([t, f]) => {
    const h = [...document.querySelectorAll('main h2, main h3')].find((x) => x.textContent.includes(t)), topo = innerWidth < 900 ? 56 : 0;
    const rola = [...document.querySelectorAll('main, .main, .sheet, .folha')].find((x) => x.scrollHeight > x.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(x).overflowY));
    (rola ?? window).scrollBy({ top: h.getBoundingClientRect().top - topo - f, behavior: 'instant' });
  }, [titulo, folga]);
  await p.waitForTimeout(300);
};
const comNota = async (p) => { await vai(p, '/caixa'); const c = p.getByPlaceholder('Código').first(); await c.fill('2'); await c.press('Enter'); await p.waitForTimeout(900); await p.getByRole('button', { name: /Refrigerante lata/ }).first().click(); await p.waitForTimeout(500); await p.evaluate(() => scrollTo(0, 0)); };
const pedido = async (p) => {
  await vai(p, '/delivery');
  await p.getByLabel('Telefone').fill('(11) 90000-4402'); await p.getByLabel('Nome', { exact: true }).fill('Camila Rocha');
  await p.getByLabel('Endereço').fill('Rua Goiás, 88, Jardim América'); await p.getByLabel('Apto / ref.').fill('Apto 32');
  for (const c of ['1', '1', '4']) { const i = p.getByLabel('Código', { exact: true }); await i.fill(c); await i.press('Enter'); await p.waitForTimeout(250); const q = p.getByLabel(/Quantidade/).first(); if (await q.isVisible().catch(() => false)) await q.press('Enter'); await p.waitForTimeout(200); }
  await p.waitForTimeout(400); await p.evaluate(() => scrollTo(0, 0));
};
// Balança no cabo: uma porta serial de mentira responde como uma Toledo (STX, peso em gramas, ETX). O resto é o sistema de verdade.
const ligaBalanca = async (p) => {
  await p.addInitScript(() => {
    window.__peso = 0;
    const porta = { close: async () => {}, getInfo: () => ({}), open: async () => {
      let manda;
      porta.readable = new ReadableStream({ start: (c) => { manda = c; } });
      porta.writable = new WritableStream({ write: () => { try { manda.enqueue(new TextEncoder().encode(`\x02${String(window.__peso).padStart(5, '0')}\x03`)); } catch { /* porta fechada */ } } });
    } };
    Object.defineProperty(navigator, 'serial', { value: { getPorts: async () => ((window.__vez = (window.__vez ?? 0) + 1) > 1 ? [porta] : []), requestPort: async () => porta }, configurable: true }); // o React em desenvolvimento pergunta duas vezes; só a segunda conecta
  });
  await vai(p, '/balanca'); const c = p.getByText('Balança no cabo', { exact: true }); if (await c.isVisible()) await c.click(); await p.waitForTimeout(900);
};
const poe = async (p, gramas, espera = 2600) => { await p.evaluate((g) => { window.__peso = g; }, gramas); await p.waitForTimeout(espera); };
const pesar = async (p) => { await ligaBalanca(p); await poe(p, 1006); };

/** Manda o primeiro lembrete de amanhã: a lista, a mensagem pronta e a lista com ele marcado. */
const lembra = async (p, { foto, toca }) => {
  await vai(p, '/hoje'); await ate(p, 'Lembretes de amanhã', 10); await foto();
  await toca(p.getByRole('button', { name: /^Enviar/ }).first()); await p.waitForTimeout(900); await foto();
  await toca(p.getByText('Abrir no WhatsApp')); await p.waitForTimeout(500); const x = p.getByRole('dialog').getByRole('button', { name: 'Fechar' }); if (await x.isVisible().catch(() => false)) await x.click(); await p.waitForTimeout(700); await foto();
};

/** Abre o termo de um link novo, no celular da paciente. */
const abreTermo = async (p, s) => {
  const r = await p.request.post(`${BASE}/api/v1/patients/${s.cliente}/form-requests`, { headers: { origin: BASE, 'x-requested-with': 'fetch' }, data: { templateId: s.termo, procedureId: s.servico, professionalId: s.pessoa } });
  await vai(p, new URL((await r.json()).url).pathname);
  await p.getByLabel('Seu nome completo').fill('Luiza Andrade');
};
/** Assina com o dedo. `foto` recebe o meio do traço. */
const assina = async (p, foto) => {
  const c = p.locator('canvas.signature-pad'); await c.scrollIntoViewIfNeeded();
  if (foto) { await p.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, document.body.scrollHeight); }); await p.waitForTimeout(300); await foto(); }
  const b = await c.boundingBox(), l = b.width * 0.8, em = ([x, y]) => [b.x + b.width * 0.1 + x * l, b.y + b.height * 0.5 + y * l];
  let n = 0;
  for (const risco of ASSINATURA) {
    const pontos = curva(risco);
    await p.mouse.move(...em(pontos[0])); await p.mouse.down();
    for (const pt of pontos) { await p.mouse.move(...em(pt)); n++; if (foto && [70, 150, 215].includes(n)) await foto(); }
    await p.mouse.up();
  }
  if (foto) await foto();
};
// "Luiza" em letra corrida, com o risco embaixo e o pingo do i. Cada risco é uma sequência de pontos por onde o dedo passa.
const ASSINATURA = [
  [[0.10, -0.13], [0.155, -0.20], [0.185, -0.15], [0.135, -0.02], [0.075, 0.085], [0.045, 0.075], [0.075, 0.035], [0.15, 0.075], [0.21, 0.055], [0.245, -0.035], [0.238, 0.045], [0.268, 0.062], [0.315, -0.035], [0.302, 0.05], [0.335, 0.055], [0.385, -0.035], [0.372, 0.05], [0.405, 0.055], [0.452, -0.028], [0.505, -0.032], [0.448, 0.055], [0.497, 0.052], [0.478, 0.135], [0.435, 0.15], [0.47, 0.065], [0.56, 0.005], [0.602, -0.033], [0.555, -0.012], [0.553, 0.05], [0.60, 0.02], [0.618, -0.03], [0.612, 0.05], [0.665, 0.045], [0.76, -0.02], [0.93, -0.045]],
  [[0.20, 0.175], [0.42, 0.145], [0.70, 0.12], [0.86, 0.13]],
  [[0.392, -0.10], [0.397, -0.106]],
];
/** Passa uma curva suave (Catmull-Rom) pelos pontos. */
const curva = (p) => p.slice(1).flatMap((b, i) => { const a = p[i], z = p[i - 1] ?? a, d = p[i + 2] ?? b; return Array.from({ length: 7 }, (_, k) => { const t = k / 7; return [0, 1].map((e) => 0.5 * (2 * a[e] + (b[e] - z[e]) * t + (2 * z[e] - 5 * a[e] + 4 * b[e] - d[e]) * t * t + (3 * a[e] - z[e] - 3 * b[e] + d[e]) * t ** 3)); }); }).concat([p.at(-1)]);

/** Fala com o sistema pela sessão da página: para deixar pronto o que a cena precisa. */
const pede = async (p, metodo, rota, data) => { const r = await p.request.fetch(`${BASE}/api/v1${rota}`, { method: metodo, headers: { origin: BASE, 'x-requested-with': 'fetch' }, data }); if (!r.ok()) throw new Error(`${metodo} ${rota} ${r.status()} ${await r.text()}`); return r.json().catch(() => null); };
const horariosDe = async (p, dia) => (await pede(p, 'GET', `/appointments?from=${dia}T00:00:00-03:00&to=${dia}T23:59:00-03:00`)).items.filter((a) => a.status !== 'canceled');
/** O pacote do serviço que o cliente vai fazer no dia da foto, com `usadas` sessões já feitas antes. */
const comPacote = async (p, cliente, { total, usadas }, dia) => {
  const a = (await horariosDe(p, dia)).find((x) => x.patientName === cliente && x.status !== 'completed');
  const abertos = async () => (await pede(p, 'GET', `/patients/${a.patientId}/packages`)).items.filter((k) => k.status === 'active' && k.procedureId === a.procedureId);
  if (!(await abertos()).length) await pede(p, 'POST', '/packages', { patientId: a.patientId, procedureId: a.procedureId, totalSessions: total, priceCents: a.procedurePriceCents * (total - 1), payment: { amountCents: a.procedurePriceCents * (total - 1), method: 'pix' } });
  const [k] = await abertos();
  for (let n = k.used; n < usadas; n++) {
    const feito = await pede(p, 'POST', '/appointments', { professionalId: a.professionalId, patientId: a.patientId, procedureId: a.procedureId, startsAt: `2026-12-${String(8 + n).padStart(2, '0')}T15:00:00-03:00` });
    await pede(p, 'POST', `/appointments/${feito.id}/status`, { status: 'completed', packageId: k.id });
  }
  return a;
};
/** Produtos à venda na barbearia: a base de exemplo nasce sem nenhum e com o estoque desligado. */
const comProdutos = async (p) => {
  await pede(p, 'PATCH', '/clinic', { stockEnabled: true });
  const tem = await pede(p, 'GET', '/stock-items');
  for (const [name, salePriceCents, qty] of [['Pomada modeladora', 4500, 14], ['Óleo para barba', 3800, 9], ['Shampoo para barba', 3500, 11], ['Refrigerante lata', 600, 24]]) {
    if (tem.some((i) => i.name === name)) continue;
    const { id } = await pede(p, 'POST', '/stock-items', { name, unit: 'un', minQty: 4, salePriceCents });
    await pede(p, 'POST', '/stock/outputs', { stockItemId: id, kind: 'adjustment', qty });
  }
};
/** Horários para o dia seguinte (o de verdade: os lembretes são de amanhã), se ainda não houver. */
const encheAmanha = async (p, nomes) => {
  const dia = AMANHA.toISOString().slice(0, 10);
  if ((await horariosDe(p, dia)).length >= 5) return;
  const modelo = await horariosDe(p, SEMANA), clientes = (await pede(p, 'GET', '/patients')).items;
  for (const [i, hora] of ['09:00', '10:00', '11:30', '14:00', '15:30'].entries()) await pede(p, 'POST', '/appointments', { professionalId: modelo[i].professionalId, patientId: clientes.find((c) => c.fullName === nomes[i]).id, procedureId: modelo[i].procedureId, startsAt: `${dia}T${hora}:00-03:00`, ...(modelo[i].roomId ? { roomId: modelo[i].roomId } : {}) });
};

// áreas em % da tela: [esquerda, alto, largura, altura], com a borda num vão, sem cortar letra (um teste mede). `so`: em que passos a área aparece, quando não é em todos
const T = {
  'clinica-hoje': { ramo: 'clinicas', tam: 'cel', em: MANHA, faz: (p) => vai(p, '/hoje'), funcoes: ['clin.agenda', 'clin.agenda-dia-celular'], mostra: 'tela Hoje no celular às 08:12 de segunda, 28 de dezembro: a linha do dia por profissional, as próximas vagas e os atendimentos com confirmado ou não',
    areas: { dia: [3, 20, 94, 17], vagas: [3, 36.5, 97, 13], lista: [3, 57, 94, 28.2] } },
  'clinica-agenda': { ramo: 'clinicas', tam: 'cel', em: `${AMANHECE}T11:12`, faz: (p) => vai(p, `/agenda?data=${AMANHECE}`), funcoes: ['clin.agenda', 'clin.agenda-dia-celular'], mostra: 'agenda de segunda, 28 de dezembro, no celular, com o horário de cada paciente e a linha da hora de agora parada em 11:12', areas: { topo: [3, 8, 97, 22], grade: [3, 35, 97, 55] } },
  'clinica-agenda-pc': { ramo: 'clinicas', tam: 'pc', em: `${AMANHECE}T11:12`, faz: (p) => vai(p, `/agenda?data=${AMANHECE}&visao=dia`), funcoes: ['clin.agenda'], mostra: 'agenda de segunda, 28 de dezembro, no computador, uma coluna por profissional, com a linha da hora de agora parada em 11:12', areas: { colunas: [23.5, 26, 50, 60], manha: [23.5, 26, 50, 51] } },
  // na base de exemplo todo mundo tem horário na semana da foto: a marca fica só em quem está na agenda desse dia
  'clinica-retornos': { ramo: 'clinicas', tam: 'cel', em: MANHA, ajusta: (corpo) => corpo.includes('"hasFutureAppointment"') ? JSON.stringify({ items: JSON.parse(corpo).items.map((x) => ({ ...x, hasFutureAppointment: ['Camila Rocha', 'Larissa Martins', 'Patrícia Mendes'].includes(x.patient.name) })) }) : corpo,
    faz: (p) => vai(p, '/retornos'), funcoes: ['clin.retornos'], mostra: 'lista de retornos atrasados, com datas de dezembro de 2026: os dias de atraso, o botão do WhatsApp e a marca "Já tem horário" só em quem já marcou', areas: { titulo: [3, 8, 94, 18], primeira: [3, 34.5, 94, 10.4], marcada: [3, 68.4, 94, 14.1], lista: [3, 34.5, 94, 48] } },
  'clinica-termo': { ramo: 'clinicas', tam: 'cel', em: MANHA, funcoes: ['clin.anamnese-termo'], mostra: 'o termo de 24 de dezembro de 2026 aberto no celular da paciente, com a assinatura feita com o dedo e o aceite', areas: { assinatura: [4, 41.5, 92, 29], aceite: [4, 72, 92, 17] },
    faz: async (p, s) => {
      await abreTermo(p, s);
      await assina(p);
      await p.getByLabel(/Li o termo acima/).check();
      await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(300);
    } },
  // fotografe depois de "clinica-assinar": a ficha mostra o termo que a paciente acabou de assinar, sem os links que as outras fotos deixaram abertos
  'clinica-ficha-pc': { ramo: 'clinicas', tam: 'pc', em: MANHA, ajusta: (corpo) => {
    if (!corpo.includes('"pendingLinks"')) return corpo.replaceAll('Toxina botulínica', 'Protocolo facial');
    const j = JSON.parse(corpo);
    return JSON.stringify({ ...j, pendingLinks: [], items: j.items.filter((x, i, xs) => xs.findIndex((y) => y.title === x.title) === i) });
  }, faz: async (p, s) => { await vai(p, `/pacientes/${s.cliente}`); await ate(p, 'Anamnese e termos'); }, funcoes: ['clin.fichas', 'clin.anamnese-termo', 'clin.orcamento', 'clin.pacotes'], mostra: 'a ficha da paciente com anamnese assinada, orçamento aprovado, pacote de sessões e a linha do tempo de dezembro de 2026 e janeiro de 2027',
    areas: { anamnese: [23.5, 2, 40, 22], orcamento: [58, 29.5, 39, 16], pacote: [23.5, 47, 40, 19], historico: [23.5, 71, 44, 23.4] } },
  'clinica-lotes': { ramo: 'clinicas', tam: 'cel', em: MANHA, faz: (p) => vai(p, '/estoque'), funcoes: ['clin.estoque-lote'], mostra: 'estoque da clínica com o aviso do lote que vence em até 30 dias (sérum de vitamina C, 14/01/2027) e o item acabando (máscara calmante)', areas: { alerta: [3, 31.5, 94, 12], lista: [3, 44, 94, 48] } },
  // os pagamentos da base são de procedimento caro: a um décimo, o mês fica do tamanho de uma clínica pequena
  'clinica-comissoes': { ramo: 'clinicas', tam: 'cel', em: `${HOJE}T19:05`, ajusta: (corpo) => corpo.replace(/"(\w*Cents)":(\d+)/g, (_, k, v) => `"${k}":${Math.round(v / 10)}`), faz: (p) => vai(p, '/faturamento/comissoes'), funcoes: ['clin.comissoes'], mostra: 'comissão de cada profissional calculada no mês (dezembro de 2026)', areas: { numeros: [3, 34, 94, 9], pessoas: [3, 46, 94, 30] } },
  'clinica-lembretes': { ramo: 'clinicas', tam: 'cel', em: `${AMANHECE}T16:05`, faz: async (p) => { await vai(p, '/hoje'); await ate(p, 'Lembretes de amanhã', 10); }, funcoes: ['clin.lembrete-1-clique'], mostra: 'a lista de amanhã com o lembrete de WhatsApp pronto para mandar com um toque', areas: { titulo: [3, 33, 94, 7], lista: [3, 39.8, 94, 47] } },
  'restaurante-caixa-pc': { ramo: 'restaurantes', tam: 'pc', em: ALMOCO, faz: comNota, funcoes: ['rest.caixa', 'rest.balanca'], mostra: 'caixa aberto no almoço, já com 65 vendas no dia: a nota 2 da balança entrou com o peso e o valor, mais um refrigerante, e o total', areas: { venda: [23.5, 21.5, 35, 61], nota: [23.8, 28, 34.6, 9.5], total: [23.8, 63, 34.6, 19.5], produtos: [59, 26.7, 38, 56.1] } },
  'restaurante-caixa': { ramo: 'restaurantes', tam: 'cel', em: ALMOCO, faz: comNota, funcoes: ['rest.caixa', 'rest.balanca'], mostra: 'o caixa no celular, já com 65 vendas no dia: a nota 2 da balança com o peso e o valor, mais um refrigerante, e o total', areas: { nota: [3, 28, 94, 17], total: [3, 70, 94, 17] } },
  'restaurante-delivery-pc': { ramo: 'restaurantes', tam: 'pc', em: ALMOCO, faz: pedido, funcoes: ['rest.delivery.teclado'], mostra: 'pedido de delivery anotado pelo teclado, com o número do pedido, os itens (2 marmitex e 1 refrigerante) e o total', areas: { itens: [23.5, 68, 41, 21], comanda: [65, 26, 31.5, 65], numero: [66, 26.5, 29.8, 7], imprimir: [65, 91.8, 31.5, 8.2] } },
  'restaurante-delivery': { ramo: 'restaurantes', tam: 'cel', em: ALMOCO, faz: (p) => vai(p, '/delivery?aba=hoje'), funcoes: ['rest.delivery.teclado'], mostra: 'os 3 pedidos do dia no celular (o primeiro é das 12:12), o total e quem falta pagar', areas: { resumo: [3, 33.3, 94, 10.5], receber: [3, 44.6, 94, 11], pedido: [3, 60.5, 94, 20.5] } },
  'restaurante-fechamento-pc': { ramo: 'restaurantes', tam: 'pc', em: `${HOJE}T19:20`, faz: async (p) => { await vai(p, '/caixa'); await p.getByRole('button', { name: 'Fechar caixa' }).click(); await p.waitForTimeout(800); }, funcoes: ['rest.caixa'], mostra: 'o fechamento do caixa à noite, com as 65 vendas do dia por forma de pagamento e quanto dinheiro deveria estar na gaveta', areas: { tudo: [26.3, 13.2, 47.4, 52], formas: [26.3, 13.7, 47.4, 24.1], gaveta: [26.3, 47.6, 47.4, 17] } },
  'restaurante-relatorios': { ramo: 'restaurantes', tam: 'cel', em: ALMOCO, faz: (p) => vai(p, '/relatorios', 1400), funcoes: ['rest.relatorios', 'rest.estoque'], mostra: 'vendas do mês (dezembro de 2026), compras, lucro bruto e o aviso de item acabando no estoque', areas: { numeros: [3, 31.5, 94, 18.5], estoque: [3, 51, 94, 10], dias: [2, 65.5, 95.5, 26.3] } },
  'restaurante-estoque': { ramo: 'restaurantes', tam: 'cel', em: ALMOCO, faz: (p) => vai(p, '/estoque'), funcoes: ['rest.estoque'], mostra: 'estoque com a quantidade e o mínimo de 5 itens (arroz, contrafilé, feijão, frango e refrigerante em lata): só o feijão está acabando, e refrigerante tem de sobra', areas: { lista: [3, 40.6, 94, 47.4], acabando: [3, 63, 94, 8.5] } },
  'barbearia-agenda': { ramo: 'barbearias', tam: 'cel', em: `${DIA}T08:52`, faz: (p) => vai(p, `/agenda?data=${DIA}`, 1200), funcoes: ['barb.agenda', 'barb.agendamento-online'], mostra: 'agenda de terça, 29 de dezembro, no celular do barbeiro, com o horário das 10h que entrou pelo site', areas: { site: [18.9, 58, 65.6, 7.2], manha: [3, 46, 97, 28] } },
  'barbearia-agenda-pc': { ramo: 'barbearias', tam: 'pc', em: `${DIA}T11:12`, faz: (p) => vai(p, `/agenda?data=${DIA}&visao=dia`), funcoes: ['barb.agenda'], mostra: 'agenda de terça, 29 de dezembro, no computador, uma coluna por profissional, com a linha da hora de agora parada em 11:12', areas: { colunas: [23.5, 26, 50, 60], manha: [23.5, 26, 50, 51] } },
  'barbearia-comissoes': { ramo: 'barbearias', tam: 'cel', em: `${HOJE}T19:05`, faz: (p) => vai(p, '/faturamento/comissoes'), funcoes: ['barb.comissoes'], mostra: 'comissões de dezembro de 2026: quanto entrou, quanto há a pagar e a parte de cada profissional (Diego, Paula e Leo)', areas: { numeros: [3, 34, 94, 9], pessoas: [3, 46.5, 94, 28.2] } },
  'spa-oficina': { ramo: 'spas', tam: 'cel', em: MANHA, faz: (p, s) => vai(p, `/agenda/oficinas/${s.oficina}`), funcoes: ['spa.oficinas'], mostra: 'uma oficina do spa com as vagas, quem pagou e a lista de espera', areas: { vagas: [3, 33, 94, 6], pagos: [3, 48.5, 94, 36.9] } },
  'spa-fila': { ramo: 'spas', tam: 'cel', em: MANHA, faz: async (p, s) => { await vai(p, `/agenda/oficinas/${s.oficina}`); await ate(p, 'Lista de espera', 300); }, funcoes: ['spa.oficinas'], mostra: 'a lista de espera da oficina: abriram vagas e o sistema mostra de quem é a vez', areas: { aviso: [3, 46.6, 94, 11.2], fila: [3, 41.5, 96, 43] } },
  'barbearia-recebida': { ramo: 'barbearias', tam: 'cel', em: `${DIA}T10:44`, funcoes: ['barb.comanda'], mostra: 'a comanda fechada do corte das 10h: corte masculino R$ 50,00, pomada R$ 45,00, total R$ 95,00 no Pix', areas: { conta: [3, 53, 94, 38.4] },
    faz: async (p) => { await vai(p, `/agenda?data=${DIA}`, 1200); await p.getByText('Marcos Vieira').first().click(); await p.waitForTimeout(500); await p.getByRole('button', { name: 'Ver comanda' }).click(); await p.mouse.move(2, 2); await p.waitForTimeout(700); } },
  'spa-hoje': { ramo: 'spas', tam: 'cel', em: MANHA, faz: (p) => vai(p, '/hoje'), funcoes: ['spa.agenda'], mostra: 'o dia do spa por terapeuta e as próximas vagas', areas: { dia: [3, 20, 94, 17], vagas: [3, 36.5, 97, 13] } },
};

// Fluxos: a mesma tela mudando de verdade. foto() guarda o estado; toca(alvo) guarda onde o dedo bate (e bate).
// `olha`: a área que mudou em cada passo, quando não é a do clique (a câmera do vídeo vai para lá).
Object.assign(T, {
  'restaurante-pesar': { ramo: 'restaurantes', tam: 'pc', em: ALMOCO, funcoes: ['rest.balanca'], mostra: 'a balança do self-service às 12:39, com o almoço já no meio (outras 6 notas no dia): o prato sobe, o sistema desconta os 420 g do prato, calcula pelo quilo e imprime a nota 13', areas: { visor: [24.8, 21, 40.2, 31], imprimir: [24.8, 57, 40.2, 9.6], notas: [66, 14, 31, 66.5] }, so: { notas: [4] },
    sons: [null, 'prato', 'bip', 'impressora'], olha: [null, 'visor', 'visor'],
    olha: ['visor', 'visor', 'visor', 'notas'], passos: ['balança vazia', 'prato subindo', 'prato pesado: 0,586 kg, R$ 40,96', 'nota impressa, já na lista do dia'],
    faz: async (p, s, { foto, toca }) => {
      await ligaBalanca(p); await poe(p, 0, 1500); await foto(); await poe(p, 742, 420); await foto(); await poe(p, 1006);
      await foto(); await toca(p.getByRole('button', { name: /Imprimir nota/ })); await p.waitForTimeout(1500); await poe(p, 0, 1200); await foto();
    } },
  'restaurante-cobrar': { ramo: 'restaurantes', tam: 'pc', em: ALMOCO, funcoes: ['rest.caixa', 'rest.balanca'], mostra: 'o caixa recebe às 12:39, já com 68 vendas no dia: digita o código da nota 13, o prato entra com o peso e o valor, soma um refrigerante e recebe no Pix', areas: { venda: [23.5, 21.5, 35, 61], total: [23.8, 63, 34.6, 19.5], produtos: [59, 26.7, 38, 56.1], janela: [26.3, 22.4, 47.4, 55.3] }, so: { venda: [1, 2, 3, 5], total: [1, 2, 3, 5], produtos: [1, 2, 3, 5], janela: [4] },
    sons: [null, 'digitando', null, null, 'bip'], olha: [null, 'venda', null, 'janela', 'venda'],
    olha: ['venda', 'venda', 'venda', 'janela', 'venda'], passos: ['caixa esperando o código da nota', 'o prato entrou com peso e valor', 'mais um refrigerante: o total', 'forma de pagamento: Pix', 'venda registrada, caixa pronto para o próximo'],
    faz: async (p, s, { foto, toca }) => {
      await vai(p, '/balanca'); const nota = /Nota (\d+)/.exec(await p.locator('main').textContent())[1]; // a que "restaurante-pesar" acabou de imprimir: rode aquela antes
      await vai(p, '/caixa'); await foto(); const c = p.getByPlaceholder('Código').first(); await c.fill(nota); await c.press('Enter'); await p.waitForTimeout(900); await foto();
      await toca(p.getByRole('button', { name: /Refrigerante lata/ }).first()); await p.waitForTimeout(500); await foto();
      await toca(p.getByRole('button', { name: /^Receber/ }).first()); await p.waitForTimeout(700); await p.getByRole('radio', { name: 'Pix' }).first().click(); await p.waitForTimeout(300); await foto();
      await toca(p.getByRole('button', { name: /^Confirmar/ })); await p.waitForTimeout(1500); await foto();
    } },
  'restaurante-pedido': { ramo: 'restaurantes', tam: 'pc', em: ALMOCO, funcoes: ['rest.delivery.teclado'], mostra: 'o pedido por telefone anotado só no teclado: telefone, endereço, códigos dos itens (2 marmitex e 1 refrigerante) e o total com a taxa', areas: { cliente: [23.5, 24, 41, 26], itens: [23.5, 50.2, 41, 39.8], comanda: [65, 26, 31.5, 65], numero: [66, 26.5, 29.8, 7], imprimir: [65, 91.8, 31.5, 8.2] }, so: { itens: [1, 2, 3] },
    sons: [null, 'digitando', 'digitando', 'digitando'], olha: [null, 'cliente', 'itens', 'comanda'],
    olha: ['numero', 'cliente', 'itens', 'comanda'], passos: ['comanda vazia, com o próximo número', 'cliente e endereço', 'dois marmitex pelo código', 'pedido completo com taxa e total'],
    faz: async (p, s, { foto, toca }) => {
      await vai(p, '/delivery'); await foto(); await p.getByLabel('Telefone').fill('(11) 90000-4402'); await p.getByLabel('Nome', { exact: true }).fill('Camila Rocha');
      await p.getByLabel('Endereço').fill('Rua Goiás, 88, Jardim América'); await p.getByLabel('Apto / ref.').fill('Apto 32'); await p.waitForTimeout(300); await foto();
      for (const [n, c] of ['1', '1', '4'].entries()) { const i = p.getByLabel('Código', { exact: true }); await i.fill(c); await i.press('Enter'); await p.waitForTimeout(250); const q = p.getByLabel(/Quantidade/).first(); if (await q.isVisible().catch(() => false)) await q.press('Enter'); await p.waitForTimeout(250); if (n === 1) { await p.evaluate(() => scrollTo(0, 0)); await foto(); } }
      await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300); await foto(); await toca(p.getByRole('button', { name: /Imprimir pedido/ }), false);
    } },
  'restaurante-fechar': { ramo: 'restaurantes', tam: 'pc', em: `${HOJE}T19:20`, funcoes: ['rest.caixa'], mostra: 'o fechamento do caixa à noite: as 66 vendas do dia por forma de pagamento, o que deveria ter na gaveta e a diferença na hora', areas: { tudo: [26.3, 13.2, 47.4, 52], formas: [26.3, 13.7, 47.4, 24.1], gaveta: [26.3, 45.2, 47.4, 26] },
    sons: [null, 'digitando'], olha: [null, 'gaveta'],
    olha: ['tudo', 'gaveta'], passos: ['vendas por forma de pagamento e o dinheiro esperado na gaveta', 'dinheiro contado: bateu'],
    faz: async (p, s, { foto, toca }) => {
      await vai(p, '/caixa'); await p.getByRole('button', { name: 'Fechar caixa' }).click(); await p.waitForTimeout(800); await foto();
      const esperado = await p.getByRole('dialog').textContent(); await p.getByLabel(/Dinheiro contado na gaveta/).fill(/Dinheiro esperado na gaveta\D*([\d.]+,\d\d)/.exec(esperado)[1]); await p.waitForTimeout(500); await foto(); await toca(p.getByRole('button', { name: /Fechar e imprimir/ }), false);
    } },
  'clinica-assinar': { ramo: 'clinicas', tam: 'cel', em: MANHA, funcoes: ['clin.anamnese-termo'], mostra: 'a paciente assina o termo de 24 de dezembro de 2026 com o dedo, no celular dela, marca o aceite e envia', areas: { assinatura: [4, 41.5, 92, 29], aceite: [4, 72, 92, 17], enviado: [8, 15, 84, 24] }, so: { assinatura: [1, 2, 3, 4, 5, 6], aceite: [1, 2, 3, 4, 5, 6], enviado: [7] },
    olha: ['assinatura', 'assinatura', 'assinatura', 'assinatura', 'assinatura', 'aceite', 'enviado'], passos: ['o termo aberto no celular da paciente', 'assinando', 'assinando', 'assinando', 'assinado', 'aceite marcado', 'enviado'],
    faz: async (p, s, { foto, toca }) => {
      await abreTermo(p, s); await assina(p, foto); await toca(p.getByLabel(/Li o termo acima/)); await p.waitForTimeout(250); await foto();
      await toca(p.getByRole('button', { name: /Assinar e enviar/ })); await p.waitForTimeout(1600); await p.evaluate(() => scrollTo(0, 0)); await foto();
    } },
  // a sala: outra cliente já está nela às dez
  'spa-sala': { ramo: 'spas', tam: 'cel', em: `${SEMANA}T08:40`, funcoes: ['spa.agenda'], mostra: 'a recepção tenta marcar numa sala que já está ocupada, e o sistema avisa e não deixa', areas: { sala: [2, 62, 96, 37], aviso: [3, 27.4, 94, 6.6], campo: [3, 69.6, 94, 11.6] }, so: { aviso: [2] },
    olha: ['sala', 'aviso'], passos: ['horário novo na Sala Jasmim, às dez', 'sala ocupada: o sistema avisa e não marca'],
    faz: async (p, s, { foto, toca }) => {
      await vai(p, `/agenda?data=${SEMANA}`); await p.getByRole('button', { name: 'Agendar', exact: true }).first().click(); await p.waitForTimeout(500);
      const d = p.getByRole('dialog'); await d.getByPlaceholder('Buscar por nome ou telefone').fill('Duda'); await p.waitForTimeout(900); await p.getByRole('option').filter({ hasText: 'Duda Lima' }).first().click();
      await d.getByLabel('Serviço').selectOption({ label: 'Massagem relaxante · 60 min' }); await d.getByLabel('Sala').selectOption({ label: 'Sala Jasmim' }); await d.getByLabel('Início').fill('10:00'); await p.evaluate(() => document.activeElement?.blur()); await p.waitForTimeout(400); await foto();
      await toca(d.getByRole('button', { name: 'Agendar', exact: true })); await p.waitForTimeout(1200); await foto();
    } },
  // cada rodada conclui o horário e gasta uma sessão do pacote: com a base usada, o número anda
  ...Object.fromEntries([['spa', 'spas', 'Carla Souza', { total: 10, usadas: 3 }, SEMANA, 'o horário concluído desconta a sessão do pacote, e a ficha do cliente mostra quantas faltam'], ['barbearia', 'barbearias', 'Felipe Castro', { total: 4, usadas: 2 }, DIA, 'terça, 29 de dezembro: o corte das 14h concluído desconta a 3ª sessão do pacote de 4 cortes, e a ficha do cliente mostra que falta 1']].map(([r, ramo, cliente, pacote, dia, mostra]) => [`${r}-pacote`, { ramo, tam: 'cel', em: `${dia}T15:22`, funcoes: [`${r === 'spa' ? 'spa' : 'barb'}.pacotes`], mostra, areas: { botao: [3, 61, 94, 26], pacote: [3, 8, 94, 17] }, so: { botao: [1], pacote: [2] },
    olha: ['botao', 'pacote'], passos: ['o horário do cliente, com o botão que conclui e desconta', 'a ficha do cliente, com quantas sessões faltam'],
    faz: async (p, s, { foto, toca }) => {
      const a = await comPacote(p, cliente, pacote, dia);
      await vai(p, `/agenda?data=${dia}`); await p.getByText(cliente).first().click(); await p.waitForTimeout(700); await foto();
      await toca(p.getByRole('button', { name: /^Concluir e descontar/ })); await p.waitForTimeout(1500);
      await vai(p, `/pacientes/${a.patientId}`); await ate(p, 'Pacotes de sessões', 24); await foto();
    } }])),
  // Fecha a comanda de verdade e baixa o estoque: rode numa cópia da base, com a API ligada no dia da cena (a comanda só abre para
  // horário de hoje ou que já passou) e uma rodada antes das outras duas
  // (filtro barbearia-comanda; depois barbearia-recebida,barbearia-balcao).
  'barbearia-comanda': { ramo: 'barbearias', tam: 'cel', em: `${DIA}T10:41`, funcoes: ['barb.comanda'], mostra: 'terça, 29 de dezembro, no fim do corte das 10h: a comanda do cliente já vem com o serviço da agenda, soma uma pomada de R$ 45,00 e fecha em R$ 95,00, no Pix', areas: { servico: [3, 30.3, 94, 23.3], produtos: [3, 68.6, 94, 30.4], conta: [3, 20, 94, 47.7], pagar: [3, 58.3, 94, 32.2], agenda: [3, 45.6, 94, 29.8] }, so: { servico: [1], produtos: [2], conta: [3], pagar: [3], agenda: [4] },
    olha: ['servico', 'produtos', 'conta', 'agenda'], passos: ['a comanda aberta, já com o corte das 10h', 'os produtos à venda, com o preço e quanto tem no estoque', 'a pomada somada: R$ 95,00 no Pix', 'comanda fechada: na agenda, o corte aparece como concluído'],
    faz: async (p, s, { foto, toca }) => {
      await comProdutos(p); await vai(p, `/agenda?data=${DIA}`, 1200); await p.getByText('Marcos Vieira').first().click(); await p.waitForTimeout(500);
      await p.getByRole('button', { name: 'Fechar comanda' }).click(); await p.waitForTimeout(700); await foto();
      await toca(p.getByRole('button', { name: 'Produto', exact: true })); await p.waitForTimeout(500); await foto();
      await toca(p.getByRole('button', { name: /^Pomada modeladora/ })); await p.mouse.move(2, 2); await p.waitForTimeout(500); await foto();
      await toca(p.getByRole('button', { name: /^Receber/ })); await p.mouse.move(2, 2); await p.waitForTimeout(1200); await foto();
    } },
  'barbearia-balcao': { ramo: 'barbearias', tam: 'cel', em: `${DIA}T11:08`, funcoes: ['barb.comanda', 'barb.estoque'], mostra: 'uma venda no balcão, sem horário marcado: um toque na tela Hoje abre os produtos, com o preço e quanto ainda tem no estoque', areas: { dia: [3, 7.4, 94, 36.3], produtos: [3, 68.6, 94, 30.4] }, so: { dia: [1], produtos: [2] },
    olha: ['dia', 'produtos'], passos: ['a tela Hoje, com o botão de vender no balcão', 'os produtos à venda, com o preço e quanto ainda tem no estoque'],
    faz: async (p, s, { foto, toca }) => { await vai(p, '/hoje', 1200); await foto(); await toca(p.getByRole('button', { name: 'Vender no balcão' })); await p.waitForTimeout(700); await foto(); } },
  ...Object.fromEntries([['spa', 'spas', ['Júlia Alves', 'Eva Prado', 'Laura Mendes', 'Gabi Nunes', 'Marina Dias']], ['barbearia', 'barbearias', ['Bruno Almeida', 'Caio Teixeira', 'Gustavo Lima', 'Felipe Castro', 'André Lopes']]].map(([r, ramo, nomes]) => [`${r}-lembrar`, { ramo, tam: 'cel', em: `${AMANHECE}T16:05`, funcoes: [`${r === 'spa' ? 'spa' : 'barb'}.lembrete-1-clique`], mostra: 'os lembretes de amanhã: um toque abre o WhatsApp com a mensagem pronta e a lista marca quem já recebeu', areas: { lista: [3, 40.3, 94, 45], mensagem: [3, 68.7, 94, 22] }, so: { lista: [1, 3], mensagem: [2] },
    olha: ['lista', 'mensagem', 'lista'], passos: ['a lista de amanhã, ninguém avisado', 'a mensagem pronta, com o link de confirmar', 'a primeira já marcada como enviada'],
    faz: async (p, s, f) => { await encheAmanha(p, nomes); await lembra(p, f); } }])),
  'clinica-lembrar': { ramo: 'clinicas', tam: 'cel', em: `${AMANHECE}T16:05`, funcoes: ['clin.lembrete-1-clique'], mostra: 'os lembretes de amanhã: um toque abre o WhatsApp com a mensagem pronta (horário de terça, 12/01) e a lista marca quem já recebeu', areas: { titulo: [3, 33, 94, 8], lista: [3, 39.8, 94, 47], mensagem: [3, 71.2, 94, 18.8] }, so: { titulo: [1, 3], lista: [1, 3], mensagem: [2] },
    olha: ['lista', 'mensagem', 'lista'], passos: ['a lista de amanhã, ninguém avisado', 'a mensagem pronta, com o link de confirmar', 'a primeira já marcada como enviada'],
    faz: (p, s, f) => lembra(p, f) },
});

mkdirSync(saida, { recursive: true });
const tmp = path.join(saida, '.png'); mkdirSync(tmp, { recursive: true });
const nav = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
const fJson = path.join(saida, 'telas.json');
const feitas = existsSync(fJson) ? JSON.parse(readFileSync(fJson, 'utf8')) : {};
const fila = Object.entries(T).filter(([n]) => !filtro || filtro.split(',').some((f) => n.includes(f)));
await Promise.all(Array.from({ length: 5 }, async () => {
  for (let x = fila.shift(); x; x = fila.shift()) {
    const [nome, t] = x, s = S[t.ramo], vp = TAM[t.tam].viewport;
    const ctx = await nav.newContext({ ...TAM[t.tam], baseURL: BASE, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: 'light', reducedMotion: 'reduce', storageState: s.estado });
    try {
      await ctx.clock.install({ time: new Date(`${t.em}:00-03:00`) });
      await ctx.addInitScript((css) => { window.print = () => {}; window.open = () => null; document.addEventListener('DOMContentLoaded', () => { const e = document.createElement('style'); e.textContent = css; document.head.append(e); }); }, CSS);
      await ctx.route('**/api/v1/**', async (r) => {
        const res = await r.fetch(); let corpo = naHoraDaCena(await res.text(), Date.parse(`${t.em}:00-03:00`));
        if (t.ajusta) corpo = t.ajusta(corpo);
        for (const [de, para] of NEUTROS) corpo = corpo.replaceAll(de, para);
        return r.fulfill({ response: res, body: corpo });
      });
      const p = await ctx.newPage(); p.setDefaultTimeout(8000);
      const passos = [];
      const foto = async () => { await p.screenshot({ path: path.join(tmp, `${nome}-${passos.length + 1}.png`) }); passos.push({ mostra: t.passos[passos.length], ...(t.sons?.[passos.length] ? { som: t.sons[passos.length] } : {}), ...(t.olha?.[passos.length] ? { olha: t.olha[passos.length] } : {}) }); };
      const toca = async (alvo, bate = true) => { const b = await alvo.boundingBox(); passos.at(-1).toque = [+(((b.x + b.width / 2) / vp.width) * 100).toFixed(1), +(((b.y + b.height / 2) / vp.height) * 100).toFixed(1)]; if (bate) await alvo.click(); };
      await t.faz(p, s, { foto, toca });
      if (!t.passos) await p.screenshot({ path: path.join(tmp, `${nome}.png`) });
      feitas[nome] = { ramo: t.ramo.replace(/s$/, ''), tipo: t.tam, funcoes: t.funcoes, mostra: t.mostra, areas: t.areas, ...(t.so ? { so: t.so } : {}), ...(t.passos ? { passos } : {}) };
    } catch (e) { console.log('FALHOU', nome, String(e).split('\n')[0]); }
    await ctx.close();
  }
}));
await nav.close();
writeFileSync(fJson, `${JSON.stringify(Object.fromEntries(Object.entries(feitas).sort()), null, 1)}\n`);
execFileSync('python', ['-c', `
import glob, json, os, sys
import numpy as np
from PIL import Image
for f in glob.glob(sys.argv[1] + '/*.png'):
    im = Image.open(f).convert('RGB'); d = os.path.join(sys.argv[2], os.path.basename(f)[:-4] + '.webp'); im.save(d, quality=84, method=6); os.remove(f); print(os.path.basename(d), im.size, os.path.getsize(d) // 1024, 'KB')
os.rmdir(sys.argv[1])
vaos = {}
for f in sorted(glob.glob(sys.argv[2] + '/*.webp')):
    a = np.asarray(Image.open(f).convert('L')).astype(int); h, w = a.shape; pc = w > h
    a = a[:, int(w * (0.24 if pc else 0.03)):int(w * 0.97)]
    vazia = (np.abs(a - np.median(a, axis=1, keepdims=True)) > 14).mean(axis=1) < (0.012 if pc else 0.02)  # só a borda de um cartão ainda conta como vazio
    faixas, de = [], None
    for y in range(h + 1):
        if y < h and vazia[y]:
            de = y if de is None else de
        elif de is not None:
            if (y - de) / h > 0.01: faixas.append([round(de / h * 100, 1), round((y - de) / h * 100, 1)])
            de = None
    vaos[os.path.basename(f)[:-5]] = faixas
open(os.path.join(sys.argv[2], 'respiros.json'), 'w', encoding='utf8', newline='\\n').write('{\\n' + ',\\n'.join(json.dumps(k) + ': ' + json.dumps(v) for k, v in vaos.items()) + '\\n}\\n')
`, tmp, saida], { stdio: 'inherit' });
