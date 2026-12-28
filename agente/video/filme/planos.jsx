// Os planos do filme: clipe 3D, tela do sistema (câmera 2,5D na frente da porta), porta fechada com letreiro, fachada e cor chapada.
// Cada plano recebe o tempo já local (Sequence) e só desenha; quem decide duração, texto e som é estudio/reels.mjs.
import React from 'react';
import { AbsoluteFill, Freeze, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { COR, FACHADA, FONTES, MUNDOS, PORTA, pinturaDe } from '../../estudio/identidade.mjs';
import { Farol, MarcaPintada, Pintado, Porta, VAI, borraoVertical, tw } from './base.jsx';

const CLAMP = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const pct = ([x, y, w, h]) => ({ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` });
/** Onde a porta para quando está fechada: a soleira encosta na base do quadro. */
export const FECHADA = 1920 - PORTA.soleira;

/**
 * Clipe 3D. `ancoras`: [[quadro do plano, quadro do clipe], …]: entre duas âncoras o clipe anda na velocidade que faz a ação
 * cair na palavra (ou na batida) certa; depois da última ele fica parado. `escala`/`y` reenquadram devagar (de → até).
 */
export function Clipe({ arquivo, ancoras, escala = [1, 1], y = [0, 0], x = [0, 0], escuro = 0 }) {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const p = [0, durationInFrames];
  const quadro = (de, vel) => <OffthreadVideo muted src={staticFile(`clipes/${arquivo}.mp4`)} startFrom={de} playbackRate={vel} style={{ width: 1080, height: 1920, objectFit: 'cover' }} />;
  const parado = (n) => <Freeze frame={0}>{quadro(n, 1)}</Freeze>;
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: COR.marinho }}>
      <AbsoluteFill style={{ transform: `translate(${tw(f, ...p, ...x, VAI)}px, ${tw(f, ...p, ...y, VAI)}px) scale(${tw(f, ...p, ...escala, VAI)})` }}>
        {ancoras.slice(0, -1).map(([a, c], i) => {
          const [b, d] = ancoras[i + 1];
          return b > a ? <Sequence key={a} from={a} durationInFrames={b - a}>{d === c ? parado(c) : quadro(c, (d - c) / (b - a))}</Sequence> : null;
        })}
        {f >= ancoras.at(-1)[0] ? <Sequence from={ancoras.at(-1)[0]}>{parado(ancoras.at(-1)[1])}</Sequence> : null}
      </AbsoluteFill>
      {escuro ? <AbsoluteFill style={{ background: COR.marinho, opacity: escuro }} /> : null}
    </AbsoluteFill>
  );
}

const TAM = { cel: { l: 1170, a: 2532, borda: 38, raio: 168 }, pc: { l: 2832, a: 1824, borda: 0, raio: 40 } };

/** Posição da câmera entre as chaves [{ f, area, giro, janela }]: cada chave enquadra uma área da tela numa janela do quadro. */
function camera(f, chaves, tam) {
  const pos = chaves.map(({ area = [0, 0, 100, 100], giro = [0, 0, 0], janela = [70, 250, 940, 900] }) => {
    const w = (area[2] / 100) * tam.l;
    const h = (area[3] / 100) * tam.a;
    const s = Math.min(janela[2] / w, janela[3] / h, tam === TAM.pc ? 1.25 : 1.15); // mais perto que isso a tela perde nitidez
    return { s, cx: ((area[0] + area[2] / 2) / 100) * tam.l, cy: ((area[1] + area[3] / 2) / 100) * tam.a, jx: janela[0] + janela[2] / 2, jy: janela[1] + janela[3] / 2, r: giro };
  });
  let i = 0;
  while (i < chaves.length - 1 && f >= chaves[i + 1].f) i++;
  const a = pos[i];
  const b = pos[Math.min(i + 1, pos.length - 1)];
  // entre duas chaves ela viaja nos últimos `viagem` quadros; no resto do tempo flutua devagar (nunca fica congelada)
  const fim = chaves[Math.min(i + 1, chaves.length - 1)].f;
  const viagem = chaves[Math.min(i + 1, chaves.length - 1)].viagem ?? 18;
  const e = b === a ? 0 : tw(f, fim - viagem, fim, 0, 1, VAI);
  const mix = (k) => a[k] + (b[k] - a[k]) * e;
  const s = Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * e);
  const deriva = Math.sin(f / 38);
  return { s: s * (1 + 0.012 * Math.sin(f / 55)), cx: mix('cx'), cy: mix('cy'), jx: mix('jx'), jy: mix('jy'), rx: a.r[0] + (b.r[0] - a.r[0]) * e + deriva * 0.7, ry: a.r[1] + (b.r[1] - a.r[1]) * e + deriva * 1.3, rz: a.r[2] + (b.r[2] - a.r[2]) * e, e };
}

/**
 * Tela real do sistema, na frente da porta do ramo. `passos`: estados reais da mesma tela [{ f, img }]; `toques` [{ f, em: [x%, y%] }];
 * `realces` [{ de, ate, area }] descolam aquela parte da tela para a frente. A luz e a sombra acompanham o giro.
 * `meiaPorta`: { base, pintado }: a porta do ramo parada no meio do caminho (`base`: a borda de baixo), com o título pintado, e a tela embaixo dela.
 */
export function Tela({ passos, formato = 'cel', camera: chaves, toques = [], realces = [], mundo = 'comum', luz = 'dia', entra = 14, meiaPorta }) {
  const f = useCurrentFrame();
  const tam = TAM[formato];
  const c = camera(f, chaves, tam);
  const chega = tw(f, 0, entra, 1, 0);
  const i = passos.reduce((n, p, k) => (f >= p.f ? k : n), 0);
  const troca = i > 0 ? tw(f, passos[i].f, passos[i].f + 5, 0, 1) : 1;
  const alvo = realces.find((r) => f >= r.de && f < r.ate);
  const e = alvo ? Math.min(tw(f, alvo.de, alvo.de + 8, 0, 1), tw(f, alvo.ate - 6, alvo.ate, 1, 0)) : 0;
  const afasta = tam.borda;
  const atual = staticFile(`telas/${passos[i].img}.webp`);
  const cheia = { position: 'absolute', inset: 0, width: '100%', height: '100%' };
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: MUNDOS[mundo].barra }}>
      <div style={{ position: 'absolute', inset: 0, transform: `translate(${-(c.cx / tam.l - 0.5) * 60}px, ${-(c.cy / tam.a - 0.5) * 90}px) scale(1.17)`, filter: 'blur(5px) brightness(0.82)' }}>
        <Porta mundo={mundo} luz={luz} y={-30} />
      </div>
      <AbsoluteFill style={{ perspective: 2300, perspectiveOrigin: `${c.jx}px ${c.jy}px` }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: tam.l, height: tam.a, transformOrigin: `${c.cx}px ${c.cy}px`, transform: `translate3d(${c.jx - c.cx}px, ${c.jy - c.cy + chega * 1500}px, 0) scale(${c.s}) rotateX(${c.rx + chega * 26}deg) rotateY(${c.ry}deg) rotateZ(${c.rz}deg)` }}>
          <div style={{ position: 'absolute', inset: -afasta, borderRadius: tam.raio + afasta, background: formato === 'cel' ? 'linear-gradient(105deg, #3a3f49, #14171d 18%, #1b1f27 80%, #4a505c)' : '#fff', boxShadow: `${70 + c.ry * 7}px 130px 150px rgba(3,7,18,0.5), ${18 + c.ry * 2}px 34px 44px rgba(3,7,18,0.42)${formato === 'cel' ? ', inset 0 0 0 5px rgba(255,255,255,0.16)' : ''}` }} />
          <div style={{ position: 'absolute', inset: 0, borderRadius: tam.raio, overflow: 'hidden', background: '#fff' }}>
            {i > 0 && troca < 1 ? <Img src={staticFile(`telas/${passos[i - 1].img}.webp`)} style={cheia} /> : null}
            <Img src={atual} style={{ ...cheia, opacity: troca }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(112deg, transparent 42%, rgba(255,255,255,0.13) 49%, rgba(255,255,255,0.05) 54%, transparent 58%)', transform: `translateX(${(c.ry * 5 + chega * 40).toFixed(2)}%)` }} />
            {alvo ? <div style={{ position: 'absolute', inset: 0, background: `rgba(8,14,30,${0.34 * e})` }} /> : null}
          </div>
          {alvo ? (
            <div style={{ position: 'absolute', ...pct(alvo.area), borderRadius: 34, overflow: 'hidden', transform: `scale(${1 + 0.055 * e})`, boxShadow: `0 ${50 * e}px ${90 * e}px rgba(3,7,18,${0.45 * e}), 0 ${10 * e}px ${20 * e}px rgba(3,7,18,${0.3 * e})`, opacity: Math.min(1, e * 6) }}>
              <Img src={atual} style={{ position: 'absolute', left: `${(-alvo.area[0] / alvo.area[2]) * 100}%`, top: `${(-alvo.area[1] / alvo.area[3]) * 100}%`, width: tam.l, height: tam.a, maxWidth: 'none' }} />
            </div>
          ) : null}
          <div style={cheia}>
            {formato === 'pc' && toques.length ? <Seta f={f} toques={toques} /> : null}
            {(formato === 'pc' ? [] : toques).map((t) => {
              const v = f - t.f;
              if (v < -7 || v > 16) return null;
              const aperta = v < 0 ? tw(v, -7, 0, 0, 1) : tw(v, 3, 14, 1, 0);
              return (
                <React.Fragment key={t.f}>
                  <div style={{ position: 'absolute', left: `${t.em[0]}%`, top: `${t.em[1]}%`, width: 120, height: 120, margin: -60, borderRadius: '50%', background: 'rgba(8,14,30,0.36)', border: '6px solid rgba(255,255,255,0.9)', opacity: aperta, transform: `scale(${v < 0 ? 1.7 - 0.7 * aperta : 1})` }} />
                  {v >= 0 ? <div style={{ position: 'absolute', left: `${t.em[0]}%`, top: `${t.em[1]}%`, width: 120, height: 120, margin: -60, borderRadius: '50%', border: '5px solid rgba(8,14,30,0.4)', opacity: tw(v, 0, 14, 0.8, 0), transform: `scale(${tw(v, 0, 14, 1, 2.5)})` }} /> : null}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
      {meiaPorta ? <MeiaPorta mundo={mundo} luz={luz} {...meiaPorta} /> : null}
    </AbsoluteFill>
  );
}

/** A porta parada no meio do caminho: assenta nos primeiros quadros e faz sombra no que está embaixo. */
function MeiaPorta({ mundo, luz, base = 620, pintado }) {
  const f = useCurrentFrame();
  const pe = base + tw(f, 0, 16, 90, 0);
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: pe - 4, height: 110, background: 'linear-gradient(rgba(3,7,18,0.5), transparent)' }} />
      <Porta mundo={mundo} luz={luz} y={pe - PORTA.soleira}>{pintado ? <Pintado luz={luz} tinta={pinturaDe(mundo)} {...pintado} /> : null}</Porta>
    </>
  );
}

/** Seta do mouse: vai de um clique ao outro e afunda quando clica. */
function Seta({ f, toques }) {
  const k = toques.findIndex((t) => f <= t.f + 8);
  const n = k < 0 ? toques.length - 1 : k;
  const alvo = toques[n];
  const de = n ? toques[n - 1].em : [alvo.em[0] + 14, alvo.em[1] + 24];
  const e = tw(f, alvo.f - 18, alvo.f - 3, 0, 1, VAI);
  const some = Math.min(tw(f, toques[0].f - 24, toques[0].f - 16, 0, 1), tw(f, toques.at(-1).f + 12, toques.at(-1).f + 20, 1, 0));
  const clique = Math.max(0, 1 - Math.abs(f - alvo.f) / 4);
  return (
    <svg viewBox="0 0 24 24" style={{ position: 'absolute', left: `${de[0] + (alvo.em[0] - de[0]) * e}%`, top: `${de[1] + (alvo.em[1] - de[1]) * e}%`, width: 120, height: 120, margin: '-14px 0 0 -20px', opacity: some, transform: `scale(${1 - 0.18 * clique})`, transformOrigin: '18% 12%', filter: 'drop-shadow(0 10px 14px rgba(3,7,18,0.4))' }}>
      <path d="M4 2.5 L4 19.2 L8.3 15.4 L11 21.6 L14 20.3 L11.3 14.3 L17.2 14 Z" fill="#0A1022" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Porta fechada como plano, com o letreiro pintado. `chega`: ela cai e bate neste quadro local (0 = já está fechada); `sobe`: [quadro, duração]
 * em que ela se recolhe e mostra o plano de trás; `atras`: estava escondida por outra porta, sai da sombra nestes quadros.
 */
export function PortaFechada({ mundo = 'comum', luz = 'dia', chega = 0, sobe, atras = 0, farol, pintado, marca, aproxima = [1, 1.035], anoitece }) {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const altura = (q) => (sobe && q >= sobe[0] ? subir(q, sobe[0], sobe[0] + sobe[1]) : chega ? cair(q, 0, chega) : FECHADA);
  const y = altura(f);
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${interpolate(f, [chega, Math.max(chega + 1, durationInFrames)], aproxima, CLAMP)})`, transformOrigin: '50% 46%' }}>
        <Porta mundo={mundo} luz={luz} y={y} vel={(chega && f <= chega) || (sobe && f > sobe[0]) ? y - altura(f - 1) : 0}>
          {anoitece ? <AnoiteceSobre mundo={mundo} de={anoitece} /> : null}
          {pintado ? <Pintado luz={luz} tinta={pinturaDe(mundo)} {...pintado} /> : null}
          {marca ? <MarcaPintada luz={luz} tinta={pinturaDe(mundo)} {...marca} /> : null}
          {farol !== undefined ? <Farol de={farol} /> : null}
        </Porta>
      </AbsoluteFill>
      {atras ? <AbsoluteFill style={{ background: COR.marinho, opacity: tw(f, 0, atras, 0.62, 0, VAI) }} /> : null}
    </AbsoluteFill>
  );
}

/** A mesma porta sob a luz dos postes: entra por cima da de dia quando a loja fecha. */
function AnoiteceSobre({ mundo, de }) {
  const f = useCurrentFrame();
  return <Img src={staticFile(`portas/${mundo}-noite.webp`)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: tw(f, de, de + 26, 0, 1, VAI) }} />;
}

/** Altura da porta caindo de `de` a `bate`: acelera como peso solto e quica um pouco ao bater. */
export function cair(f, de, bate) {
  if (f <= de) return -PORTA.altura - 20;
  if (f >= bate) {
    const v = f - bate;
    return FECHADA - (v < 9 ? Math.abs(Math.sin((v / 9) * Math.PI * 2)) * 22 * (1 - v / 9) : 0);
  }
  const p = (f - de) / (bate - de);
  return -PORTA.altura - 20 + (PORTA.altura + 20 + FECHADA) * (0.25 * p + 0.75 * p * p);
}
/** Altura da porta subindo de `de` a `fim`: arranca devagar, corre e sai do quadro. */
export function subir(f, de, fim) {
  if (f <= de) return FECHADA;
  const p = Math.min(1, (f - de) / (fim - de));
  return FECHADA - (PORTA.altura + 40) * (p < 0.5 ? 2 * p * p : 1 - ((2 - 2 * p) ** 2) / 2);
}

/** A porta que atravessa a cena: desce e bate por cima do plano atual, troca o plano escondida e sobe no próximo. */
export function PortaQuePassa({ desce, bate, sobe, fim, mundo = 'comum', luz = 'dia', pintado, marca, farol }) {
  const f = useCurrentFrame();
  if (f < desce || f > fim) return null;
  const y = f < sobe ? cair(f, desce, bate) : subir(f, sobe, fim);
  const antes = f - 1 < sobe ? cair(f - 1, desce, bate) : subir(f - 1, sobe, fim);
  return (
    <Porta mundo={mundo} luz={luz} y={y} vel={f <= desce ? 0 : y - antes}>
      {pintado ? <Pintado luz={luz} tinta={pinturaDe(mundo)} {...pintado} /> : null}
      {marca ? <MarcaPintada luz={luz} tinta={pinturaDe(mundo)} {...marca} /> : null}
      {farol !== undefined ? <Farol de={farol} /> : null}
    </Porta>
  );
}

/** Fachada 3D do ramo em 9:16, com o nome da loja na placa (a da Mazzi leva a marca). `porta`: [{ f, alto }] com alto 0 = fechada e 1 = aberta; `tela`: o que aparece dentro da loja. */
export function Fachada({ ramo = 'comum', luz = 'dia', porta = [{ f: 0, alto: 1 }], tela, zoom = [1, 1.05], foco = [50, 72] }) {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const k = 1920 / FACHADA.altura;
  const alto = porta.length === 1 ? porta[0].alto : interpolate(f, porta.map((p) => p.f), porta.map((p) => p.alto), { ...CLAMP, easing: VAI });
  const antes = porta.length === 1 ? alto : interpolate(f - 1, porta.map((p) => p.f), porta.map((p) => p.alto), { ...CLAMP, easing: VAI });
  const [px, py, pw, ph] = FACHADA.porta;
  const [sx, sy, , sh] = FACHADA.placa;
  const fechada = `fachadas/${ramo}-porta${luz === 'noite' ? '-noite' : ''}.webp`;
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: MUNDOS[ramo].parede }}>
      <div style={{ position: 'absolute', left: (1080 - FACHADA.largura * k) / 2, top: 0, width: FACHADA.largura * k, height: 1920, transformOrigin: `${foco[0]}% ${foco[1]}%`, transform: `scale(${tw(f, 0, durationInFrames, ...zoom, VAI)})` }}>
        <Img src={staticFile(luz === 'noite' ? fechada : `fachadas/${ramo}.webp`)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
        {tela ? <Img src={staticFile(`telas/${tela}.webp`)} style={{ position: 'absolute', ...pct(FACHADA.tela), objectFit: 'cover', objectPosition: '50% 0' }} /> : luz === 'dia' ? <div style={{ position: 'absolute', ...pct(FACHADA.tela), background: 'linear-gradient(160deg, #1a2333, #0c111b 55%)' }} /> : null}
        {MUNDOS[ramo].loja
          ? <div style={{ position: 'absolute', ...pct(FACHADA.placa), display: 'flex', alignItems: 'center', justifyContent: 'center', paddingBottom: 8, boxSizing: 'border-box', fontFamily: `"${FONTES.titulo}"`, fontWeight: 700, fontSize: 88, letterSpacing: '-0.025em', color: COR.tinta, mixBlendMode: 'multiply' }}>{MUNDOS[ramo].loja}</div>
          : <Img src={staticFile('marca/completa-branca.png')} style={{ position: 'absolute', left: `calc(${sx}% + 47px)`, top: `calc(${sy + sh / 2}% - 45px)`, width: 352, filter: 'brightness(0)', opacity: 0.92 }} />}
        <div style={{ position: 'absolute', ...pct([px, py, pw, ph]), overflow: 'hidden' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: `${-alto * 101}%`, height: '100%', overflow: 'hidden', filter: borraoVertical((alto - antes) * 700) }}>
            <Img src={staticFile(fechada)} style={{ position: 'absolute', left: `${(-px / pw) * 100}%`, top: `${(-py / ph) * 100}%`, width: `${10000 / pw}%`, height: `${10000 / ph}%`, maxWidth: 'none' }} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

export const Cor = ({ cor = COR.marinho }) => <AbsoluteFill style={{ background: cor }} />;

export const PLANOS = { clipe: Clipe, tela: Tela, porta: PortaFechada, fachada: Fachada, cor: Cor };
