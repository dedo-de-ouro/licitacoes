# Guia do Licitações

Como cada parte funciona, as regras por trás dos números e os limites. Para começar, veja o [README](../README.md).

## Usar

Precisa do Node 22.16 ou mais novo.

```
npm install        # só na primeira vez
npm start          # abre em http://localhost:4173
npm run coletar    # atualiza os dados pelo terminal (npm run coletar -- PR para outro estado)
npm test
```

Em Santa Catarina, a primeira coleta leva cerca de 10 a 15 minutos, porque o portal do CIGA pede 10 segundos entre acessos. As seguintes leem só os arquivos novos. Para mudar quantos dias do diário são lidos: `npm run coletar -- SC 30`.

## Instalador do Windows

`npm run instalador` cria `saida/Licitacoes-<versão>-instalador.exe`. A versão vem do `package.json`.

Para gerar, precisa de Windows de 64 bits, Node x64 e Inno Setup 6 (`winget install JRSoftware.InnoSetup`). O Node que vai no instalador é o mesmo que roda o comando; ao trocar de versão, atualize também `instalador/node-LICENSE.txt`.

- **No computador do cliente**: Windows 10 ou 11 de 64 bits. Instala só para o usuário, sem senha de administrador, e o Node vai junto.
- **Ao abrir**: liga o servidor sem janela, abre o navegador padrão e deixa um ícone ao lado do relógio. Fechar a aba não fecha o app; use o ícone.
- **Endereço**: `http://localhost:47173`. Se a porta estiver ocupada, usa a próxima livre, até 47182. Nesse caso os filtros e custos, que ficam no navegador, aparecem vazios até a porta voltar.
- **Dados**: `%LOCALAPPDATA%\Licitacoes`, com banco, coletas, análises, chave da IA e `registro.txt` (mensagens de erro, útil no suporte). O menu do ícone abre essa pasta.
- **Atualizar**: rode o instalador novo por cima. Ele fecha o app e mantém os dados.
- **Remover**: pergunta se apaga os dados; o padrão é manter.
- **Código**: fica legível dentro da pasta instalada.
- **Sem assinatura digital**: o Windows mostra o aviso "O Windows protegeu o computador" a quem baixar. Para reduzir isso, assine `Licitacoes.exe` e o instalador com um certificado de código.

O instalador só leva os arquivos listados em `instalador/gerar.mjs`: nunca o banco, a chave ou o `.env` deste computador. Para testar sem mexer nos seus dados, defina `PASTA_DADOS` com outra pasta antes de abrir; `SEM_NAVEGADOR=1` não abre o navegador.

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

### Busca por texto

As palavras valem em qualquer ordem e sem acento. Aspas exigem o trecho exato (`"cadeira de rodas"`) e o sinal de menos tira uma palavra (`cadeira -rodas`).

- **Novas**: as publicadas hoje ou ontem têm o selo "Nova". Em "Mais" dá para ver só as dos últimos dias, e a lista pode ser ordenada pelas mais novas.
- **Não interessa**: tira a licitação da lista. "Rever descartadas" mostra todas de novo. Fica guardado só neste navegador.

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

## Como participar

Aba de cada licitação da busca, sem precisar de conta. Mostra os prazos, como funciona aquela disputa, o que muda para MEI, ME e EPP e o caminho até receber.

**Compras parecidas deste órgão** lê no PNCP os pregões eletrônicos e dispensas dos últimos 4 meses e mostra quem ganhou, por quanto e com que desconto. Leva de 20 a 60 segundos. A semelhança é medida pelas palavras do objeto, então abra para conferir. O desconto do meio só conta compras com disputa. São lidas até 50 compras por mês e modalidade, e os vencedores dos 4 primeiros itens. O PNCP limita a quantidade de consultas: o app faz uma por vez e, se for recusado, mostra o que já veio e pede para esperar.

## Minha primeira licitação

No menu, "1ª licitação" abre a página para quem está começando. Não usa IA nem precisa de conta.

- **Aulas**: 12 aulas curtas, do que é licitação até receber, com o mesmo exemplo e um teste rápido em cada uma.
- **Meu plano**: seis perguntas sobre a empresa montam a lista do que falta antes da primeira proposta.
- **Palavras**: dicionário com busca. As palavras sublinhadas nas aulas abrem a mesma explicação.
- **Dúvidas**: respostas curtas para as perguntas mais comuns.

O progresso e as respostas ficam só no navegador. "Ver licitações para começar" abre a busca na seleção "Começando" e, se você ainda não informou a empresa, pergunta de onde ela é e o que vende.

O texto fica em `public/aulas.js`. Confira todo janeiro: limites de dispensa, limite do MEI e teto dos itens só para pequenas empresas.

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

## Minhas licitações

Salvar guarda uma cópia da licitação, porque os portais tiram da lista as que encerram. Nas do PNCP, o app busca também modo de disputa, critério de julgamento, base legal, registro de preços e reserva para ME e EPP. Se o portal não responder, salva com o que já tem.

- Tudo o que você digita é salvo sozinho. Se falhar, a tela avisa e guarda o texto até dar certo.
- A lista mostra primeiro o que tem data mais próxima. Em vermelho, o que vence em menos de 3 dias.
- "Ganhei", "Perdi" e "Desisti" tiram a licitação das próximas datas.
- O app avisa quando um documento vence antes do dia da disputa.
- Tirar da lista dá para desfazer. Salvar de novo em até 30 dias também traz a ficha de volta.
- Os campos da ficha ficam em `public/ficha.js`.
- Os custos da conta de lucro ainda ficam no navegador, não no banco.

### Passo a passo

Primeira aba da licitação salva: 8 fases, de decidir se vale a pena até receber e pedir o atestado. Os passos mudam com a modalidade, o objeto, o porte da empresa e o resultado. Cada um traz uma dica, a fonte e, quando há, um atalho para a ferramenta certa. Concluir certas fases sugere mudar a etapa; quem decide é você.

- **Lance**: com o melhor lance da sala, o seu mínimo e o intervalo, diz qual é o próximo lance ou manda parar. Avisa sobre o empate de ME e EPP e sobre preço baixo demais ou acima do estimado. Só serve para menor preço. O app não envia lances.
- **Modelos de texto**: esclarecimento, impugnação, proposta, intenção e razões de recurso, cobrança e pedido de atestado. O que falta fica entre colchetes. São ponto de partida, não parecer jurídico.
- **Sua empresa**: dados usados nos modelos e a validade das certidões. Uma validade digitada em qualquer licitação passa a valer para a empresa, e a agenda avisa 15 dias antes de vencer.
- **Calendário**: baixa as datas em um arquivo `.ics`, com aviso um dia e duas horas antes. Se uma data mudar, baixe de novo.
- **Prazos em dias úteis**: a conta usa feriados nacionais. Não conhece feriado estadual ou municipal. Para o prazo de dúvidas, pula também pontos facultativos, para errar para o lado seguro. Como o portal não informa a data da sessão, conta a partir do fim das propostas.

As regras são federais e foram conferidas em 22/12/2026: [Lei 14.133](https://www2.camara.leg.br/legin/fed/lei/2021/lei-14133-1-abril-2021-791222-normaatualizada-pl.html), [LC 123](https://www2.camara.leg.br/legin/fed/leicom/2006/leicomplementar-123-14-dezembro-2006-548099-normaatualizada-pl.html), [LC 238/2026](https://www.lex.com.br/lei-complementar-no-238-de-21-de-outubro-de-2026/), [IN 73/2022](https://www.gov.br/compras/pt-br/acesso-a-informacao/legislacao/instrucoes-normativas/instrucao-normativa-seges-me-no-73-de-30-de-setembro-de-2022) e [IN 67/2021](https://www.gov.br/compras/pt-br/acesso-a-informacao/legislacao/instrucoes-normativas/instrucao-normativa-seges-me-no-67-de-8-de-julho-de-2021). Estados, municípios e portais podem ter as suas: o edital é que vale.

**Todo janeiro**, confira o valor em `tetoExclusivo` (`public/roteiro.js`): a partir de 2027, o teto dos itens só para pequenas segue o limite de dispensa, reajustado por decreto. Os textos do roteiro ficam no mesmo arquivo; os modelos, em `public/modelos.js`.

### Conta e banco

As contas e as fichas ficam em `dados/licitacoes.db`, um banco SQLite. A variável `BANCO` muda o lugar. Para fazer cópia de segurança, feche o app e copie esse arquivo; ele não vai para o Git.

- Cada conta vê só as suas licitações. A sessão dura 30 dias.
- A senha é guardada embaralhada (scrypt), e cinco erros seguidos bloqueiam aquele usuário por um minuto.
- Não há e-mail para recuperar a senha. Vale o código que aparece ao criar a conta; ele serve uma vez e é trocado por outro.
- As fichas não são criptografadas: quem tiver acesso ao arquivo do banco consegue lê-las. A senha separa as pessoas dentro do app, não protege o computador.

## Leitura do edital por IA

Na aba "Edital com IA" de uma licitação que está no PNCP, o app baixa os documentos, mostra o custo aproximado e só analisa depois que você confirma. O resultado traz exigências, prazos, riscos e condições, cada um com documento, página e trecho. Fica salvo em `dados/analises/`; abrir de novo não gera cobrança.

### Chave e modelo

A página **IA** guarda a chave da API da Anthropic e o modelo. A aba "Como conseguir a chave" ensina a criar a conta, pôr créditos, limitar o gasto e criar a chave.

- O app testa a chave antes de salvar. Se a Anthropic recusar, nada muda. O teste faz uma pergunta curta, que custa menos de US$ 0,01 e mostra se há crédito.
- A chave fica em `dados/ia.json` e não aparece de novo na tela, só os 4 últimos caracteres. A variável `ARQUIVO_IA` muda o lugar.
- No Windows, ela é criptografada pelo sistema (DPAPI) e só abre no mesmo computador e usuário. Isso não protege contra outro programa rodando nesse usuário. Em outros sistemas, fica sem criptografia, em arquivo que só o usuário lê.
- É uma chave por computador: vale para todas as contas do app, e qualquer pessoa que use o app ali pode trocá-la.

Para desenvolver, também servem estas opções, usadas só quando não há chave cadastrada na página:

- entre com `ant auth login`, se tiver a [CLI da Anthropic](https://github.com/anthropics/anthropic-cli/releases); ou
- copie `.env.example` para `.env` e cole uma chave criada em [platform.claude.com](https://platform.claude.com/keys/api-keys).

Nesses dois casos, reinicie o app. O modelo padrão é o Claude Opus 5.5; `MODELO_IA` no `.env` vale enquanto nenhum for escolhido na página. Se um filtro de segurança recusar o pedido, a API tenta outro modelo sozinha (`reserva` em `src/ia.js`), menos no Haiku, que não tem esse recurso.

`node apoio/app-de-teste.mjs <pasta>` abre uma cópia do app com a API simulada, sem custo e sem tocar nos seus dados.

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
