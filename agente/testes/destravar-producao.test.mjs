// 03/12/2026: moldes que geravam reprovação visual de verdade (selo EXEMPLO apagado no cartão escuro e palavra
// enorme cortada no ato de cor do reel).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { htmlSlide } from '../imagens/modelos.mjs';
import { contraste, SELO_CORES } from '../lib/exemplo.mjs';
import { tamanhoAtoCor, ATO_COR } from '../video/motion/geometria.mjs';

test('selo EXEMPLO das imagens: pílula sólida com contraste alto nos três fundos', () => {
  for (const fundo of ['escuro', 'papel', 'coral']) {
    const html = htmlSlide({ layout: 'cartao', fundo, titulo: 'O lote que vence antes', cartao: { titulo: 'Estoque', linhas: [{ rotulo: 'Lote A', valor: 'vence em 30 dias' }] } }, { ramo: 'clinica', numero: 2, total: 5, objetivo: 'conversa' });
    const regra = html.match(/\.exemplo\{[^}]*\}/)?.[0] ?? '';
    const fundoSelo = regra.match(/background:(#[0-9A-Fa-f]{6})/)?.[1];
    const texto = regra.match(/;color:(#[0-9A-Fa-f]{6})/)?.[1];
    assert.ok(fundoSelo && texto, `${fundo}: ${regra}`);
    assert.ok(contraste(fundoSelo, texto) >= 7, `${fundo}: contraste ${contraste(fundoSelo, texto).toFixed(1)}`);
    const esperado = SELO_CORES[fundo === 'escuro' ? 'escuro' : 'claro'];
    assert.equal(fundoSelo, esperado.fundo, `${fundo}: pílula clara só no cartão escuro`);
  }
});

test('ato de cor do reel: a palavra mais longa cabe na largura', () => {
  assert.equal(tamanhoAtoCor(['Tem', 'jeito']), 168, 'palavra curta mantém o tamanho cheio');
  assert.equal(tamanhoAtoCor(['um', 'dois', 'três', 'quatro', 'cinco']), 120);
  for (const frase of ['Lucro bruto aproximado', 'Comissões calculadas automaticamente', 'Responsabilidade']) {
    const palavras = frase.split(' ');
    const t = tamanhoAtoCor(palavras);
    const maior = Math.max(...palavras.map((p) => p.length));
    assert.ok(maior * t * ATO_COR.porLetra <= ATO_COR.largura, `${frase}: ${t}px`);
    assert.ok(t >= ATO_COR.minimo);
  }
});
