# Licitações

Protótipo local que reúne licitações abertas do estado que você escolher, mostra no mapa a distância por estrada até a sua cidade, dá uma nota de 0 a 100 com o motivo e compara os itens com o preço que o governo já pagou.

## Usar

Precisa do Node 22 ou mais novo.

```
npm install        # só na primeira vez
npm start          # abre em http://localhost:4173
npm run coletar    # atualiza os dados pelo terminal (npm run coletar -- PR para outro estado)
npm test
```

Em Santa Catarina, a primeira coleta leva cerca de 10 a 15 minutos, porque o portal do CIGA pede 10 segundos entre acessos. As seguintes leem só os arquivos novos. Para mudar quantos dias do diário são lidos: `npm run coletar -- SC 30`.

## Estado

O estado das licitações fica no topo, ao lado do título. O da empresa fica em "Editar" e pode ser outro: as distâncias saem sempre da cidade da empresa, mesmo quando ela é de fora do estado escolhido.

- Ao abrir um estado pela primeira vez, o app busca as licitações dele sozinho. Leva de 1 a 10 minutos. Depois, "Atualizar" refaz a busca só do estado que está na tela. Há uma busca por vez; outro estado espera na fila.
- Cada estado guarda a própria distância e o próprio cadastro de cidades. O estado da empresa começa em 150 km; os outros, inteiros.
- Fora de Santa Catarina a única fonte é o PNCP. O DOM/SC é um diário catarinense.
- Só um estado aparece por vez.

## Distância e filtros

O botão com o alfinete ("Até 150 km", "3 cidades") abre o mapa, onde se escolhe de três jeitos:

- **Distância**: digite os km no campo "Até" ou arraste o cursor. Conta por estrada, a partir da cidade da empresa.
- **Tempo de viagem**: igual, em horas de carro. Aceita "1h30", "1:30" ou "90 min".
- **Minhas cidades**: cadastre as cidades em que quer participar, pelo nome (várias de uma vez, separadas por vírgula) ou tocando no mapa. A lista mostra só as licitações delas, a qualquer distância. O cadastro continua guardado quando você volta para a distância ou limpa os filtros.

Role o mouse sobre o mapa para aumentar ou diminuir o zoom e arraste para andar por ele. No celular, use dois dedos. Os botões + e − fazem o mesmo, e "Ver tudo" volta ao estado inteiro. De perto, aparecem os nomes das cidades que couberem.

As barras acima do cursor mostram quantas licitações há em cada distância. Tocar em uma cidade de "Mais perto de você" ou do cadastro mostra só as licitações dela.

Valor, prazo, exigência, modalidade e fonte ficam na barra de cima, sempre com o que está valendo escrito no botão. As escolhas e o cadastro de cidades ficam guardados no navegador: em outro navegador ou computador, é preciso refazer.

Quatro seleções prontas preenchem esses filtros de uma vez, e cada um pode ser ajustado depois:

| Seleção | Valor | Prazo | Exigência | Ordem |
|---|---|---|---|---|
| Todas | qualquer | qualquer | qualquer | maior nota |
| Começando | até R$ 80 mil | 3 dias ou mais | só as fáceis | mais fácil |
| Crescendo | R$ 80 mil a R$ 1 milhão | qualquer | fácil ou média | maior nota |
| Experiente | a partir de R$ 300 mil, inclusive sem valor informado | qualquer | qualquer | maior valor |

A exigência é uma estimativa pelo tipo, valor, objeto e prazo (`facilidade` em `public/nota.js`). O edital não é lido para isso. Os limites de cada seleção ficam em `PUBLICOS`, no mesmo arquivo.

## Itens e preços

Na aba "Itens e preços", o app procura cada item no catálogo do governo e mostra quanto os órgãos pagaram nos últimos 12 meses, pela API aberta do Compras.gov.br. É grátis e não pede cadastro.

- O valor do meio das compras (mediana) só é comparado com o edital quando o produto, a unidade e a medida principal batem, há 3 compras ou mais e os preços não variam demais. Fora disso aparece "Aproximado" ou a faixa de preços, com o nome do que foi comparado.
- Se a comparação pegou o produto errado, troque em "Comparado com".
- Serviços servem só como ordem de grandeza.
- Para lojas há links de busca no Google Shopping, Mercado Livre e Buscapé. "Pesquisar lojas com IA" traz os preços para a tela, usa a chave da API e é cobrado: US$ 0,01 por busca mais o uso do modelo.

### Lucro

No topo da mesma aba, "Quanto dá para lucrar" soma os itens em que você preencheu o custo:

lucro = preço no lance − custo − imposto sobre a venda − frete e outros gastos

- O preço começa no valor do edital. Use "Desconto no lance" para todos os itens ou digite "Seu preço no lance" em um deles; o digitado vale mais.
- O frete é da licitação inteira e se divide entre os itens na proporção do custo.
- O preço mínimo de cada item já inclui imposto e a parte do frete.
- O app não sugere alíquota: peça ao contador a alíquota efetiva da empresa. Sem ela, a conta aparece como "ainda sem imposto".
- Em registro de preços, o órgão pode comprar menos que a quantidade do edital.
- Os valores ficam só no navegador em que foram digitados. A conta está em `public/lucro.js`.

`node gerar-catalogo.mjs` atualiza a lista de categorias em `dados/catalogo.json`.

## Leitura do edital por IA

Na aba "Edital com IA" de uma licitação que está no PNCP, o app baixa os documentos, mostra o custo aproximado e só analisa depois que você confirma. O resultado traz exigências, prazos, riscos e condições, cada um com documento, página e trecho. Fica salvo em `dados/analises/`; abrir de novo não gera cobrança.

Para conectar à API da Anthropic, use um dos dois (a conta da API é separada do plano do Claude):

- entre com `ant auth login`, se tiver a [CLI da Anthropic](https://github.com/anthropics/anthropic-cli/releases); ou
- copie `.env.example` para `.env` e cole uma chave criada em [platform.claude.com](https://platform.claude.com/keys/api-keys).

Reinicie o app depois. O modelo padrão é o Claude Opus 5.5; `MODELO_IA` no `.env` troca por um mais barato. Se um filtro de segurança recusar o pedido, a API tenta outro modelo sozinha (`fallbacks` em `src/ia.js`).

O que vai para a Anthropic: os documentos públicos da licitação, os dados do portal e o texto de "Sobre a empresa". Na pesquisa de lojas, só a descrição e a unidade do item.

## Fontes

- **PNCP**: API pública de consulta, contratações com propostas em aberto no estado escolhido.
- **DOM/SC**: arquivos do portal de dados abertos do CIGA (`dados.ciga.sc.gov.br`), últimos 15 dias. A busca do site e a API não são usadas porque o `robots.txt` as veta.
- **Compras.gov.br**: catálogo de materiais e serviços e preços pagos (`dadosabertos.compras.gov.br`), uma consulta por vez com pausa entre elas.
- **IBGE**: contornos, nomes e população dos municípios. Fernando de Noronha aparece perto da costa, fora da posição real.
- **Wikidata**: coordenada da sede de cada município. Em 28 dos 5.570 vale o centro da área, porque a coordenada de lá caía fora do município (em SC, Balneário Piçarras e Urupema).
- **OSRM e OpenStreetMap**: km e minutos de carro. Entre as cidades de SC já vêm calculados em `dados/estradas-sc.json`. Nos outros casos, o app consulta o servidor público do OSRM uma vez por par de cidade da empresa e estado, e guarda em `dados/rotas/`. São até 9 pedidos, com 2 segundos entre eles, só com coordenadas das cidades. Enquanto a resposta não chega, ou se o serviço falhar, vale uma distância aproximada e a tela avisa. Dados © colaboradores do OpenStreetMap, licença ODbL; mantenha o crédito que aparece sob o mapa.

`node gerar-municipios.mjs` refaz `dados/municipios.json` e `dados/mapas/`. Com `--estradas`, refaz também a tabela de SC, em 36 consultas.

A letra é a Overpass, com licença OFL (`public/overpass-LICENCA.txt`).

## Nota

| Parte | Pontos | Regra |
|---|---|---|
| Ramo | 50 | 1 termo encontrado = 38, 2 = 46, 3 ou mais = 50 |
| Distância | 30 | até 30 km por estrada = 30; cai aos poucos até zero em 400 km |
| Prazo | 20 | 7 dias ou mais = 20; 3 a 7 = 13; 1 a 3 = 5; menos de 1 = 0 |

Alto a partir de 75, médio a partir de 55. Sem nenhum termo do ramo, o nível é sempre baixo. Os filtros não mudam a nota. Um termo de "Ignorar licitações que citam" zera a nota.

## Limites conhecidos

- A distância vai de sede a sede dos municípios, não até o endereço da entrega. O tempo é de carro, sem trânsito. Dentro de SC, entre rotas parecidas em tempo, vale a mais curta; nos outros casos vale a mais rápida, que pode ser um pouco mais longa. No Norte, o trajeto pode incluir balsa.
- No DOM/SC, objeto, prazo e valor são lidos do texto do aviso por regras. Em 12/12/2026, a data bateu com a do PNCP em 638 de 670 licitações presentes nas duas fontes (95%). Avisos retificados são o erro mais comum. Confira sempre o documento original.
- A nota de 0 a 100 olha o título e o objeto. A leitura por IA não muda a nota.
- A IA lê PDF, DOCX e ZIP. Planilhas e arquivos DOC antigos ficam de fora, e a tela avisa quais.
- Licitações que estão só no DOM/SC não têm leitura por IA, porque o diário não traz o edital anexado.
- O preço pago pelo governo não é cotação: não inclui frete até você, impostos do seu regime nem o prazo de pagamento do órgão.
- A pesquisa de lojas com IA e a leitura do edital foram testadas com uma API simulada, não com a API real.
- A IA pode errar. Confira as páginas citadas.
- Não estima a chance de vencer.
