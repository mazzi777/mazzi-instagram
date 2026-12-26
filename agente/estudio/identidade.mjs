// A identidade das peças: a mesma do site e do sistema. O motivo é a porta de aço da loja, que sobe para abrir a peça e
// desce para fechar; o texto é pintado nela ou na parede; a cor é a do ramo. Quem desenha (vídeo e imagem) lê daqui.
export const COR = { tinta: '#0A1022', papel: '#F4F6FA', branco: '#FFFFFF', azul: '#0A5CFC', marinho: '#060B18', cinza: '#5B6577', fio: '#D9DFE9' };

// `pintura`: a tinta que se lê sobre a porta daquela cor (contraste conferido em testes/estudio.test.mjs). `loja`: o negócio fictício das telas
// daquele ramo, que é o nome na placa da fachada nos vídeos (cada cliente usa o sistema com a própria marca). A loja "comum" é a da Mazzi.
export const MUNDOS = {
  clinica: { nome: 'clínicas', loja: 'Clínica Bella', porta: '#4A9BE0', parede: '#17497A', barra: '#103458', placa: '#F3EEE4', pintura: 'tinta' },
  restaurante: { nome: 'restaurantes', loja: 'Sabor da Vila', porta: '#E8A33B', parede: '#6E2718', barra: '#4C190F', placa: '#F6E9CF', pintura: 'tinta' },
  spa: { nome: 'spas', loja: 'Spa Lótus', porta: '#9B8AE0', parede: '#3F3476', barra: '#2B2354', placa: '#F1ECF7', pintura: 'tinta' },
  barbearia: { nome: 'barbearias', loja: 'Navalha Barbearia', porta: '#23795A', parede: '#83431F', barra: '#5B2D13', placa: '#F3E6CC', pintura: 'creme' },
  comum: { nome: 'negócios', porta: '#0A5CFC', parede: '#0C1D49', barra: '#081433', placa: '#EEF2F8', pintura: 'creme' },
};
export const TINTAS = { creme: '#F6EFE2', tinta: '#0C1428' };
export const mundoDe = (ramo) => (MUNDOS[ramo] ? ramo : 'comum');
/** A tinta que se lê em cada porta (as dos ramos e as neutras, creme e tinta). À noite só o creme aparece. */
export const pinturaDe = (porta, luz = 'dia') => (luz === 'noite' ? 'creme' : MUNDOS[porta]?.pintura ?? (porta === 'creme' ? 'tinta' : 'creme'));

// Área livre da interface do Instagram no Reel (1080 x 1920): nada que se leia fica fora dela.
export const SEGURA = { x: 84, y: 236, largura: 880, base: 1500 };
// Medidas das imagens de porta e de fachada (acervo/): quem compõe usa em vez de adivinhar.
export const PORTA = { largura: 1080, altura: 2060, soleira: 2026 };
export const FACHADA = { largura: 1080, altura: 1800, porta: [11.393, 55.356, 77.214, 37.727], placa: [8.648, 45.811, 82.704, 7.133], tela: [14.765, 57.149, 70.47, 17.336] };
export const FONTES = { titulo: 'Bricolage', texto: 'Public Sans' };
