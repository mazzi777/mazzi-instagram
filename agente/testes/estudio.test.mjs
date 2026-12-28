// O estúdio (agente/estudio): identidade, pilotos, repetição, plano, reserva inédita, produção e aprendizado.
// Claude, navegador e ffmpeg são falsos: nenhum teste gasta a assinatura nem renderiza.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { lerProduto } from '../checagens/fatos.mjs';
import { temposDosPlanos } from '../ferramentas/montar_video.mjs';
import { cobrirComReserva, criarRegistro, encherReserva, produzirPeca } from '../orquestrador.mjs';
import { criarReserva, guardadas, guardar, lerReserva, motivosParaNaoUsar, situacao } from '../reserva.mjs';
import { ajustar, notas, oQueFicou, postsComMetricas } from '../estrategia.mjs';
import { variedade } from '../relatorio.mjs';
import { Peca, validar } from '../lib/schemas.mjs';
import { concretos } from '../lib/texto.mjs';
import { CLIPES, creditos, imagensDaTela, LETRAS, OBJETOS, objetosPara, PASTA, TELAS, telasPara, temArea, temClipe } from '../estudio/acervo.mjs';
import { assinaturaDe, desviouDaIdeia, historico, menosParecidas, menosUsada, motivosDeDescanso, motivosDeRepeticao, semelhanca } from '../estudio/assinatura.mjs';
import { calcular, conferirConta, conferirNumero } from '../estudio/conta.mjs';
import { alturasComLetra } from '../estudio/encaixe.mjs';
import { conferirTexto, materialDaPeca, promptEstudio } from '../estudio/escrita.mjs';
import { acertarTelas, FATOS_DO_OFICIO, FORMATOS, formatosProntos, funcoesQueMostra } from '../estudio/formatos.mjs';
import { checarGanchoEstudio, palavrasGastas, tipoDeGancho } from '../estudio/gancho.mjs';
import { julgarEstudio, julgarTexto, provas } from '../estudio/juizes.mjs';
import { MUNDOS, TINTAS } from '../estudio/identidade.mjs';
import { emCartaz } from '../estudio/linhas.mjs';
import { datas, descansando } from '../estudio/oportunidades.mjs';
import { COMPOSICOES } from '../estudio/paginas.mjs';
import { PILOTOS } from '../estudio/pilotos.mjs';
import { comOficio, doEstudio, promptPlanoEstudio, regrasDaReserva, regrasDoPlanoEstudio } from '../estudio/plano.mjs';
import { entradaDoEstudio } from '../estudio/producao.mjs';
import { filme, letreiro, maquete, telaViva } from '../estudio/reels.mjs';
import { CRITERIOS, lerMedidas, medirVideo, motivosDaRevisao } from '../estudio/revisao.mjs';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..', '..');
const config = { ...JSON.parse(readFileSync(path.join(RAIZ, 'agente', 'config.json'), 'utf8')), estudio: true };
const produto = lerProduto();
const SEMANA = '2027-01-04';
const tmp = () => mkdtempSync(path.join(tmpdir(), 'mazzi-estudio-'));
const piloto = (id) => structuredClone(PILOTOS.find((p) => p.item.id === id));

function jpeg(largura, altura) {
  const b = Buffer.alloc(21);
  b.set([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08]);
  b.writeUInt16BE(altura, 7);
  b.writeUInt16BE(largura, 9);
  b.set([0xff, 0xd9], 19);
  return b;
}
const capturaFalsa = async (paginas) => paginas.map((p) => {
  mkdirSync(path.dirname(p.arquivo), { recursive: true });
  writeFileSync(p.arquivo, p.formato === 'story' ? jpeg(1080, 1920) : jpeg(1080, 1350));
  return p.arquivo;
});
const boas = Object.fromEntries(Object.keys(CRITERIOS).map((c) => [c, 8]));
/** Claude falso: devolve os textos em ordem; o juiz aprova, a não ser que `revisoes` diga outra coisa. */
function cerebroFalso(textos, revisoes = []) {
  const pedidos = [];
  return {
    pedidos, economico: () => false,
    pedir: async (p) => { pedidos.push(p); return structuredClone(textos.length > 1 ? textos.shift() : textos[0]); },
    juiz: (schema, etapa) => async () => (etapa === 'juiz:arte' ? revisoes.shift() ?? { problemas: [], notas: boas, sugestoes: [], cfm: [] } : { problemas: [], afirmacoes: [] }),
  };
}

// ---------- identidade e acervo ----------

test('contraste: a pintura de cada porta e a placa de cada parede passam de 4,5:1', () => {
  const canal = (h, i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const luz = (h) => 0.2126 * canal(h, 1) + 0.7152 * canal(h, 3) + 0.0722 * canal(h, 5);
  const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [ramo, m] of Object.entries(MUNDOS)) {
    assert.ok(contraste(TINTAS[m.pintura], m.porta) >= 4.5, `${ramo}: pintura na porta ${contraste(TINTAS[m.pintura], m.porta).toFixed(2)}`);
    assert.ok(contraste(TINTAS.creme, m.parede) >= 4.5, `${ramo}: letra na parede`);
    assert.ok(contraste(TINTAS.tinta, m.placa) >= 4.5, `${ramo}: letra na placa`);
  }
});

test('acervo: toda tela e todo objeto do catálogo tem arquivo, e as funções das telas existem na base ou são de ramo fora do ar', () => {
  const ids = new Set(produto.funcoes.map((f) => f.id));
  for (const [id, t] of Object.entries(TELAS)) {
    for (const nome of imagensDaTela(id)) assert.ok(existsSync(path.join(PASTA, 'telas', `${nome}.webp`)), nome);
    if (produto.ramos.includes(t.ramo)) for (const f of t.funcoes) assert.ok(ids.has(f), `${id}: ${f} não está na base`);
    for (const [i, p] of (t.passos ?? []).entries()) if (p.olha) assert.ok(temArea(t, p.olha, i + 1), `${id}: área ${p.olha} no passo ${i + 1}`);
  }
  for (const id of Object.keys(OBJETOS)) assert.ok(existsSync(path.join(PASTA, 'objetos', `${id}.webp`)), id);
  for (const ramo of produto.ramos) assert.ok(telasPara(ramo, produto).length >= 5, ramo);
  assert.deepEqual(telasPara('spa', produto), [], 'ramo que a base não libera não mostra tela');
});

test('acervo: destaque numa área que não aparece naquele passo volta para a do passo', () => {
  const t = TELAS['restaurante-cobrar'];
  assert.ok(temArea(t, 'venda', 3) && !temArea(t, 'venda', 4) && temArea(t, 'janela', 4) && !temArea(t, 'nada', 1));
  const quadro = (foco) => COMPOSICOES['um-minuto']({ gancho: 'Gancho', tela: 'restaurante-cobrar', passos: [{ titulo: 'Passo', passo: 4, foco }], fecho: 'Fecho', pede: 'Pede' }, { ramo: 'restaurante', semente: 'x' })[1];
  assert.equal(quadro('venda'), quadro('janela'));
  assert.match(quadro('venda'), new RegExp(`descola" style="left:${t.areas.janela[0]}%;top:${t.areas.janela[1]}%`));
});

test('acervo: as áreas ficam dentro da captura, e toda captura tem as letras medidas', () => {
  for (const [id, t] of Object.entries(TELAS)) {
    for (const [nome, [x, y, l, a]] of Object.entries(t.areas)) assert.ok(x >= 0 && y >= 0 && l > 0 && a > 0 && x + l <= 100.01 && y + a <= 100.01, `${id}.${nome}`);
    for (const img of imagensDaTela(id)) {
      assert.ok(LETRAS[img]?.some((faixas) => faixas.length), `${img} sem letras medidas (estudio/telas/letras.py)`);
      for (const [de, ate] of LETRAS[img].flat()) assert.ok(de >= 0 && de < ate && ate <= 100, `${img} ${de}`);
    }
  }
});

test('porta: em toda tela, passo, área e formato, ela corta a tela entre as palavras', () => {
  let paginas = 0;
  const cortadas = [];
  for (const [id, t] of Object.entries(TELAS)) for (const [i, img] of imagensDaTela(id).entries()) for (const foco of Object.keys(t.areas).filter((a) => temArea(t, a, i + 1))) {
    const q = { titulo: 'Um passo', tela: id, passo: i + 1, foco };
    const fecho = { hora: '18h', titulo: 'Fim', pede: 'Chama' };
    const conteudos = {
      'passo-na-tela': { capa: { titulo: 'Assim' }, tela: id, passos: [q], fecho, objeto: 'cadeado' },
      'um-minuto': { gancho: 'O telefone toca.', tela: id, passos: [q], fecho: 'Fim', pede: 'Chama' },
      'dia-da-loja': { capa: { hora: '8h', titulo: 'Abre' }, quadros: ['9h', '12h', '15h', '17h'].map((hora) => ({ ...q, hora })), fecho },
    };
    for (const [formato, c] of Object.entries(conteudos)) for (const [n, html] of COMPOSICOES[formato](c, { ramo: t.ramo, semente: img + foco }).entries()) {
      const tela = html.match(/class="tela \w+" style="width:(\d+)px;height:(\d+)px;left:[-\d.]+px;top:([-\d.]+)px;transform-origin:([\d.]+)px ([\d.]+)px;transform:scale\(([\d.]+)\) rotateX\(([-\d.]+)deg\) rotateY\(([-\d.]+)deg\) rotateZ\(([-\d.]+)deg\)/);
      if (!tela) continue;
      const [l, a, topo, fx, fy, s, ...giro] = tela.slice(1).map(Number);
      const borda = Number(html.match(/class="aviso" style="top:([\d.]+)px/)[1]) + 66 - topo - fy;
      const pega = alturasComLetra(img, { tam: [l, a], foco: [fx, fy], s, giro }).filter(([de, ate]) => borda > de + 2 && borda < ate - 2).length;
      paginas++;
      if (pega) cortadas.push(`${formato} ${n + 1}, ${img}, ${foco}: ${pega}`);
    }
  }
  assert.ok(cortadas.length < paginas / 100, `${cortadas.length} de ${paginas} páginas com palavra cortada: ${cortadas.join('; ')}`);
});

test('cartaz pede uma cena que existe, e o passo a passo pede o objeto que fecha a história', () => {
  const de = (formato) => PILOTOS.find((p) => p.item.formato === formato);
  const passa = (formato, mudar) => { const { item, conteudo } = de(formato); return materialDaPeca(item, produto).schema.safeParse({ ...conteudo, ...mudar }).success; };
  assert.ok(passa('cartaz', { cena: 'noite' }));
  assert.ok(!passa('cartaz', { cena: 'na lua' }));
  assert.ok(!passa('cartaz', { cena: undefined }));
  assert.ok(!passa('passo-na-tela', { objeto: undefined }));
});

test('stories de pergunta: cada lado tem o seu objeto no balcão, e o redator vê quais existem', () => {
  const { item, conteudo } = PILOTOS.find((p) => p.item.formato === 'pergunta-na-porta');
  const com = (...objetos) => ({ ...conteudo, lados: conteudo.lados.map((l, i) => ({ ...l, objeto: objetos[i] })) });
  const passa = (c) => materialDaPeca(item, produto).schema.safeParse(c).success;
  assert.ok(passa(com('campainha', 'relogio')));
  assert.ok(!passa(com('campainha', undefined)));
  assert.match(FORMATOS[item.formato].regras(com('relogio', 'relogio')).join(), /mesmo objeto/);
  assert.deepEqual(FORMATOS[item.formato].regras(com('campainha', 'relogio')), []);
  assert.match(promptEstudio(item, { produto }), /OBJETOS 3D .*cadeado \(cadeado fechado/);
});

test('créditos: modelo CC BY leva o nome do autor; o que é da casa não leva nada', () => {
  assert.equal(creditos({ objetos: ['chave'] }), '');
  assert.match(creditos({ objetos: ['prato'], clipes: ['abertura-clinica'] }), /^Modelos 3D: .+ e .+ \(Sketchfab, CC BY 4\.0\)$/);
});

test('letreiro: a frase quebra sem palavrinha de ligação sozinha na linha', () => {
  assert.deepEqual(emCartaz('A ficha fica onde ela assinou.', { alto: 590, max: 250 }), ['A ficha fica', 'onde ela', 'assinou.'], 'no empate, menos linhas');
  for (const { conteudo } of PILOTOS) for (const l of emCartaz(conteudo.gancho, { alto: 800, max: 280 })) assert.doesNotMatch(l, /^(?:o|a|e|de|do|da|que|me|se|em|um|uma|não|já)$/i, conteudo.gancho);
});

// ---------- os pilotos são o padrão de cada formato ----------

test('há um piloto de cada formato, e todo formato de imagem tem composição', () => {
  for (const id of Object.keys(FORMATOS)) assert.ok(PILOTOS.some((p) => p.item.formato === id), id);
  for (const [id, f] of Object.entries(FORMATOS)) if (f.tipo !== 'reel') assert.equal(typeof COMPOSICOES[id], 'function', id);
});

test('todo piloto passa no schema e em todas as regras de código', () => {
  for (const { item, conteudo, abertura } of PILOTOS) {
    const { schema } = materialDaPeca(item, produto);
    assert.equal(schema.safeParse(conteudo).success, true, item.id);
    // Abertura escolhida à mão que já mostra o sistema (a do NOITE): só aí a "tela" pode vir depois da 3ª fala.
    const naAbertura = CLIPES[abertura]?.funcoes.length ? ['o sistema aparece tarde demais: ponha "tela" até a 3ª fala'] : [];
    assert.deepEqual(conferirTexto(item, acertarTelas(conteudo), { config, pecas: [] }).motivos, naAbertura, item.id);
    assert.ok(FORMATOS[item.formato].pilares.includes(item.pilar), item.id);
  }
});

// ---------- reels ----------

const AVISO = 'Tela real, dados de exemplo';
const cobre = (textos, de, ate) => textos.some((t) => t.texto === AVISO && t.de < ate && t.ate > de);

test('filme: a palavra em cima de cada celular é a da tela que ele mostra, com o aviso de tela real', () => {
  for (const ramos of [['clinica'], ['clinica', 'restaurante'], ['clinica', 'restaurante', 'spa', 'barbearia']]) {
    const { props } = filme(piloto('FILME').conteudo, { ramo: 'comum', ramos, semente: 'x' });
    const celulares = props.planos.filter((p) => p.arquivo?.startsWith('celular-'));
    assert.deepEqual(celulares.map((p) => p.arquivo), ramos.map((r) => `celular-${r}`));
    for (const p of celulares) {
      assert.deepEqual(props.textos.filter((t) => t.linhas && t.de === p.de).map((t) => t.linhas), [[CLIPES[p.arquivo].palavra]]);
      assert.ok(cobre(props.textos, p.de, p.ate), p.arquivo);
    }
    assert.ok(props.duracao >= 12 * 30, `${ramos}: ${props.duracao / 30} s`);
  }
});

test('maquete e tela viva: a tela do sistema leva o aviso de tela real', () => {
  const torre = maquete(piloto('PRATO').conteudo, { ramo: 'restaurante', semente: 'x' }).props;
  assert.ok(cobre(torre.textos, CLIPES['torre-restaurante'].marcas.toque1, CLIPES['torre-restaurante'].marcas.toque2));
  const { conteudo } = piloto('TERMO');
  const voz = { inicios: conteudo.batidas.map((_, i) => i * 3), duracoes: conteudo.batidas.map(() => 2.6) };
  const { props } = telaViva({ ...conteudo, abertura: 'fachada' }, { ramo: 'clinica', voz, palavras: [], semente: 'x' });
  const telas = props.planos.filter((p) => p.tipo === 'tela');
  assert.equal(telas.length, 2);
  for (const p of [...telas, props.planos.find((x) => x.tipo === 'fachada' && x.tela)]) {
    const [aviso, outro] = props.textos.filter((t) => t.tipo === 'etiqueta' && t.de < p.ate && t.ate > p.de);
    assert.ok(aviso && !outro && aviso.de <= p.de + 30 && aviso.ate >= p.ate, `${p.tipo} de ${p.de} a ${p.ate}`);
  }
  const [tela] = telas;
  // o termo termina no "Tudo certo!": a câmera sai do botão e vai para a confirmação
  assert.deepEqual(tela.camera.at(-1).area, TELAS['clinica-assinar'].areas.enviado);
});

test('agendamento no celular: a etiqueta não cobre o botão que confirma', () => {
  const { conteudo } = piloto('NOITE');
  const voz = { inicios: conteudo.batidas.map((_, i) => i * 3), duracoes: conteudo.batidas.map(() => 2.6) };
  const { props } = telaViva({ ...conteudo, abertura: 'noite-agenda' }, { ramo: 'barbearia', voz, palavras: [], semente: 'x' });
  const { ancoras: [, [fim, quadro]], ate } = props.planos[0];
  const etiquetas = props.textos.filter((t) => t.tipo === 'etiqueta');
  const [[entra, sai], ...outras] = etiquetas.filter((t) => t.de < ate).map((t) => [t.de, t.ate].map((f) => Math.round((f * quadro) / fim)));
  const { toque2, toque3, digita } = CLIPES['noite-agenda'].marcas;
  assert.ok(entra < toque2 && sai > toque3 && sai < digita - 8 && !outras.length, `${entra} a ${sai}`);
  assert.ok(etiquetas.some((t) => t.de >= ate && t.de < ate + 20), 'volta na tela seguinte');
});

test('tela com passos: ou todos dizem para onde a câmera olha, ou nenhum', () => {
  for (const [id, t] of Object.entries(TELAS)) {
    const olham = (t.passos ?? []).filter((p) => p.olha);
    assert.ok(!olham.length || olham.length === t.passos.length, id);
    for (const p of olham) assert.ok(t.areas[p.olha], `${id}: ${p.olha}`);
  }
});

test('stories "um-minuto": a capa mostra a parte da tela que importa, e não a borda de um cartão', () => {
  for (const [id, t] of Object.entries(TELAS)) for (const [i, { olha }] of (t.passos ?? []).entries()) {
    if (!olha) continue;
    const [capa] = COMPOSICOES['um-minuto']({ gancho: 'O telefone toca.', tela: id, passos: [{ titulo: 'Um passo', passo: i + 1 }], fecho: 'Fim', pede: 'Chama' }, { ramo: t.ramo, semente: 'x' });
    const [, altura, topo, meio, escala] = capa.match(/class="tela \w+" style="width:\d+px;height:(\d+)px;left:[-\d.]+px;top:([-\d.]+)px;transform-origin:[-\d.]+px ([\d.]+)px;transform:scale\(([\d.]+)\)/).map(Number);
    const comeca = topo + meio - ((t.areas[olha][3] / 100) * altura * escala) / 2;
    assert.ok(comeca > 1420 && comeca < 1600, `${id}, passo ${i + 1}: o foco começa em ${Math.round(comeca)} (a porta termina em 1420 e a página, em 1920)`);
  }
});

test('quadros para o diretor de arte: plano comprido entra em vários momentos', () => {
  assert.deepEqual(temposDosPlanos([{ de: 0, ate: 540 }]).length, 6);
  assert.ok(temposDosPlanos(Array.from({ length: 12 }, (_, i) => ({ de: i * 60, ate: i * 60 + 60 }))).length <= 8);
});

test('letreiro: a fachada com o sistema na tela leva a etiqueta, e os modelos 3D do balcão levam o crédito', () => {
  const { item, conteudo } = piloto('SERVE');
  const { props, ficha } = letreiro(FORMATOS.letreiro.montar(conteudo), { ramo: item.ramo, semente: `${SEMANA}/B` });
  const rua = props.planos.find((p) => p.tipo === 'fachada');
  assert.ok(rua?.tela, 'a rua entra no meio do vídeo com o sistema aberto');
  assert.ok(props.textos.some((t) => t.tipo === 'etiqueta' && t.de >= rua.de && t.de < rua.ate), 'tela na loja sem "Tela real, dados de exemplo"');
  assert.deepEqual(ficha.fachadas, ['restaurante']);
  const e = entradaDoEstudio(item, conteudo, { arquivos: ['x.mp4'], texto: { material: { telas: [], clipes: [], objetos: [] }, fatos: [], oficio: [] }, tentativa: 1, video: { ficha, duracao: 20, capa_ms: 0 } });
  assert.match(e.legenda, /Modelos 3D: Fridqeir, Devden e MagicGo/);
});

test('letreiro: parada por cima da tela, a porta também corta entre as palavras', () => {
  let paradas = 0;
  const cortadas = [];
  const { conteudo } = piloto('SERVE');
  for (const [id, t] of Object.entries(TELAS)) for (const [i, img] of imagensDaTela(id).entries()) for (const foco of Object.keys(t.areas).filter((a) => temArea(t, a, i + 1))) {
    const portas = [conteudo.portas[0], { texto: 'Um passo', tela: id, passo: i + 1, foco }, conteudo.portas.at(-1)];
    const { camera, formato, meiaPorta } = letreiro(FORMATOS.letreiro.montar({ ...conteudo, portas }), { ramo: t.ramo, semente: img + foco }).props.planos.find((p) => p.meiaPorta);
    const { area, janela, giro } = camera.at(-1);
    const tam = formato === 'pc' ? [2832, 1824] : [1170, 2532];
    const [x, y, l, a] = area.map((v, n) => (v / 100) * tam[n % 2]);
    const borda = meiaPorta.base - janela[1] - janela[3] / 2;
    const s = Math.min(janela[2] / l, janela[3] / a, formato === 'pc' ? 1.25 : 1.15); // a conta da câmera (video/filme/planos.jsx)
    const pega = alturasComLetra(img, { tam, foco: [x + l / 2, y + a / 2], s, giro }).filter(([de, ate]) => borda > de + 2 && borda < ate - 2).length;
    paradas++;
    if (pega) cortadas.push(`${img}, ${foco}: ${pega}`);
  }
  assert.ok(cortadas.length < paradas / 100, `${cortadas.length} de ${paradas} paradas com palavra cortada: ${cortadas.join('; ')}`);
});

test('loja aberta: o monitor mostra o sistema do ramo da peça, com a etiqueta, em todo ramo liberado', () => {
  for (const ramo of produto.ramos) {
    const { props } = letreiro(FORMATOS.letreiro.montar(piloto('SERVE').conteudo), { ramo, semente: `${SEMANA}/B` });
    const { tela } = props.planos.find((p) => p.tipo === 'fachada');
    assert.match(`${tela}`, new RegExp(`^${ramo}-`), ramo);
    const [cartaz] = COMPOSICOES.cartaz(FORMATOS.cartaz.montar({ ...piloto('PORTA').conteudo, cena: 'aberta' }), { ramo, semente: 'x' });
    assert.ok(cartaz.includes(readFileSync(path.join(PASTA, 'telas', `${tela}.webp`)).toString('base64')), ramo);
    assert.match(cartaz, /Tela real, dados de exemplo/, ramo);
  }
});

test('voz: a régua conhece os objetos do ofício de todo ramo liberado (senão o texto honesto sai como "abstrato")', () => {
  const doOficio = { clinica: 'A paciente assina o termo e a ficha guarda.', restaurante: 'O prato pesa, a balança imprime, a cozinha lê.', barbearia: 'A tesoura para, a cadeira gira, o barbeiro confere o corte.' };
  for (const ramo of produto.ramos) assert.ok(concretos(doOficio[ramo] ?? '').objetos.length >= 3, ramo);
  const ganchos = ['O corte das nove não veio.', 'Dois cortes na mesma hora.', 'Corte bom começa na agenda.'].map((gancho) => ({ gancho }));
  assert.equal(palavrasGastas(ganchos).has('corte'), false, 'palavra do ofício sempre volta: não conta como gasta');
});

test('conta: só passa o total que a fórmula dá, com todas as parcelas escritas na página', () => {
  assert.equal(calcular('30 * 100 / 1000 * 69,90').toFixed(2), '209.70');
  assert.throws(() => calcular('process.exit()'));
  assert.throws(() => calcular('1.000 * 2'), 'ponto de milhar é ambíguo');
  const linhas = ['30 pratos', '100 g', 'R$ 69,90'];
  assert.deepEqual(conferirConta({ linhas, total: 'R$ 209,70', formula: '30 * 100 / 1000 * 69,90' }), []);
  assert.ok(conferirConta({ linhas, total: 'R$ 219,70', formula: '30 * 100 / 1000 * 69,90' }).length);
});

test('número gigante: estatística não passa por conta, e o juiz lê o número fora dos colchetes', () => {
  const texto = 'É o que custa cada grama num quilo de R$ 69,90.';
  assert.deepEqual(conferirNumero({ numero: 'R$ 0,07', texto, formula: '69,90/1000' }), []);
  assert.match(conferirNumero({ numero: '80%', texto: 'dos restaurantes erram a tara.', formula: '80' }).join(), /não sai de conta nenhuma/);
  assert.match(conferirNumero({ numero: 'R$ 1.800', texto: 'É quanto você perde por mês.', formula: '45*40' }).join(), /45 e 40 entra na fórmula mas não está no texto/);
  // 60, 100 e 1000 são conversão e não precisam aparecer, mas sozinhos não fazem conta nenhuma
  for (const [numero, formula] of [['60%', '60/100*100'], ['10%', '100/1000*100'], ['6%', '60/1000*100']]) assert.match(conferirNumero({ numero, texto: 'dos restaurantes fecham o caixa com diferença.', formula }).join(), /não sai de nada que está na página/);
  assert.match(conferirConta({ linhas: ['Restaurantes com diferença no caixa'], total: '60%', formula: '60/100*100' }).join(), /nenhuma linha da página/);
  const { conteudo } = piloto('GRAMA');
  const fora = FORMATOS.editorial.texto(conteudo).replace(/\[[^\]]*\]/g, '');
  for (const x of ['R$ 0,07', 'Parece nada.', 'Peso do prato vazio = 420 g', 'Sai do seu bolso = R$ 209,70']) assert.ok(fora.includes(x), x);
});

// ---------- juiz de fatos ----------

test('fatos: o juiz só classifica; quem decide o que passa é o código', () => {
  const base = comOficio(produto);
  const cai = (tipo, prova = null) => julgarEstudio([{ trecho: 'x', tipo, prova }], base).join();
  for (const tipo of ['conta', 'cena', 'opiniao', 'outro']) assert.equal(cai(tipo), '', tipo);
  assert.match(cai('numero'), /sem fonte/);
  assert.match(cai('preco'), /preço da Mazzi/);
  assert.match(cai('cliente'), /cliente/);
  assert.match(cai('resultado'), /promete resultado/);
  assert.equal(cai('regra', 'of.prontuario-vinte-anos'), '');
  assert.match(cai('regra'), /não está nos fatos do ofício/);
  assert.match(cai('regra', 'clin.agenda'), /não está nos fatos do ofício/, 'função do sistema não prova regra');
  assert.equal(cai('funcao', 'clin.agenda'), '');
  assert.match(cai('funcao', 'clin.nao-existe'), /não comprovam/);
  assert.match(cai('funcao', 'fiscal.nfce'), /proibido/);
});

test('fatos: o que a tela da peça mostra vira prova, e a data da peça vai para o juiz', async () => {
  const base = comOficio(produto);
  assert.match(provas(base, { telas: ['clinica-retornos'] }), /clin\.retornos: .*, no celular/);
  assert.doesNotMatch(provas(base, {}), /TELAS REAIS/);
  const vistos = [];
  const juiz = async (tarefa, texto) => { vistos.push(texto); return { afirmacoes: [], problemas: [] }; };
  const chamar = (juizFatos) => julgarTexto('peça', { item: { dia: '2027-01-04' }, base, material: {}, juizFatos, juizMarca: juiz });
  assert.deepEqual((await chamar(juiz)).motivos, []);
  assert.match(vistos[0], /04\/01\/2027, segunda/);
  assert.match((await chamar(async () => { throw new Error('caiu'); })).motivos.join(), /na dúvida, não posta/);
  await assert.rejects(chamar(async () => { throw Object.assign(new Error('limite'), { parar: true }); }), /limite/, 'limite de uso para a rodada, não reprova a peça');
});

// ---------- gancho e repetição ----------

const antiga = (dia, gancho, extra = {}) => assinaturaDe({ dia, id: 'A', tipo: 'carrossel', ramo: 'restaurante', gancho, tema: 'x', fatos: ['rest.caixa'], ...extra });

test('gancho: o que a régua antiga reprovava passa; a pergunta de sempre cai pelo tipo e pela palavra gasta', () => {
  for (const g of ['Quanto vale um grama?', '23h41. Porta fechada. Agenda aberta.', 'Toda manhã, alguém levanta uma porta.']) assert.deepEqual(checarGanchoEstudio(g, {}).motivos, [], g);
  const recentes = [antiga('2026-12-23', 'Seu caixa ainda fecha no caderno?'), antiga('2026-12-21', 'Sua comissão ainda mora no caderno?'), antiga('2026-12-19', 'O estoque está no caderno?')];
  const r = checarGanchoEstudio('Sua escala ainda está no caderno?', { recentes });
  assert.equal(r.tipo, 'pergunta');
  assert.match(r.motivos.join('\n'), /tipo "pergunta"/);
  assert.match(checarGanchoEstudio('Dez minutos. O caderno fechou.', { recentes }).motivos.join('\n'), /palavra gasta \(caderno/);
  assert.match(checarGanchoEstudio('Mais organização para você', {}).motivos.join('\n'), /nada que dê para ver/);
  assert.deepEqual(['Quanto vale um grama?', '23h41. Porta fechada.', 'Ninguém devia ver tudo.', 'O prato pesa. O caixa já sabe.', 'Pese um prato vazio.'].map(tipoDeGancho), ['pergunta', 'hora', 'negacao', 'contraste', 'ordem']);
});

test('repetição: a mesma ideia com outras palavras é a mesma peça; ideia, formato e função novos não', () => {
  const velha = antiga('2026-12-28', 'Quanto custa a comanda rasurada?', { estudio: { formato: 'editorial', pilar: 'oficio', argumento: 'conta-exata', telas: ['restaurante-pesar'], clipes: [], objetos: ['prato'] } });
  const nova = { ...velha, dia: SEMANA, id: 'B', gancho: 'Quanto vale um grama?' };
  assert.match(motivosDeRepeticao(nova, [velha]).join(), /parecida demais com a de 2026-12-28.*a mesma ideia, o mesmo formato/);
  assert.deepEqual(motivosDeRepeticao({ ...nova, dia: '2027-03-01' }, [velha]), [], 'depois de 6 semanas pode voltar');
  const outra = { ...nova, argumento: 'quem-volta', formato: 'tela-viva', fatos: ['clin.retornos'], tipoGancho: 'cena', material: ['clinica-retornos'], ramo: 'clinica' };
  assert.deepEqual(motivosDeRepeticao(outra, [velha]), []);
  assert.deepEqual(motivosDeRepeticao({ ...nova, tipo: 'stories' }, [velha]), [], 'stories só compara com stories');
  assert.equal(semelhanca(velha, velha).nota, 1);
});

test('repetição: o que está escrito também conta, com outro rótulo, em outro formato e em qualquer época', () => {
  const { item, conteudo } = piloto('GRAMA');
  const saiu = assinaturaDe({ ...item, dia: '2026-10-05', id: 'A', tipo: 'carrossel', gancho: conteudo.gancho, legenda: conteudo.legenda });
  const nova = { ...item, id: 'B', tipo: 'imagem', formato: 'cartaz', argumento: 'decisao-do-dono', gancho: 'A louça também sobe na balança.', legenda: conteudo.legenda.replace('Salva esse post', 'Guarda esse post') };
  assert.match(motivosDeRepeticao(nova, [saiu]).join(), /a legenda é quase a mesma da peça de 2026-10-05/);
  assert.match(motivosDeRepeticao({ ...nova, tipo: 'stories', legenda: '', gancho: 'Quanto vale um grama' }, [saiu]).join(), /o gancho é quase o da peça/);
  const hoje = (gancho, dia) => motivosDeRepeticao({ ...nova, legenda: '', gancho }, [{ ...saiu, dia }]).join();
  assert.match(hoje('Quanto vale 1 grama de prato?', '2026-12-28'), /o gancho é quase/, 'parecido: descansa 6 semanas');
  assert.equal(hoje('Quanto vale 1 grama de prato?', '2026-10-05'), '');
  const credito = '\n\nModelos 3D: Fridqeir (Sketchfab, CC BY 4.0)\n\n#restaurante #selfservice';
  assert.deepEqual(motivosDeRepeticao({ ...nova, legenda: `Curta e nova.${credito}` }, [{ ...saiu, legenda: `Outra coisa.${credito}` }]), [], 'crédito e hashtag não contam');
});

test('repetição: a mesma regra do ofício é a mesma aula, com outro gancho, outra ideia e em outro formato', () => {
  const aula = (dia, gancho, estudio) => antiga(dia, gancho, { fatos: [], estudio: { formato: 'letreiro', pilar: 'oficio', argumento: 'regra-do-jogo', oficio: ['of.caixa-nao-serve'], ...estudio } });
  const saiu = aula('2026-12-28', 'Quem cobra não serve.');
  const nova = { ...aula(SEMANA, 'A mão do troco não pega no pão.', { formato: 'editorial', argumento: 'quem-faz-o-que' }), id: 'B' };
  assert.match(motivosDeRepeticao(nova, [saiu]).join(), /a regra of\.caixa-nao-serve já foi a aula da peça de 2026-12-28/);
  assert.match(motivosDeRepeticao({ ...nova, tipo: 'stories' }, [saiu]).join(), /já foi a aula/, 'nos stories também');
  assert.deepEqual(motivosDeRepeticao({ ...nova, dia: '2027-02-08' }, [saiu]), [], 'depois de 6 semanas pode voltar');
  assert.deepEqual(motivosDeRepeticao({ ...nova, pilar: 'demonstracao' }, [saiu]), [], 'de passagem, numa peça que não é a aula, pode');
  assert.deepEqual(descansando({ pecas: [saiu], semana: SEMANA }).filter((d) => d.tipo === 'regra'), [{ tipo: 'regra', nome: 'of.caixa-nao-serve', livre: '2027-02-08' }], 'quem planeja fica sabendo antes');
});

test('descanso: pilar, ideia e formato esperam a vez; quem planeja uma ideia não volta para a do papel', () => {
  const ontem = antiga('2027-01-03', 'Pese um prato vazio.', { estudio: { formato: 'cartaz', pilar: 'posicao', argumento: 'conta-exata' } });
  const nova = { ...ontem, dia: SEMANA, id: 'B' };
  assert.equal(motivosDeDescanso(nova, [ontem]).length, 3);
  assert.deepEqual(motivosDeDescanso({ ...nova, dia: '2027-02-20' }, [ontem]), []);
  assert.match(desviouDaIdeia('conta-exata', 'O caderno sumiu, o papel rasgou e ninguém anotou.').join(), /tecla do papel/);
  assert.deepEqual(desviouDaIdeia('conta-exata', 'O prato pesa, a conta fecha.'), []);
  assert.equal(menosUsada(['porta', 'fachada'], [{ formato: 'tela-viva', abertura: 'porta', dia: '2027-01-01' }], 'tela-viva'), 'fachada');
});

test('descanso: dois conjuntos de stories seguidos não saem na mesma linguagem, para trás nem para a frente', () => {
  const story = (dia, formato) => ({ ...antiga(dia, `Quadro de ${dia}`), tipo: 'stories', id: `S${dia}`, formato });
  const nova = story('2027-01-06', 'pergunta-na-porta');
  assert.match(motivosDeDescanso(nova, [story('2027-01-04', 'pergunta-na-porta')]).join(), /stories de 2027-01-04 .*"pergunta-na-porta"/);
  assert.match(motivosDeDescanso(nova, [story('2027-01-08', 'pergunta-na-porta')]).join(), /stories de 2027-01-08/, 'a que ainda vai sair também conta');
  assert.deepEqual(motivosDeDescanso(nova, [story('2027-01-05', 'um-minuto'), story('2027-01-04', 'pergunta-na-porta')]), [], 'com outra no meio pode');
  assert.deepEqual(motivosDeDescanso(nova, [story('2026-12-20', 'pergunta-na-porta')]), [], 'depois de uma semana sem stories, ninguém lembra');
});

test('histórico: a peça do ensaio não some atrás da "A" que já existe na semana de verdade, e a mesma peça conta uma vez', () => {
  const [banco, ensaio] = [tmp(), tmp()];
  const agenda = (raiz, pecas) => { mkdirSync(path.join(raiz, 'semanas', SEMANA), { recursive: true }); writeFileSync(path.join(raiz, 'semanas', SEMANA, 'agenda.json'), JSON.stringify({ semana: SEMANA, pecas })); };
  const daRotina = { id: 'A', dia: SEMANA, tipo: 'carrossel', gancho: 'Seu caixa ainda fecha no caderno?' };
  agenda(banco, [daRotina]);
  agenda(ensaio, [daRotina, { id: 'A', dia: '2027-01-05', tipo: 'carrossel', gancho: 'Dois marmitex. E o mouse nem mexeu.' }]);
  assert.deepEqual(historico([banco, ensaio]).map((p) => p.gancho), ['Dois marmitex. E o mouse nem mexeu.', 'Seu caixa ainda fecha no caderno?']);
});

// ---------- plano ----------

const doPlano = (dia, horario, id, extra = {}) => { const { item } = piloto(id); const { id: _, ...resto } = item; return { ...resto, dia, horario, angulo: `${item.tema}: a cena inteira, do gancho até o fim da peça`, ...extra }; };
const semanaBoa = () => ({ porque: 'variada', pecas: [
  doPlano('2027-01-04', '18:40', 'TERMO'), doPlano('2027-01-05', '11:40', 'GRAMA'), doPlano('2027-01-07', '18:40', 'CHAVE', { exploracao: true, ramo: 'barbearia' }), doPlano('2027-01-09', '11:40', 'TECLADO', { gancho: 'Três teclas. Pedido pronto.' }),
  doPlano('2027-01-04', '07:40', 'DIA'), doPlano('2027-01-06', '07:40', 'ATRASO'), doPlano('2027-01-08', '07:40', 'LEMBRETE'),
] });
const telas = produto.ramos.flatMap((r) => telasPara(r, produto));
const regras = (plano, extra = {}) => regrasDoPlanoEstudio(plano, { semana: SEMANA, config: doEstudio(config), produto, pecas: [], telas, ...extra });

test('plano: uma semana com pilares, formatos e ganchos diferentes é aceita', () => {
  assert.deepEqual(regras(semanaBoa()), []);
});

test('plano: a semana de antes (mesma ideia, mesma pergunta) é recusada com os motivos', () => {
  const p = semanaBoa();
  p.pecas[1] = { ...p.pecas[0], dia: '2027-01-05', gancho: 'Seu termo ainda some na gaveta?' };
  const m = regras(p).join('\n');
  assert.match(m, /parecida demais/);
  assert.match(m, /descansa/);
  const semSistema = semanaBoa();
  for (const x of semSistema.pecas) if (x.pilar === 'demonstracao') Object.assign(x, { pilar: 'posicao', objetivo: 'alcance' });
  assert.match(regras(semSistema).join('\n'), /falta uma peça de demonstração/);
  const lancou = semanaBoa();
  lancou.pecas[0].pilar = 'lancamento';
  assert.match(regras(lancou).join('\n'), /lançamento só com função que acabou de entrar/);
  const doOutro = semanaBoa();
  doOutro.pecas[1].ramo = 'clinica';
  assert.match(regras(doOutro).join('\n'), /fato do ofício é de outro ramo/);
});

test('plano da reserva: cobra o tipo pedido e não aceita ideia que já está guardada', () => {
  const { dia, horario, exploracao, ...termo } = doPlano(SEMANA, '07:40', 'TERMO');
  const tipos = ['reel'];
  assert.deepEqual(regrasDaReserva({ pecas: [termo] }, { tipos, pecas: [], telas }), []);
  assert.match(regrasDaReserva({ pecas: [termo] }, { tipos: ['carrossel'], pecas: [], telas }).join(), /precisa ser carrossel/);
  const { item, conteudo } = piloto('TERMO');
  const guardada = assinaturaDe({ ...item, tipo: 'reel', gancho: conteudo.gancho, estudio: { formato: item.formato, pilar: item.pilar, argumento: item.argumento } });
  assert.match(regrasDaReserva({ pecas: [termo] }, { tipos, pecas: [guardada], telas }).join(), /o gancho é quase o da peça/);
  assert.match(regrasDaReserva({ pecas: [termo] }, { tipos, pecas: [{ ...guardada, gancho: 'Nada de prancheta no colo.' }], telas }).join(), /parecida demais/);
});

test('plano: formato que só mostra o que está pronto não aceita função sem material', () => {
  const troca = (id, extra) => { const p = semanaBoa(); const k = p.pecas.findIndex((x) => x.tema === piloto(id).item.tema); p.pecas[k] = { ...p.pecas[k], ...extra }; return regras(p).join('\n'); };
  assert.equal(funcoesQueMostra('editorial', 'clinica', telas), null, 'formato livre');
  assert.deepEqual([...funcoesQueMostra('passo-na-tela', 'clinica', telas)].sort(), ['clin.anamnese-termo', 'clin.lembrete-1-clique']);
  assert.match(troca('TECLADO', { fatos: ['rest.estoque'] }), /só tem material pronto para rest\.caixa/);
  assert.match(troca('TERMO', { formato: 'maquete', ramo: 'clinica' }), /em clinica, este formato só tem material pronto para nenhuma função/);
  const pedido = promptPlanoEstudio({ semana: SEMANA, config: doEstudio(config), produto, pecas: [], formatos: formatosProntos(produto.ramos), telas });
  assert.match(pedido, /- maquete .*Só tem material pronto para: restaurante \(rest\.balanca/);
});

test('plano: a ideia que já está pronta na reserva não é feita de novo, e quem planeja vê o que está guardado', () => {
  const guardar1 = (id) => { const { item, conteudo } = piloto(id); return assinaturaDe({ ...item, dia: SEMANA, id: `r-${id}`, tipo: FORMATOS[item.formato].tipo, gancho: conteudo.gancho, guardada: true, estudio: { formato: item.formato, pilar: item.pilar, argumento: item.argumento } }); };
  const prontas = [{ ...guardar1('SERVE'), guardada: true }];
  assert.deepEqual(regras(semanaBoa(), { guardadas: prontas }), [], 'o que é outra ideia passa, e o que está guardado não conta no descanso');
  const p = semanaBoa();
  p.pecas[2] = { ...p.pecas[2], formato: 'letreiro', pilar: 'oficio', argumento: 'quem-faz-o-que', objetivo: 'alcance', ramo: 'restaurante', fatos: ['of.caixa-nao-serve'], gancho: 'Quem cobra não monta marmita.', exploracao: true };
  assert.deepEqual(regras(p).filter((x) => /aula|parecida|gancho é quase/.test(x)), []);
  assert.match(regras(p, { guardadas: prontas }).join('\n'), /já foi a aula da peça guardada na reserva \("Quem cobra não serve\."\)/);
  const pedido = promptPlanoEstudio({ semana: SEMANA, config: doEstudio(config), produto, pecas: [], guardadas: prontas, formatos: formatosProntos(produto.ramos), telas });
  assert.match(pedido, /JÁ PRONTAS NA RESERVA[^\n]*\n- letreiro .*"Quem cobra não serve\."/);
  assert.doesNotMatch(promptPlanoEstudio({ semana: SEMANA, config: doEstudio(config), produto, pecas: [], formatos: formatosProntos(produto.ramos), telas }), /JÁ PRONTAS/);
});

test('telas: a data e os itens que aparecem na foto são fixos, e quem planeja e quem escreve ficam sabendo', () => {
  const pedido = promptPlanoEstudio({ semana: SEMANA, config: doEstudio(config), produto, pecas: [], formatos: formatosProntos(produto.ramos), telas });
  assert.match(pedido, /A data, a hora e os itens que aparecem na tela são fixos/);
  for (const id of ['clinica-hoje', 'clinica-agenda', 'clinica-agenda-pc']) assert.match(TELAS[id].mostra, /segunda, 28 de dezembro/, id);
  assert.match(TELAS['restaurante-estoque'].mostra, /só o feijão está acabando/);
  for (const id of ['barbearia-agenda', 'barbearia-agenda-pc', 'barbearia-marcar', 'barbearia-pacote']) assert.match(TELAS[id].mostra, /terça, 29 de dezembro/, id);
  const { item } = piloto('DIA');
  assert.match(promptEstudio(item, { produto }), /A data, a hora e os itens que aparecem na tela são fixos/);
});

test('datas: Páscoa, Dia das Mães e a virada de mês', () => {
  const d = datas('2027-01-01', '2027-06-30').map((x) => `${x.dia} ${x.ideia}`).join('\n');
  assert.match(d, /2027-03-26 Sexta-feira Santa/);
  assert.match(d, /2027-05-09 Dia das Mães/);
  assert.match(d, /2027-02-01 virou o mês/);
});

test('formatos: sem o clipe que ele precisa, o formato não é oferecido', () => {
  const prontos = formatosProntos(produto.ramos);
  assert.equal(prontos.includes('filme'), ['fechamento', ...produto.ramos.flatMap((r) => [`abertura-${r}`, `celular-${r}`])].every(temClipe));
  for (const [id, c] of Object.entries(CLIPES)) for (const f of c.funcoes) if (produto.ramos.includes(c.ramo)) assert.ok(produto.funcoes.some((x) => x.id === f && x.status === 'no_ar'), `${id}: ${f}`);
  assert.ok(FATOS_DO_OFICIO.every((f) => f.fonte && /^https:/.test(f.link)), 'fato do ofício tem fonte e endereço');
});

// ---------- ramo que o perfil ainda não divulga ----------

test('peça "comum": nem objeto, nem tela, nem palavra de ramo bloqueado; e a ética médica vale para ela', () => {
  const serve = new Set(['comum', ...produto.ramos]);
  assert.ok(objetosPara('comum', produto.ramos).every((o) => o.ramos.some((r) => serve.has(r))));
  assert.ok(objetosPara('comum', produto.ramos).length < Object.keys(OBJETOS).length, 'os do spa ficam de fora');
  assert.ok(telasPara('comum', { ...produto, funcoes: Object.values(TELAS).flatMap((t) => t.funcoes).map((id) => ({ id, status: 'no_ar' })) }).every((t) => produto.ramos.includes(t.ramo)));
  const { item, conteudo } = piloto('PORTA');
  const motivos = (gancho) => conferirTexto({ ...item, ramo: 'comum' }, { ...conteudo, gancho }, { config, pecas: [] }).motivos.join();
  assert.match(motivos('No spa, a porta sobe às nove.'), /ainda não divulga/);
  assert.doesNotMatch(motivos('Na barbearia, a porta sobe às nove.'), /ainda não divulga/);
  const cfm = motivosDaRevisao({ problemas: [], notas: boas, sugestoes: [], cfm: [{ trecho: 'pele lisa', motivo: 'promete resultado' }] }, { texto: 'A pele lisa em três sessões.', limites: { minimo: 5, media: 6.5, pisos: {} } });
  assert.equal(cfm.motivos.length, 1);
});

// ---------- produção de ponta a ponta ----------

const contexto = (cerebro, extra = {}) => { const saida = tmp(); return { raiz: RAIZ, saida, semana: SEMANA, produto, config, cerebro, usados: [], hoje: SEMANA, registrar: criarRegistro(saida), pecas: [], fns: { capturar: capturaFalsa }, ...extra }; };
const itemDe = (id) => ({ ...piloto(id).item, tipo: FORMATOS[piloto(id).item.formato].tipo });

test('produção: o plano do estúdio vai pelo estúdio e a peça sai com a impressão digital e o crédito', async () => {
  const cerebro = cerebroFalso([piloto('GRAMA').conteudo]);
  const r = await produzirPeca(itemDe('GRAMA'), contexto(cerebro));
  assert.equal(r.status, 'aprovada', JSON.stringify(r.motivos));
  const e = validar(Peca, r.entrada, 'peça');
  assert.equal(e.estudio.formato, 'editorial');
  assert.equal(e.estudio.argumento, 'conta-exata');
  assert.ok(e.estudio.objetos.includes('prato'));
  assert.match(e.legenda, /Modelos 3D: .*\n\n#/s, 'o crédito entra antes das hashtags');
  assert.equal(cerebro.pedidos[0].ferramentas[0].name, 'conferir_peca');
});

test('produção: desligado o estúdio, a peça que ele planejou sai na hora pelo molde anterior', async () => {
  const cerebro = cerebroFalso([{}]);
  await produzirPeca(itemDe('GRAMA'), contexto(cerebro, { config: { ...config, estudio: false } }));
  assert.match(cerebro.pedidos[0].prompt, /^Escreva a peça abaixo/);
  assert.doesNotMatch(cerebro.pedidos[0].prompt, /undefined/);
});

test('produção: o diretor de arte reprova, o redator recebe o motivo e a segunda versão passa', async () => {
  const fraca = { problemas: [], notas: { ...boas, novidade: 3 }, sugestoes: [{ criterio: 'novidade', imagem: 1, motivo: 'a capa lembra a de ontem' }], cfm: [] };
  const cerebro = cerebroFalso([piloto('PORTA').conteudo], [fraca]);
  const r = await produzirPeca(itemDe('PORTA'), contexto(cerebro));
  assert.equal(r.status, 'aprovada');
  assert.equal(r.entrada.tentativas, 2);
  assert.match(cerebro.pedidos[1].prompt, /REPROVADA[\s\S]*a capa lembra a de ontem/);
});

test('produção: reprovou em todas e não há peça inédita guardada: ninguém posta', async () => {
  const ruim = { ...piloto('PORTA').conteudo, gancho: 'Mais organização para você' };
  const banco = tmp();
  const r = await produzirPeca(itemDe('PORTA'), contexto(cerebroFalso([ruim]), { reserva: criarReserva({ raiz: banco, produto, inedita: true }) }));
  assert.equal(r.status, 'pulada');
  assert.match(r.motivos.join(), /nada que dê para ver/);
});

// ---------- reserva inédita ----------

async function bancoCom(id) {
  const banco = tmp();
  const ctx = contexto(cerebroFalso([piloto(id).conteudo]));
  const { entrada } = await produzirPeca(itemDe(id), ctx);
  guardar(banco, entrada, path.join(ctx.saida, 'semanas', SEMANA), { rid: `r-${id.toLowerCase()}`, hoje: SEMANA });
  return banco;
}
const vaga = { id: 'C', dia: '2027-01-08', horario: '18:40', ramo: 'restaurante', tipo: 'carrossel' };

test('reserva: com o estúdio, peça usada não volta nunca e a do visual antigo não entra', async () => {
  const banco = await bancoCom('GRAMA');
  const reserva = criarReserva({ raiz: banco, saida: tmp(), produto, inedita: true });
  const pedir = (hoje, pecas = []) => reserva.pegar({ tipo: 'carrossel', item: vaga, semana: SEMANA, hoje, pecas });
  assert.equal(situacao(banco, { produto, hoje: SEMANA, inedita: true }).por.carrossel, 1);
  assert.deepEqual(guardadas(banco, SEMANA).map((g) => [g.dia, g.id, g.guardada, g.gancho]), [[SEMANA, 'r-grama', true, 'Quanto vale um grama?']]);
  const parecida = assinaturaDe({ ...lerReserva(banco)[0], dia: '2027-01-02', id: 'Z' });
  assert.equal(await pedir(SEMANA, [parecida]), null, 'parecida com a de anteontem: não sai');
  const semServir = situacao(banco, { produto, hoje: SEMANA, inedita: true, pecas: [parecida] });
  assert.deepEqual([semServir.total, semServir.faltamNovas.filter((t) => t === 'carrossel').length], [0, 2], 'e não conta no estoque: o banco repõe');
  const r = await pedir(SEMANA);
  assert.equal(r.entrada.dia, vaga.dia);
  assert.equal(r.entrada.estudio.formato, 'editorial', 'a impressão digital vai junto');
  assert.equal(await pedir('2028-01-04'), null);
  const [usada] = lerReserva(banco);
  assert.deepEqual(guardadas(banco, SEMANA), [], 'a que já saiu não está mais guardada');
  assert.match(motivosParaNaoUsar(usada, { produto, hoje: '2028-01-04', inedita: true }).join(), /repetida não volta/);
  assert.match(motivosParaNaoUsar({ ...usada, usada_em: [], estudio: undefined }, { produto, hoje: SEMANA, inedita: true }).join(), /visual antigo/);
  assert.deepEqual(motivosParaNaoUsar(usada, { produto, hoje: '2028-01-04' }), [], 'com o estúdio desligado, vale o descanso de antes');
  assert.equal(menosParecidas([usada], vaga, []).length, 1);
});

test('reserva: não entra a que lembra uma peça da semana que ainda vai ser produzida', async () => {
  const banco = await bancoCom('GRAMA');
  const cobrir = async (amanha) => {
    const { saida, ...ctx } = contexto(cerebroFalso([{}]));
    mkdirSync(path.join(saida, 'semanas', SEMANA), { recursive: true });
    writeFileSync(path.join(saida, 'semanas', SEMANA, 'plano.json'), JSON.stringify({ semana: SEMANA, pecas: [vaga, { ...amanha, id: 'D', dia: '2027-01-09' }] }));
    return cobrirComReserva({ ...ctx, saida, desde: vaga.dia, ate: vaga.dia, reserva: criarReserva({ raiz: banco, saida, produto, inedita: true, marcar: false }) });
  };
  assert.deepEqual(await cobrir({ ...itemDe('GRAMA'), gancho: 'Um grama a mais em cada prato.' }), { cobertas: [], descobertas: ['C'] }, 'a de amanhã é a mesma ideia: na dúvida, não posta');
  assert.deepEqual(await cobrir(itemDe('TERMO')), { cobertas: ['C'], descobertas: [] });
});

test('reserva: o banco se enche com ideias do planejador, uma por tipo que falta', async () => {
  const banco = tmp();
  const { dia, horario, exploracao, id, ...grama } = piloto('GRAMA').item;
  const plano = { pecas: [{ ...grama, angulo: 'a conta de um grama a mais em cada prato, do prato ao total do mês' }] };
  const cerebro = cerebroFalso([plano, piloto('GRAMA').conteudo]);
  const { saida, ...ctx } = contexto(cerebro);
  delete ctx.pecas;
  const feitas = await encherReserva({ ...ctx, saida, raiz: RAIZ, banco, maximo: 1, capturar: capturaFalsa });
  assert.deepEqual(feitas.map((f) => f.status), ['aprovada'], JSON.stringify(feitas));
  assert.equal(cerebro.pedidos[0].etapa, 'planejar:reserva');
  assert.equal(lerReserva(banco)[0].estudio.formato, 'editorial');
  assert.equal(existsSync(path.join(saida, 'semanas')), false);
});

// ---------- diretor de arte e medidas do vídeo ----------

test('revisão: piso por critério, média, defeito visível e CFM só com trecho que existe', () => {
  const limites = { minimo: 5, media: 6.5, pisos: { novidade: 6 } };
  const r = (extra) => ({ problemas: [], notas: boas, sugestoes: [], cfm: [], ...extra });
  const motivos = (extra) => motivosDaRevisao(r(extra), { texto: 'A agenda abre às oito.', limites }).motivos;
  assert.deepEqual(motivos({}), []);
  assert.equal(motivos({ notas: { ...boas, novidade: 5 } }).length, 1);
  assert.equal(motivos({ notas: Object.fromEntries(Object.keys(boas).map((c) => [c, 6])) }).length, 1, 'tudo 6 é correto e esquecível');
  assert.equal(motivos({ cfm: [{ trecho: 'pele perfeita', motivo: 'promessa' }] }).length, 0, 'trecho inventado pelo juiz não reprova');
  assert.equal(motivos({ cfm: [{ trecho: 'A agenda abre às oito.', motivo: 'teste' }] }).length, 1);
});

test('medidas: tela preta, imagem parada e silêncio no meio reprovam; o fim pode parar', () => {
  const log = 'black_start:3.1 black_end:3.9 black_duration:0.8\nlavfi.freezedetect.freeze_start: 6\nlavfi.freezedetect.freeze_end: 8.2\nfreeze_start: 21\nsilence_start: 10.5\nsilence_end: 12.4 | silence_duration: 1.9';
  const m = lerMedidas(log, 23);
  assert.deepEqual(m, ['vídeo: tela preta de 3.1 a 3.9 s', 'vídeo: imagem parada de 6.0 a 8.2 s', 'vídeo: silêncio de 10.5 a 12.4 s']);
  const medir = (r) => medirVideo('x.mp4', { duracao: 20 }, { rodar: () => r }).join();
  assert.equal(medir({ status: 0, stderr: '' }), '');
  assert.match(medir({ status: 1, stderr: 'Invalid data' }), /não deu para medir/);
  assert.match(medir({ status: null, error: { code: 'ENOENT' } }), /ENOENT/, 'sem ffmpeg ninguém aprova vídeo no escuro');
});

// ---------- aprendizado ----------

test('aprendizado: conta por pilar e formato, corrige o tempo assistido pela duração e mostra o que ficou', () => {
  const raiz = tmp();
  const dir = path.join(raiz, 'semanas', SEMANA);
  mkdirSync(dir, { recursive: true });
  mkdirSync(path.join(raiz, 'metricas'));
  const reel = (id, dia, duracao_s) => ({ id, dia, tipo: 'reel', gancho: `reel ${id}`, arquivos: [], estudio: { formato: 'tela-viva', pilar: 'demonstracao', argumento: 'como-funciona', tipoGancho: 'cena', telas: [], clipes: [], objetos: [], duracao_s } });
  const pecas = [reel('A', '2027-01-04', 12), reel('B', '2027-01-06', 48)];
  writeFileSync(path.join(dir, 'agenda.json'), JSON.stringify({ semana: SEMANA, produtor: 'agente', pecas }));
  writeFileSync(path.join(dir, 'publicado.json'), JSON.stringify({ A: { em: '2027-01-04T21:40:00Z', ids: ['1'], completo: true }, B: { em: '2027-01-06T21:40:00Z', ids: ['2'], completo: true } }));
  const linha = (id, saved) => JSON.stringify({ coletado_em: '2027-01-12T12:00:00Z', media_id: id, idade_d: 7, metricas: { reach: 100, saved, shares: 0, ig_reels_avg_watch_time: 6000, reels_skip_rate: 41.2 } });
  writeFileSync(path.join(raiz, 'metricas', '2027-01.jsonl'), `${linha('1', 2)}\n${linha('2', 0)}\n`);
  const ps = notas(postsComMetricas(raiz));
  assert.deepEqual(ps.map((p) => [p.pilar, p.formato, p.retencao]), [['demonstracao', 'tela-viva', 0.5], ['demonstracao', 'tela-viva', 0.125]]);
  assert.equal(ps[0].alcance - 6, 100 + 120, '6 s de 12 valem o dobro de 6 s de 24');
  assert.equal(ps[1].alcance, 100 + 30);
  const texto = oQueFicou(ps).join('\n');
  assert.match(texto, /mais segurou, "reel A" 6\.0 s \(50% do vídeo\), 41% pularam/);
  assert.match(texto, /Salvamentos: 2 \("reel A" 2\)/);
  const muitos = Array.from({ length: 12 }, (_, i) => ({ ...ps[0], chave: `s${i % 3}/A`, dia: `2027-01-${10 + i}`, idade: 7, nota: i % 2 ? 2 : 0.5, formato: i % 2 ? 'tela-viva' : 'cartaz' }));
  const { estado } = ajustar({ pesos: {}, amostras: {} }, muitos, '2027-01-25');
  assert.equal(estado.pesos.formato['tela-viva'], 1.2);
  assert.equal(estado.pesos.formato.cartaz, 0.8);
});

test('relatório: a variedade do feed aparece em números', () => {
  const pecas = [antiga('2026-12-20', 'Seu caixa ainda fecha no caderno?'), antiga('2026-12-18', 'Sua comanda sumiu?'), antiga('2026-12-16', 'Seu estoque está no papel?', { origem: 'reserva' })];
  const v = variedade(pecas, '2026-12-23').join('\n');
  assert.match(v, /Ideias: 1 em 3 peças; o que mais voltou foi "registro-perdido" \(3\)/);
  assert.match(v, /Tipos de gancho: 1 em 3/);
  assert.match(v, /repetidas da reserva: 1/);
  assert.deepEqual(variedade(pecas.slice(0, 2), '2026-12-23'), []);
});

test('schema da agenda: a impressão digital é opcional e a duração mínima fica entre 12 e 20', () => {
  const base = { id: 'A', dia: SEMANA, tipo: 'reel', arquivos: ['a.mp4x'], tema: 'abc', gancho: 'abc' };
  validar(Peca, base, 'antiga');
  assert.throws(() => validar(Peca, { ...base, duracao_min: 5 }, 'curta'), /duracao_min/);
  assert.ok(z.toJSONSchema(materialDaPeca(piloto('GRAMA').item, produto).schema, { target: 'draft-7' }), 'o schema do formato vira JSON Schema para o SDK');
});
