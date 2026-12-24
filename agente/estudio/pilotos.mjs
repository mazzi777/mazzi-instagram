// Uma peça de cada formato, escrita à mão: é a coleção-piloto, o exemplo do que se espera e o que os testes usam para saber se
// um formato continua de pé. Os ganchos daqui estão nos exemplos do planejador, que não pode copiá-los.
// Para ver: node agente/ferramentas/pilotos.mjs <pasta> [id,id]
const peca = (id, formato, pilar, argumento, ramo, objetivo, fatos, tema, conteudo, extra = {}) => ({ item: { id, dia: '2027-01-04', horario: '18:40', formato, pilar, argumento, ramo, objetivo, tema, gancho: conteudo.gancho, angulo: tema, fatos, exploracao: false }, conteudo, ...extra });

export const PILOTOS = [
  peca('FILME', 'filme', 'marca', 'abrir-e-fechar', 'comum', 'alcance', ['clin.agenda', 'rest.caixa', 'rest.estoque', 'comum.equipe-cargos'], 'quem abre a loja de manhã', {
    gancho: 'Toda manhã, alguém levanta uma porta.', verbos: ['Agenda.', 'Caixa.', 'Estoque.', 'Equipe.'], virada: 'A Mazzi abre com você.', fecho: 'E fecha o dia com você.',
    legenda: 'Tem gente que conhece a rua pelo barulho da primeira porta que sobe.\n\nA gente fez a Mazzi pensando nessa pessoa. A que chega antes, acende a luz, confere o que falta e só depois toma café.\nO sistema começa junto com ela, na agenda ou no caixa, e fica até a última conta do dia.\n\nManda para quem abre a porta com você.\n\n#pequenosnegocios #mazzisystems',
  }, { trilha: 'publicidade-marketing' }),
  peca('NOITE', 'tela-viva', 'demonstracao', 'ritmo-do-atendimento', 'barbearia', 'conversa', ['barb.agendamento-online'], 'o cliente que marca de noite', {
    gancho: '23h41. Porta fechada. Agenda aberta.', fecho: 'Chama no WhatsApp. Link na bio.',
    batidas: [
      { fala: 'Quase meia-noite. A barbearia já fechou.' },
      { fala: 'E o Marcos escolhe o corte, {toque1} o barbeiro {toque2} e um horário livre. {toque3}' },
      { fala: 'Põe o nome, {digita} confirma {toque4} e pronto.' },
      { fala: 'De manhã, a agenda do Diego já tem o horário das dez.', tela: 'barbearia-agenda', foco: 'manha' },
      { fala: 'Com nome, serviço e o aviso: veio pelo site.', tela: 'barbearia-agenda', foco: 'site' },
      { fala: 'Ninguém parou o corte pra atender telefone.', clipe: 'abertura-barbearia' },
      { fala: 'Quer isso na sua? Chama no WhatsApp, o link tá na bio.' }],
    legenda: 'O cliente lembra do cabelo na hora em que deita, não no horário comercial.\n\nPelo link da barbearia ele escolhe o serviço, o barbeiro e só vê horário que está livre de verdade. Quando você abre de manhã, já está marcado na coluna do barbeiro certo.\n\nQuer isso na sua? Chama no WhatsApp, link na bio.\n\n#barbearia #barbeiro',
  }, { trilha: 'deep-house', abertura: 'noite-agenda', foraDoAr: 'barbearia ainda não está liberada no Instagram' }),
  peca('PRATO', 'maquete', 'demonstracao', 'como-funciona', 'restaurante', 'conversa', ['rest.balanca', 'rest.caixa', 'rest.relatorios'], 'o prato do self-service até o caixa', {
    clipe: 'torre-restaurante', gancho: 'O caminho de um prato', fecho: 'Do primeiro prato ao fechamento do caixa.',
    legenda: 'Quatro andares, um prato só. Dá pra ver por onde ele passa antes de virar venda.\n\nVocê põe o prato na balança, o sistema tira o peso da louça e imprime a nota com código de barras. No caixa, é ler o código e o valor entra sozinho. Se alguém passar a mesma nota de novo, ele recusa.\nNo fim do dia, você conta a gaveta e o fechamento mostra se bateu.\n\nQuer esse caminho no seu balcão? Chama no WhatsApp, link na bio.\n\n#selfservice #restauranteporquilo',
  }, { trilha: 'funky-groove' }),
  peca('SERVE', 'letreiro', 'oficio', 'regra-do-jogo', 'restaurante', 'alcance', ['of.caixa-nao-serve', 'rest.balanca', 'rest.caixa'], 'quem recebe o pagamento não mexe na comida', {
    gancho: 'Quem cobra não serve.', fecho: 'Manda para quem divide o balcão com você.',
    portas: [
      { texto: 'A comida, no caso.' },
      { texto: 'É regra da Anvisa.', apoio: 'RDC 216/2004, item 4.10.7' },
      { texto: 'Mão de dinheiro não pega em prato.' },
      { texto: 'Um pesa.', tela: 'restaurante-pesar', passo: 3, foco: 'visor' },
      { texto: 'Outro cobra.', tela: 'restaurante-cobrar', passo: 2, foco: 'venda' },
      { texto: 'Cada um na sua tela.' }],
    legenda: 'Na correria do meio-dia, a mesma mão pega a nota de vinte e a colher do arroz.\n\nA Anvisa pede pra separar: quem recebe o pagamento não deve manipular alimento preparado, embalado ou não. Vale até pra você, que é o dono.\nNo self-service, dá pra dividir seu balcão em dois. Uma pessoa pesa, outra cobra. Cada uma com a tela dela.\n\nManda para quem trabalha no balcão com você.\n\n#selfservice #restauranteporquilo',
  }, { trilha: 'house-flying' }),
  peca('BALCAO', 'tela-viva', 'demonstracao', 'ritmo-do-atendimento', 'restaurante', 'conversa', ['rest.balanca', 'rest.caixa'], 'a fila da balança ao meio-dia', {
    gancho: 'O prato pesa. O caixa já sabe.', fecho: 'Chama no WhatsApp. Link na bio.',
    batidas: [
      { fala: 'Meio-dia, fila na balança.' },
      { fala: 'O prato sobe, e o sistema já tira o peso da louça e faz a conta.', tela: 'restaurante-pesar', passo: 3, foco: 'visor' },
      { fala: 'Um clique, e sai a nota da balança.', tela: 'restaurante-pesar', passo: 4 },
      { fala: 'No caixa, ninguém digita valor. Lê o código, e o prato entra com peso e preço.', tela: 'restaurante-cobrar', passo: 2, foco: 'venda' },
      { fala: 'Soma o refrigerante, escolhe Pix, vendido.', tela: 'restaurante-cobrar', passo: 5 },
      { fala: 'Quer ver isso no seu balcão? Chama no WhatsApp, link na bio.' }],
    legenda: 'Repara no que a pessoa do caixa não faz nesse vídeo: digitar o valor do prato.\n\nA sua balança fica ligada ao sistema. Ele tira o peso da louça, faz a conta e imprime a nota com código de barras. Aí, no caixa, é só ler o código, e a bebida soma embaixo.\nSe alguém tentar passar a mesma nota duas vezes, você fica sabendo: ela é recusada.\n\nQuer ver isso no seu balcão? Chama no WhatsApp, link na bio.\n\n#selfservice #restauranteporquilo',
  }, { trilha: 'publicidade', abertura: 'porta' }),
  peca('TERMO', 'tela-viva', 'demonstracao', 'ritmo-do-atendimento', 'clinica', 'conversa', ['clin.anamnese-termo', 'clin.fichas'], 'o termo assinado antes de a paciente chegar', {
    gancho: 'O termo assinado antes de ela sentar.', fecho: 'Chama no WhatsApp. Link na bio.',
    batidas: [
      { fala: 'Ela ainda tá a caminho.' },
      { fala: 'E o termo já chegou no celular dela.', tela: 'clinica-assinar', passo: 1 },
      { fala: 'Ela lê com calma e assina com o dedo.', tela: 'clinica-assinar', passo: 5, foco: 'assinatura' },
      { fala: 'Marca que concorda, envia,', tela: 'clinica-assinar', passo: 7 },
      { fala: 'e na clínica o documento já aparece na ficha, com data e hora.', tela: 'clinica-ficha-pc', foco: 'anamnese' },
      { fala: 'Quando ela senta na recepção, só falta o café.' },
      { fala: 'Quer ver na sua clínica? Chama no WhatsApp, link na bio.' }],
    legenda: 'O link vai pelo WhatsApp e a assinatura volta com data, hora e um código que mostra se o documento foi alterado.\n\nCom a sua anamnese é igual, e o alerta de alergia já aparece pra quem vai atender.\nTem paciente que não gosta de link? Aí você passa o tablet da recepção e ela assina ali mesmo, com o dedo.\n\nQuer ver na sua clínica? Chama no WhatsApp, link na bio.\n\n#clinicadeestetica #gestaodeclinica',
  }, { trilha: 'deep-house', abertura: 'fachada' }),
  peca('GRAMA', 'editorial', 'oficio', 'conta-exata', 'restaurante', 'alcance', ['rest.balanca', 'of.tara-informada', 'of.balanca-verificada'], 'o peso da louça e o erro da balança', {
    gancho: 'Quanto vale um grama?', objeto: 'balanca',
    paginas: [
      { tipo: 'numero', numero: 'R$ 0,07', texto: 'É o que custa cada grama num quilo de R$ 69,90. Parece nada.', objeto: 'prato', formula: '69,90/1000' },
      { tipo: 'conta', titulo: 'O prato que ninguém descontou', linhas: [{ rotulo: 'Peso do prato vazio', valor: '420 g' }, { rotulo: 'Preço do quilo', valor: 'R$ 69,90' }], total: { rotulo: 'O cliente paga a mais', valor: 'R$ 29,36' }, formula: '420/1000*69,90' },
      { tipo: 'texto', titulo: 'A tara tem que estar à vista', texto: 'Quem vende por quilo precisa informar o peso do prato vazio. E não pode mostrar só o preço por 100 gramas.', objeto: 'lousa', fato: 'of.tara-informada' },
      { tipo: 'conta', titulo: 'E quando a balança erra para menos', linhas: [{ rotulo: 'Erro em cada prato', valor: '30 g' }, { rotulo: 'Pratos no dia', valor: '100' }, { rotulo: 'Preço do quilo', valor: 'R$ 69,90' }], total: { rotulo: 'Sai do seu bolso', valor: 'R$ 209,70' }, formula: '30*100/1000*69,90', objeto: 'nota' },
      { tipo: 'lista', titulo: 'Confira antes do almoço', itens: ['Pese cada modelo de prato vazio', 'Veja se a balança já tira esse peso', 'Olhe a validade do selo de verificação', 'Compare a nota com o visor'], objeto: 'prancheta' },
      { tipo: 'tela', titulo: 'Aqui o prato já sai descontado', tela: 'restaurante-pesar', passo: 3, foco: 'visor' }],
    fecho: 'Cada grama no lugar certo.', pede: 'Salva para conferir antes do almoço.',
    legenda: 'Pega a balança e um prato vazio: é a conta mais rápida que você vai fazer hoje.\n\nCada modelo de louça tem um peso. Se a balança não tirar esse peso, o cliente paga pela porcelana. Se tirar demais, quem paga é você.\nSepara um prato de cada tipo, pesa e compara com o número que está na balança.\n\nSalva esse post para conferir antes do próximo almoço.\n\n#restauranteporquilo #selfservice',
    alt_text: 'Porta de aço laranja com a pergunta "Quanto vale um grama?" pintada. No balcão, uma balança com um prato feito marca 0,586 kg.',
  }),
  peca('TECLADO', 'passo-na-tela', 'demonstracao', 'como-funciona', 'restaurante', 'conversa', ['rest.delivery.teclado'], 'um pedido de delivery anotado pelo teclado', {
    gancho: 'Um pedido inteiro sem tocar no mouse.', tela: 'restaurante-pedido',
    passos: [{ titulo: 'A comanda nasce com número', passo: 1, foco: 'numero' }, { titulo: 'O telefone puxa o cliente', passo: 2, foco: 'cliente' }, { titulo: 'Cada prato tem um código curto', passo: 3, foco: 'itens' }, { titulo: 'Taxa e total já na conta', passo: 4, foco: 'comanda' }],
    fecho: 'Imprimiu. E a mão não saiu do teclado.', objeto: 'sacola', pede: 'Quer ver? Chama no WhatsApp. Link na bio.',
    legenda: 'O telefone toca e a sua mão não sai do teclado.\n\nVocê digita o número e o cliente aparece com o endereço. Cada produto tem um código curto. O sistema calcula o troco, marca se vai talher e imprime as vias, com a da cozinha separada.\nOs pedidos do dia saem numerados. Se faltar um número, a tela te mostra qual.\n\nQuer isso no seu delivery? Chama no WhatsApp, link na bio.\n\n#delivery #restaurante',
    alt_text: 'Porta de aço laranja com a frase "Um pedido inteiro sem tocar no mouse." pintada e, embaixo dela, a comanda de um pedido na tela do sistema.',
  }),
  peca('PORTA', 'cartaz', 'posicao', 'abrir-e-fechar', 'restaurante', 'alcance', [], 'fechar o caixa dentro do expediente', {
    gancho: 'O caixa fecha antes da porta.', cena: 'descendo',
    legenda: 'Quem tem restaurante sabe: a noite só acaba quando a gaveta bate.\n\nPara a gente, fechar o caixa faz parte do expediente. Quando a conta fica para depois da porta, ela vira hora extra sua, no balcão vazio, com a luz pela metade.\nO fechamento precisa caber entre o último cliente e a chave na fechadura.\n\nManda para quem fecha o caixa com você.\n\n#restaurante #gestaoderestaurante',
    alt_text: 'Fachada de um restaurante no fim do expediente, com a porta de aço já pela metade. Na parede, a frase "O caixa fecha antes da porta." e, na placa, a marca Mazzi Systems.',
  }),
  peca('CHAVE', 'bancada', 'posicao', 'quem-faz-o-que', 'clinica', 'alcance', ['comum.equipe-cargos'], 'o que cada pessoa da equipe vê', {
    gancho: 'A chave da loja não abre tudo.', objeto: 'chave', pede: 'Manda para quem cuida da equipe com você.',
    legenda: 'Você entrega a chave da porta para quem abre cedo. A do cofre, não.\n\nCom o seu sistema devia ser igual. Quem marca horário não precisa ver quanto você faturou. Quem cuida do estoque não precisa abrir ficha de paciente.\nNa Mazzi, você escolhe o cargo e a pessoa vê o que ele permite. O que é importante fica registrado.\n\nManda para quem cuida da equipe com você.\n\n#gestaodeclinica #clinicadeestetica',
    alt_text: 'Porta de aço azul com a frase "A chave da loja não abre tudo." pintada e uma chave de latão grande no balcão.',
  }),
  peca('DIA', 'dia-da-loja', 'situacao', 'abrir-e-fechar', 'clinica', 'conversa', ['clin.agenda', 'clin.agenda-dia-celular', 'clin.anamnese-termo', 'clin.lembrete-1-clique'], 'um dia de clínica, do abrir ao fechar', {
    hora: '7h50', gancho: 'Dez minutos antes de abrir a clínica.',
    quadros: [{ hora: '8h', titulo: 'O dia inteiro numa tela.', tela: 'clinica-hoje', foco: 'dia' }, { hora: '9h30', titulo: 'O termo chega assinado.', tela: 'clinica-assinar', passo: 6, foco: 'assinatura' }, { hora: '17h', titulo: 'Um toque abre o lembrete de amanhã.', tela: 'clinica-lembrar', passo: 3, foco: 'lista' }],
    fecho: { hora: '18h30', titulo: 'Fecha a porta e vai pra casa.' }, pede: 'Quer um dia assim? Chama no WhatsApp. Link na bio.',
  }),
  peca('ATRASO', 'pergunta-na-porta', 'posicao', 'ritmo-do-atendimento', 'clinica', 'alcance', [], 'a paciente que chega atrasada', {
    gancho: 'Atrasou 15 minutos. Atende ou remarca?',
    lados: [{ titulo: 'Atende.', texto: 'Ela já tá na sua porta. Mandar embora custa mais do que correr um pouco com a agenda.', objeto: 'campainha' }, { titulo: 'Remarca.', texto: 'A próxima chegou na hora. O atraso de uma vira o atraso de todas até o fim do dia.', objeto: 'relogio' }],
    posicao: { titulo: 'Combina antes.', texto: 'A gente acha que regra boa é a que a paciente já conhecia quando marcou com você.' }, pede: 'E na sua? Me responde aqui.',
  }),
  peca('LEMBRETE', 'um-minuto', 'demonstracao', 'como-funciona', 'clinica', 'conversa', ['clin.lembrete-1-clique'], 'avisar os pacientes de amanhã', {
    gancho: 'Cinco horários amanhã. Ninguém avisado.', tela: 'clinica-lembrar',
    passos: [{ titulo: 'O lembrete de cada um já tá pronto.', passo: 1, foco: 'lista' }, { titulo: 'A mensagem abre com nome e horário.', passo: 2, foco: 'mensagem' }, { titulo: 'Você mandou, a lista marca como enviado.', passo: 3, foco: 'lista' }],
    fecho: 'Avisou? Pode fechar a porta.', pede: 'Quer na sua clínica? Chama no WhatsApp. Link na bio.',
  }),
];
