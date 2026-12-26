// O filme inteiro: planos em sequência, portas que atravessam a cena, textos, placa da voz e som. Tudo chega decidido nas props.
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { COR, FONTES, MUNDOS, SEGURA } from '../../estudio/identidade.mjs';
import { ComFontes, Grao, Titulo, caber, tw } from './base.jsx';
import { PLANOS, PortaQuePassa } from './planos.jsx';

const LAMINAS = 9;
/** Entrada do plano por cima do anterior: "lamina" sobe em faixas, como a porta; "empurra" vem do lado; "cai" é a própria porta caindo; "corte" é corte seco. */
function Entrada({ tipo = 'corte', dur = 14, children }) {
  const f = useCurrentFrame();
  if (tipo === 'corte' || tipo === 'cai' || f >= dur + LAMINAS) return children;
  if (tipo === 'empurra') { const e = tw(f, 0, dur, 1, 0); return <AbsoluteFill style={{ transform: `translateX(${e * 1080}px)`, boxShadow: '-40px 0 90px rgba(3,7,18,0.5)' }}>{children}</AbsoluteFill>; }
  const alto = 1920 / LAMINAS;
  const faixas = Array.from({ length: LAMINAS }, (_, i) => {
    const a = tw(f, (LAMINAS - 1 - i) * 0.9, (LAMINAS - 1 - i) * 0.9 + dur - 4, 0, 1);
    const base = (i + 1) * alto + 1;
    return `M0 ${base - (alto + 1) * a}H1080V${base}H0Z`;
  }).join('');
  return <AbsoluteFill style={{ clipPath: `path("${faixas}")` }}>{children}</AbsoluteFill>;
}

/** Placa da voz: uma plaquinha na cor da loja, com a fala que está sendo dita; vira para trocar de frase. */
function Placa({ frases, mundo, y = 1196 }) {
  const f = useCurrentFrame();
  const i = frases.findIndex((x) => f >= x.de && f < x.ate);
  if (i < 0) return null;
  const { linhas, palavras, de, y: topo = y } = frases[i];
  const opc = { fonte: FONTES.texto, peso: 700, espaco: -0.012 };
  const tam = caber(linhas, SEGURA.largura - 70, 58, opc);
  const vira = tw(f, de, de + 6, -68, 0);
  let n = 0;
  return (
    <div style={{ position: 'absolute', left: SEGURA.x, top: topo, width: SEGURA.largura, display: 'flex', justifyContent: 'center', perspective: 900 }}>
      <div style={{ background: MUNDOS[mundo].placa, color: COR.tinta, padding: '20px 34px 24px', borderRadius: 14, transform: `rotateX(${vira}deg)`, transformOrigin: '50% 0', boxShadow: '0 5px 0 rgba(8,14,30,0.28), 0 26px 50px rgba(3,7,18,0.42)', fontFamily: `"${FONTES.texto}"`, fontWeight: 700, fontSize: tam, letterSpacing: '-0.012em', lineHeight: 1.16, textAlign: 'center', whiteSpace: 'nowrap' }}>
        {linhas.map((l, k) => (
          <div key={k}>{l.split(' ').map((p, j) => { const dita = f >= palavras[n++]; return <span key={j} style={{ opacity: dita ? 1 : 0.34 }}>{j ? ' ' : ''}{p}</span>; })}</div>
        ))}
      </div>
    </div>
  );
}

/** Texto de apoio (Public Sans) e notas pequenas ("dados de exemplo"). */
function Apoio({ texto, x = SEGURA.x, y, largura = SEGURA.largura, tam = 46, cor = '#fff', peso = 600, de = 0, alinha = 'left', opacidade = 1, sombra }) {
  const f = useCurrentFrame();
  return <div style={{ position: 'absolute', left: x, top: y, width: largura, fontFamily: `"${FONTES.texto}"`, fontWeight: peso, fontSize: tam, lineHeight: 1.22, letterSpacing: '-0.01em', color: cor, textAlign: alinha, opacity: tw(f, de, de + 6, 0, 1) * opacidade, textShadow: sombra }}>{texto}</div>;
}
/** Plaquinha com um texto curto (apoio do letreiro, chamada final): a mesma placa da voz, parada. */
function Plaquinha({ linhas, x = SEGURA.x, y, largura = SEGURA.largura, tam = 50, alinha = 'left', mundo = 'comum', de = 0 }) {
  const f = useCurrentFrame();
  if (f < de) return null;
  const corpo = Math.min(tam, caber(linhas, largura - 68, tam, { fonte: FONTES.texto, peso: 700, espaco: -0.012 }));
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: largura, display: 'flex', justifyContent: alinha === 'center' ? 'center' : 'flex-start', perspective: 900 }}>
      <div style={{ background: MUNDOS[mundo]?.placa ?? '#F3EEE4', color: COR.tinta, padding: '18px 32px 22px', borderRadius: 14, transform: `rotateX(${tw(f, de, de + 9, -80, 0)}deg)`, transformOrigin: '50% 0', boxShadow: '0 5px 0 rgba(8,14,30,0.28), 0 26px 50px rgba(3,7,18,0.42)', fontFamily: `"${FONTES.texto}"`, fontWeight: 700, fontSize: corpo, letterSpacing: '-0.012em', lineHeight: 1.18, whiteSpace: 'nowrap', textAlign: alinha }}>
        {linhas.map((l, i) => <div key={i}>{l}</div>)}
      </div>
    </div>
  );
}
/** Aviso pequeno e legível em cima de qualquer fundo. */
function Etiqueta({ texto, y = 1416, de = 0 }) {
  const f = useCurrentFrame();
  return (
    <div style={{ position: 'absolute', left: SEGURA.x, width: SEGURA.largura, top: y, textAlign: 'center', opacity: tw(f, de, de + 6, 0, 1) }}>
      <span style={{ background: 'rgba(8,14,30,0.78)', color: '#fff', padding: '7px 16px 9px', borderRadius: 9, fontFamily: `"${FONTES.texto}"`, fontWeight: 600, fontSize: 29 }}>{texto}</span>
    </div>
  );
}
const TEXTOS = { titulo: Titulo, apoio: Apoio, plaquinha: Plaquinha, etiqueta: Etiqueta };

function tremor(f, batidas) {
  let x = 0;
  let y = 0;
  for (const b of batidas) {
    const d = f - b.f;
    if (d >= 0 && d < 10) { const k = (b.forca ?? 1) * (1 - d / 10) ** 2; y += Math.cos(d * 2.4) * 15 * k; x += Math.sin(d * 3.1) * 5 * k; }
  }
  return `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
}

function Cena({ planos, portas = [], textos = [], frases = [], mundo = 'comum', batidas = [], placaY }) {
  const f = useCurrentFrame();
  const bate = [...batidas, ...portas.map((p) => ({ f: p.bate }))];
  const lista = (camada) => textos.filter((t) => (t.camada ?? 'baixo') === camada).map((t, i) => {
    const { de, ate, tipo, camada: _c, atraso = 0, ...resto } = t;
    const T = TEXTOS[tipo ?? 'titulo'];
    return <Sequence key={`${camada}${i}`} from={de} durationInFrames={Math.max(1, ate - de)} layout="none"><T de={atraso} {...resto} /></Sequence>;
  });
  return (
    <AbsoluteFill style={{ background: COR.marinho, overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: tremor(f, bate) }}>
        <AbsoluteFill style={{ isolation: 'isolate' }}>
        {planos.map((p, i) => {
          const { de, ate, tipo, entra, ...dados } = p;
          const P = PLANOS[tipo];
          // o plano de baixo continua vivo enquanto o próximo entra por cima dele
          const sobra = dados.sobe ? dados.sobe[1] : planos[i + 1]?.entra ? (planos[i + 1].entra.dur ?? 14) + LAMINAS : 0;
          return <Sequence key={i} from={de} durationInFrames={ate - de + sobra} style={{ zIndex: dados.sobe ? 1 : undefined }}><Entrada {...entra}><P {...dados} /></Entrada></Sequence>;
        })}
        </AbsoluteFill>
        {lista('baixo')}
        {portas.map((p, i) => <PortaQuePassa key={i} {...p} />)}
        {lista('alto')}
      </AbsoluteFill>
      <Placa frases={frases} mundo={mundo} y={placaY} />
      <Grao />
    </AbsoluteFill>
  );
}

export function Filme({ duracao, voz, musica, sons = [], ...cena }) {
  const baixa = musica?.baixa ?? [];
  return (
    <ComFontes>
      <Cena {...cena} />
      {voz ? <Audio src={staticFile(voz)} /> : null}
      {musica ? (
        <Audio src={staticFile(musica.arquivo)} startFrom={Math.round(musica.inicio * 30)} volume={(f) => {
          const pontas = interpolate(f, [0, musica.sobe ?? 6, duracao - (musica.some ?? 24), duracao], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          const abaixa = baixa.reduce((v, [a, b]) => Math.min(v, f < a - 6 || f > b + 10 ? 1 : f < a ? 1 - 0.55 * ((f - a + 6) / 6) : f > b ? 0.45 + 0.55 * ((f - b) / 10) : 0.45), 1);
          return musica.volume * pontas * abaixa;
        }} />
      ) : null}
      {sons.map((s, i) => <Sequence key={i} from={s.f} durationInFrames={s.dur ?? 60} layout="none"><Audio src={staticFile(s.arquivo.includes('/') ? s.arquivo : `sons/${s.arquivo}.ogg`)} volume={s.some ? (f) => s.volume * interpolate(f, [0, 8, (s.dur ?? 60) - s.some, s.dur ?? 60], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : s.volume} /></Sequence>)}
    </ComFontes>
  );
}
