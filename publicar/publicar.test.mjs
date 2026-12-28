import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { publicar, escolherPecas, hojeEmSaoPaulo, conferirConta } from './publicar.mjs';
import { validarSemana, validarLegenda, tamanhoJpeg } from './validar.mjs';

const SEMANA = '2026-11-09';
const TOKEN = 'TOKEN-SECRETO-123';
const IG = '1784';
const VIDEO_OK = () => ({ largura: 1080, altura: 1920, codec: 'h264', audio: true, duracao: 24 });
const LEGENDA_A = 'Paciente que falta.\n\nChama no WhatsApp (link na bio).';

function jpeg(largura, altura) {
  const b = Buffer.alloc(21);
  b.set([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08]);
  b.writeUInt16BE(altura, 7);
  b.writeUInt16BE(largura, 9);
  b.set([0xff, 0xd9], 19);
  return b;
}

function escreverSemana(raiz, semana, { publicado, mudar } = {}) {
  const dir = path.join(raiz, 'semanas', semana);
  mkdirSync(dir, { recursive: true });
  const nomes = (id, n) => Array.from({ length: n }, (_, i) => `${semana}-${id}-0${i + 1}.jpg`);
  const mais = (d) => { const x = new Date(`${semana}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
  const pecas = [
    { id: 'A', dia: mais(0), tipo: 'carrossel', arquivos: nomes('A', 3), legenda: LEGENDA_A, tema: 'clínica · paciente que falta', gancho: 'Ela marcou e sumiu?' },
    { id: 'S1', dia: mais(0), tipo: 'stories', arquivos: nomes('S1', 5) },
    { id: 'REEL', dia: mais(2), tipo: 'reel', arquivos: [`${semana}-REEL.mp4`], legenda: 'Caixa que não fecha. Chama no WhatsApp (link na bio).', capa_ms: 2500 },
    { id: 'S2', dia: mais(2), tipo: 'stories', arquivos: nomes('S2', 4) },
    { id: 'B', dia: mais(4), tipo: 'carrossel', arquivos: nomes('B', 2), legenda: 'Pedido que some. Chama no WhatsApp (link na bio).' },
    { id: 'S3', dia: mais(4), tipo: 'stories', arquivos: nomes('S3', 4) },
  ];
  for (const p of pecas) {
    for (const a of p.arquivos) {
      writeFileSync(path.join(dir, a), p.tipo === 'reel' ? 'mp4' : p.tipo === 'carrossel' ? jpeg(1080, 1350) : jpeg(1080, 1920));
    }
  }
  const agenda = { semana, pecas };
  mudar?.(agenda, dir);
  writeFileSync(path.join(dir, 'agenda.json'), JSON.stringify(agenda));
  if (publicado) writeFileSync(path.join(dir, 'publicado.json'), JSON.stringify(publicado));
  return dir;
}

function montar(opcoes) {
  const raiz = mkdtempSync(path.join(tmpdir(), 'mazzi-ig-'));
  mkdirSync(path.join(raiz, 'guia'));
  writeFileSync(path.join(raiz, 'guia', 'log.md'), '# Log\n\nTexto.\n\n- 30/10/2026 · PUBLICADO · antigo\n');
  const dir = escreverSemana(raiz, SEMANA, opcoes);
  return { raiz, dir };
}

const lerPublicado = (dir) => JSON.parse(readFileSync(path.join(dir, 'publicado.json'), 'utf8'));

/**
 * Meta falsa + raw do GitHub. Opções:
 *  status(id) → status_code de cada contêiner (padrão FINISHED)
 *  publish(n) → 'ok' | 'erro' | 'rede' para a n-ésima chamada de media_publish
 *  feed → posts devolvidos em GET /{ig}/media
 *  rawStatus → resposta do GitHub para as mídias: um número, ou (n) => número para a n-ésima consulta
 */
function metaFalsa({ status = () => 'FINISHED', publish = () => 'ok', feed = [], conta = 'ok', rawStatus = 200, prefixo = 'c', limite = [0, 50] } = {}) {
  const chamadas = [];
  let n = 0;
  let publicacoes = 0;
  let consultas = 0;
  const fetch = async (url, opcoes = {}) => {
    const metodo = opcoes.method ?? 'GET';
    const corpo = opcoes.body ? Object.fromEntries(new URLSearchParams(opcoes.body.toString())) : null;
    chamadas.push({ url, metodo, corpo, headers: opcoes.headers });
    const json = (s, j) => ({ ok: s < 400, status: s, json: async () => j });
    if (url.startsWith('https://raw.githubusercontent.com/')) return { status: typeof rawStatus === 'function' ? rawStatus(++consultas) : rawStatus };
    const u = new URL(url);
    const partes = u.pathname.split('/').filter(Boolean); // [v25.0, ...]
    if (metodo === 'POST' && u.pathname.endsWith('/media')) return json(200, { id: `${prefixo}${++n}` });
    if (metodo === 'POST' && u.pathname.endsWith('/media_publish')) {
      const r = publish(++publicacoes);
      if (r === 'rede') throw new TypeError('fetch failed');
      if (r === 'erro') return json(400, { error: { message: `Invalid token ${TOKEN}`, code: 190, fbtrace_id: 'abc' } });
      return json(200, { id: `m${++n}` });
    }
    if (metodo === 'GET' && partes.length === 2 && partes[1] === IG) {
      return conta === 'ok' ? json(200, { id: IG, username: 'mazzisystems' }) : json(401, { error: { message: 'Error validating access token', code: 190 } });
    }
    if (metodo === 'GET' && partes.length === 3 && partes[2] === 'media') return json(200, { data: feed });
    if (metodo === 'GET' && partes[2] === 'content_publishing_limit') return json(200, { data: [{ quota_usage: limite[0], config: { quota_total: limite[1], quota_duration: 86400 } }] });
    if (metodo === 'GET') return json(200, { status_code: status(partes.at(-1)) });
    return json(404, { error: { message: 'rota desconhecida' } });
  };
  const meta = () => chamadas.filter((c) => c.url.startsWith('https://graph.facebook.com/'));
  return {
    fetch,
    chamadas,
    meta,
    raw: () => chamadas.filter((c) => c.url.startsWith('https://raw.githubusercontent.com/')),
    posts: () => meta().filter((c) => c.metodo === 'POST'),
    publicacoes: () => meta().filter((c) => c.url.endsWith('/media_publish')),
  };
}

const rodar = (raiz, hoje, extra = {}) => publicar({
  raiz, hoje, env: { META_TOKEN: TOKEN, IG_USER_ID: IG }, esperar: async () => {}, sondar: VIDEO_OK, log: () => {}, ...extra,
});

// ---------- validador ----------

test('validador aceita a semana montada e mede JPEG', () => {
  const { dir } = montar();
  assert.deepEqual(validarSemana(dir, { sondar: VIDEO_OK }), []);
  assert.deepEqual(tamanhoJpeg(jpeg(1080, 1350)), { largura: 1080, altura: 1350 });
});

test('validador pega medida errada, dia errado, peça faltando e palavra proibida', () => {
  const { dir } = montar({
    mudar: (agenda, d) => {
      writeFileSync(path.join(d, `${SEMANA}-A-01.jpg`), jpeg(1080, 1080));
      agenda.pecas.find((p) => p.id === 'B').dia = '2026-11-12';
      agenda.pecas.find((p) => p.id === 'REEL').legenda = 'Agora com NFC-e — e mais #a #b #c #d';
      agenda.pecas = agenda.pecas.filter((p) => p.id !== 'S3');
    },
  });
  const erros = validarSemana(dir, { sondar: VIDEO_OK }).join('\n');
  assert.match(erros, /A-01\.jpg é 1080x1080/);
  assert.match(erros, /B: dia 2026-11-12, esperado 2026-11-13/);
  assert.match(erros, /falta a peça S3/);
  assert.match(erros, /NFC-e/);
  assert.match(erros, /travessão/);
  assert.match(erros, /4 hashtags/);
});

test('reel de 42 s só passa com duracao_max; duracao_max fora de 30–180 é erro', () => {
  const longo = () => ({ ...VIDEO_OK(), duracao: 42 });
  const reel = (mudarReel) => montar({ mudar: (agenda) => mudarReel(agenda.pecas.find((p) => p.id === 'REEL')) }).dir;
  assert.match(validarSemana(reel(() => {}), { sondar: longo }).join('\n'), /42s \(20 a 30\)/);
  assert.deepEqual(validarSemana(reel((p) => { p.duracao_max = 45; }), { sondar: longo }), []);
  assert.deepEqual(validarSemana(reel((p) => { p.duracao_max = 120; }), { sondar: longo }), []);
  assert.match(validarSemana(reel((p) => { p.duracao_max = 200; }), { sondar: longo }).join('\n'), /duracao_max só vale para reel/);
});

test('reel de 14 s só passa com duracao_min; duracao_min fora de 12–20 é erro', () => {
  const curto = () => ({ ...VIDEO_OK(), duracao: 14 });
  const reel = (mudarReel) => montar({ mudar: (agenda) => mudarReel(agenda.pecas.find((p) => p.id === 'REEL')) }).dir;
  assert.match(validarSemana(reel(() => {}), { sondar: curto }).join('\n'), /14s \(20 a 30\)/);
  assert.deepEqual(validarSemana(reel((p) => { p.duracao_min = 12; }), { sondar: curto }), []);
  assert.match(validarSemana(reel((p) => { p.duracao_min = 5; }), { sondar: curto }).join('\n'), /duracao_min só vale para reel/);
});

// Reel avulso (AV1, AV2...): os vídeos fixados do perfil, fora do rodízio da semana.
const comAvulso = (mudarAv = () => {}) => montar({
  mudar: (agenda, d) => {
    const av = { id: 'AV1', dia: '2026-11-10', tipo: 'reel', arquivos: [`${SEMANA}-AV1.mp4`], legenda: 'O que é a Mazzi. Chama no WhatsApp (link na bio).', capa_ms: 2300 };
    mudarAv(av);
    writeFileSync(path.join(d, av.arquivos[0]), 'mp4');
    agenda.pecas.push(av);
  },
});

test('reel avulso: passa em qualquer dia da semana e não é peça obrigatória', () => {
  assert.deepEqual(validarSemana(comAvulso().dir, { sondar: VIDEO_OK }), []);
  const erros = validarSemana(comAvulso((av) => { av.dia = '2026-11-16'; av.tipo = 'carrossel'; }).dir, { sondar: VIDEO_OK }).join('\n');
  assert.match(erros, /AV1: dia 2026-11-16, esperado entre 2026-11-09 e 2026-11-15/);
  assert.match(erros, /AV1: tipo "carrossel", esperado "reel"/);
  assert.match(validarSemana(comAvulso((av) => { av.id = 'XYZ'; }).dir, { sondar: VIDEO_OK }).join('\n'), /XYZ: id desconhecido/);
});

test('semana só de avulsos não cobra as peças do rodízio; misturada continua cobrando', () => {
  const soAvulsos = montar({ mudar: (agenda, d) => {
    agenda.pecas = [{ id: 'AV1', dia: SEMANA, tipo: 'reel', arquivos: [`${SEMANA}-AV1.mp4`], legenda: 'Fixado. Chama no WhatsApp (link na bio).' }];
    writeFileSync(path.join(d, `${SEMANA}-AV1.mp4`), 'mp4');
  } });
  assert.deepEqual(validarSemana(soAvulsos.dir, { sondar: VIDEO_OK }), []);
  const misturada = comAvulso((av) => av).dir;
  const agenda = JSON.parse(readFileSync(path.join(misturada, 'agenda.json'), 'utf8'));
  agenda.pecas = agenda.pecas.filter((p) => p.id !== 'S3');
  writeFileSync(path.join(misturada, 'agenda.json'), JSON.stringify(agenda));
  assert.match(validarSemana(misturada, { sondar: VIDEO_OK }).join('\n'), /falta a peça S3/);
});

test('reel avulso sai no dia dele, com legenda e capa, e fica registrado', async () => {
  const { raiz, dir } = comAvulso();
  const m = metaFalsa();
  const r = await rodar(raiz, '2026-11-10', { fetch: m.fetch });
  assert.deepEqual(r.erros, []);
  // Na terça saem S1 (story atrasado) e o avulso do dia; o carrossel A atrasado não, porque já tem feed no dia
  // (no máximo 1 post de feed por dia). O REEL da semana só na quarta.
  assert.deepEqual(r.publicadas.map((p) => p.peca), [`${SEMANA}/S1`, `${SEMANA}/AV1`]);
  const reel = m.posts().find((c) => c.corpo?.video_url?.endsWith('AV1.mp4'));
  assert.equal(reel.corpo.media_type, 'REELS');
  assert.equal(reel.corpo.thumb_offset, '2300');
  assert.equal(lerPublicado(dir).AV1.completo, true);
});

test('reel avulso pode ser publicado na mão antes do dia (workflow com peca)', async () => {
  const { raiz, dir } = comAvulso();
  const m = metaFalsa();
  const r = await rodar(raiz, '2026-11-05', { fetch: m.fetch, alvo: `${SEMANA}/AV1` });
  assert.deepEqual(r.erros.filter((e) => !e.peca.startsWith('semanas/')), []);
  assert.deepEqual(r.publicadas.map((p) => p.peca), [`${SEMANA}/AV1`]);
  assert.equal(m.publicacoes().length, 1);
  assert.equal(lerPublicado(dir).AV1.completo, true);
});

test('legenda vazia e sobra de modelo são erro', () => {
  assert.match(validarLegenda('', 'x').join(), /vazia/);
  assert.match(validarLegenda('Reduziu {{número real}} faltas', 'x').join(), /modelo/);
});

// ---------- escolha das peças ----------

test('escolhe só as peças do dia ou atrasadas até 2 dias, sem as já publicadas', () => {
  const { raiz } = montar({ publicado: { A: { completo: true, ids: ['x'] } } });
  const ids = (hoje) => escolherPecas(raiz, hoje).escolhidas.map((e) => `${e.peca.id}${e.vencida ? '(vencida)' : ''}`);
  assert.deepEqual(ids('2026-11-08'), []);
  assert.deepEqual(ids('2026-11-09'), ['S1']);
  assert.deepEqual(ids('2026-11-11'), ['S1', 'REEL', 'S2']);
  assert.deepEqual(ids('2026-11-13'), ['S1(vencida)', 'S2', 'B', 'S3'], 'REEL atrasado não sai em dia que já tem o B');
  assert.deepEqual(ids('2026-11-12'), ['S1(vencida)', 'REEL', 'S2'], 'dia sem feed próprio: o atrasado pode sair');
});

test('agenda quebrada de outra semana não impede a de hoje (revisão: falha 3)', async () => {
  const { raiz, dir } = montar();
  mkdirSync(path.join(raiz, 'semanas', '2026-11-16'));
  writeFileSync(path.join(raiz, 'semanas', '2026-11-16', 'agenda.json'), '{ quebrado');
  const f = metaFalsa();
  const r = await rodar(raiz, '2026-11-09', { fetch: f.fetch });
  assert.deepEqual(r.publicadas.map((p) => p.peca), [`${SEMANA}/A`, `${SEMANA}/S1`]);
  assert.equal(r.erros.length, 1);
  assert.match(r.erros[0].mensagem, /agenda inválida/);
  assert.equal(lerPublicado(dir).A.completo, true);
});

test('pasta com "semana" diferente do nome é recusada', () => {
  const { raiz } = montar();
  escreverSemana(raiz, '2026-11-16', { mudar: (agenda) => { agenda.semana = SEMANA; } });
  const { erros } = escolherPecas(raiz, '2026-11-09');
  assert.match(erros[0].mensagem, /diferente da pasta 2026-11-16/);
});

test('id repetido na agenda sai uma vez só (revisão: falha 4)', async () => {
  const { raiz } = montar({ mudar: (agenda) => agenda.pecas.push({ ...agenda.pecas[0] }) });
  const f = metaFalsa();
  const r = await rodar(raiz, '2026-11-09', { fetch: f.fetch });
  assert.equal(f.publicacoes().filter((c) => c.corpo.creation_id === 'c4').length, 1);
  assert.equal(f.publicacoes().length, 1 + 5); // carrossel A + 5 quadros de S1
  assert.match(r.erros.map((e) => e.mensagem).join(), /id repetido/);
});

// ---------- publicação ----------

test('carrossel: contêiner por imagem, CAROUSEL com legenda, media_publish; token só no cabeçalho; URL pelo commit', async () => {
  const { raiz, dir } = montar();
  const f = metaFalsa();
  const r = await rodar(raiz, '2026-11-09', { alvo: `${SEMANA}/A`, fetch: f.fetch, env: { META_TOKEN: TOKEN, IG_USER_ID: IG, MIDIA_REF: 'abc123' } });
  assert.deepEqual(r.erros, []);
  const posts = f.posts();
  assert.equal(posts.length, 5); // 3 itens + pai + publicação
  assert.ok(posts.slice(0, 3).every((c) => c.corpo.is_carousel_item === 'true'));
  assert.equal(posts[0].corpo.image_url, `https://raw.githubusercontent.com/mazzi777/mazzi-instagram/abc123/semanas/${SEMANA}/${SEMANA}-A-01.jpg`);
  assert.equal(posts[3].corpo.media_type, 'CAROUSEL');
  assert.equal(posts[3].corpo.children, 'c1,c2,c3');
  assert.match(posts[3].corpo.caption, /Paciente que falta/);
  assert.equal(posts[4].corpo.creation_id, 'c4');
  for (const c of f.meta()) {
    assert.equal(c.headers.Authorization, `Bearer ${TOKEN}`);
    assert.ok(!c.url.includes(TOKEN) && !JSON.stringify(c.corpo ?? {}).includes(TOKEN));
  }
  assert.deepEqual(lerPublicado(dir).A, { em: lerPublicado(dir).A.em, via: 'api', ids: ['m5'], completo: true });
  const log = readFileSync(path.join(raiz, 'guia', 'log.md'), 'utf8');
  assert.match(log, /# Log\n\nTexto\.\n\n- 09\/11\/2026 · PUBLICADO · carrossel \(A, 3 arquivo\(s\)\) · clínica · paciente que falta · "Ela marcou e sumiu\?" · ids m5 · via API da Meta\n- 30\/10\/2026/);
});

test('resposta da Meta perdida no media_publish não duplica o post (revisão: falha 1)', async () => {
  const { raiz, dir } = montar();
  // 1ª rodada: a Meta publica, mas a resposta se perde (erro de rede)
  const f1 = metaFalsa({ publish: () => 'rede' });
  const r1 = await rodar(raiz, '2026-11-09', { alvo: `${SEMANA}/A`, fetch: f1.fetch });
  assert.match(r1.erros[0].mensagem, /fetch failed/);
  assert.equal(lerPublicado(dir).A.pendente, 'c4');
  assert.ok(!lerPublicado(dir).A.completo);
  // 2ª rodada: o contêiner pendente aparece como PUBLISHED → só registra, não publica de novo
  const f2 = metaFalsa({ status: (id) => (id === 'c4' ? 'PUBLISHED' : 'FINISHED') });
  const r2 = await rodar(raiz, '2026-11-09', { alvo: `${SEMANA}/A`, fetch: f2.fetch });
  assert.deepEqual(r2.erros, []);
  assert.equal(f2.publicacoes().length, 0);
  assert.equal(f2.posts().length, 0);
  assert.deepEqual(lerPublicado(dir).A.ids, ['contêiner c4']);
  assert.equal(lerPublicado(dir).A.completo, true);
});

test('pendente que ficou pronto mas não saiu é publicado com o mesmo contêiner', async () => {
  const { raiz, dir } = montar({ publicado: { A: { ids: [], via: 'api', pendente: 'c-antigo' } } });
  const f = metaFalsa();
  await rodar(raiz, '2026-11-09', { alvo: `${SEMANA}/A`, fetch: f.fetch });
  assert.deepEqual(f.publicacoes().map((c) => c.corpo.creation_id), ['c-antigo']);
  assert.equal(f.posts().length, 1); // nenhum contêiner novo
  assert.equal(lerPublicado(dir).A.completo, true);
});

test('pendente vencido (EXPIRED) é refeito com contêiner novo', async () => {
  const { raiz } = montar({ publicado: { A: { ids: [], via: 'api', pendente: 'c-velho' } } });
  const f = metaFalsa({ status: (id) => (id === 'c-velho' ? 'EXPIRED' : 'FINISHED') });
  const r = await rodar(raiz, '2026-11-09', { alvo: `${SEMANA}/A`, fetch: f.fetch });
  assert.deepEqual(r.erros, []);
  assert.deepEqual(f.publicacoes().map((c) => c.corpo.creation_id), ['c4']);
});

test('post de feed sem registro, mas com a mesma legenda no ar, não é publicado de novo', async () => {
  const { raiz, dir } = montar();
  const f = metaFalsa({ feed: [{ id: 'ig-999', caption: LEGENDA_A, timestamp: '2026-11-09T10:31:00+0000' }] });
  const r = await rodar(raiz, '2026-11-09', { alvo: `${SEMANA}/A`, fetch: f.fetch });
  assert.deepEqual(r.erros, []);
  assert.equal(f.posts().length, 0);
  assert.deepEqual(lerPublicado(dir).A.ids, ['ig-999']);
});

test('reel espera o vídeo ficar FINISHED antes de publicar', async () => {
  const { raiz } = montar();
  let consultas = 0;
  const f = metaFalsa({ status: () => (++consultas < 3 ? 'IN_PROGRESS' : 'FINISHED') });
  const r = await rodar(raiz, '2026-11-11', { alvo: `${SEMANA}/REEL`, fetch: f.fetch });
  assert.deepEqual(r.erros, []);
  const posts = f.posts();
  assert.equal(posts[0].corpo.media_type, 'REELS');
  assert.equal(posts[0].corpo.share_to_feed, 'true');
  assert.equal(posts[0].corpo.thumb_offset, '2500');
  assert.equal(consultas, 3);
  assert.ok(posts.at(-1).url.endsWith('/media_publish'));
});

test('reel que nunca fica pronto vira erro e não é publicado', async () => {
  const { raiz, dir } = montar();
  const f = metaFalsa({ status: () => 'IN_PROGRESS' });
  const r = await rodar(raiz, '2026-11-11', { alvo: `${SEMANA}/REEL`, fetch: f.fetch });
  assert.match(r.erros[0].mensagem, /não ficou pronto/);
  assert.equal(f.publicacoes().length, 0);
  assert.ok(!existsSync(path.join(dir, 'publicado.json')));
});

test('stories retomam do quadro seguinte quando a rodada anterior parou no meio', async () => {
  const { raiz, dir } = montar({ publicado: { S1: { ids: ['m-a', 'm-b'], via: 'api' } } });
  const f = metaFalsa();
  const r = await rodar(raiz, '2026-11-09', { alvo: `${SEMANA}/S1`, fetch: f.fetch });
  assert.deepEqual(r.erros, []);
  const stories = f.posts().filter((c) => c.corpo.media_type === 'STORIES').map((c) => c.corpo.image_url.split('/').pop());
  assert.deepEqual(stories, [`${SEMANA}-S1-03.jpg`, `${SEMANA}-S1-04.jpg`, `${SEMANA}-S1-05.jpg`]);
  assert.equal(lerPublicado(dir).S1.ids.length, 5);
  assert.equal(lerPublicado(dir).S1.completo, true);
});

test('quadro de story com resposta perdida não é repetido', async () => {
  const { raiz, dir } = montar();
  const f1 = metaFalsa({ publish: (n) => (n === 2 ? 'rede' : 'ok') });
  await rodar(raiz, '2026-11-09', { alvo: `${SEMANA}/S1`, fetch: f1.fetch });
  const meio = lerPublicado(dir).S1;
  assert.equal(meio.ids.length, 1);
  assert.equal(meio.pendente, 'c3');
  const f2 = metaFalsa({ prefixo: 'd', status: (id) => (id === 'c3' ? 'PUBLISHED' : 'FINISHED') });
  await rodar(raiz, '2026-11-09', { alvo: `${SEMANA}/S1`, fetch: f2.fetch });
  const stories = f2.posts().filter((c) => c.corpo.media_type === 'STORIES').map((c) => c.corpo.image_url.split('/').pop());
  assert.deepEqual(stories, [`${SEMANA}-S1-03.jpg`, `${SEMANA}-S1-04.jpg`, `${SEMANA}-S1-05.jpg`]);
  assert.deepEqual(lerPublicado(dir).S1.ids.slice(0, 2), ['m2', 'contêiner c3']);
  assert.equal(lerPublicado(dir).S1.completo, true);
});

test('simular confere tudo, não chama a Meta e não grava nada', async () => {
  const { raiz, dir } = montar();
  const f = metaFalsa();
  const r = await rodar(raiz, '2026-11-13', { simular: true, env: {}, fetch: f.fetch });
  assert.deepEqual(r.erros.map((e) => e.peca), [`${SEMANA}/A`, `${SEMANA}/S1`]); // vencidas: avisa, mas não grava
  assert.equal(r.publicadas.length, 3);
  assert.equal(f.meta().length, 0);
  assert.ok(!existsSync(path.join(dir, 'publicado.json')));
});

test('erro da Meta vira mensagem sem o token e a peça não é marcada como publicada', async () => {
  const { raiz, dir } = montar();
  const f = metaFalsa({ publish: () => 'erro' });
  const r = await rodar(raiz, '2026-11-09', { alvo: `${SEMANA}/A`, fetch: f.fetch });
  assert.equal(r.erros.length, 1);
  assert.match(r.erros[0].mensagem, /Meta 400: Invalid token \*\*\* \(code 190, trace abc\)/);
  assert.ok(!r.erros[0].mensagem.includes(TOKEN));
  assert.ok(!lerPublicado(dir).A.completo);
});

test('peça inválida ou mídia fora do ar não chega na Meta', async () => {
  const invalida = montar({ mudar: (_, d) => writeFileSync(path.join(d, `${SEMANA}-A-02.jpg`), jpeg(800, 800)) });
  let f = metaFalsa();
  let r = await rodar(invalida.raiz, '2026-11-09', { alvo: `${SEMANA}/A`, fetch: f.fetch });
  assert.match(r.erros[0].mensagem, /validação[\s\S]*800x800/);
  assert.equal(f.posts().length, 0);

  const foraDoAr = montar();
  f = metaFalsa({ rawStatus: 404 });
  r = await rodar(foraDoAr.raiz, '2026-11-09', { alvo: `${SEMANA}/A`, fetch: f.fetch });
  assert.match(r.erros[0].mensagem, /não está pública \(404\)/);
  assert.equal(f.raw().length, 1, 'mídia que não existe não aparece esperando');
  assert.equal(f.posts().length, 0);
});

test('GitHub fora do ar por um instante: tenta de novo na hora e a peça sai (28/12/2026: um 503 atrasou os stories em 1 h)', async () => {
  const { raiz, dir } = montar();
  const esperas = [];
  const f = metaFalsa({ rawStatus: (n) => { if (n === 2) throw new TypeError('fetch failed'); return n === 1 ? 503 : 200; } });
  const r = await rodar(raiz, '2026-11-09', { alvo: `${SEMANA}/A`, fetch: f.fetch, esperar: async (ms) => { esperas.push(ms); } });
  assert.deepEqual(r.erros, []);
  assert.ok(lerPublicado(dir).A.completo);
  assert.deepEqual(esperas.slice(0, 2), [5_000, 15_000]);
});

test('GitHub fora do ar de verdade: desiste em menos de 2 minutos, sem chegar na Meta', async () => {
  const { raiz } = montar();
  let espera = 0;
  const f = metaFalsa({ rawStatus: 503 });
  const r = await rodar(raiz, '2026-11-09', { alvo: `${SEMANA}/A`, fetch: f.fetch, esperar: async (ms) => { espera += ms; } });
  assert.match(r.erros[0].mensagem, /não está pública \(503\)/);
  assert.equal(f.raw().length, 5);
  assert.ok(espera < 120_000);
  assert.equal(f.posts().length, 0);
});

test('peça vencida é registrada uma vez só e avisa como publicar na mão', async () => {
  const { raiz, dir } = montar({ publicado: { A: { completo: true, ids: ['x'] } } });
  const r = await rodar(raiz, '2026-11-12', { fetch: metaFalsa().fetch });
  assert.equal(r.erros.length, 1);
  assert.match(r.erros[0].mensagem, /venceu sem publicar[\s\S]*peca=2026-11-09\/S1/);
  assert.equal(lerPublicado(dir).S1.vencida, '2026-11-12');
  const r2 = await rodar(raiz, '2026-11-12', { fetch: metaFalsa().fetch });
  assert.equal(r2.erros.length, 0);
});

test('peça digitada errado no modo manual é erro, não "nada para publicar"', async () => {
  const { raiz } = montar();
  const r = await rodar(raiz, '2026-11-09', { alvo: `${SEMANA}/XX`, fetch: metaFalsa().fetch });
  assert.match(r.erros[0].mensagem, /não encontrada/);
});

test('semana atual sem agenda vira aviso (a rotina não produziu)', async () => {
  const { raiz } = montar();
  const r = await rodar(raiz, '2026-11-17', { fetch: metaFalsa().fetch });
  assert.match(r.erros.map((e) => `${e.peca}: ${e.mensagem}`).join('\n'), /semanas\/2026-11-16: a semana atual não tem agenda/);
});

test('chave inválida ou ausente: avisa e não tenta publicar, mesmo sem peça no dia', async () => {
  const { raiz } = montar();
  const f = metaFalsa({ conta: 'invalida' });
  const r = await rodar(raiz, '2026-11-09', { fetch: f.fetch });
  assert.match(r.erros[0].mensagem, /Error validating access token/);
  assert.equal(f.posts().length, 0);
  const vazio = await rodar(raiz, '2026-11-08', { env: {}, fetch: metaFalsa().fetch });
  assert.match(vazio.erros[0].mensagem, /META_TOKEN/);
});

test('conferir a chave lê a conta pelo cabeçalho, sem publicar', async () => {
  const f = metaFalsa();
  const conta = await conferirConta({ env: { META_TOKEN: TOKEN, IG_USER_ID: IG }, fetch: f.fetch });
  assert.equal(conta.username, 'mazzisystems');
  assert.equal(f.meta().length, 1);
  assert.ok(!f.meta()[0].url.includes(TOKEN));
  await assert.rejects(conferirConta({ env: {}, fetch: f.fetch }), /META_TOKEN/);
});

test('hoje é calculado no fuso de São Paulo', () => {
  assert.equal(hojeEmSaoPaulo(new Date('2026-11-09T02:30:00Z')), '2026-11-08');
  assert.equal(hojeEmSaoPaulo(new Date('2026-11-09T10:30:00Z')), '2026-11-09');
});

test('semanas futuras: só as que ainda têm peça por publicar', async () => {
  const { semanasFuturas } = await import('./validar.mjs');
  const { raiz } = montar();
  escreverSemana(raiz, '2026-11-02', { publicado: Object.fromEntries(['A', 'S1', 'REEL', 'S2', 'B', 'S3'].map((id) => [id, { completo: true }])) });
  escreverSemana(raiz, '2026-10-26');
  assert.deepEqual(semanasFuturas(raiz, '2026-11-04'), [SEMANA]);
});

// ---------- semana do agente ----------

function semanaAgente(raiz, semana, pecas) {
  const dir = path.join(raiz, 'semanas', semana);
  mkdirSync(dir, { recursive: true });
  for (const p of pecas) {
    for (const a of p.arquivos) writeFileSync(path.join(dir, a), p.tipo === 'reel' ? 'mp4' : p.tipo === 'stories' ? jpeg(1080, 1920) : jpeg(1080, 1350));
  }
  writeFileSync(path.join(dir, 'agenda.json'), JSON.stringify({ semana, produtor: 'agente', pecas }));
  return dir;
}

function montarAgente(pecas) {
  const raiz = mkdtempSync(path.join(tmpdir(), 'mazzi-ag-'));
  mkdirSync(path.join(raiz, 'guia'));
  writeFileSync(path.join(raiz, 'guia', 'log.md'), '# Log\n\n- 30/10/2026 · PUBLICADO · antigo\n');
  return { raiz, dir: semanaAgente(raiz, SEMANA, pecas) };
}

const carrosselAgente = (extra = {}) => ({
  id: 'A', dia: SEMANA, horario: '11:40', tipo: 'carrossel', arquivos: Array.from({ length: 5 }, (_, i) => `${SEMANA}-A-0${i + 1}.jpg`),
  legenda: LEGENDA_A, tema: 'clínica', gancho: 'Paciente faltou?', alt_text: 'Capa: paciente faltou?', ...extra,
});

test('agente: semana com ids livres, imagem única e horários é válida; carrossel curto e horário fora da lista não', () => {
  const { dir } = montarAgente([
    carrosselAgente(),
    { id: 'I1', dia: SEMANA, horario: '18:40', tipo: 'imagem', arquivos: [`${SEMANA}-I1-01.jpg`], legenda: LEGENDA_A, tema: 't', gancho: 'g' },
    { id: 'S1', dia: SEMANA, horario: '07:40', tipo: 'stories', arquivos: [`${SEMANA}-S1-01.jpg`] },
  ]);
  assert.deepEqual(validarSemana(dir, { sondar: VIDEO_OK }), []);
  const { dir: d2 } = montarAgente([carrosselAgente({ horario: '12:00', arquivos: [`${SEMANA}-A-01.jpg`, `${SEMANA}-A-02.jpg`] })]);
  const erros = validarSemana(d2, { sondar: VIDEO_OK }).join('\n');
  assert.match(erros, /horário 12:00/);
  assert.match(erros, /esperado de 5 a 8/);
});

test('agente: peça do dia só sai a partir do próprio horário', () => {
  const { raiz } = montarAgente([carrosselAgente({ horario: '18:40' })]);
  assert.equal(escolherPecas(raiz, SEMANA, null, '11:40').escolhidas.length, 0);
  assert.equal(escolherPecas(raiz, SEMANA, null, '18:40').escolhidas.length, 1);
  assert.equal(escolherPecas(raiz, '2026-11-10', null, '07:40').escolhidas.length, 1, 'atrasada de ontem sai na primeira rodada');
});

test('agente: alt_text na capa, etiqueta de IA só quando ia: true, imagem única sem media_type', async () => {
  const { raiz } = montarAgente([
    carrosselAgente({ ia: true }),
    { id: 'I1', dia: '2026-11-10', horario: '11:40', tipo: 'imagem', arquivos: [`${SEMANA}-I1-01.jpg`], legenda: LEGENDA_A, tema: 't', gancho: 'g', alt_text: 'Imagem' },
  ]);
  const m = metaFalsa();
  const r = await rodar(raiz, SEMANA, { fetch: m.fetch, hora: '11:40' });
  assert.equal(r.erros.length, 0, JSON.stringify(r.erros));
  const r2 = await rodar(raiz, '2026-11-10', { fetch: m.fetch, hora: '11:40' });
  assert.equal(r2.erros.length, 0, JSON.stringify(r2.erros));
  const posts = m.posts().map((c) => c.corpo);
  assert.equal(posts.find((c) => c.is_carousel_item && c.image_url.endsWith('A-01.jpg')).alt_text, 'Capa: paciente faltou?');
  assert.equal(posts.find((c) => c.is_carousel_item && c.image_url.endsWith('A-02.jpg')).alt_text, undefined);
  assert.equal(posts.find((c) => c.media_type === 'CAROUSEL').is_ai_generated, 'true');
  const imagem = posts.find((c) => c.image_url?.endsWith('I1-01.jpg'));
  assert.equal(imagem.media_type, undefined);
  assert.equal(imagem.is_ai_generated, undefined);
  assert.equal(imagem.alt_text, 'Imagem');
});

test('agente: limite de publicação quase no fim não publica e vira erro', async () => {
  const { raiz } = montarAgente([carrosselAgente()]);
  const m = metaFalsa({ limite: [46, 50] });
  const r = await rodar(raiz, SEMANA, { fetch: m.fetch, hora: '11:40' });
  assert.equal(m.publicacoes().length, 0);
  assert.match(r.erros[0].mensagem, /limite de publicação/);
});

test('kill switch: pausado não chama a Meta; o ensaio do agente não muda o publicador', async () => {
  const { raiz } = montarAgente([carrosselAgente()]);
  const m = metaFalsa();
  const pausado = await rodar(raiz, SEMANA, { fetch: m.fetch, hora: '11:40', env: { META_TOKEN: TOKEN, IG_USER_ID: IG, AGENTE_PAUSADO: 'true' } });
  assert.equal(pausado.pausado, true);
  assert.equal(m.chamadas.length, 0);
  const ensaio = await rodar(raiz, SEMANA, { fetch: m.fetch, hora: '11:40', env: { META_TOKEN: TOKEN, IG_USER_ID: IG, AGENTE_MODO: 'ensaio' } });
  assert.equal(ensaio.publicadas.length, 1);
  assert.equal(ensaio.publicadas[0].simulado, undefined);
});

test('no máximo 1 post de feed por dia: já saiu um hoje, o atrasado espera; stories não contam', () => {
  const { raiz } = montarAgente([
    carrosselAgente({ id: 'A', dia: SEMANA }),
    carrosselAgente({ id: 'B', dia: '2026-11-10', arquivos: Array.from({ length: 5 }, (_, i) => `${SEMANA}-B-0${i + 1}.jpg`) }),
    { id: 'S1', dia: '2026-11-10', horario: '07:40', tipo: 'stories', arquivos: [`${SEMANA}-S1-01.jpg`] },
  ]);
  semanaAgente(raiz, SEMANA, [
    carrosselAgente({ id: 'A', dia: SEMANA }),
    carrosselAgente({ id: 'B', dia: '2026-11-10', arquivos: Array.from({ length: 5 }, (_, i) => `${SEMANA}-B-0${i + 1}.jpg`) }),
    { id: 'S1', dia: '2026-11-10', horario: '07:40', tipo: 'stories', arquivos: [`${SEMANA}-S1-01.jpg`] },
  ]);
  const ids = (hora) => escolherPecas(raiz, '2026-11-10', null, hora).escolhidas.map((e) => e.peca.id);
  assert.deepEqual(ids('07:40'), ['S1'], 'A (ontem) não sai: o B é o feed de hoje, mesmo antes do horário dele');
  assert.deepEqual(ids('11:40'), ['B', 'S1']);
  writeFileSync(path.join(raiz, 'semanas', SEMANA, 'publicado.json'), JSON.stringify({ B: { completo: true, em: '2026-11-10T14:40:00Z', ids: ['1'] } }));
  assert.deepEqual(ids('20:40'), ['S1'], 'o feed do dia já saiu');
});
