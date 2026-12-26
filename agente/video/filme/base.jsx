// Peças básicas do filme: fontes, curvas, medida de texto e os jeitos de um título entrar.
import React, { useEffect, useState } from 'react';
import { AbsoluteFill, Easing, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { FONTES, PORTA } from '../../estudio/identidade.mjs';

const CLAMP = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
export const SAI = Easing.bezier(0.16, 1, 0.3, 1);
export const VAI = Easing.bezier(0.65, 0, 0.2, 1);
export const CAI = Easing.bezier(0.5, 0, 0.9, 0.55);
export const tw = (f, a, b, v0, v1, e = SAI) => (b <= a ? (f < a ? v0 : v1) : interpolate(f, [a, b], [v0, v1], { ...CLAMP, easing: e }));

/** Só desenha depois das fontes: o tamanho dos títulos é medido com elas. */
export function ComFontes({ children }) {
  const [pronto, setPronto] = useState(false);
  const [trava] = useState(() => delayRender('fontes'));
  useEffect(() => {
    const faces = [new FontFace(FONTES.titulo, `url(${staticFile('fontes/bricolage-titulos.woff2')})`, { weight: '600 800' }), new FontFace(FONTES.texto, `url(${staticFile('fontes/public-sans.woff2')})`, { weight: '100 900' })];
    Promise.all(faces.map((x) => x.load())).then((xs) => { xs.forEach((x) => document.fonts.add(x)); setPronto(true); continueRender(trava); });
  }, [trava]);
  return pronto ? children : null;
}

let tela;
export function medir(texto, { fonte = FONTES.titulo, peso = 800, tam = 100, espaco = -0.03 } = {}) {
  tela ??= document.createElement('canvas').getContext('2d');
  tela.font = `${peso} ${tam}px "${fonte}"`;
  return tela.measureText(texto).width + texto.length * espaco * tam;
}
/** O maior corpo (px) em que todas as linhas cabem na largura. */
export const caber = (linhas, largura, max, opc = {}) => Math.min(max, Math.floor((largura / Math.max(...linhas.map((l) => medir(l, opc)), 1)) * 100));

const LAMINAS = 6;
/** Uma linha de título. `entra`: lamina (fatias que sobem no lugar, como a porta), rolo (tinta da esquerda para a direita), palavra, corte. */
function Linha({ texto, tam, entra, de, passo, peso, fonte, espaco, alinha, alturaLinha }) {
  const f = useCurrentFrame();
  const h = tam * alturaLinha;
  const base = { fontFamily: `"${fonte}"`, fontWeight: peso, fontSize: tam, letterSpacing: `${espaco}em`, lineHeight: `${h}px`, whiteSpace: 'pre', textAlign: alinha };
  if (entra === 'lamina') {
    const folga = tam * 0.16; // descendente de "g" e "ç" não pode ser cortada
    const alto = h + folga;
    const fatia = alto / LAMINAS;
    return (
      <div style={{ position: 'relative', height: h }}>
        {Array.from({ length: LAMINAS }, (_, i) => {
          const e = tw(f, de + (LAMINAS - 1 - i) * 1.1, de + (LAMINAS - 1 - i) * 1.1 + 9, 1, 0);
          return (
            <div key={i} style={{ position: 'absolute', left: -20, right: -20, top: i * fatia, height: fatia + 0.6, overflow: 'hidden' }}>
              <div style={{ ...base, position: 'absolute', left: 20, right: 20, top: -i * fatia, transform: `translateY(${e * fatia * 1.02}px)`, visibility: e >= 0.999 ? 'hidden' : 'visible' }}>{texto}</div>
            </div>
          );
        })}
      </div>
    );
  }
  if (entra === 'palavra') {
    return (
      <div style={{ ...base, height: h }}>
        {texto.split(/(\s+)/).map((p, i) => {
          const e = tw(f, de + (i / 2) * passo, de + (i / 2) * passo + 9, 0, 1);
          return <span key={i} style={{ display: 'inline-block', whiteSpace: 'pre', opacity: Math.min(1, e * 2.5), transform: `translateY(${(1 - e) * tam * 0.34}px)` }}>{p}</span>;
        })}
      </div>
    );
  }
  const e = entra === 'rolo' ? tw(f, de, de + 11, 0, 1, VAI) : f >= de ? 1 : 0;
  return <div style={{ ...base, height: h, clipPath: entra === 'rolo' ? `inset(-20% ${(1 - e) * 104 - 4}% -30% -4%)` : undefined, opacity: e ? 1 : 0 }}>{texto}</div>;
}

/**
 * Título em linhas já quebradas. `modo`: "igual" (um corpo só) ou "cartaz" (cada linha enche a largura, como letreiro pintado).
 * `sai`: quadros antes do fim em que ele some por corte (0 = fica até o fim).
 */
export function Titulo({ linhas, x = 84, y = 300, largura = 880, max = 168, alinha = 'left', cor = '#fff', entra = 'lamina', de = 0, passo = 3, entreLinhas = 4, modo = 'igual', peso = 800, fonte = FONTES.titulo, espaco = -0.03, alturaLinha = 0.94, ancora = 'alto', sombra }) {
  const opc = { fonte, peso, espaco };
  const igual = caber(linhas, largura, max, opc);
  const tams = linhas.map((l) => (modo === 'cartaz' ? caber([l], largura, max, opc) : igual));
  const alto = tams.reduce((s, t) => s + t * alturaLinha, 0);
  const topo = ancora === 'base' ? y - alto : ancora === 'meio' ? y - alto / 2 : y;
  return (
    <div style={{ position: 'absolute', left: x, top: topo, width: largura, color: cor, filter: sombra ? `drop-shadow(${sombra})` : undefined }}>{/* text-shadow seria cortada pelas fatias */}
      {linhas.map((l, i) => <Linha key={i} texto={l} tam={tams[i]} entra={entra} de={de + i * entreLinhas} passo={passo} peso={peso} fonte={fonte} espaco={espaco} alinha={alinha} alturaLinha={alturaLinha} />)}
    </div>
  );
}

const vertical = (px) => (px < 1.5 ? null : `<svg xmlns="http://www.w3.org/2000/svg"><filter id="b" x="0" width="1" y="-.05" height="1.1"><feGaussianBlur stdDeviation="0 ${px.toFixed(1)}"/></filter></svg>`);
/** Borrão só na vertical, na medida da velocidade: a porta que desce rápido não pode parecer um adesivo deslizando. */
export const borraoVertical = (vel) => { const s = vertical(Math.min(60, Math.abs(vel) * 0.32)); return s ? `url("data:image/svg+xml;utf8,${encodeURIComponent(s)}#b")` : undefined; };

/** A porta de aço (foto 3D), deslocada em y. `mundo`: ramo ou creme/tinta. */
export function Porta({ mundo, luz = 'dia', y = 0, vel = 0, children }) {
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: PORTA.largura, height: PORTA.altura, transform: `translateY(${y}px)`, filter: borraoVertical(vel) }}>
      <Img src={staticFile(`portas/${mundo}-${luz}.webp`)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      {children}
    </div>
  );
}

/**
 * Texto pintado na porta: é a mesma porta na cor da tinta, recortada na forma da letra, então o relevo passa por dentro.
 * `alto`: altura máxima do letreiro (as linhas encolhem juntas); `prontas`: quantas linhas já vieram pintadas (o resto é pintado na hora).
 */
export function Pintado({ linhas, tinta = 'creme', luz = 'dia', x = 84, y = 420, largura = 912, max = 250, alto: cabe = 900, alinha = 'left', modo = 'cartaz', de = 0, entreLinhas = 5, prontas = 0, alturaLinha = 0.92, espaco = -0.035, ancora = 'alto' }) {
  const f = useCurrentFrame();
  const opc = { espaco };
  const igual = caber(linhas, largura, max, opc);
  const cheio = linhas.map((l) => (modo === 'cartaz' ? caber([l], largura, max, opc) : igual));
  const k = Math.min(1, cabe / cheio.reduce((s, t) => s + t * alturaLinha, 0));
  const tams = cheio.map((t) => Math.floor(t * k));
  const alto = tams.reduce((s, t) => s + t * alturaLinha, 0);
  let topo = ancora === 'base' ? y - alto : ancora === 'meio' ? y - alto / 2 : y;
  return linhas.map((l, i) => {
    const t = tams[i];
    const y0 = topo;
    topo += t * alturaLinha;
    const quando = de + (i - prontas) * entreLinhas;
    const e = i < prontas ? 1 : tw(f, quando, quando + 12, 0, 1, VAI);
    if (!e) return null;
    return (
      <div key={i} style={{
        position: 'absolute', left: 0, top: 0, width: PORTA.largura, height: PORTA.altura, boxSizing: 'border-box', paddingLeft: x, paddingRight: PORTA.largura - x - largura, paddingTop: y0,
        backgroundImage: `url(${staticFile(`portas/${tinta}-${luz}.webp`)})`, backgroundSize: '100% 100%', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
        fontFamily: `"${FONTES.titulo}"`, fontWeight: 800, fontSize: t, letterSpacing: `${espaco}em`, lineHeight: `${t * alturaLinha}px`, whiteSpace: 'pre', textAlign: alinha,
        clipPath: e < 1 ? `inset(0 ${PORTA.largura - (x - 30 + (largura + 60) * e)}px 0 0)` : undefined,
      }}>{l}</div>
    );
  });
}

/** O farol de um carro que passa na rua: uma faixa de luz atravessa a porta e o letreiro. Dá vida a uma porta parada. */
export function Farol({ de = 0, dur = 54 }) {
  const f = useCurrentFrame();
  if (f < de || f > de + dur) return null;
  return <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 760, transform: `translateX(${tw(f, de, de + dur, -900, 1300, VAI)}px) skewX(-14deg)`, background: 'linear-gradient(90deg, transparent, rgba(255,250,235,0.5) 45%, rgba(255,255,255,0.72) 55%, transparent)', mixBlendMode: 'soft-light' }} />;
}

/** A marca pintada na porta. */
export function MarcaPintada({ arquivo = 'completa-branca', prop = 762 / 3000, tinta = 'creme', luz = 'dia', x = 160, y = 700, largura = 760, de = 0 }) {
  const f = useCurrentFrame();
  const e = tw(f, de, de + 14, 0, 1, VAI);
  const m = `url(${staticFile(`marca/${arquivo}.png`)})`;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: largura, height: largura * prop, backgroundImage: `url(${staticFile(`portas/${tinta}-${luz}.webp`)})`, backgroundSize: `${PORTA.largura}px ${PORTA.altura}px`, backgroundPosition: `${-x}px ${-y}px`, WebkitMaskImage: m, maskImage: m, WebkitMaskSize: '100% 100%', maskSize: '100% 100%', clipPath: `inset(0 ${(1 - e) * 100}% 0 0)` }} />
  );
}

/** Grão fino, igual em todo plano: junta a cena 3D com o que é desenhado. */
export function Grao() {
  const f = useCurrentFrame();
  const k = Math.floor(f / 2);
  return <AbsoluteFill style={{ backgroundImage: `url(${staticFile('marca/grao.png')})`, backgroundPosition: `${(k * 173) % 512}px ${(k * 311) % 512}px`, opacity: 0.055, mixBlendMode: 'overlay', pointerEvents: 'none' }} />;
}
