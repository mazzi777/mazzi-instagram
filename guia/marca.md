# Instagram da Mazzi Systems (@mazzisystems) — guia da marca

Fonte da verdade da marca. Vale mais que qualquer resumo em prompt, skill ou memória.
Atualizado em 27/12/2026 (barbearia liberada). O estúdio novo (a porta de aço, o sistema de verdade na tela e os pilares) é de 24/12/2026: detalhes em `guia/estudio.md`.

## Regra principal

Tudo vai ao ar **sem revisão humana** (decisão da Andressa, 30/10/2026). O Claude produz; o GitHub Actions deste repositório publica pela API oficial da Meta, a partir de `semanas/AAAA-MM-DD/agenda.json`. Sem DM. Sem responder nem apagar comentários. Por isso nada pode depender de `{{número real}}` ou de revisão.

## O que é a Mazzi

Sistema de gestão online para **clínicas de estética/harmonização**, **restaurantes pequenos** (self-service por quilo, marmitex, delivery) e **barbearias**. Funciona no computador e no celular. Cada cliente usa com o próprio logo e as próprias cores.

- **Preço:** **nunca falar de preço** (decisão da Andressa, 01/11/2026). Nada de "grátis", "gratuito", valor, promoção ou desconto. Se o assunto for preço: "chama no WhatsApp que a gente te explica".
- **Como entrar:** não há cadastro aberto. A pessoa chama no WhatsApp (link na bio) e recebe convite.
- **Suporte:** só pelo WhatsApp.

## Clínicas

Estética, harmonização (HOF) e **odontologia estética** (lentes, facetas). O foco continua em estética/HOF; odonto aparece de vez em quando. A clínica odontológica geral ainda não é atendida, como diz o site: não há odontograma completo nem plano de tratamento.

## Barbearias

Liberadas no Instagram pelo Matheus em 27/12/2026, a partir da semana de 04/01/2027. É a barbearia de bairro com poucos profissionais, em que o dono também corta. Fale de barbearia, de barbeiro e de corte: os outros negócios de beleza que o sistema atende ainda não foram liberados aqui (`guia/segmentos.md`).

## O que está no ar (pode divulgar)

Resumo. A fonte da verdade das funções é a base do produto (`agente/base/produto.json`, gerada do código do aj-clinic): o agente só afirma o que está escrito lá, com as mesmas palavras, sem ampliar. Se este resumo e a base discordarem, vale a base.

**Restaurante**
- Caixa: abertura, vendas, pagamento dividido, sangria, fechamento com diferença.
- Delivery pelo teclado: o telefone puxa o cliente, código curto por produto, troco, talher, 2 vias + via da cozinha, número do pedido do dia, conferência ("faltou o nº 4?").
- Balança do self-service com tela para o cliente e preço do quilo por dia da semana.
- Estoque opcional: bebidas baixam sozinhas, custo médio, fornecedores, alerta de mínimo.
- Relatórios de vendas, compras e lucro bruto aproximado (vendas menos compras; **não** há custo por prato).

**Clínica**
- Agenda, pacientes, fichas com histórico.
- Anamnese e termo assinados com o dedo no tablet, com alertas (alergia, anticoagulante).
- Orçamento enviado pelo WhatsApp: a clínica marca como aprovado, abre a agenda preenchida e registra o sinal.
- Lembrete de consulta no WhatsApp **em 1 clique**, com link para o paciente confirmar ou remarcar.
- Antes e depois lado a lado.
- Estoque com lote e validade.
- Pacotes de sessões e comissões.

**Barbearia**
- Link de agendamento para pôr no Instagram e no WhatsApp: o cliente escolhe o serviço, o barbeiro (ou "Qualquer um") e um horário livre, e cancela sozinho até o prazo que a barbearia escolher.
- Agenda com uma coluna por profissional, no computador e no celular; o que veio pelo link aparece como "pelo site".
- Comanda no fim do atendimento: os serviços já vêm da agenda, dá para somar produto e receber em uma ou mais formas. Também vende para quem não marcou horário.
- Estoque de produtos, que baixa com a venda, e aviso do que está acabando.
- Comissão do mês por profissional, com planilha.
- Pacote de cortes pago adiantado, com quantos faltam.
- Lembrete do horário no WhatsApp **em 1 clique**, com link para confirmar.

**Comum:** equipe com cargos e permissões (cada pessoa vê só o que o cargo permite; as ações importantes ficam registradas, não "tudo"), backup diário.

## NUNCA

- Anunciar **NFC-e / nota fiscal** (em homologação).
- Falar de **lembrete automático pela Meta** (não está ligado; só o de 1 clique).
- Citar **AJ Clinic, João XXIII Grill** ou qualquer cliente, nem mostrar a marca deles.
- Inventar **número, resultado, depoimento ou cliente**. Valores só na tela de exemplo ou em conta de exemplo que o código refaz e confere. Regra de órgão público só com a fonte.
- Usar **dado de cliente ou que pareça real** (LGPD). Tela do sistema, só as do acervo (`agente/estudio/acervo/telas`), feitas com negócio e pessoas inventados e sempre com a etiqueta "Tela real, dados de exemplo".
- Prometer **resultado de procedimento estético**. O foco é a gestão da clínica.
- Na barbearia, oferecer o que não existe: **clube de assinatura**, **fila ou encaixe de quem chega sem horário**, galeria de cortes, avaliação ou fidelidade. E a comanda é controle da casa, nunca nota nem cupom.
- Deixar `{{...}}` de modelo em qualquer peça.

## Público

- Donas e donos de clínicas de estética/harmonização pequenas. Atendem, respondem o WhatsApp e cuidam da recepção no mesmo dia.
- Donos de restaurantes pequenos: self-service por quilo, marmitex, delivery. Estão no balcão na hora do almoço e no caixa à noite.
- Donos de barbearias pequenas. Atendem na cadeira, respondem o WhatsApp entre um corte e outro e fecham a comissão da equipe no fim do mês.
- Muitos já usam algum sistema ou uma planilha que funciona. Não escreva como se todo mundo vivesse de caderno: foi a ideia de quase todo post de novembro e dezembro de 2026.

## Tom

Português do Brasil, informal e direto, frases curtas. Cada peça tem uma ideia própria: uma conta, uma regra, uma cena, uma função mostrada por inteiro, uma opinião. "Dor + função que resolve" é só um dos jeitos, não o molde. Nada de "revolucione", "solução completa", "alavanque". **Uma chamada por post:** "chama no WhatsApp (link na bio)". Detalhes de voz em `guia/voz.md`.

## Visual

- A mesma identidade do site e do sistema: a **porta de aço** da loja, letra pintada, cor própria de cada ramo, azul e marinho da Mazzi. Bricolage nos títulos, Public Sans no texto.
- O logotipo da Mazzi aparece em toda peça, pintado na porta.
- Formatos, pilares, regras de variedade e o caminho de uma peça até sair: **`guia/estudio.md`**.
- O molde anterior (grafite, papel, coral, Inter, Caveat) está em `guia/direcao-de-arte.md` e só vale com `"estudio": false`.

| Formato | Medida | Regras |
|---|---|---|
| Carrossel | JPEG 1080×1350, qualidade 92, 5–8 slides | capa que faz parar, uma ideia por página, uma página que vale salvar, a porta da marca |
| Imagem única | JPEG 1080×1350 | um recado só |
| Reel | MP4 1080×1920, 20–45 s (12 s ou mais sem voz), H.264 yuv420p, +faststart, AAC 48 kHz, −14 LUFS | com narração (voz sintética pt-BR "Antonio"; "Mazzi" se fala "Mázi") ou só com letra, 3D e som. Legenda da voz na placa, trilha baixa sem Content ID, gancho no 1º segundo, a porta da marca no fim. Quando tem voz sintética, sai com a etiqueta de IA da Meta (`is_ai_generated`) |
| Stories | JPEG 1080×1920, 1 conjunto por dia | texto entre y=250 e y=1600; a API não aceita figurinhas: no lugar de enquete/pergunta, "Me responde aqui nesse story"; no lugar do link, "chama no WhatsApp, link na bio" |

Legenda: primeira linha forte, corpo curto, chamada única, até 3 hashtags.

## Frequência (desde 01/11/2026, quem decide é o agente, dentro da faixa)

- 3 a 5 posts de feed por semana (no máximo 1 por dia), com pelo menos 1 reel e 1 carrossel, e cada ramo liberado aparecendo.
- Stories em 3 a 5 dias da semana.
- Metade dos posts com objetivo "conversa" (levar ao WhatsApp) e metade "alcance" (salvar, mandar para alguém), enquanto o alcance for pequeno. A meta original era 70/30 (`SPEC.md`); o número fica em `config.json` › `frequencia.estudio`. Cerca de 20% é exploração (formato, tema ou horário pouco testado).
- Horários: 07:40, 11:40, 18:40 ou 20:40 (Brasília).

## De onde vem a pauta

Dos nove pilares e das ideias de `agente/estudio/pilares.mjs`, cruzados com o calendário do dono de loja, as funções que acabaram de entrar, as telas que o perfil nunca mostrou, os fatos do ofício com fonte (`agente/estudio/oficio.json`) e o que os números da semana dizem. Pilar, ideia, formato e tipo de gancho descansam antes de voltar.

## Nomes dos arquivos

`semanas/AAAA-MM-DD/` com AAAA-MM-DD = segunda-feira da semana publicada. Semanas do agente (`produtor: "agente"`): ids A, B, C... para o feed e S1, S2... para os stories, arquivos `AAAA-MM-DD-<id>-01.jpg` ou `AAAA-MM-DD-<id>.mp4`. Semanas antigas da rotina usavam A, B, REEL, S1–S3.
