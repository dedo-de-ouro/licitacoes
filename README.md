<div align="center">

# Licitações

**Encontre licitações abertas perto da sua empresa e saiba quanto dá para lucrar antes de participar.**

![Node 22+](https://img.shields.io/badge/Node-22%2B-006B4A?style=flat-square&logo=nodedotjs&logoColor=white)
![27 estados](https://img.shields.io/badge/Brasil-27%20estados-006B4A?style=flat-square)
![Roda no seu computador](https://img.shields.io/badge/roda%20no-seu%20computador-006B4A?style=flat-square)
![Protótipo](https://img.shields.io/badge/status-prot%C3%B3tipo-FFC02E?style=flat-square)

[Como usar](#como-usar) · [O que faz](#o-que-faz) · [De onde vêm os dados](#de-onde-vêm-os-dados) · [Guia completo](docs/guia.md)

<img src="docs/imagens/mapa.webp" alt="Lista de licitações com nota de 0 a 100 ao lado do mapa de Santa Catarina, com as cidades a até 150 km de Florianópolis em destaque" width="100%">

</div>

## O que faz

- **Reúne as licitações abertas** do estado que você escolher, direto dos portais públicos.
- **Dá uma nota de 0 a 100** para cada uma, pelo seu ramo, pela distância e pelo prazo, e mostra o motivo.
- **Calcula a distância por estrada** da cidade da empresa até a da licitação, em km e em tempo de viagem.
- **Compara os preços** do edital com o que o governo já pagou pelo mesmo tipo de item.
- **Calcula o lucro** com seu custo, imposto, frete e desconto no lance.
- **Guarda as que interessam** em "Minhas licitações", com uma ficha completa: processo, datas, proposta, documentos e anotações.
- **Ensina quem nunca participou**: "Minha primeira licitação" tem 12 aulas curtas, um plano do que falta na sua empresa, dicionário e dúvidas comuns.
- **Guia do começo ao fim**: passo a passo de cada licitação, prazos em dias úteis, ajuda na hora do lance, modelos de texto e o que o órgão já comprou de parecido.
- **Lê o edital com IA** (opcional e pago) e lista exigências, prazos e riscos, com a página de cada um.

### Quanto dá para lucrar

Preencha quanto você paga por item. O app soma a venda, desconta imposto e frete e diz o menor preço que ainda não dá prejuízo.

<img src="docs/imagens/lucro.webp" alt="Painel Quanto dá para lucrar, com lucro total, custo, imposto, frete e a conta de cada item" width="100%">

### Só nas suas cidades

Escolha pelo km, pelo tempo de viagem ou cadastre as cidades em que quer participar. O mapa tem zoom e mostra quantas licitações há em cada uma.

<img src="docs/imagens/cidades.webp" alt="Mapa com zoom e seis cidades cadastradas, cada uma com a distância e o número de licitações" width="100%">

### Minhas licitações

Abra uma licitação e toque em **Salvar**. A ficha já vem com o que o portal informa: processo, modalidade, modo de disputa, critério e prazo. Você completa o resto, acompanha a etapa (da análise ao resultado) e vê as próximas datas de todas juntas. Também dá para cadastrar à mão uma licitação de outro portal.

O **Passo a passo** acompanha a licitação da decisão ao pagamento, com a dica, a fonte e a ferramenta de cada etapa: pedido de esclarecimento, preço mínimo, próximo lance, recurso, cobrança. As datas podem ir para o seu calendário.

Para salvar, crie uma conta com usuário e senha. Ela fica só no seu computador.

### No celular e no tema escuro

<p align="center">
  <img src="docs/imagens/celular-lista.webp" alt="Lista de licitações no celular, com tema escuro" width="38%">
  &nbsp;&nbsp;
  <img src="docs/imagens/celular-mapa.webp" alt="Escolha da distância no mapa pelo celular, com tema escuro" width="38%">
</p>

A tela se adapta à largura do celular. Por enquanto, o app só abre no computador em que está rodando.

## Como usar

Para gerar o instalador do Windows, que não exige Node no computador do cliente, rode `npm run instalador`. Veja o [guia](docs/guia.md#instalador-do-windows).

Para rodar pelo código:

Precisa do [Node.js](https://nodejs.org/) 22.16 ou mais novo.

```sh
git clone https://github.com/dedo-de-ouro/licitacoes.git
cd licitacoes
npm install
npm start
```

Abra <http://localhost:4173> e siga três passos:

1. Na primeira vez, o app pergunta o **estado**, a **cidade** e **o que você vende**. Não precisa de conta.
2. Clique em **Buscar licitações** e aguarde. A lista vai aparecendo durante a busca.
3. Para ver outro estado, troque no topo. Para mudar a empresa, use **Editar**.

A primeira busca leva de 1 a 10 minutos na maioria dos estados. Em Santa Catarina leva de 10 a 15, porque lê também o diário dos municípios. Depois, os dados ficam guardados.

| Comando | Para quê |
|---|---|
| `npm start` | Abre o app |
| `npm run coletar -- PR` | Atualiza um estado pelo terminal |
| `npm test` | Roda os testes |

<details>
<summary><b>Ligar a leitura do edital com IA</b></summary>

<br>

O resto do app funciona sem isso. Para ligar, use a API da Anthropic, que é cobrada por uso:

1. Abra a página **IA**, no topo do app.
2. Siga a aba **Como conseguir a chave**.
3. Cole a chave em **Minha chave** e clique em **Salvar e testar**.

Ali também se escolhe o modelo do Claude. O custo aproximado aparece antes de cada análise, que só começa depois que você confirma. A chave fica protegida no computador e não vai para o Git. Veja o que é enviado no [guia](docs/guia.md#leitura-do-edital-por-ia).

</details>

## De onde vêm os dados

| Fonte | O que traz |
|---|---|
| [PNCP](https://www.gov.br/pncp) | Licitações abertas dos 27 estados e os itens de cada uma |
| [DOM/SC](https://dados.ciga.sc.gov.br) | Avisos do diário dos municípios de Santa Catarina |
| [Compras.gov.br](https://dadosabertos.compras.gov.br) | Preços que os órgãos já pagaram |
| [IBGE](https://www.ibge.gov.br) e [Wikidata](https://www.wikidata.org) | Mapas, municípios e coordenadas |
| [OSRM](https://project-osrm.org) e [OpenStreetMap](https://www.openstreetmap.org/copyright) | Distância e tempo por estrada |

```mermaid
flowchart LR
  A[PNCP e DOM/SC] --> B[Servidor local em Node]
  C[Compras.gov.br] --> B
  D[OSRM] --> B
  E[IA, opcional] -.-> B
  B --> F[Tela no navegador]
```

## Por dentro

JavaScript puro, sem framework e sem etapa de build. O banco é o SQLite que já vem no Node. A única dependência é o SDK da Anthropic, usado na parte de IA.

```text
src/       servidor, banco, coleta, preços, rotas e leitura do edital
public/    a tela: busca, mapa, conta de lucro e Minhas licitações
dados/     mapas, municípios e catálogo; a coleta também grava aqui
test/      testes automáticos
docs/      guia completo e imagens
instalador/ programa do Windows e instalador
```

## Antes de confiar nos números

- **Confira sempre o edital original.** Parte dos avisos é lida por regras, e a data pode sair errada.
- **O passo a passo segue regras federais**, conferidas em 22/12/2026. O edital vale mais, e os modelos de texto não substituem um advogado.
- **Distância é de cidade a cidade**, não até o endereço da entrega.
- **O preço pago pelo governo não é cotação.** Não inclui o seu frete nem os seus impostos.
- **A parte de IA só foi testada com uma API simulada**, ainda não com a real.

Todas as regras e os limites estão no [guia completo](docs/guia.md#limites-conhecidos).

## Licença e créditos

O código deste projeto usa a licença [MIT](LICENSE). Os dados e a letra abaixo seguem as licenças deles.

Rotas e mapas © colaboradores do [OpenStreetMap](https://www.openstreetmap.org/copyright), licença ODbL. Letra [Overpass](public/overpass-LICENCA.txt), licença OFL. Projeto independente, sem vínculo com o governo.
