// Carrosséis, imagens e Stories do estúdio: do conteúdo escrito para HTML (quem tira a foto é imagens/capturar.mjs).
// A ideia que amarra tudo: a peça é a loja. A porta de aço fica no alto e encurta a cada página (é o progresso); o balcão
// atravessa o carrossel na mesma altura, com os objetos do ramo em cima; a última página é a porta fechada com a chamada.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { sorteio } from '../video/motion/roteiro.mjs';
import { OBJETOS, PASTA, RESPIROS, TELAS, imagensDaTela, temArea } from './acervo.mjs';
import { COR, FACHADA, FONTES, MUNDOS, PORTA, TINTAS, mundoDe, pinturaDe } from './identidade.mjs';
import { emCartaz, emLinhas } from './linhas.mjs';

export const TAMANHO = { feed: [1080, 1350], story: [1080, 1920] };
const M = 72; // margem lateral
const BALCAO = 1128; // onde começa o tampo do balcão, igual em toda página do carrossel
const PISA = 1240; // onde os objetos encostam nele
const FRENTE = 78; // altura da frente do balcão: a letra miúda (fonte da regra, aviso) e a marca vão nela
const BARRA = 98; // altura da soleira da porta: nada se pinta em cima dela

const guardados = new Map();
/** Arquivo do acervo embutido na página (a foto é tirada sem servidor). */
function uri(rel) {
  if (!guardados.has(rel)) {
    const tipo = { webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' }[rel.split('.').pop()];
    guardados.set(rel, `url(data:${tipo};base64,${readFileSync(path.join(PASTA, rel)).toString('base64')})`);
  }
  return guardados.get(rel);
}
// valor e unidade não se separam na quebra de linha ("R$ 69,90", "420 g")
const esc = (t = '') => String(t).replace(/R\$ (?=\d)/g, 'R$\u00a0').replace(/(\d) (?=(?:g|kg|h|min|dias?|%)\b)/g, '$1\u00a0').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ------------------------------------------------------------------------------------------------ peças de montar
/** Porta de aço com a soleira em `base`. `pintado`: { linhas, x, largura, y0, y1, max, ancora } na posição da página. */
function porta({ mundo, luz = 'dia', base, conteudo = '', sombra = true }) {
  const topo = base - PORTA.soleira;
  return `${sombra ? `<div class="sombra" style="top:${base - 6}px"></div>` : ''}<div class="porta" style="height:${base + 34}px;background-image:var(--porta-${mundo}-${luz});background-position:0 ${topo}px">${conteudo}</div>`;
}
/** Letreiro: linhas que enchem a largura, na mesma chapa da porta, só que da cor da tinta. */
const pintado = ({ linhas, mundo, luz = 'dia', base, x = 66, largura = 948, y0, y1, max = 300, ancora = 'meio', modo = 'cartaz' }) => `<div class="pintado" data-cabe data-modo="${modo}" data-max="${max}" data-ancora="${ancora}" data-topo="${base - PORTA.soleira}" style="left:${x}px;top:${y0}px;width:${largura}px;height:${y1 - y0}px;--chapa:var(--porta-${pinturaDe(mundo, luz)}-${luz})">${linhas.map((l) => `<b>${esc(l)}</b>`).join('')}</div>`;
// A altura da marca na porta foi medida: "SYSTEMS" é letra fina e some se cair no brilho que cada lâmina tem no meio.
const marca = (mundo, luz, base, { x, y, largura, arquivo = 'completa-branca', prop = 762 / 3000 }) => `<div class="marca" data-topo="${base - PORTA.soleira}" style="left:${x}px;top:${y}px;width:${largura}px;height:${Math.round(largura * prop)}px;background-image:var(--porta-${pinturaDe(mundo, luz)}-${luz});-webkit-mask-image:var(--${arquivo})"></div>`;
/** Título em cima de parede ou placa: um corpo só, o maior que cabe na caixa. */
const titulo = (texto, { x = M, y0, y1, largura = 936, max = 130, cor, ancora = 'alto', por = 15, linhas = 4, modo = 'igual', quebra = emLinhas(texto, { max: por, linhas }) }) => `<div class="titulo" data-cabe data-modo="${modo}" data-max="${max}" data-ancora="${ancora}" style="left:${x}px;top:${y0}px;width:${largura}px;height:${y1 - y0}px;color:${cor}">${quebra.map((l) => `<b>${esc(l)}</b>`).join('')}</div>`;
const texto = (t, { x = M, y, largura = 880, tam = 45, cor, peso = 500, alinha = 'left', ate = BALCAO - 24 }) => `<p class="texto" data-ate="${ate}" style="left:${x}px;top:${y}px;width:${largura}px;font-size:${tam}px;color:${cor};font-weight:${peso};text-align:${alinha}">${esc(t)}</p>`;
const placa = (linhas, { x = M, y, largura = 936, tam = 50, alinha = 'left', mundo }) => `<div class="placa" style="left:${x}px;top:${y}px;width:${largura}px;justify-content:${alinha === 'center' ? 'center' : 'flex-start'}"><span style="background:${MUNDOS[mundo].placa};font-size:${tam}px;text-align:${alinha}">${linhas.map(esc).join('<br>')}</span></div>`;

/** Tamanho de um objeto que tenta ter `alto` de altura sem passar de `largo` (`corpo`: altura sem a sombra, em pixels do arquivo). */
const escalaDe = (o, alto, largo = alto * 2.1) => Math.min(alto / o.corpo, largo / o.l);
/**
 * Objeto do ramo apoiado no balcão, sempre inteiro dentro da página. `x`: centro dele; `quina`: onde o balcão encontra a parede.
 * Da quina para cima vai só o objeto: a sombra que ele faz no tampo não sobe pela parede.
 */
function objeto(nome, { x = 760, alto = 430, largo, pisa = PISA, quina = BALCAO }) {
  const o = OBJETOS[nome];
  const k = escalaDe(o, alto, largo);
  const [l, a, topo] = [o.l * k, o.a * k, pisa - o.pe * k].map(Math.round);
  const left = Math.round(Math.min(1080 - 28 - l, Math.max(28, x - o.centro * k)));
  const corte = Math.min(a, Math.max(0, quina - topo));
  const parte = (recorte) => `<div class="objeto" style="left:${left}px;top:${topo}px;width:${l}px;height:${a}px;background-image:${uri(`objetos/${nome}.webp`)};${recorte}"></div>`;
  return `${parte(`clip-path:inset(0 0 ${a - corte}px);filter:url(#sosolido)`)}${parte(`clip-path:inset(${corte}px 0 0)`)}`;
}
/** O que se escreve na frente do balcão: letra miúda ou a marca. */
const naFrente = (t, cor = COR.tinta) => `<div class="miudo" data-ate="1350" style="top:${1350 - FRENTE}px;color:${cor}">${t}</div>`;
const fonte = (t) => (t ? naFrente(`Fonte: ${esc(t)}`) : '');
const logo = (cor, { x, y, largura }) => `<div class="logo" style="left:${x}px;top:${y}px;width:${largura}px;height:${Math.round(largura * 762 / 3000)}px;background:${cor};-webkit-mask:var(--completa-branca) 0 0/100% 100%"></div>`;
const assina = logo(COR.tinta, { x: M, y: 1350 - FRENTE + 14, largura: 197 });
const balcao = (mundo) => `<div class="balcao" style="top:${BALCAO}px;background:${MUNDOS[mundo].placa}"></div>`;

/** Onde cai na página (distância do centro) o ponto que está `v` px abaixo do meio do foco, já com a escala e a perspectiva. */
function cai(v, s, [rx, , rz]) {
  const g = Math.PI / 180;
  const y = s * v * Math.cos(rz * g);
  return (y * Math.cos(rx * g) * 2300) / (2300 - y * Math.sin(rx * g));
}
/**
 * Quanto subir ou descer a tela para a soleira da porta passar num vão entre duas linhas, e não no meio de uma palavra.
 * `corte`: a soleira; `centro`: o y do meio do foco; `livre`: quanto o foco pode subir e descer sem sair da caixa.
 */
function acerto(nome, { corte, centro, a, fy, s, giro, livre }) {
  const opcoes = (RESPIROS[nome] ?? []).map(([y, h]) => {
    const v = ((y + h / 2) / 100) * a - fy;
    const move = corte - (centro + cai(v, s, giro));
    return { move, nota: Math.abs(move) + Math.max(0, 64 - (h / 100) * a * s) * 3 }; // vão baixo deixa a letra aparecer na ponta inclinada
  }).filter((o) => o.move >= -livre[0] && o.move <= livre[1]);
  return opcoes.sort((x, y) => x.nota - y.nota)[0]?.move ?? 0;
}
/**
 * Tela real do sistema em perspectiva, com a área em foco descolada. A caixa é a parte da página que ela pode ocupar; `corte`: a soleira
 * da porta que a cobre; `aoAlto`: o foco começa logo embaixo da porta, para a página que só mostra o começo da caixa.
 */
function tela(id, { passo = 1, foco, caixa: [cx, cy, cl, ca], giro, corte, aoAlto }) {
  const t = TELAS[id];
  const [l, a] = t.tipo === 'pc' ? [2832, 1824] : [1170, 2532];
  if (!temArea(t, foco, passo)) foco = t.passos?.[passo - 1].olha;
  const area = t.areas[foco] ?? (t.tipo === 'pc' ? [22, 5, 52, 72] : [0, 0, 100, 44]);
  const [ax, ay, aw, ah] = area.map((v, i) => (v / 100) * (i % 2 ? a : l));
  const s = Math.min((cl * 0.94) / aw, (ca * 0.86) / ah, t.tipo === 'pc' ? 1.2 : 1.05);
  const nome = imagensDaTela(id)[passo - 1];
  const img = uri(`telas/${nome}.webp`);
  const alca = foco ? `<div class="descola" style="left:${area[0]}%;top:${area[1]}%;width:${area[2]}%;height:${area[3]}%;background-image:${img};background-size:${l}px ${a}px;background-position:${-ax}px ${-ay}px"></div>` : '';
  const fx = ax + aw / 2;
  const fy = ay + ah / 2;
  const centro = cy + (aoAlto ? Math.min(ca, ah * s + 112) : ca) / 2;
  const folga = Math.max(0, centro - cy - (ah * s) / 2 - 8);
  const meio = centro + (corte ? acerto(nome, { corte, centro, a, fy, s, giro, livre: [folga, folga] }) : 0);
  return `<div class="cena3d" style="perspective-origin:${cx + cl / 2}px ${meio}px"><div class="tela ${t.tipo}" style="width:${l}px;height:${a}px;left:${cx + cl / 2 - fx}px;top:${meio - fy}px;transform-origin:${fx}px ${fy}px;transform:scale(${s.toFixed(4)}) rotateX(${giro[0]}deg) rotateY(${giro[1]}deg) rotateZ(${giro[2]}deg);background-image:${img}">${foco ? '<i class="veu"></i>' : ''}${alca}</div></div>`;
}
/** O aviso de que a tela é de verdade e os dados são de mentira vai na soleira da porta, sem tapar a tela. */
const aviso = (base) => `<div class="aviso" style="top:${base - BARRA + 32}px">Tela real, dados de exemplo</div>`;
const fundoPorta = (mundo) => `<div class="desfoca" style="background-image:var(--porta-${mundo}-dia)"></div>`;

// ------------------------------------------------------------------------------------------------ a página
const ESTILO = `
*{margin:0;padding:0;box-sizing:border-box}
body{overflow:hidden;font-family:"${FONTES.texto}",sans-serif;-webkit-font-smoothing:antialiased;color:${COR.tinta}}
main{position:relative;overflow:hidden}
main>*,.porta>*,.cena3d>*,.tela>*{position:absolute}
.porta{left:0;top:0;width:1080px;background-size:1080px ${PORTA.altura}px;background-repeat:no-repeat}
.sombra{left:0;width:1080px;height:120px;background:linear-gradient(rgba(3,7,18,.5),rgba(3,7,18,.16) 45%,transparent)}
.pintado,.titulo{font-family:"${FONTES.titulo}";font-weight:800;letter-spacing:-.035em;line-height:.92;display:flex;flex-direction:column}
.pintado b,.titulo b{font-weight:800;white-space:pre;display:block}
.pintado b{color:transparent;background-image:var(--chapa);background-size:1080px ${PORTA.altura}px;-webkit-background-clip:text;background-clip:text;padding:.1em .3em .22em 0;margin:-.1em 0 -.22em}
.titulo{letter-spacing:-.03em;line-height:.96}
.marca{background-size:1080px ${PORTA.altura}px;-webkit-mask-size:100% 100%}
.texto{line-height:1.34;letter-spacing:-.008em;text-wrap:balance}
.placa{display:flex}
.placa span{white-space:nowrap;color:${COR.tinta};font-weight:700;letter-spacing:-.012em;line-height:1.2;padding:18px 32px 22px;border-radius:14px;box-shadow:0 5px 0 rgba(8,14,30,.28),0 26px 50px rgba(3,7,18,.4)}
.balcao{left:0;width:1080px;bottom:0}
.balcao::before{content:"";position:absolute;inset:0;background:linear-gradient(rgba(8,14,30,.2),transparent 34px)}
.balcao::after{content:"";position:absolute;left:0;right:0;bottom:0;height:${FRENTE}px;background:rgba(8,14,30,.13)}
.miudo{left:${M}px;width:936px;height:${FRENTE}px;display:flex;align-items:center;font-size:31px;line-height:1.2;font-weight:600;letter-spacing:-.008em}
.objeto{background-size:100% 100%}
.desfoca{inset:-60px;background-size:cover;background-position:50% 40%;filter:blur(7px) brightness(.84)}
.cena3d{inset:0;perspective:2300px}
.tela{background-size:100% 100%;box-shadow:60px 130px 150px rgba(3,7,18,.5),16px 34px 44px rgba(3,7,18,.4)}
.tela.pc{border-radius:40px}
.tela.cel{border-radius:168px;outline:38px solid #171b23}
.veu{inset:0;background:rgba(8,14,30,.36);border-radius:inherit}
.descola{border-radius:34px;transform:scale(1.045);box-shadow:0 50px 90px rgba(3,7,18,.45),0 10px 20px rgba(3,7,18,.3)}
.recibo{background:#FDFCF9;color:${COR.tinta};padding:74px 64px 70px;display:flex;flex-direction:column;-webkit-mask:conic-gradient(from -45deg at 50% 100%,#000 90deg,transparent 0) bottom/36px 24px repeat-x,linear-gradient(#000 0 0) top/100% calc(100% - 23px) no-repeat}
.recibo h2{font:800 82px/.98 "${FONTES.titulo}";letter-spacing:-.03em;text-wrap:balance}
.recibo dl{display:grid;gap:24px;margin-top:auto;padding-top:56px}
.recibo dl div{display:flex;justify-content:space-between;gap:28px;align-items:baseline;font-size:48px;line-height:1.2}
.recibo dd{font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
.recibo .total{border-top:4px dashed #B9C0CC;margin-top:12px;padding-top:28px;font-weight:700;align-items:center}
.recibo .total dd{font:800 104px/1 "${FONTES.titulo}";letter-spacing:-.035em}
.papelsombra{filter:drop-shadow(0 26px 40px rgba(3,7,18,.42))}
.lista{display:grid;gap:32px}
.lista div{display:flex;gap:28px;align-items:flex-start;font-size:48px;line-height:1.2;font-weight:600;letter-spacing:-.012em}
.lista i{flex:0 0 50px;height:50px;border-radius:10px;border:6px solid currentColor;margin-top:2px}
.lado{font-size:41px;line-height:1.24;font-weight:600;letter-spacing:-.012em}
.lado h2{font:800 62px/1 "${FONTES.titulo}";letter-spacing:-.03em;margin-bottom:34px}
.lado p+p{margin-top:24px}
.fachada{background-size:100% 100%}
.credito{left:0;width:1080px;top:1606px;text-align:center;font-size:27px;line-height:1.2;font-weight:500}
.seta{background-size:1080px ${PORTA.altura}px;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 130'%3E%3Cpath d='M52 6C46 34 47 66 50 112M14 78c13 12 25 23 36 36 8-15 19-29 34-41' fill='none' stroke='%23000' stroke-width='15' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") 0 0/100% 100%}
.aviso{left:0;width:1080px;text-align:center;color:#E9EEF7;font-weight:600;font-size:28px;line-height:1.2}
`;
// Mede com a fonte carregada: cada linha do letreiro enche a caixa; o título usa o maior corpo que cabe. O que não couber vira data-problema (G6).
const AJUSTE = `<script>Promise.all([document.fonts.load('800 100px "${FONTES.titulo}"'),document.fonts.load('600 40px "${FONTES.texto}"')]).then(()=>document.fonts.ready).then(()=>{
const erros=[],regua=document.createRange();
const larg=(l,t)=>{l.style.fontSize=t+'px';regua.selectNodeContents(l);return regua.getBoundingClientRect().width/t}; // largura por px de corpo, medida no tamanho de verdade
for(const el of document.querySelectorAll('[data-cabe]')){
 const lh=el.classList.contains('pintado')?.92:.96,ls=[...el.children],W=el.clientWidth,H=el.clientHeight,max=+el.dataset.max;
 let t=ls.map((l)=>Math.min(max,W/larg(l,Math.min(max,W/larg(l,100)))));
 if(el.dataset.modo!=='cartaz')t=t.map(()=>Math.min(...t));
 const k=Math.min(1,H/t.reduce((s,x)=>s+x*lh,0));t=t.map((x)=>Math.floor(x*k));
 ls.forEach((l,i)=>{l.style.fontSize=t[i]+'px'});
 el.style.justifyContent={meio:'center',base:'flex-end',alto:'flex-start'}[el.dataset.ancora];
 if(Math.min(...t)<54)erros.push('letra pequena demais: "'+el.textContent.slice(0,40)+'"');
}
for(const el of document.querySelectorAll('.pintado')){const topo=+el.dataset.topo;for(const l of el.children){const r=l.getBoundingClientRect();l.style.backgroundPosition=(-r.left)+'px '+(topo-r.top)+'px'}}
for(const el of document.querySelectorAll('.marca,.seta')){const r=el.getBoundingClientRect();el.style.backgroundPosition=(-r.left)+'px '+(+el.dataset.topo-r.top)+'px'}
// a plaquinha tem as linhas que o código escolheu: a que não cabe diminui a letra, nunca quebra de novo (a linha a mais descia em cima da marca)
for(const el of document.querySelectorAll('.placa')){const s=el.firstElementChild,c=getComputedStyle(s),f=2*parseFloat(c.paddingLeft),k=(el.clientWidth-f)/(s.offsetWidth-f);if(k<1)s.style.fontSize=Math.floor(parseFloat(c.fontSize)*k)+'px';
 const p=s.getBoundingClientRect();for(const m of document.querySelectorAll('.marca,.logo')){const r=m.getBoundingClientRect();if(r.left<p.right&&r.right>p.left&&r.top<p.bottom&&r.bottom>p.top)erros.push('a plaquinha cobre a marca: encurte "'+s.textContent.slice(0,40)+'"')}}
for(const el of document.querySelectorAll('.texto,[data-ate]')){const r=el.getBoundingClientRect();if(r.bottom>+el.dataset.ate+1)erros.push('texto passou do espaço: "'+el.textContent.slice(0,40)+'"')}
document.body.dataset.problema=[...new Set(erros)].join('; ');document.body.dataset.pronto='1';
});</script>`;

// deixa passar só o que é opaco: tira a sombra (meio transparente) e fica com o objeto
const SO_SOLIDO = '<svg width="0" height="0" style="position:absolute"><filter id="sosolido" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncA type="linear" slope="6" intercept="-5"/></feComponentTransfer></filter></svg>';
function pagina(corpo, { formato, fundo = COR.marinho }) {
  const [l, a] = TAMANHO[formato];
  const usa = [...new Set(corpo.match(/--(?:porta|completa|simbolo)-[a-z-]+/g) ?? [])];
  const vars = usa.map((v) => `${v}:${uri(v.startsWith('--porta') ? `portas/${v.slice(8)}.webp` : `marca/${v.slice(2)}.png`)}`).join(';');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>@font-face{font-family:"${FONTES.titulo}";font-weight:600 800;src:${uri('fontes/bricolage-titulos.woff2')} format("woff2")}@font-face{font-family:"${FONTES.texto}";font-weight:100 900;src:${uri('fontes/public-sans.woff2')} format("woff2")}:root{${vars}}${ESTILO}</style></head><body><main style="width:${l}px;height:${a}px;background:${fundo}">${corpo}</main>${corpo.includes('#sosolido') ? SO_SOLIDO : ''}${AJUSTE}</body></html>`;
}

// ------------------------------------------------------------------------------------------------ carrossel editorial
const creme = TINTAS.creme;
/** A faixa da porta no alto das páginas de dentro, com a marca pintada. */
const faixa = (mundo, base) => porta({ mundo, base, conteudo: marca(mundo, 'dia', base, { x: M, y: Math.round((base - BARRA) / 2 - 27), largura: 64, arquivo: 'simbolo-branco', prop: 1340 / 1600 }) });

const PAGINAS = {
  /** O número que para o dedo: enorme, com a explicação embaixo. */
  numero: (p, { mundo, base, cor, r }) => `${titulo(p.numero, { y0: base + 60, y1: base + 360, max: 330, cor, por: 30, linhas: 1 })}${texto(p.texto, { y: base + 372, largura: 860, tam: 52, cor, peso: 600 })}${balcao(mundo)}${objeto(p.objeto, { x: 690 + r() * 90, alto: 330 })}${p.fonte ? fonte(p.fonte) : naFrente('Conta de exemplo: refaça com os seus números.')}`,
  /** A conta em cima de uma nota que sai da porta. */
  conta: (p, { mundo, base }) => `${balcao(mundo)}<div class="papelsombra" style="left:104px;top:${base - 40}px;width:872px"><div class="recibo" data-ate="${BALCAO + 30}" style="min-height:${BALCAO - 90 - base}px"><h2>${esc(p.titulo)}</h2><dl>${p.linhas.map((l) => `<div><dt>${esc(l.rotulo)}</dt><dd>${esc(l.valor)}</dd></div>`).join('')}<div class="total"><dt>${esc(p.total.rotulo)}</dt><dd>${esc(p.total.valor)}</dd></div></dl></div></div>${naFrente('Conta de exemplo: refaça com os seus números.')}${p.objeto ? objeto(p.objeto, { x: 880, alto: 240 }) : ''}`,
  texto: (p, { mundo, base, cor, r }) => `${titulo(p.titulo, { y0: base + 70, y1: base + 400, max: 128, cor, por: 16 })}${texto(p.texto, { y: base + 424, largura: 860, cor })}${balcao(mundo)}${p.objeto ? objeto(p.objeto, { x: 800 + r() * 50, alto: 300 }) : ''}${fonte(p.fonte)}`,
  /** Para salvar: caixas de marcar de verdade, vazias, porque quem marca é a pessoa. */
  lista: (p, { mundo, base, cor }) => `${titulo(p.titulo, { y0: base + 64, y1: base + 290, max: 116, cor, por: 18, linhas: 2 })}<div class="lista" data-ate="${BALCAO - 20}" style="left:${M}px;top:${base + 330}px;width:936px;color:${cor}">${p.itens.map((i) => `<div><i></i><span>${esc(i)}</span></div>`).join('')}</div>${balcao(mundo)}${p.objeto ? objeto(p.objeto, { x: 830, alto: 250 }) : ''}`,
  /** O sistema de verdade, com o título pintado na porta parada no meio do caminho. */
  tela: (p, { mundo, r }) => { const pe = 430; return `${fundoPorta(mundo)}${tela(p.tela, { passo: p.passo, foco: p.foco, corte: pe, caixa: [54, pe + 40, 972, 830], giro: r() < 0.5 ? [5, 9, -1.2] : [5, -9, 1.2] })}${porta({ mundo, base: pe, conteudo: pintado({ linhas: emLinhas(p.titulo, { max: 17, linhas: 3 }), mundo, base: pe, y0: 34, y1: pe - BARRA - 12, max: 150 }) })}${aviso(pe)}`; },
  /** Dois jeitos de fazer a mesma coisa, lado a lado. */
  compara: (p, { mundo, base, cor }) => `<div style="left:0;top:0;width:540px;height:${BALCAO}px;background:${MUNDOS[mundo].placa}"></div>${['antes', 'depois'].map((k, i) => `<div class="lado" data-ate="${BALCAO - 30}" style="left:${i ? 588 : M}px;top:${base + 84}px;width:${i ? 424 : 420}px;color:${i ? cor : COR.tinta}"><h2>${esc(p[k].rotulo)}</h2>${p[k].itens.map((x) => `<p>${esc(x)}</p>`).join('')}</div>`).join('')}${balcao(mundo)}<div style="left:0;top:${BALCAO}px;width:540px;bottom:0;background:rgba(8,14,30,.09)"></div>${p.antes.objeto ? objeto(p.antes.objeto, { x: 250, alto: 250 }) : ''}${p.depois.objeto ? objeto(p.depois.objeto, { x: 810, alto: 290 }) : ''}`,
};

/** c: { capa: { titulo, objeto }, paginas: [{ tipo, … }], fecho: { titulo, pede } } → HTML de cada página, em ordem. */
export function editorial(c, { ramo, semente }) {
  const r = sorteio(semente);
  const mundo = mundoDe(ramo);
  const total = c.paginas.length;
  const de = 812;
  const saida = [];
  const abre = `${balcao(mundo)}${porta({ mundo, base: de, conteudo: pintado({ linhas: emCartaz(c.capa.titulo, { alto: de - BARRA - 84, max: 280 }), mundo, base: de, y0: 56, y1: de - BARRA - 28, max: 280 }) })}${objeto(c.capa.objeto, { x: 540, alto: 470 })}${assina}`;
  saida.push(pagina(abre, { formato: 'feed', fundo: MUNDOS[mundo].parede }));
  c.paginas.forEach((p, i) => {
    const base = Math.round(290 - (i / Math.max(1, total - 1)) * 96); // a porta sobe um pouco a cada página
    // a parede troca de cor a cada página: a da loja e a da porta
    const [fundo, cor] = i % 2 ? [MUNDOS[mundo].porta, TINTAS[pinturaDe(mundo)]] : [MUNDOS[mundo].parede, creme];
    const corpo = PAGINAS[p.tipo](p, { mundo, base, cor, r });
    saida.push(pagina(p.tipo === 'tela' ? corpo : `${corpo}${faixa(mundo, base)}`, { formato: 'feed', fundo }));
  });
  saida.push(fechoFeed(c.fecho, { mundo, fica: c.capa.objeto }));
  return saida;
}
/** A porta fechada: a frase pintada, a chamada na plaquinha, a marca e, no mesmo balcão das outras páginas, o objeto da história (`fica`). */
function fechoFeed({ titulo: t, pede }, { mundo, fica }) {
  const base = BALCAO;
  const letreiro = pintado({ linhas: emCartaz(t, { alto: 590, max: 250 }), mundo, base, y0: 56, y1: 646, max: 250 });
  return pagina(`${balcao(mundo)}${porta({ mundo, base, conteudo: `${letreiro}${marca(mundo, 'dia', base, { x: M, y: 906, largura: 430 })}` })}${placa(emLinhas(pede, { max: 30, linhas: 2 }), { y: 684, mundo, tam: 54 })}${objeto(fica, { x: 836, alto: 320, largo: 430 })}`, { formato: 'feed' });
}

// ------------------------------------------------------------------------------------------------ passo a passo na tela
/** c: { capa: { titulo }, tela, passos: [{ titulo, passo, foco? }], fecho, objeto }: a mesma tela mudando de verdade, um passo por página. A capa já mostra o fim. */
export function passoNaTela(c, { ramo, semente }) {
  const r = sorteio(semente);
  const mundo = mundoDe(ramo);
  const pe = 820;
  const fim = c.passos.at(-1);
  const capa = pagina(`${fundoPorta(mundo)}${tela(c.tela, { passo: fim.passo, foco: fim.foco, corte: pe, caixa: [40, pe + 24, 1000, 640], giro: r() < 0.5 ? [7, 10, -2] : [7, -10, 2] })}${porta({ mundo, base: pe, conteudo: pintado({ linhas: emCartaz(c.capa.titulo, { alto: pe - BARRA - 84, max: 280 }), mundo, base: pe, y0: 56, y1: pe - BARRA - 28, max: 280 }) })}${aviso(pe)}`, { formato: 'feed' });
  const passos = c.passos.map((p, i) => pagina(PAGINAS.tela({ ...p, titulo: `${i + 1}. ${p.titulo}`, tela: c.tela }, { mundo, r }), { formato: 'feed' }));
  return [capa, ...passos, fechoFeed(c.fecho, { mundo, fica: c.objeto })];
}

// ------------------------------------------------------------------------------------------------ imagem única: a fachada como cartaz
function fachada({ mundo, luz = 'dia', alto = 1, monitor, corte = 0, largura = 1080 }) {
  const k = largura / FACHADA.largura;
  const L = largura;
  const A = FACHADA.altura * k;
  const pct = ([x, y, w, h]) => `left:${x}%;top:${y}%;width:${w}%;height:${h}%`;
  const [px, py, pw, ph] = FACHADA.porta;
  const fechada = uri(`fachadas/${mundo}-porta${luz === 'noite' ? '-noite' : ''}.webp`);
  return `<div class="fachada" style="left:${(1080 - L) / 2}px;top:${-corte}px;width:${L}px;height:${A}px;background-image:${luz === 'noite' ? fechada : uri(`fachadas/${mundo}.webp`)}">${luz === 'dia' ? `<div style="position:absolute;${pct(FACHADA.tela)};background:${monitor ? `${uri(`telas/${monitor}.webp`)} 50% 0/cover` : 'linear-gradient(160deg,#1a2333,#0c111b 55%)'}"></div>` : ''}${alto < 1 && luz === 'dia' ? `<div style="position:absolute;${pct([px, py, pw, ph])};overflow:hidden"><div style="position:absolute;left:0;right:0;top:${-alto * 101}%;height:100%;overflow:hidden"><div style="position:absolute;left:${(-px / pw) * 100}%;top:${(-py / ph) * 100}%;width:${10000 / pw}%;height:${10000 / ph}%;background:${fechada} 0 0/100% 100%"></div></div></div>` : ''}</div>`;
}
/** O texto da placa da loja (a tábua clara em cima da porta), centrado nela. */
function naPlaca(t, { corte = 0, largura = 1080 }) {
  const k = largura / FACHADA.largura;
  const [x, y, w, h] = FACHADA.placa;
  return titulo(t, { x: (1080 - largura) / 2 + (x / 100) * largura + 40, y0: (y / 100) * FACHADA.altura * k - corte + 18, y1: ((y + h) / 100) * FACHADA.altura * k - corte - 18, largura: (w / 100) * largura - 80, max: 92, cor: COR.tinta, ancora: 'meio', por: 40, linhas: 1 });
}
const MONITOR = { clinica: 'clinica-agenda-pc', restaurante: 'restaurante-caixa-pc', barbearia: 'barbearia-agenda-pc' };
/** c: { titulo, cena: 'aberta' | 'descendo' | 'noite' }: uma frase na parede e a marca na placa, que é a loja que assina. */
export function cartaz(c, { ramo }) {
  const mundo = mundoDe(ramo);
  const corte = 372;
  const monitor = c.cena === 'aberta' ? MONITOR[mundo] : undefined;
  const [x, y, , h] = FACHADA.placa;
  const placaDaLoja = logo(COR.tinta, { x: (x / 100) * 1080 + 44, y: Math.round(((y + h / 2) / 100) * FACHADA.altura - corte - 42), largura: 330 });
  const pe = monitor ? `<div style="left:0;top:${1350 - FRENTE}px;width:1080px;height:${FRENTE}px;background:${MUNDOS[mundo].barra}"></div>${naFrente('Tela real, dados de exemplo', creme)}` : '';
  return [pagina(`${fachada({ mundo, luz: c.cena === 'noite' ? 'noite' : 'dia', alto: c.cena === 'descendo' ? 0.63 : 1, corte, monitor })}${titulo(c.titulo, { y0: 60, y1: 376, max: 176, cor: creme, por: 16, linhas: 3 })}${placaDaLoja}${pe}`, { formato: 'feed', fundo: MUNDOS[mundo].parede })];
}

// ------------------------------------------------------------------------------------------------ imagem única: a frase e o objeto
/** c: { titulo, objeto, pede }: porta até embaixo, o objeto grande na frente dela e a chamada numa plaquinha encostada. */
export function bancada(c, { ramo, semente }) {
  const mundo = mundoDe(ramo);
  const lado = sorteio(semente)() < 0.5 ? 1 : -1;
  const o = OBJETOS[c.objeto];
  const deitado = o.l * escalaDe(o, 540) > 640;
  const base = 1040;
  const letreiro = pintado({ linhas: emCartaz(c.titulo, { alto: 540, max: 260 }), mundo, base, y0: 60, y1: 620, max: 260, ancora: 'alto' });
  const bancadaToda = `${objeto(c.objeto, { x: 540, alto: 430, largo: 960, quina: base })}${placa(emLinhas(c.pede, { max: 30, linhas: 2 }), { x: 66, y: 700, largura: 948, tam: 46, mundo })}`;
  const pede = emLinhas(c.pede, { max: 17, linhas: 5 });
  const meioAMeio = `${objeto(c.objeto, { x: 540 + lado * 220, alto: 560, largo: 600, quina: base })}${placa(pede, { x: lado > 0 ? 66 : 1080 - 66 - 420, y: pede.length > 4 ? 930 : 980, largura: 420, tam: 42, mundo })}`;
  return [pagina(`<div class="balcao" style="top:${base}px;background:${MUNDOS[mundo].placa}"></div>${porta({ mundo, base, conteudo: letreiro })}${deitado ? bancadaToda : meioAMeio}${assina}`, { formato: 'feed', fundo: MUNDOS[mundo].placa })];
}

// ------------------------------------------------------------------------------------------------ Stories: um dia de porta aberta
/** A porta parada em `pe`, com a hora (ou o número do passo) e o título pintados, e o sistema de verdade embaixo. */
function quadroDeTela(q, { grande, mundo, pe, alto, lado }) {
  const pc = TELAS[q.tela].tipo === 'pc';
  const conteudo = `${pintado({ linhas: [grande], mundo, base: pe, y0: 262, y1: 262 + alto, max: alto / 0.92, ancora: 'alto' })}${pintado({ linhas: emLinhas(q.titulo, { max: 17, linhas: 3 }), mundo, base: pe, y0: 272 + alto, y1: pe - BARRA - 18, max: 128, ancora: 'alto', modo: 'igual' })}`;
  return pagina(`${fundoPorta(mundo)}${tela(q.tela, { passo: q.passo, foco: q.foco, corte: pe, caixa: pc ? [44, pe + 30, 992, 1590 - pe] : [90, pe + 30, 900, 1590 - pe], giro: [6, 9 * lado, -1.4 * lado] })}${porta({ mundo, base: pe, conteudo })}${aviso(pe)}`, { formato: 'story' });
}
const creditoStory = (t, cor = creme) => (t ? `<div class="credito" style="color:${cor}">${esc(t)}</div>` : '');
/** O último quadro: a porta da Mazzi fechada, com a frase, a plaquinha e a marca. */
const fechoStory = ({ titulo: t, pede }, credito) => pagina(`${porta({ mundo: 'comum', base: 1900, sombra: false, conteudo: `${pintado({ linhas: emCartaz(t, { alto: 640, max: 250 }), mundo: 'comum', base: 1900, y0: 262, y1: 920, max: 250 })}${marca('comum', 'dia', 1900, { x: 66, y: 1374, largura: 540 })}` })}${placa(emLinhas(pede, { max: 24, linhas: 3 }), { x: 66, largura: 948, y: 1010, mundo: 'comum', tam: 62 })}${creditoStory(credito)}`, { formato: 'story' });

/**
 * c: { capa: { hora, titulo }, quadros: [{ hora, titulo, tela, passo?, foco? }], fecho: { hora, titulo, pede } }: a loja do abrir ao
 * fechar. Começa na rua, com a porta fechada; a cada quadro a porta sobe mais e mostra o sistema daquela hora; termina na rua, à noite.
 * Nada que se leia fica acima de y=250 ou abaixo de y=1600 (interface do Instagram).
 */
export function diaDaLoja(c, { ramo, semente, credito }) {
  const r = sorteio(semente);
  const mundo = mundoDe(ramo);
  const largura = 1152;
  const rua = (luz, q, resto = '') => pagina(`${fachada({ mundo, luz, alto: 0, largura })}${titulo(q.titulo, { y0: 262, y1: 700, max: 158, cor: creme, quebra: emCartaz(q.titulo, { largura: 936, alto: 438, max: 158, altura: 0.96 }) })}${naPlaca(q.hora, { largura })}${resto}`, { formato: 'story', fundo: MUNDOS[mundo].parede });
  const lado = r() < 0.5 ? 1 : -1;
  const meio = c.quadros.map((q, i) => quadroDeTela(q, { grande: q.hora, mundo, pe: [1130, 960, 820, 760][i], alto: [330, 260, 210, 200][i], lado: i % 2 ? -lado : lado })); // a porta sobe a cada quadro
  return [
    rua('dia', c.capa),
    ...meio,
    rua('noite', c.fecho, `${logo(creme, { x: 290, y: 1444, largura: 500 })}${placa(emLinhas(c.fecho.pede, { max: 24, linhas: 3 }), { x: 150, largura: 780, y: 1172, mundo, tam: 58, alinha: 'center' })}${creditoStory(credito)}`),
  ];
}

// ------------------------------------------------------------------------------------------------ Stories: uma função em poucos toques
/** c: { gancho, tela, passos: [{ titulo, passo, foco? }], fecho, pede }: a porta quase fechada deixa ver o topo da tela; cada toque mostra um passo. */
export function umMinuto(c, { ramo, semente, credito }) {
  const mundo = mundoDe(ramo);
  const lado = sorteio(semente)() < 0.5 ? 1 : -1;
  const pe = 1420;
  const pc = TELAS[c.tela].tipo === 'pc';
  const capa = pagina(`${fundoPorta(mundo)}${tela(c.tela, { passo: c.passos[0].passo, corte: pe, caixa: pc ? [44, pe + 40, 992, 760] : [120, pe + 40, 840, 900], giro: [6, 9 * lado, -1.4 * lado], aoAlto: true })}${porta({ mundo, base: pe, conteudo: pintado({ linhas: emCartaz(c.gancho, { alto: 980, max: 300 }), mundo, base: pe, y0: 262, y1: pe - BARRA - 30, max: 300 }) })}${aviso(pe)}`, { formato: 'story' });
  return [capa, ...c.passos.map((p, i) => quadroDeTela({ ...p, tela: c.tela }, { grande: String(i + 1), mundo, pe: 880, alto: 230, lado: i % 2 ? -lado : lado })), fechoStory({ titulo: c.fecho, pede: c.pede }, credito)];
}

// ------------------------------------------------------------------------------------------------ Stories: a pergunta na porta
/** c: { gancho, lados: [{ titulo, texto, objeto } × 2], posicao: { titulo, texto }, pede }: a pergunta, os dois lados, de que lado a Mazzi está e o convite. */
export function perguntaNaPorta(c, { ramo, credito }) {
  const mundo = mundoDe(ramo);
  const P = 1500;
  const fechada = (conteudo, resto = '') => pagina(`${porta({ mundo, base: 1900, sombra: false, conteudo })}${resto}`, { formato: 'story' });
  const lados = c.lados.map((l, i) => {
    const [fundo, cor] = i ? [MUNDOS[mundo].porta, TINTAS[pinturaDe(mundo)]] : [MUNDOS[mundo].parede, creme];
    const base = 210;
    return pagina(`${titulo(l.titulo, { y0: 270, y1: 640, max: 236, cor, ancora: 'base', quebra: emCartaz(l.titulo, { largura: 936, alto: 370, max: 236, altura: 0.96 }) })}${texto(l.texto, { y: 688, largura: 900, tam: 60, cor, peso: 600, ate: P - 40 })}<div class="balcao" style="top:${P}px;background:${MUNDOS[mundo].placa}"></div>${objeto(l.objeto, { x: i ? 330 : 750, alto: 430, largo: 720, pisa: P + 130, quina: P })}${porta({ mundo, base })}`, { formato: 'story', fundo });
  });
  const posicao = pagina(`${porta({ mundo: 'comum', base: 1900, sombra: false, conteudo: `${pintado({ linhas: emCartaz(c.posicao.titulo, { alto: 640, max: 250 }), mundo: 'comum', base: 1900, y0: 262, y1: 920, max: 250 })}${marca('comum', 'dia', 1900, { x: 66, y: 1374, largura: 540 })}` })}${placa(emLinhas(c.posicao.texto, { max: 30, linhas: 5 }), { x: 66, largura: 948, y: 990, mundo: 'comum', tam: 50 })}`, { formato: 'story' });
  const seta = `<div class="seta" data-topo="${1900 - PORTA.soleira}" style="left:430px;top:1262px;width:220px;height:286px;background-image:var(--porta-${pinturaDe(mundo)}-dia)"></div>`;
  return [
    fechada(`${pintado({ linhas: emCartaz(c.gancho, { alto: 1120, max: 300 }), mundo, base: 1900, y0: 262, y1: 1390, max: 300 })}${marca(mundo, 'dia', 1900, { x: 66, y: 1470, largura: 540 })}`),
    ...lados, posicao,
    fechada(`${pintado({ linhas: emCartaz(c.pede, { alto: 900, max: 260 }), mundo, base: 1900, y0: 262, y1: 1230, max: 260 })}${seta}`, creditoStory(credito, TINTAS[pinturaDe(mundo)])),
  ];
}
export const COMPOSICOES = { editorial, 'passo-na-tela': passoNaTela, cartaz, bancada, 'dia-da-loja': diaDaLoja, 'um-minuto': umMinuto, 'pergunta-na-porta': perguntaNaPorta };
