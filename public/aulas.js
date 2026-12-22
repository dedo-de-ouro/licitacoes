// Conteúdo de "Minha primeira licitação": palavras, aulas, dúvidas e plano. Só dados e regras; a tela fica em primeira.js.
// [[id]] ou [[id|texto]] vira uma palavra que, tocada, mostra a explicação de TERMOS.
// Regras conferidas nos textos oficiais em 22/12/2026. O edital sempre vale mais.
import { EMISSAO } from './ficha.js';
import { precoMinimo } from './lance.js';

const LEI = 'https://www2.camara.leg.br/legin/fed/lei/2021/lei-14133-1-abril-2021-791222-normaatualizada-pl.html';
const LC = 'https://www2.camara.leg.br/legin/fed/leicom/2006/leicomplementar-123-14-dezembro-2006-548099-normaatualizada-pl.html';
const LC238 = 'https://www.lex.com.br/lei-complementar-no-238-de-21-de-outubro-de-2026/';
const IN = 'https://www.gov.br/compras/pt-br/acesso-a-informacao/legislacao/instrucoes-normativas/instrucao-normativa-seges-me-no-';
const SICAF = 'https://www.gov.br/pt-br/servicos/cadastrar-se-como-fornecedor-da-administracao-publica';
const lei = (art) => [`Lei 14.133, art. ${art}`, LEI], lc = (art) => [`LC 123, art. ${art}`, LC];

/** id: [nome, explicação, exemplo]. */
export const TERMOS = {
  adjudicacao: ['Adjudicação', 'O ato que declara o vencedor de cada item. Ainda não é o contrato.'],
  aditivo: ['Aditivo', 'Mudança escrita num contrato já assinado, como mais prazo ou mais quantidade.'],
  agente: ['Pregoeiro ou agente de contratação', 'O servidor que conduz a disputa: abre a sessão, responde no chat, analisa a proposta e os documentos.'],
  amostra: ['Amostra', 'Uma unidade do produto que o órgão pede para conferir antes de aceitar a proposta.'],
  ata: ['Ata de registro de preços', 'Documento em que você se compromete a manter o preço por um tempo, em geral 1 ano. O órgão compra só quando precisar.', 'Ata de 1.000 cadeiras: o órgão pode pedir 50 hoje, 200 em março e nunca pedir o resto.'],
  atestado: ['Atestado de capacidade técnica', 'Declaração de um cliente, público ou privado, de que você já entregou algo parecido e deu certo.', 'Uma escola particular declara que comprou de você 80 cadeiras e recebeu tudo no prazo.'],
  balanco: ['Balanço patrimonial', 'Documento do contador que mostra o que a empresa tem e o que ela deve.'],
  catser: ['CATMAT e CATSER', 'Códigos que o governo federal usa para identificar materiais (CATMAT) e serviços (CATSER).'],
  certidao: ['Certidão negativa', 'Documento que prova que a empresa não tem dívida com aquele órgão, como Receita, FGTS ou prefeitura. A "positiva com efeito de negativa" também vale: há dívida, mas ela está parcelada ou suspensa.'],
  chat: ['Chat da sessão', 'As mensagens do portal da disputa. É por ali que o pregoeiro chama você, e o prazo corre mesmo que você não veja.'],
  concorrencia: ['Concorrência', 'Tipo de licitação usado em obras e em compras ou serviços especiais, mais complexos.'],
  contrarrazoes: ['Contrarrazões', 'A sua resposta quando outra empresa entra com recurso contra você.'],
  credenciamento: ['Credenciamento', 'O órgão aceita todos os que cumprem os requisitos, nas condições do edital. Não há disputa de lances.', 'A prefeitura credencia todas as clínicas que aceitam fazer exame pelo valor da tabela.'],
  desclassificada: ['Desclassificada', 'Proposta que saiu da disputa: preço acima do aceito, produto diferente do pedido ou erro que não dá para corrigir.'],
  diligencia: ['Diligência', 'Pedido do órgão para você esclarecer ou comprovar algo. Responda no prazo que ele der.'],
  dispensa: ['Dispensa de licitação', 'Compra mais simples, permitida por lei em alguns casos, como valor baixo. Muitas têm disputa pela internet e aceitam qualquer empresa interessada.', 'Um posto de saúde compra R$ 9 mil em material de limpeza por dispensa eletrônica.'],
  edital: ['Edital', 'O documento com todas as regras: o que será comprado, prazos, documentos, disputa, entrega, pagamento e multas. Na dispensa, chama-se aviso.'],
  empenho: ['Nota de empenho', 'O documento que reserva no orçamento o dinheiro para pagar você. Sem ele, não entregue.'],
  epp: ['EPP', 'Empresa de pequeno porte: fatura de R$ 360 mil a R$ 4,8 milhões por ano.'],
  esclarecimento: ['Pedido de esclarecimento', 'Pergunta oficial sobre o edital. Na licitação, vai até 3 dias úteis antes da abertura.', '"A cadeira precisa ter apoio de braço? O item 3 não informa."'],
  estimado: ['Valor estimado', 'Quanto o órgão calculou que vai gastar. Proposta final acima dele é recusada. Às vezes é sigiloso até o fim dos lances.'],
  fiscal: ['Fiscal do contrato', 'O servidor que confere a sua entrega e confirma que ela está certa.'],
  garantia: ['Garantia do contrato', 'Um valor, seguro ou fiança que protege o órgão se você não cumprir. Nem todo edital pede.'],
  habilitacao: ['Habilitação', 'A conferência dos documentos da empresa. Em geral, só o primeiro colocado passa por ela, depois dos lances.'],
  homologacao: ['Homologação', 'A autoridade confirma que tudo correu bem e aprova o resultado. Depois disso vem o contrato.'],
  impedimento: ['Impedimento de licitar', 'Punição que proíbe a empresa de participar de licitações por um tempo.'],
  impugnacao: ['Impugnação', 'Pedido oficial para corrigir algo errado no edital, como uma exigência que só uma marca atende.'],
  inexequivel: ['Preço inexequível', 'Preço tão baixo que não paga o custo. O órgão pode pedir prova de que ele fecha ou recusar a proposta.'],
  inexigibilidade: ['Inexigibilidade', 'Contratação direta quando não há como disputar, por exemplo quando só uma empresa fornece aquilo.'],
  inidoneidade: ['Declaração de inidoneidade', 'A punição mais grave: proíbe contratar com qualquer órgão público do país, de 3 a 6 anos.'],
  intencao: ['Intenção de recurso', 'O aviso, feito na hora, de que você vai recorrer. Sem ele, o direito se perde.'],
  intervalo: ['Intervalo entre lances', 'A diferença mínima entre um lance e outro.', 'Com intervalo de R$ 10, quem quer passar um lance de R$ 500 precisa dar R$ 490 ou menos.'],
  lance: ['Lance', 'Cada novo preço que você oferece durante a disputa. Na maioria das licitações, ganha o menor.'],
  leilao: ['Leilão', 'Aqui é o contrário: o governo vende, como carros usados e imóveis, e você compra.'],
  licitante: ['Licitante', 'Quem participa da licitação. Pode ser empresa ou, em alguns casos, pessoa física.'],
  liquidacao: ['Liquidação', 'A conferência da nota fiscal e da entrega antes do pagamento. Não é promoção nem dívida quitada.'],
  lote: ['Lote ou grupo', 'Vários itens disputados juntos. Em geral, é preciso oferecer todos.', 'Lote com mesa, cadeira e armário: quem só vende cadeira não consegue participar.'],
  me: ['ME', 'Microempresa: fatura até R$ 360 mil por ano.'],
  mei: ['MEI', 'Microempreendedor individual. O limite de faturamento é de R$ 81 mil em 2026 e R$ 110 mil em 2027.'],
  modalidade: ['Modalidade', 'O tipo de licitação. As mais comuns para quem vende ao governo são o pregão e a concorrência.'],
  objeto: ['Objeto', 'O que o órgão quer comprar ou contratar.'],
  ordem: ['Ordem de fornecimento', 'O pedido oficial do órgão: diz o que entregar, onde e até quando.'],
  planilha: ['Planilha de custos', 'Tabela que abre o seu preço em partes: material, salário, imposto, lucro. É comum em serviços com equipe.'],
  pncp: ['PNCP', 'Portal Nacional de Contratações Públicas. É o site oficial que reúne editais do país todo. Este app busca as licitações nele.'],
  portal: ['Portal da disputa', 'O site onde você envia a proposta e dá os lances. Há vários, e o edital diz qual é.', 'Compras.gov.br, Portal de Compras Públicas, BLL e Licitações-e.'],
  pregao: ['Pregão', 'O tipo mais comum de licitação, para produtos e serviços do dia a dia. Quase sempre é pela internet, com lances.'],
  proposta: ['Proposta', 'O documento com o seu preço e a descrição do que você vai entregar. Enviada e aberta, ela é um compromisso.'],
  recebimento: ['Recebimento provisório e definitivo', 'No provisório, o órgão registra que a entrega chegou. No definitivo, confirma que está tudo certo.'],
  recurso: ['Recurso', 'Pedido para o órgão rever uma decisão. As razões vão em 3 dias úteis.'],
  sancao: ['Sanção', 'Punição por descumprir as regras: advertência, multa ou proibição de participar.'],
  sicaf: ['Sicaf', 'O cadastro gratuito de fornecedores do governo federal. Ele guarda seus documentos e libera o acesso ao Compras.gov.br.'],
  tr: ['Termo de referência', 'O anexo que descreve em detalhe o que será comprado, como entregar e como será pago. Leia com o mesmo cuidado do edital.'],
  uteis: ['Dias úteis', 'Segunda a sexta, sem feriados. O dia da decisão não conta: decisão na sexta, com prazo de 3 dias úteis, termina na quarta.'],
};

/** Exemplo que acompanha as aulas. Os números são conferidos nos testes. */
export const EXEMPLO = (() => {
  const x = { quantidade: 100, estimado: 230, produto: 140, frete: 10, imposto: 8, margem: 10, lance: 189 };
  const custo = x.produto + x.frete, r = (v) => Math.round(v * 100) / 100;
  return { ...x, custo, minimo: precoMinimo({ custo, imposto: x.imposto, margem: x.margem }), empate: precoMinimo({ custo, imposto: x.imposto }),
    recebe: x.lance * x.quantidade, pagaImposto: r((x.lance * x.quantidade * x.imposto) / 100), pagaCusto: custo * x.quantidade, sobra: r(x.lance * x.quantidade * (1 - x.imposto / 100) - custo * x.quantidade) };
})();
const n = (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
const E = EXEMPLO;

// Partes de uma aula: { p } parágrafo, { lista }, { ordem } lista numerada, { exemplo }, { cuidado }, com { conta } em linhas de nome e valor.
export const AULAS = [
  { id: 'oque', nome: 'O que é licitação', resumo: 'Como o governo escolhe de quem comprar.', partes: [
    { p: 'Prefeituras, escolas, hospitais e universidades públicas compram de tudo: caneta, comida, conserto de ar-condicionado, sistema, obra. Como o dinheiro é público, eles não podem escolher o fornecedor que quiserem. Precisam abrir uma disputa com regras iguais para todos. Isso é a licitação.' },
    { p: 'Funciona assim: o órgão publica um [[edital]] dizendo o que quer comprar, as empresas mandam uma [[proposta]] de preço e, na maioria das vezes, ganha o menor preço de quem cumpre todas as regras.' },
    { exemplo: 'Uma escola municipal precisa de 100 cadeiras. Publica o edital e calcula gastar até R$ 230 em cada uma. A Ana tem uma loja de móveis e decide participar. Vamos acompanhar a Ana em todas as aulas.' },
    { p: 'O caminho completo tem sete etapas:' },
    { ordem: ['Achar uma licitação do seu ramo.', 'Ler o edital e decidir se vale a pena.', 'Separar documentos e fazer o cadastro no [[portal]].', 'Calcular o preço e enviar a proposta.', 'Disputar com lances.', 'Mostrar os documentos da empresa, se ganhar: é a [[habilitacao|habilitação]].', 'Assinar, entregar, emitir a nota e receber.'] },
  ], pergunta: { texto: 'Quem ganha, na maioria das licitações?', opcoes: ['A empresa mais antiga', 'O menor preço entre quem cumpre as regras', 'Quem mandar a proposta primeiro'], certa: 1, porque: 'O preço decide, mas só entre quem oferece o que foi pedido e tem os documentos em ordem.' } },

  { id: 'tipos', nome: 'Os tipos de compra', resumo: 'Pregão, dispensa e os outros, do mais fácil ao mais difícil.', partes: [
    { p: 'Você vai ver nomes diferentes na busca. Para quem quer vender, estes são os que importam:' },
    { lista: [
      '[[dispensa|Dispensa]]: compra de valor baixo, com processo curto. É um bom lugar para começar.',
      '[[pregao|Pregão eletrônico]]: o mais comum. Produtos e serviços do dia a dia, com lances pela internet.',
      '[[credenciamento|Credenciamento]]: não há disputa. Entra quem cumpre os requisitos e aceita o preço da tabela.',
      '[[concorrencia|Concorrência]]: obras e contratos mais complexos. Deixe para depois.',
      '[[leilao|Leilão]]: aqui o governo vende. Não serve para quem quer vender a ele.'] },
    { p: 'Em 2026, a dispensa por valor vale para compras e serviços comuns abaixo de R$ 65.492,11. Para obras, engenharia e conserto de veículos, abaixo de R$ 130.984,20. Esses números mudam todo janeiro.' },
    { p: 'Outra expressão que aparece muito é "registro de preços". Você ganha o direito de fornecer por um tempo, com o preço combinado numa [[ata]], mas o órgão compra só o que precisar.' },
    { cuidado: 'Em registro de preços, não compre estoque contando com a quantidade total. O órgão não é obrigado a pedir tudo.' },
  ], fontes: [lei('28, 75, 79 e 83'), ['Decreto 12.807/2025', 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/decreto/d12807.htm']],
  pergunta: { texto: 'Você ganhou um registro de preços de 1.000 unidades. O que é certo?', opcoes: ['O órgão vai comprar as 1.000', 'O órgão pode comprar menos, ou nada', 'Você pode mudar o preço quando quiser'], certa: 1, porque: 'A ata segura o seu preço, mas não obriga o órgão a comprar.' } },

  { id: 'quem', nome: 'Quem pode participar', resumo: 'MEI pode. E empresa pequena tem vantagens.', partes: [
    { p: 'Pode participar quem tem CNPJ ativo, vende aquilo que o edital pede e está com as contas em dia. Não precisa ser empresa grande, ter sede na cidade nem conhecer alguém lá dentro. [[mei|MEI]] participa normalmente.' },
    { p: 'Pessoa física, sem CNPJ, também pode em algumas compras, como serviços de profissional autônomo. O edital precisa permitir.' },
    { p: 'MEI, [[me|ME]] e [[epp|EPP]] têm quatro vantagens na lei:' },
    { lista: [
      'Itens só para elas: na regra geral, os de valor mais baixo são disputados só entre pequenas. O teto é de R$ 80 mil por item em 2026 e sobe em 2027.',
      'Desempate: no pregão, se uma empresa grande ganhar e o seu preço estiver até 5% acima, você pode cobrir a oferta.',
      'Prazo extra: se uma certidão fiscal ou trabalhista tiver problema, você ganha 5 [[uteis|dias úteis]] para resolver depois de vencer.',
      'Cota: em compras de produtos que dá para dividir, até 25% da quantidade pode ficar reservada.'] },
    { p: 'Para usar as vantagens, é preciso declarar no portal que a empresa é pequena, na hora de enviar a proposta.' },
    { p: 'Não pode participar: servidor do próprio órgão que está comprando, empresa punida com proibição de licitar e parentes de até terceiro grau de quem dirige o órgão ou cuida daquela licitação ou do contrato.' },
    { cuidado: 'É MEI? Uma venda grande pode passar do limite de faturamento do ano. Fale com um contador antes de disputar um valor alto.' },
  ], fontes: [lei('9º e 14'), lc('43, 44 e 48'), ['LC 238/2026', LC238], ['IN 116/2021, pessoa física (federal)', `${IN}116-de-21-de-dezembro-de-2021`]],
  pergunta: { texto: 'Sou MEI e nunca vendi para o governo. Posso participar?', opcoes: ['Sim, se eu cumprir o que o edital pede', 'Não, só ME e EPP', 'Só na minha cidade'], certa: 0, porque: 'MEI pode, em qualquer cidade, e ainda tem as vantagens de empresa pequena.' } },

  { id: 'documentos', nome: 'Preparar a empresa', resumo: 'Os documentos que quase todo edital pede e onde conseguir.', partes: [
    { p: 'Os documentos se repetem de uma licitação para outra. Deixe uma pasta pronta e só confira as validades. O edital pode pedir menos ou mais.' },
    { lista: [
      'Da empresa: contrato social ou certificado do MEI, cartão do CNPJ e documento do responsável.',
      'De contas em dia: [[certidao|certidões]] federal, estadual, municipal, do FGTS e trabalhista.',
      'De experiência: [[atestado]] de um cliente. Peça a quem já comprou de você, mesmo empresa privada.',
      'De saúde financeira: certidão de falência e, em muitos casos, [[balanco|balanço]] feito por contador.',
      'Declarações: textos prontos do edital ou do portal, como a de não empregar menor de idade de forma irregular.'] },
    { p: 'Também é preciso ter cadastro no [[portal]] onde a disputa vai acontecer. Nas compras federais, é o [[sicaf|Sicaf]], gratuito, com conta gov.br prata ou ouro. Outros portais podem pedir aprovação ou cobrar um plano.' },
    { exemplo: 'A Ana descobriu que a certidão do FGTS estava vencida. Como olhou uma semana antes, regularizou a tempo.' },
    { cuidado: 'Sobre balanço de MEI e de empresa pequena, os órgãos não pensam todos igual. Se o edital pedir e você não tiver, pergunte ao órgão antes de participar.' },
  ], links: [['Cadastro no Sicaf', SICAF], ['Certidão federal', EMISSAO['Certidão federal (CND)']], ['FGTS', EMISSAO['Regularidade do FGTS (CRF)']], ['Certidão trabalhista', EMISSAO['Certidão trabalhista (CNDT)']]],
  fontes: [lei('62 a 70')], fazer: ['Ver o que falta na minha empresa', '#plano'],
  pergunta: { texto: 'Quando fazer o cadastro no portal da disputa?', opcoes: ['Minutos antes de enviar a proposta', 'Depois de ganhar', 'Dias antes, com calma'], certa: 2, porque: 'O portal pode levar tempo para aprovar ou pedir certificado digital. Sem cadastro, não há proposta.' } },

  { id: 'achar', nome: 'Achar uma boa para começar', resumo: 'Como escolher a primeira sem se arriscar demais.', partes: [
    { p: 'A primeira licitação serve para aprender. Procure uma com estas características:' },
    { lista: ['Produto ou serviço que você já vende todo dia.', 'Valor pequeno, que não aperte o seu caixa se o pagamento demorar.', 'Entrega perto, com frete que você conhece.', 'Pelo menos uma semana de prazo para ler e preparar.', 'Poucos documentos, sem garantia nem visita obrigatória.'] },
    { p: 'No app, a seleção "Começando" já filtra as de até R$ 80 mil, mais fáceis e com 3 dias ou mais de prazo. Em "Sua empresa", escreva o que você vende: é isso que faz a nota funcionar.' },
    { exemplo: 'A Ana achou duas: 100 cadeiras a 30 km e 3.000 cadeiras a 600 km. A segunda paga mais, mas exige comprar muito antes de receber. Ela ficou com a primeira.' },
    { cuidado: 'Se os itens estão juntos em um [[lote]], em geral é preciso oferecer todos. Confira antes de se animar com um item só.' },
  ], fazer: ['Ver licitações para começar', '/?comecando'],
  pergunta: { texto: 'Qual é a melhor primeira licitação?', opcoes: ['A de maior valor', 'Uma pequena, perto e do que eu já vendo', 'A que termina hoje'], certa: 1, porque: 'Risco pequeno e assunto conhecido deixam você aprender o processo sem susto.' } },

  { id: 'edital', nome: 'Ler o edital sem se perder', resumo: 'São muitas páginas, mas oito respostas resolvem.', partes: [
    { p: 'Não tente entender tudo na primeira leitura. Pegue papel e procure estas respostas, nesta ordem. As duas primeiras costumam estar no [[tr|termo de referência]], que é um anexo.' },
    { ordem: ['O que exatamente querem? Medida, material, marca de referência, quantidade.', 'Onde, em quanto tempo e em quantas vezes devo entregar?', 'Até quando envio a proposta e quando é a disputa?', 'Em qual portal?', 'Quais documentos pedem? Tenho todos?', 'O preço é por item, por [[lote]] ou pelo total?', 'Quando e como pagam?', 'Quais são as multas?'] },
    { p: 'Se uma resposta importante for "não consigo atender", pare aí e procure outra. Desistir agora não custa nada.' },
    { p: 'Não entendeu algo? Mande um [[esclarecimento|pedido de esclarecimento]], de graça, até 3 dias úteis antes da abertura. Se a regra parecer errada ou feita para uma só empresa, o caminho é a [[impugnacao|impugnação]], no mesmo prazo. Na dispensa, o aviso diz o canal e o prazo.' },
    { exemplo: 'O edital pedia cadeira que suporta 120 kg. A da Ana suporta 110 kg. Ela trocou de modelo antes de calcular o preço. Se não tivesse visto, seria [[desclassificada]].' },
    { p: 'O app tem modelos prontos de esclarecimento e impugnação em "Minhas licitações". Na aba "Edital com IA", o Claude lê o documento e mostra exigências e prazos com a página. Essa leitura usa a sua chave e é paga.' },
  ], fontes: [lei('25, 59 e 164')],
  pergunta: { texto: 'O edital não diz a cor da cadeira. O que fazer?', opcoes: ['Escolher uma cor e torcer', 'Desistir', 'Perguntar ao órgão com um pedido de esclarecimento'], certa: 2, porque: 'A pergunta é gratuita e a resposta vale para todos os participantes.' } },

  { id: 'preco', nome: 'Calcular o preço', resumo: 'Descobrir o menor valor que você aceita, antes da disputa.', partes: [
    { p: 'O erro que mais dá prejuízo é decidir o preço no calor da disputa. Calcule antes o seu mínimo e não passe dele.' },
    { p: 'Some tudo o que sai do seu bolso: produto, frete, embalagem, montagem, taxa do portal e imposto. Depois coloque o lucro que você quer.' },
    { exemplo: 'A conta da Ana, por cadeira:', conta: [['Cadeira no fornecedor', `R$ ${n(E.produto)}`], ['Frete', `R$ ${n(E.frete)}`], ['Imposto sobre a venda', `${E.imposto}%`], ['Lucro que ela quer', `${E.margem}% do preço`], ['Menor preço da Ana', `R$ ${n(E.minimo)}`]] },
    { p: `A conta é o custo dividido pelo que sobra depois do imposto e do lucro: ${E.custo} ÷ 0,82. Somar 18% em cima de ${E.custo} daria R$ ${n(E.custo * 1.18)}, menos do que ela precisa. Abaixo de R$ ${n(E.empate)}, a Ana paga para trabalhar.` },
    { p: 'Compare com o [[estimado|valor estimado]] do edital. Se o seu mínimo está acima dele, esta licitação não serve. Se está muito abaixo, confira se não esqueceu nenhum custo: o preço pode ser visto como [[inexequivel|inexequível]].' },
    { cuidado: 'Peça ao fornecedor o preço por escrito, válido até a data provável da entrega. O governo compra agora e você entrega semanas depois.' },
  ], fontes: [lei('59')],
  pergunta: { texto: `O lance da sala caiu para R$ 175. O mínimo da Ana é R$ ${n(E.minimo)}. E agora?`, opcoes: ['Ela para', 'Ela cobre, para não perder', 'Ela cobre e depois negocia um aumento'], certa: 0, porque: 'Perder uma licitação não custa nada. Ganhar com prejuízo custa, e não entregar dá multa.' } },

  { id: 'proposta', nome: 'Enviar a proposta', resumo: 'Preencher sem errar e guardar o comprovante.', partes: [
    { p: 'A [[proposta]] é preenchida no portal da disputa, dentro do prazo. Este app ajuda a preparar o texto, mas não envia nada: o envio é sempre feito por você, no portal.' },
    { ordem: ['Entre no portal e ache a licitação pelo número.', 'Marque as declarações. Se for MEI, ME ou EPP, declare aqui.', 'Preencha preço, marca e modelo de cada item que você quer.', 'Confira se o portal pede o preço de uma unidade ou o total.', 'Envie de véspera e guarde o comprovante.'] },
    { p: 'O primeiro preço não precisa ser o seu menor, porque ainda virão os lances. Mas há disputas em que só os melhores passam para a fase de lances, ou em que não há lances. Veja no edital o "modo de disputa".' },
    { exemplo: `A Ana começou com R$ 225 por cadeira, abaixo dos R$ ${n(E.estimado)} estimados, sabendo que podia baixar até R$ ${n(E.minimo)}.` },
    { cuidado: 'Unidade trocada é um erro caro. Se o edital pede "caixa com 12" e você põe o preço de uma peça, fica preso a esse valor.' },
    { p: 'Depois da abertura, a proposta é um compromisso. Desistir sem motivo aceito pode dar multa e proibição de participar.' },
  ], fontes: [lei('56, 155 e 156')],
  pergunta: { texto: 'Este app envia a proposta para o governo?', opcoes: ['Sim, quando eu salvo a licitação', 'Não, eu envio no portal da disputa'], certa: 1, porque: 'O app organiza, calcula e avisa. O envio e os lances são sempre no portal que o edital indica.' } },

  { id: 'disputa', nome: 'O dia da disputa', resumo: 'O que acontece na tela e como manter a calma.', partes: [
    { p: 'No dia e hora marcados, você entra no portal. As empresas aparecem sem nome. Cada uma vai baixando o preço, e a tela mostra o melhor valor do momento.' },
    { ordem: ['Entre 30 minutos antes. Deixe o celular pronto como internet reserva.', 'Tenha à vista o seu mínimo de cada item.', 'Dê [[lance|lances]] respeitando o [[intervalo]] do edital.', 'Chegou no mínimo? Pare.', 'Continue de olho no [[chat]] até o fim, mesmo sem ganhar.'] },
    { p: 'No modo aberto, o mais simples, a disputa dura 10 minutos. Se alguém der lance nos 2 últimos, o tempo aumenta mais 2, quantas vezes for preciso. Não existe lance de último segundo. Esses tempos são da regra federal.' },
    { exemplo: `O melhor lance foi caindo: 215, 204, 195, 190. A Ana deu ${E.lance}, acima do mínimo dela, e ninguém cobriu.` },
    { cuidado: 'Leia o valor duas vezes antes de confirmar. Digitar 18,90 em vez de 189,00 é mais comum do que parece. Se errar, use logo o botão de excluir lance e avise no chat.' },
    { p: 'Na aba "Lance" de uma licitação salva, você digita o melhor lance da sala e o app diz o próximo valor ou manda parar.' },
  ], fontes: [['IN 73/2022, arts. 21 a 25 (federal)', `${IN}73-de-30-de-setembro-de-2022`]],
  pergunta: { texto: 'Fiquei em segundo lugar. Posso fechar o portal e esquecer?', opcoes: ['Sim, acabou para mim', 'Não, o primeiro pode cair e eu ser chamado'], certa: 1, porque: 'É comum o primeiro ter problema na proposta ou nos documentos. Aí chamam o segundo, pelo chat, com prazo curto.' } },

  { id: 'resultado', nome: 'Ganhei os lances. E agora?', resumo: 'Proposta final, documentos e recursos.', partes: [
    { p: 'Ganhar os lances ainda não é ganhar a licitação. O [[agente|pregoeiro]] confere duas coisas: se o produto é mesmo o que foi pedido e se a sua empresa está em ordem.' },
    { ordem: ['Ele chama você no chat e pode tentar baixar mais um pouco o preço. Você pode dizer que chegou no limite.', 'Você envia a proposta com o valor final. No federal, o prazo é de pelo menos 2 horas.', 'Você envia os documentos: é a [[habilitacao|habilitação]].', 'Os outros podem entrar com [[recurso]]. Se for contra você, responda em 3 dias úteis.', 'Sai a [[adjudicacao|adjudicação]] e depois a [[homologacao|homologação]]. Agora sim, você ganhou.'] },
    { p: 'Achou que o resultado está errado? Avise na hora, no portal, que quer recorrer: é a [[intencao|intenção de recurso]]. A janela pode ser de só 10 minutos. Depois você tem 3 dias úteis para escrever os motivos.' },
    { exemplo: 'A Ana foi chamada às 14h10 com prazo até 16h10. Como a pasta de documentos estava pronta, enviou tudo em 20 minutos.' },
    { cuidado: 'Só recorra com um motivo concreto, apontando o item do edital. Recurso para atrasar a disputa pode ser punido.' },
  ], fontes: [lei('61 a 65 e 165'), ['IN 73/2022, art. 29 (federal)', `${IN}73-de-30-de-setembro-de-2022`]],
  pergunta: { texto: 'O pregoeiro pede desconto, mas já cheguei no mínimo. O que fazer?', opcoes: ['Aceitar, senão perco', 'Responder que mantenho o meu último lance', 'Não responder'], certa: 1, porque: 'Negociar não obriga a baixar. Mas responda sempre: o silêncio pode tirar você da disputa.' } },

  { id: 'receber', nome: 'Entregar e receber', resumo: 'O que esperar antes de entregar e quanto demora o pagamento.', partes: [
    { p: 'Depois da homologação, o órgão chama você para assinar o contrato ou a ata. Em compras pequenas, a [[empenho|nota de empenho]] pode fazer o papel do contrato.' },
    { ordem: ['Assine no prazo.', 'Espere o empenho e a [[ordem|ordem de fornecimento]].', 'Entregue exatamente o que ofereceu, no lugar e no prazo.', 'Peça o recebimento por escrito, com nome, data e assinatura.', 'Emita a nota fiscal com o número do empenho.', 'O [[fiscal]] confere: é a [[liquidacao|liquidação]].', 'O órgão paga, na ordem em que as contas chegaram.'] },
    { p: 'Nas compras federais, são até 10 dias úteis para conferir a nota e mais 10 para pagar. Nas de valor baixo, metade disso. Estados e cidades têm prazos próprios, e atrasos acontecem. Tenha caixa para esperar.' },
    { exemplo: 'O resultado da Ana, com 100 cadeiras:', conta: [['Recebe do governo', `R$ ${n(E.recebe)}`], ['Paga pelas cadeiras e frete', `R$ ${n(E.pagaCusto)}`], ['Imposto', `R$ ${n(E.pagaImposto)}`], ['Sobra para a Ana', `R$ ${n(E.sobra)}`]] },
    { cuidado: 'Não entregue com pedido só por telefone ou WhatsApp. Sem empenho, você pode ficar sem receber.' },
    { p: 'Deu tudo certo? Peça o [[atestado]]. Ele ajuda você a entrar em licitações maiores.' },
  ], fontes: [lei('90, 95, 140 e 141'), ['IN 77/2022, art. 7º (federal)', `${IN}77-de-4-de-novembro-de-2022`]],
  pergunta: { texto: 'A secretaria ligou pedindo a entrega "para ontem", sem documento. O que fazer?', opcoes: ['Entregar logo, para agradar', 'Pedir o empenho ou a ordem por escrito antes'], certa: 1, porque: 'O empenho é a garantia de que existe dinheiro reservado para pagar você.' } },

  { id: 'erros', nome: 'Erros e golpes para evitar', resumo: 'O que derruba quem está começando.', partes: [
    { p: 'Estes erros são comuns e dá para evitar todos:' },
    { lista: ['Ler só o resumo e perder uma exigência do termo de referência.', 'Deixar o cadastro no portal para o último dia.', 'Descobrir a certidão vencida quando já foi chamado.', 'Esquecer o frete ou o imposto no preço.', 'Baixar o lance por emoção.', 'Sair do portal antes do fim e perder o prazo do chat.', 'Contar com o dinheiro numa data certa.'] },
    { p: 'Quem não cumpre o combinado pode levar advertência, multa de 0,5% a 30% do contrato e proibição de participar de licitações. Nos casos graves, a proibição vale no país todo por 3 a 6 anos.' },
    { cuidado: 'Desconfie de quem liga dizendo que você ganhou e pede dinheiro para liberar contrato, cadastro ou empenho. Órgão público não cobra para você vender a ele. Confira no portal e ligue para o telefone que está no edital.' },
    { p: 'Também recuse combinar preço com concorrente ou pagar alguém para "facilitar". É crime, mesmo quando a proposta parte do outro lado.' },
    { p: 'Perdeu? É normal, e faz parte de aprender. Anote quem ganhou e por quanto. Esse é o melhor dado para o seu próximo preço.' },
  ], fontes: [lei('155, 156 e 178')], fazer: ['Montar o meu plano', '#plano'],
  pergunta: { texto: 'Ligaram pedindo um depósito para "liberar" meu empenho. É normal?', opcoes: ['Sim, é uma taxa', 'Não, parece golpe: confiro direto com o órgão'], certa: 1, porque: 'Não existe taxa para receber um empenho. Use o telefone do edital, nunca o de quem ligou.' } },
];

/** [pergunta, resposta] */
export const DUVIDAS = [
  ['Preciso pagar para participar?', 'O edital e a proposta não custam nada. Os gastos possíveis são o plano de alguns portais privados, o certificado digital e o contador. O cadastro federal, no [[sicaf|Sicaf]], é gratuito.'],
  ['Preciso de advogado ou de assessoria?', 'Para começar, não. Dá para fazer tudo sozinho em compras simples. Procure um advogado em recursos importantes, punições e contratos altos.'],
  ['Preciso de contador?', 'Para participar, nem sempre. Ele ajuda com o imposto que entra no preço, o [[balanco|balanço]] e o limite de faturamento do MEI. Vale uma conversa antes da primeira proposta.'],
  ['Preciso de certificado digital?', 'Depende do portal. No Compras.gov.br, quem é o responsável pela empresa pode entrar com a conta gov.br prata ou ouro. Outros portais podem exigir.'],
  ['Posso vender para outra cidade ou estado?', 'Pode, para o país todo. Só faça a conta do frete, do prazo e do imposto. Algumas compras dão preferência a empresas da região.'],
  ['Nunca vendi para o governo. E o atestado?', 'O [[atestado]] pode ser de empresa privada. E nem toda compra pede: as pequenas, de produto pronto, muitas vezes dispensam.'],
  ['Minha empresa é nova. Posso participar?', 'Pode. Se pedirem balanço, empresa aberta no ano usa o balanço de abertura, e com menos de dois anos entrega só o último.'],
  ['Estou com uma dívida de imposto. E agora?', 'Se parcelar, a [[certidao|certidão]] sai como "positiva com efeito de negativa", que é aceita. MEI, ME e EPP ainda têm 5 [[uteis|dias úteis]] para regularizar depois de vencer.'],
  ['Posso desistir depois de ganhar?', 'Sem um motivo aceito, há risco de multa e de proibição de participar. Decida antes da abertura, quando desistir não custa nada.'],
  ['Preciso ter o produto em estoque?', 'Em geral, não. Você pode comprar depois do pedido, desde que cumpra o prazo de entrega. Garanta antes o preço e o prazo do fornecedor.'],
  ['Posso oferecer outra marca?', 'Quase sempre. A marca citada costuma ser só referência: vale um produto igual ou melhor. Confira se o edital exige alguma marca com justificativa.'],
  ['Em quanto tempo recebo?', 'Está no edital. Nas compras federais, até 10 dias úteis para conferir a nota e mais 10 para pagar. Em cidades e estados varia, e pode atrasar.'],
  ['E se o governo atrasar o pagamento?', 'Cobre por escrito, com o número da nota e do empenho. O app tem um modelo. Com mais de 2 meses de atraso, dá para pedir o fim do contrato.'],
  ['Posso ganhar só um item?', 'Pode, quando o julgamento é por item. Se for por [[lote]] ou pelo total, é preciso oferecer o conjunto.'],
  ['Quanto tempo leva do começo ao fim?', 'O edital de produtos fica aberto por pelo menos 8 dias úteis, e o de serviços comuns, 10. Depois vêm a disputa, os documentos e os recursos, que levam de dias a semanas.'],
  ['O que este app faz e o que eu faço fora dele?', 'O app acha licitações, explica, calcula, avisa prazos e dá modelos de texto. O cadastro, a proposta, os lances e os documentos são enviados por você, no portal da disputa.'],
];

/** Perguntas do plano. */
export const PERGUNTAS = [
  { id: 'porte', texto: 'Como é a sua empresa?', opcoes: { sem: 'Ainda não tenho CNPJ', MEI: 'MEI', ME: 'Microempresa (ME)', EPP: 'Pequeno porte (EPP)', maior: 'Maior que isso', naosei: 'Não sei' } },
  { id: 'vende', texto: 'O que você quer vender?', opcoes: { produto: 'Produtos', servico: 'Serviços', obra: 'Obras ou reformas' } },
  { id: 'certidoes', texto: 'Suas certidões estão em dia?', opcoes: { sim: 'Sim, conferi há pouco', nao: 'Alguma está vencida ou com dívida', naosei: 'Não sei' } },
  { id: 'atestado', texto: 'Tem atestado de algum cliente?', opcoes: { sim: 'Sim', nao: 'Não' } },
  { id: 'cadastro', texto: 'Já tem cadastro em portal de disputa?', opcoes: { sim: 'Sim', nao: 'Não' } },
  { id: 'caixa', texto: 'Aguenta quanto tempo sem receber?', opcoes: { pouco: 'Menos de 1 mês', medio: '1 a 2 meses', muito: 'Mais de 2 meses' } },
];

const item = (id, texto, porque, links = []) => ({ id, texto, porque, links });
/** Lista do que fazer antes da primeira proposta, na ordem, e o tipo de compra para começar. Só depois de responder tudo. */
export function montarPlano(r) {
  if (PERGUNTAS.some((p) => !Object.hasOwn(p.opcoes, r[p.id] ?? ''))) return null;
  const itens = [
    r.porte === 'sem' && item('cnpj', 'Abrir a empresa', 'Quase toda compra pede CNPJ. O MEI é gratuito e feito pela internet, mas nem toda atividade pode ser MEI: confira a lista ou fale com um contador.', [['Portal do Empreendedor', 'https://www.gov.br/empresas-e-negocios/pt-br/empreendedor']]),
    r.porte === 'naosei' && item('porte', 'Descobrir o porte da empresa', 'Está no cartão do CNPJ. MEI, [[me|ME]] e [[epp|EPP]] têm vantagens que só valem se você declarar.', [['Cartão do CNPJ', EMISSAO['Cartão do CNPJ']]]),
    item('atividade', 'Ver se o CNPJ cobre o que você vai vender', 'A atividade da empresa precisa combinar com o [[objeto]] da compra. Se faltar, o contador inclui.', [['Cartão do CNPJ', EMISSAO['Cartão do CNPJ']]]),
    r.porte === 'MEI' && item('limite', 'Conferir quanto falta para o limite do MEI', 'São R$ 81 mil em 2026 e R$ 110 mil em 2027, somando todas as vendas do ano. Passar disso muda a sua empresa de categoria.', [['LC 238/2026', LC238]]),
    r.certidoes !== 'sim' && item('certidoes', r.certidoes === 'nao' ? 'Regularizar as certidões' : 'Emitir as certidões', r.certidoes === 'nao' ? 'Dívida parcelada costuma liberar a [[certidao|certidão]] "positiva com efeito de negativa", que é aceita.' : 'São gratuitas. As do estado e da cidade ficam no site da Fazenda de cada um.', ['Certidão federal (CND)', 'Regularidade do FGTS (CRF)', 'Certidão trabalhista (CNDT)'].map((nome) => [nome, EMISSAO[nome]])),
    r.atestado === 'nao' && item('atestado', 'Pedir um atestado a um cliente', 'Vale de empresa privada. Peça em papel timbrado, com o que foi entregue, a quantidade, a data e a assinatura. Só peça do que você entregou mesmo.'),
    r.vende === 'obra' && item('registro', 'Conferir o registro no CREA ou CAU', 'Obras e engenharia costumam pedir registro da empresa e um responsável técnico.'),
    r.vende === 'servico' && item('equipe', 'Calcular o custo do serviço por mês', 'Some salário, encargos, material, deslocamento e folga para imprevistos. Alguns editais pedem [[planilha|planilha de custos]].'),
    r.vende === 'produto' && item('fornecedor', 'Combinar preço e prazo com o fornecedor', 'Peça por escrito, com validade até a entrega. Pergunte também o prazo real, não só o prometido.'),
    r.cadastro === 'nao' && item('sicaf', 'Fazer o cadastro no Sicaf', 'É gratuito e abre as compras federais. Precisa de conta gov.br prata ou ouro. Nos outros portais, cadastre-se quando achar uma licitação que use aquele.', [['Cadastro no Sicaf', SICAF]]),
    item('empresa', 'Dizer ao app o que você vende e de onde', 'Com a cidade e os termos do seu ramo, a busca mostra primeiro o que combina com você.', [['Preencher', '/?empresa']]),
    item('escolher', 'Escolher uma licitação pequena e salvar', 'Ao salvar, o app abre um passo a passo só dela, com prazos, modelos e ajuda nos lances.', [['Ver licitações para começar', '/?comecando']]),
  ].filter(Boolean);
  const caminho = r.vende === 'obra' ? 'Comece por reformas e reparos pequenos, em [[dispensa]], perto de você. Deixe as [[concorrencia|concorrências]] para quando tiver atestados.'
    : r.vende === 'servico' ? 'Comece por serviços curtos, com começo e fim, em [[dispensa]] ou [[pregao|pregão]] pequeno. Deixe para depois os contratos com equipe fixa.'
      : 'Comece por [[dispensa]] ou [[pregao|pregão eletrônico]] pequeno, com entrega única de um produto que você já vende.';
  const avisos = [
    r.caixa === 'pouco' && 'O pagamento costuma vir semanas depois da entrega. Com menos de 1 mês de folga, dispute só o que você consegue pagar sem depender desse dinheiro.',
    r.caixa === 'medio' && 'Um a dois meses de folga cobrem o prazo federal, mas atrasos acontecem. Evite pôr todo o caixa em uma venda só.',
    r.porte === 'maior' && 'Itens reservados para empresas pequenas não são para você. Confira a reserva em "Itens e preços" antes de preparar a proposta.',
    ['MEI', 'ME', 'EPP'].includes(r.porte) && 'Você tem as vantagens de empresa pequena. Lembre de declarar isso no portal em cada proposta.',
  ].filter(Boolean);
  return { itens, caminho, avisos };
}

/** "Leia o [[edital]]" -> ["Leia o ", { id: "edital", texto: "edital" }]. Sem texto próprio, usa o nome da palavra em minúsculas. */
export function partir(texto) {
  return texto.split(/(\[\[[^\]]+\]\])/).filter(Boolean).map((t) => {
    const m = t.match(/^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]$/);
    return m ? { id: m[1], texto: m[2] ?? TERMOS[m[1]][0].toLowerCase() } : t;
  });
}
