// Telas de verdade do sistema, no tamanho do celular (390 x 844 a 3x = 1170 x 2532), para os aparelhos 3D e os Reels.
// Rodam contra o sistema LOCAL com as contas fictícias da vitrine do site (aj-clinic, apps/web/scripts/vitrine.mjs criar).
//   SESSOES=…/sessoes.json node estudio/telas/capturar.mjs <saida> [agendar,dono,celulares]     (o caixa do monitor 3D vai numa pasta só dele: … <saida> caixa)
// Cada passo do fluxo sai com o lugar do toque (alvos.json), para o dedo cair no botão certo.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [, , saida, quais = 'agendar,dono,celulares'] = process.argv;
const BASE = process.env.SISTEMA_URL ?? 'http://localhost:5173';
if (!['localhost', '127.0.0.1'].includes(new URL(BASE).hostname)) throw new Error('Só roda contra o sistema local.');
const S = JSON.parse(readFileSync(process.env.SESSOES, 'utf8'));
mkdirSync(saida, { recursive: true });
const DIA = process.env.DIA ?? '2026-12-29'; // uma terça comum
const CSS = '.trial-banner, .toast, .toaster { display: none !important; } * { caret-color: transparent !important; scrollbar-width: none !important; } ::-webkit-scrollbar { display: none !important; }';
const navegador = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
const alvos = {};

async function abrir(ramo, quando, { anonimo = false, pc = false } = {}) {
  const ctx = await navegador.newContext({
    viewport: pc ? { width: 1280, height: 800 } : { width: 390, height: 844 }, deviceScaleFactor: pc ? 2 : 3, isMobile: !pc, hasTouch: !pc,
    baseURL: BASE, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: 'light', reducedMotion: 'reduce', ...(anonimo ? {} : { storageState: S[ramo].estado }),
  });
  if (quando) await ctx.clock.install({ time: new Date(`${quando}:00-03:00`) });
  await ctx.addInitScript((css) => { window.print = () => {}; document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); }); }, CSS);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  return { p, ctx };
}
const vai = async (p, rota, espera = 900) => { await p.goto(rota, { waitUntil: 'domcontentloaded' }); await p.waitForLoadState('networkidle', { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(espera); };
const foto = async (p, nome) => { await p.screenshot({ path: path.join(saida, `${nome}.png`) }); console.log(nome); };
const marca = async (p, nome, loc) => { const b = await loc.boundingBox(), v = p.viewportSize(); alvos[nome] = { x: b.x / v.width, y: b.y / v.height, w: b.width / v.width, h: b.height / v.height }; };
const api = (p, m, rota, data) => p.request.fetch(`${BASE}/api/v1${rota}`, { method: m, headers: { origin: BASE, 'x-requested-with': 'fetch' }, data });

const PARTES = {
  // o cliente marca sozinho, à noite, com a porta fechada
  async agendar() {
    const { p, ctx } = await abrir('barbearias', null, { anonimo: true });
    await vai(p, `/agendar/${S.barbearias.slug}`);
    const servico = p.getByRole('button', { name: /Corte masculino/ }).first();
    await foto(p, 'ag-1'); await marca(p, 'ag-1', servico); await servico.click(); await p.waitForTimeout(700);
    const quem = p.getByRole('button', { name: /Diego/ }).first();
    await foto(p, 'ag-2'); await marca(p, 'ag-2', quem); await quem.click(); await p.waitForTimeout(900);
    const dia = p.getByRole('radio', { name: new RegExp(`\\b${Number(DIA.slice(8))} de `) }).first();
    await dia.click(); await p.waitForTimeout(900); await p.mouse.move(2, 2);
    const hora = p.getByRole('button', { name: /^10:00/ }).first();
    await foto(p, 'ag-3'); await marca(p, 'ag-3', hora); await hora.click(); await p.waitForTimeout(700);
    await foto(p, 'ag-4-vazia');
    await p.getByLabel(/Nome/).first().fill('Marcos Vieira'); await p.getByLabel(/WhatsApp/).first().fill('11900001234');
    await p.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); }); await p.waitForTimeout(300);
    const ok = p.getByRole('button', { name: /Confirmar/ }).first();
    await foto(p, 'ag-4'); await marca(p, 'ag-4', ok);
    await marca(p, 'nome', p.getByLabel(/Nome/).first()); await marca(p, 'whats', p.getByLabel(/WhatsApp/).first());
    await ok.click(); await p.waitForTimeout(1600);
    await foto(p, 'ag-5');
    await ctx.close();
  },
  // o dono vê a agenda do dia já com o horário que entrou pelo site
  async dono() {
    const { p, ctx } = await abrir('barbearias', `${DIA}T08:52`);
    await vai(p, '/hoje');
    const lista = async (r) => { const j = await (await api(p, 'GET', r)).json(); return j.items ?? j; };
    const [pessoas, servicos, clientes] = await Promise.all([lista('/professionals'), lista('/procedures'), lista('/patients?limit=40')]);
    const de = (xs, campo, v) => xs.find((x) => x[campo]?.startsWith(v))?.id;
    for (const [h, quem, serv, cli] of [['09:00', 'Diego', 'Corte e barba', 'Gabriel Santos'], ['09:30', 'Leo', 'Barba', 'Bruno Almeida'], ['10:30', 'Leo', 'Corte masculino', 'Caio Teixeira'], ['11:00', 'Diego', 'Barba', 'Gustavo Lima'], ['10:00', 'Paula', 'Coloração', 'Aline Barbosa'], ['14:00', 'Diego', 'Corte masculino', 'Felipe Castro'], ['15:00', 'Paula', 'Coloração', 'Camila Rocha'], ['16:00', 'Leo', 'Corte e barba', 'André Lopes']]) {
      const r = await api(p, 'POST', '/appointments', { professionalId: de(pessoas, 'name', quem), procedureId: de(servicos, 'name', serv), patientId: de(clientes, 'fullName', cli), startsAt: new Date(`${DIA}T${h}:00-03:00`).toISOString() });
      if (r.ok()) await api(p, 'POST', `/appointments/${(await r.json()).id}/status`, { status: 'confirmed' });
    }
    await vai(p, '/hoje', 1200); await foto(p, 'dono-hoje');
    await vai(p, `/agenda?data=${DIA}`, 1200); await foto(p, 'dono-agenda');
    await ctx.close();
  },
  // o caixa cobra a nota da balança (a de papel, na cena 3D, é a de número NOTA)
  async caixa() {
    const { p, ctx } = await abrir('restaurantes', '2026-12-23T12:40', { pc: true });
    await vai(p, '/caixa'); await foto(p, 'caixa-0');
    const c = p.getByPlaceholder('Código').first(); await c.fill(process.env.NOTA ?? '5'); await c.press('Enter'); await p.waitForTimeout(900);
    const receber = p.getByRole('button', { name: /^Receber/ }).first();
    await foto(p, 'caixa-1'); await marca(p, 'caixa-1', receber); await receber.click(); await p.waitForTimeout(700);
    await p.getByRole('radio', { name: 'Pix' }).first().click(); await p.waitForTimeout(300);
    const ok = p.getByRole('button', { name: /^Confirmar/ });
    await foto(p, 'caixa-2'); await marca(p, 'caixa-2', ok); await marca(p, 'janela', p.getByRole('dialog')); await ok.click(); await p.waitForTimeout(1500);
    await foto(p, 'caixa-3');
    await ctx.close();
  },
  async celulares() {
    const HOJE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
    const lista = [['restaurantes', 'delivery', '/delivery?aba=hoje', '2026-12-23T12:40'], ['restaurantes', 'relatorios', '/relatorios', '2026-12-23T12:40'], ['clinicas', 'hoje', '/hoje', '2026-12-23T09:42'], ['clinicas', 'retornos', '/retornos', '2026-12-23T09:42'], ['spas', 'oficina', `/agenda/oficinas/${S.spas.oficina}`, '2026-12-23T09:42'], ['spas', 'hoje', '/hoje', '2026-12-23T09:42']];
    await Promise.all(lista.map(async ([ramo, nome, rota, quando]) => { const { p, ctx } = await abrir(ramo, quando); await vai(p, rota, 1500); await foto(p, `${ramo}-${nome}`); await ctx.close(); }));
  },
};
for (const q of quais.split(',')) await PARTES[q]();
if (Object.keys(alvos).length) writeFileSync(path.join(saida, 'alvos.json'), JSON.stringify(alvos, null, 1));
await navegador.close();
