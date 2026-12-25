// Monta a coleção-piloto pelo mesmo caminho da rotina, sem gastar Claude e sem publicar: serve para ver um formato novo pronto.
// Uso: node agente/ferramentas/pilotos.mjs <pasta> [id,id]   (TRILHAS_DIR e FFMPEG como na rotina)
import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { FORMATOS, materialDe } from '../estudio/formatos.mjs';
import { PILOTOS } from '../estudio/pilotos.mjs';
import { entradaDoEstudio, montarMidia } from '../estudio/producao.mjs';

const [saida, quais] = process.argv.slice(2);
if (!saida) { console.error('uso: node agente/ferramentas/pilotos.mjs <pasta> [id,id]'); process.exit(1); }
mkdirSync(saida, { recursive: true });
let navegador;
let falhas = 0;
for (const { item, conteudo, trilha, abertura } of PILOTOS.filter((p) => !quais || quais.split(',').includes(p.item.id))) {
  const f = FORMATOS[item.formato];
  if (f.tipo !== 'reel') navegador ??= await (await import('playwright')).chromium.launch(process.env.NAVEGADOR ? { channel: process.env.NAVEGADOR } : {});
  const inicio = Date.now();
  const m = await montarMidia(item, conteudo, { semana: 'piloto', pasta: saida, abertura: abertura ?? f.aberturas?.(item.ramo)[0], navegador, semente: `piloto/${item.id}`, trilha });
  m.quadros.forEach((q, i) => f.tipo === 'reel' && copyFileSync(q, path.join(saida, `piloto-${item.id}-quadro-${i}.jpg`)));
  const { legenda } = entradaDoEstudio(item, conteudo, { arquivos: [], texto: { material: materialDe(conteudo), fatos: [], oficio: [] }, tentativa: 1, video: m.video }); // com o crédito dos modelos 3D
  if (legenda) writeFileSync(path.join(saida, `piloto-${item.id}-legenda.txt`), legenda);
  falhas += m.tecnica.length;
  console.log(`${item.id} ${item.formato}: ${m.arquivos.length} arquivo(s)${m.video ? `, ${m.video.duracao} s, ${m.video.loudness} LUFS, trilha ${m.video.trilha}` : ''}, ${Math.round((Date.now() - inicio) / 1000)} s${m.tecnica.length ? `\n  ${m.tecnica.join('\n  ')}` : ''} ${JSON.stringify(materialDe(conteudo))}`);
  m.limpar();
}
await navegador?.close();
process.exit(falhas ? 1 : 0);
