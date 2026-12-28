# O estúdio do @mazzisystems

Criado em 24/12/2026. É como o agente planeja, escreve, desenha e confere as peças desde então. O código está em `agente/estudio/`; o ateliê 3D e as telas, em `estudio/`.

**Liga e desliga em um lugar só:** `"estudio"` em `agente/config.json`. `true` é o que está descrito aqui; `false` volta ao molde anterior (`guia/direcao-de-arte.md`) na mesma hora, inclusive para o que já estava planejado.

## Por que mudou

- De 16/11 a 27/12/2026, 13 dos 18 posts de feed foram peça repetida da reserva, e 12 dos últimos 14 ganchos eram pergunta.
- Quase tudo era a mesma ideia: o papel, o caderno ou a memória que falha. Trocavam as palavras, não o post.
- A régua antiga de gancho dava 100 para "Seu caixa ainda fecha no caderno?" e reprovava "Quanto vale um grama?" com 39. Ela só deixava passar a pergunta com "seu" e uma perda.
- Nenhuma peça mostrava o sistema.

## A linguagem

**A peça é uma loja.** A porta de aço sobe para abrir e desce para fechar, com o logotipo pintado nela. As letras são pintadas na porta ou na parede. O balcão atravessa o carrossel com objetos 3D. Cada ramo tem a sua cor de porta e de parede, as mesmas do site; a Mazzi é azul e marinho.

- Letra: Bricolage nos títulos, Public Sans no texto (as mesmas do site).
- Som: porta de aço, bip do leitor, impressora, prato no balcão. O barulho da porta é a assinatura.
- **A tela é de verdade.** São capturas do sistema com dados inventados, sempre com a etiqueta "Tela real, dados de exemplo". Nunca dado de cliente.
- Dinheiro só em conta de exemplo (conferida pelo código) ou dentro da tela.

## Pilares

Cada peça tem um motivo (pilar) e uma ideia por trás (argumento). Os dois descansam antes de voltar; a lista com os dias fica em `agente/estudio/pilares.mjs`.

| Pilar | Para quê |
|---|---|
| marca | o dono se reconhecer no dia da loja |
| demonstração | uma função acontecendo na tela, do primeiro toque ao resultado |
| ofício | ensinar algo que serve até para quem nunca vai contratar |
| situação | estudar um momento do balcão ou da recepção por dentro |
| comparação | dois jeitos de fazer a mesma tarefa, passo contra passo |
| bastidor | como o sistema é feito e cuidado |
| posição | o que a Mazzi pensa, com argumento de que se pode discordar |
| lançamento | função que acabou de entrar no ar |
| convite | chamar quem já acompanha |

## Formatos

| Formato | O que é |
|---|---|
| `tela-viva` | reel narrado: a voz conta a cena e o sistema de verdade funciona na tela |
| `letreiro` | reel sem voz: cada frase é uma porta que cai na batida |
| `filme` | reel 3D da marca: as portas da rua, o sistema no balcão, a noite, a porta azul |
| `maquete` | reel 3D em plano-sequência: o caminho de uma coisa por dentro do sistema |
| `editorial` | carrossel de revista: número gigante, conta, texto, lista, comparação, tela |
| `passo-na-tela` | carrossel: a mesma tela mudando, um passo por página |
| `cartaz` | imagem: a loja inteira e uma frase pintada na parede |
| `bancada` | imagem: um objeto 3D e uma frase |
| `dia-da-loja` | stories: os horários do dia, com a porta subindo |
| `pergunta-na-porta` | stories: um dilema de balcão, um objeto para cada lado e a opinião da Mazzi |
| `um-minuto` | stories: uma função em cinco quadros |

Há um piloto de cada em `agente/estudio/pilotos.mjs`: é o padrão do que se espera. Para ver: `node agente/ferramentas/pilotos.mjs <pasta> [id,id]`.

## O que uma peça passa antes de sair

1. **Plano:** pilar, ideia, formato e tipo de gancho descansados; nada parecido com as últimas 6 semanas (a "impressão digital" compara ideia, formato, funções, telas, abertura e ramo). Formato que só mostra o que está pronto (maquete, passo a passo) só aceita função que tem tela ou clipe. Nos stories, que só têm três formatos, a linguagem muda de um conjunto para o seguinte. A mesma regra do ofício não vira duas aulas em 6 semanas, nem no feed nem nos stories, e o que já está pronto na reserva não é planejado de novo.
2. **Texto, pelo código:** regras do formato, contas refeitas, gancho, legenda, voz, palavras proibidas. **Número gigante só entra com a conta escrita na página:** estatística solta é reprovada. **Texto repetido também:** legenda quase igual à de qualquer peça antiga, ou gancho parecido com o das últimas 6 semanas.
3. **Texto, por dois juízes:** cada afirmação ligada a uma função da base, a um fato com fonte ou ao que a tela da peça mostra; lista NUNCA. A data e os itens que aparecem na foto da tela são fixos, e o texto não pode dizer outros.
4. **Peça pronta, medida:** arquivo, tamanho, texto cortado, plaquinha em cima da marca, tela preta, imagem parada, silêncio, volume.
5. **Diretor de arte:** olha as imagens ou os quadros do vídeo e dá nota em oito critérios. Os mínimos ficam em `config.json` › `checagens.estudio`.

Reprovou três vezes, entra uma peça **inédita** da reserva, que também não pode lembrar o que a semana ainda vai produzir. Não tem? O agente avisa e tenta de novo todo dia, até a data da peça, enquanto menos da metade do uso da semana foi gasta (a outra metade é da semana seguinte). Se nada passar, ninguém posta. Peça que já saiu não volta.

O banco começou com 8 pilotos aprovados (2 reels, 2 carrosséis, 1 imagem e 3 stories). Eles só saem se uma peça da semana falhar.

## Modelos

Comparados em 24/12/2026 com a mesma semana, as mesmas pautas e as mesmas peças. Tudo pela assinatura; o valor em dólar é o equivalente que o agente anota em `uso/`, com teto de US$ 8 por semana.

| Tarefa | Modelo | Por quê |
|---|---|---|
| Plano da semana | Opus 5.6, esforço médio | É uma chamada por semana e é onde nasce a ideia. Fez os ganchos mais originais (US$ 0,73, contra 0,37 do Sonnet 5.6 e 0,43 do 5.5). |
| Texto | Sonnet 5.6, esforço médio | Quase tão bom quanto o Opus pela metade do custo (US$ 0,17 contra 0,33 por peça). |
| Diretor de arte | Sonnet 5.6, esforço baixo | Foi o único que achou um erro de informação dentro da imagem, pela metade do custo do Opus. |
| Fatos e lista NUNCA | Haiku 5.5, esforço baixo | Pegou as 18 mentiras plantadas nas três rodadas e aprovou de 20 a 22 dos 26 textos certos. Os que ele segura à toa só voltam para o redator. |
| Reserva | Sonnet 5.5 | Entra sozinho se um dos outros estiver fora do ar ou for aposentado. |

A conta de uma semana fica perto de US$ 4 equivalentes. Trocar um modelo é trocar uma linha em `config.json`; o nome tem de existir na lista oficial da Anthropic e funcionar com a versão do `@anthropic-ai/claude-agent-sdk` instalada (a 0.3.316 não conhecia os 5.6).

## Como ele aprende

Todo sábado, os números das últimas 8 semanas ajustam o peso de cada pilar, formato, ideia, tipo de gancho, ramo e horário (no máximo 20% por vez, e só com 4 amostras ou mais). O planejador também lê quanto do vídeo as pessoas assistem, quantas pulam no começo, o que foi salvo e o que foi mandado para outra pessoa. O relatório da semana mostra a variedade em números.

## Material novo

O computador do GitHub não faz 3D. Telas e clipes nascem no PC e entram no acervo. Uma leva por trimestre é suficiente:

- **Telas:** `node estudio/telas/acervo.mjs` com o sistema rodando e a base de exemplo recém-criada. No fim ele mede onde há letra em cada foto (`letras.py`): é o que a porta usa para não cortar palavra.
- **Clipes 3D:** `estudio/3d/fila.sh` (Blender). Cada clipe novo é uma linha em `agente/estudio/acervo.mjs`, com as marcas de tempo.
- **Objetos:** `estudio/3d/rotulos.py` (o que vai escrito neles), `estudio/3d/objetos.py` (Blender) e `estudio/3d/recorta-objetos.py`.
- **Formato novo:** uma entrada em `formatos.mjs`, a composição em `paginas.mjs` ou `reels.mjs` e um piloto. `estado: 'pausado'` tira um formato de circulação.
- Licenças e autores: `estudio/CREDITOS.md`. Modelo CC BY leva o nome do autor na legenda; o código põe sozinho.
