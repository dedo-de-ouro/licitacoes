// O caminho de uma licitação, da decisão ao pagamento. Só dados e regras; a tela fica em guia.js.
// Prazos e percentuais conferidos nos textos oficiais em 22/12/2026. O edital sempre vale mais.
import { normalizar } from './nota.js';
import { PRAZO_DUVIDA, uteisAntes } from './prazos.js';

export const CONFERIDO = '22/12/2026';
const LEI = 'https://www2.camara.leg.br/legin/fed/lei/2021/lei-14133-1-abril-2021-791222-normaatualizada-pl.html';
const LC = 'https://www2.camara.leg.br/legin/fed/leicom/2006/leicomplementar-123-14-dezembro-2006-548099-normaatualizada-pl.html';
const IN73 = 'https://www.gov.br/compras/pt-br/acesso-a-informacao/legislacao/instrucoes-normativas/instrucao-normativa-seges-me-no-73-de-30-de-setembro-de-2022';
const IN67 = 'https://www.gov.br/compras/pt-br/acesso-a-informacao/legislacao/instrucoes-normativas/instrucao-normativa-seges-me-no-67-de-8-de-julho-de-2021';
const LC238 = 'https://www.lex.com.br/lei-complementar-no-238-de-21-de-outubro-de-2026/';
const lei = (art) => [`Lei 14.133, art. ${art}`, LEI], lc = (art) => [`LC 123, art. ${art}`, LC], in73 = (art) => [`IN 73/2022, art. ${art} (federal)`, IN73];

/** Teto por item da disputa só entre ME e EPP. Mudou com a LC 238/2026. */
export function tetoExclusivo(publicado) {
  return (publicado ?? '') >= '2027-01-01'
    ? { valor: 130_984.20, texto: 'R$ 130.984,20 (valor de 2026, que costuma ser atualizado em janeiro)', fonte: ['LC 238/2026, art. 8º', LC238] }
    : { valor: 80_000, texto: 'R$ 80 mil', fonte: lc('48') };
}

/** O que muda o caminho: tipo de disputa, objeto e porte da empresa. */
export function contexto({ licitacao: l = {}, ficha: f = {} }, porte = '') {
  const m = normalizar(f.modalidade || l.modalidade || ''), t = normalizar(`${l.objeto ?? ''} ${f.objeto ?? ''}`);
  const tipo = /dispensa/.test(m) ? 'dispensa' : /pregao/.test(m) ? 'pregao' : /concorrencia/.test(m) ? 'concorrencia' : /credenciamento/.test(m) ? 'credenciamento' : /inexigib/.test(m) ? 'direta' : 'outra';
  const modo = normalizar(f.modo || l.modo || '');
  return {
    tipo, modo, presencial: /presencial/.test(m), portal: f.portal || '',
    lances: tipo === 'pregao' || tipo === 'concorrencia' || (tipo === 'dispensa' && !/sem disputa/.test(modo)),
    registro: f.registro ? f.registro === 'Sim' : l.registro ?? /registros? de precos?/.test(t),
    obra: /\b(obras?|engenharia|reforma|pavimentacao|construcao)\b/.test(t.replace(/secretarias?( municipal)? de [^.;]{0,60}/g, ' ')),
    me: ['MEI', 'ME', 'EPP'].includes(porte), porte, visita: Boolean(f.visita), amostra: Boolean(f.amostra), garantia: Boolean(f.garantia),
  };
}

/** Como funciona a disputa, em uma frase por ponto. */
export function comoDisputa(c) {
  if (c.tipo === 'credenciamento') return { titulo: 'Credenciamento', pontos: ['Não há lances: o órgão aceita todos os que cumprem os requisitos, nas condições e no preço do edital.', 'Confira até quando dá para se inscrever e como o serviço é dividido entre os credenciados.'], fonte: lei('79') };
  if (c.tipo === 'direta') return { titulo: 'Contratação direta', pontos: ['Em geral não há disputa de preço. Leia o aviso para saber se o órgão ainda recebe propostas.'], fonte: lei('74') };
  if (c.tipo === 'dispensa') {
    return /sem disputa/.test(c.modo) ? { titulo: 'Dispensa sem disputa', pontos: ['Vale a proposta enviada: não conte com uma fase de lances para baixar o preço.', 'Mande já o seu melhor preço possível.'], fonte: lei('75') }
      : { titulo: 'Dispensa eletrônica', pontos: ['Nas compras federais, os lances ficam abertos de 6 a 10 horas e acabam na hora marcada, sem prorrogação.', 'Em empate, vale o lance que chegou primeiro.', 'Outros portais podem ter horário e regra próprios: confira no aviso.'], fonte: ['IN 67/2021, arts. 11 e 12 (federal)', IN67] };
  }
  if (c.presencial) return { titulo: 'Sessão presencial', pontos: ['Alguém da empresa precisa estar no local com documento e poderes para dar lances. Veja no edital como credenciar o representante.', 'Leve a proposta e os documentos do jeito que o edital pede, inclusive envelopes.', 'A sessão é gravada em áudio e vídeo.'], fonte: lei('17') };
  if (/^aberto$/.test(c.modo)) return { titulo: 'Modo aberto', pontos: ['Os lances duram 10 minutos. Lance nos últimos 2 minutos prorroga por mais 2, quantas vezes for preciso.', 'Não existe lance de último segundo: dá tempo de responder. O que decide é o seu mínimo.'], fonte: in73('23') };
  if (/^aberto-fechado$/.test(c.modo)) return { titulo: 'Modo aberto e fechado', pontos: ['São 15 minutos de lances e depois até 10 minutos de tempo aleatório: pode fechar a qualquer momento.', 'O melhor e quem estiver até 10% dele dão um lance final secreto, em até 5 minutos. Chegue nessa faixa e guarde fôlego para ele.', 'Se houver menos de três nessa faixa, os três melhores seguintes também podem dar o lance final.'], fonte: in73('24') };
  if (/^fechado-aberto$/.test(c.modo)) return { titulo: 'Modo fechado e aberto', pontos: ['Só vai para os lances quem tiver a melhor proposta ou estiver até 10% dela. Se forem menos de três, vão as três melhores.', 'A proposta inicial elimina: não mande um preço alto contando em baixar depois.'], fonte: in73('25') };
  if (/^fechado$/.test(c.modo)) return { titulo: 'Modo fechado', pontos: ['Não há lances: as propostas são secretas até a abertura. Mande já o seu melhor preço possível.'], fonte: lei('56') };
  return { titulo: 'Disputa de lances', pontos: ['O modo de disputa não foi informado. Ele muda a hora de dar o melhor preço: veja no edital se é aberto, aberto e fechado ou fechado e aberto.'], fonte: in73('22') };
}

const passo = (id, texto, dica, extra = {}) => ({ id, texto, dica, ...extra });
/** As fases e os passos que valem para esta licitação. `acao` é uma ferramenta do app. */
export function roteiro(s, porte = '') {
  const c = contexto(s, porte), f = s.ficha ?? {}, l = s.licitacao ?? {}, fim = s.etapa;
  const limite = f.esclarecimento || (f.sessao || f.proposta ? `${uteisAntes(f.sessao || f.proposta, PRAZO_DUVIDA)}` : '');
  const fases = [
    { id: 'decidir', nome: 'Decidir se vale a pena', etapa: 'analisando', passos: [
      passo('ler', 'Ler o edital e o termo de referência inteiros', 'Comece por: o que é, prazo de entrega, documentos, pagamento e multas.', l.pncp && { acao: ['edital', 'Abrir os arquivos'] }),
      passo('atende', 'Confirmar que você atende a cada especificação', 'Proposta fora da especificação é desclassificada, mesmo com o menor preço.', { fonte: lei('59') }),
      passo('habilita', 'Ver se a empresa tem os documentos pedidos', 'Limites do que o órgão pode pedir: atestado de até 50% da parcela principal e capital ou patrimônio de até 10% do valor. Acima disso, cabe questionar.', { fonte: lei('67 e 69') }),
      passo('entrega', 'Checar prazo, local e tamanho das entregas', c.registro ? 'É registro de preços: o órgão pode comprar aos poucos, ou nem comprar. Não conte com a quantidade toda nem faça estoque.' : 'Some frete e prazo do seu fornecedor antes de se comprometer.', c.registro && { fonte: lei('83') }),
      l.pncp && passo('orgao', 'Ver por quanto o órgão tem comprado', 'Compras parecidas mostram quem costuma ganhar e com quanto desconto.', { acao: ['historico', 'Ver histórico'] }),
      passo('decisao', 'Decidir: seguir ou desistir', 'Agora desistir não custa nada. Depois da abertura, não manter a proposta pode dar multa e impedimento de licitar.', { fonte: lei('155 e 156') }),
    ] },
    { id: 'duvidas', nome: 'Tirar dúvidas com o órgão', etapa: 'preparando', prazo: limite, passos: [
      passo('esclarecer', c.tipo === 'dispensa' ? 'Perguntar o que não ficou claro' : 'Pedir esclarecimento do que não ficou claro', c.tipo === 'dispensa' ? 'O aviso diz o canal e o prazo. Pergunte cedo, porque o prazo todo é curto.' : 'Vai até 3 dias úteis antes da abertura, e o órgão responde em até 3 dias úteis. Não deixe para o último dia.', { acao: ['esclarecimento', 'Escrever o pedido'], ...(c.tipo !== 'dispensa' && { fonte: lei('164') }) }),
      c.tipo !== 'dispensa' && passo('impugnar', 'Impugnar exigência ilegal ou que só um fornecedor atende', 'O prazo é o mesmo. Diga qual item do edital, por que está errado e o que deve mudar.', { acao: ['impugnacao', 'Escrever a impugnação'], fonte: lei('164') }),
      c.visita && passo('visita', 'Fazer a visita técnica ou entregar a declaração', 'O edital deve aceitar, no lugar da visita, declaração do responsável técnico de que conhece o local.', { fonte: lei('63') }),
      passo('mudancas', 'Acompanhar respostas e mudanças no portal', 'Mudança que afeta a proposta obriga o órgão a reabrir o prazo.', c.tipo !== 'dispensa' && { fonte: lei('55') }),
    ] },
    { id: 'documentos', nome: 'Reunir documentos e cadastros', etapa: 'preparando', passos: [
      passo('portal', `Fazer o cadastro no portal da disputa${c.portal ? ` (${c.portal})` : ''}`, 'Faça dias antes: o portal pode pedir aprovação, certificado digital ou plano pago. No Compras.gov.br, o cadastro é o Sicaf, com conta gov.br prata ou ouro.'),
      passo('certidoes', 'Conferir a validade das certidões', 'Certidão positiva com efeito de negativa também vale.', { acao: ['documentos', 'Abrir documentos'] }),
      passo('atestado', 'Separar atestados de serviços ou vendas parecidas', 'Confira se o texto do atestado cita o objeto, a quantidade e quem assina.'),
      c.tipo !== 'dispensa' && passo('balanco', 'Separar balanço dos 2 últimos exercícios e certidão de falência', 'Empresa com menos de 2 anos entrega só o último. Aberta neste ano, usa o balanço de abertura.', { fonte: lei('65 e 69') }),
      c.me ? passo('beneficio', `Declarar no sistema que a empresa é ${c.porte}`, 'Sem isso, perde o desempate e o prazo extra. Certidão fiscal ou trabalhista com problema deve ser entregue assim mesmo: se ganhar, são 5 dias úteis para regularizar.', { fonte: lc('43 e 44') })
        : !c.porte && passo('porte', 'Informar o porte da empresa no app', 'MEI, ME e EPP têm desempate, prazo extra para certidões e itens só para elas.', { acao: ['empresa', 'Informar o porte'] }),
    ] },
    { id: 'preco', nome: 'Fechar o preço', etapa: 'preparando', passos: [
      passo('custo', 'Somar custo, frete, imposto e garantia de cada item', 'Peça ao fornecedor o preço por escrito, válido até o fim da licitação.', l.pncp && { acao: ['itens', 'Calcular nos itens'] }),
      passo('minimo', 'Definir o menor preço que você aceita', 'Decida antes, com calma. Na hora dos lances é fácil passar do ponto.', { acao: ['lance', 'Calcular o mínimo'] }),
      passo('faixa', 'Comparar com o valor estimado', `Acima do estimado, a proposta cai. ${c.obra ? 'Em obra e engenharia, abaixo de 75% do estimado é considerada inexequível; abaixo de 85%, pede garantia extra.' : 'Abaixo de 50%, o órgão federal pode pedir prova de que o preço se paga: guarde as cotações.'}`, { fonte: c.obra ? lei('59') : in73('34') }),
    ] },
    { id: 'proposta', nome: 'Enviar a proposta', etapa: 'preparando', prazo: f.proposta, passos: [
      passo('redigir', 'Montar a proposta com marca, modelo e validade', 'Use o modelo do edital, se houver. A descrição precisa bater com a especificação.', { acao: ['proposta', 'Usar um modelo'] }),
      passo('conferir', 'Conferir unidade, quantidade e casas decimais', 'Preço por caixa lançado como unidade é um erro que custa caro. Confira se o portal pede o valor unitário ou o total.'),
      passo('enviar', 'Enviar de véspera e guardar o comprovante', 'No sistema federal, dá para trocar ou retirar a proposta até a abertura da sessão.', { fonte: in73('18') }),
    ] },
    { id: 'disputa', nome: 'Disputar', etapa: 'enviada', prazo: f.sessao, como: comoDisputa(c), passos: [
      c.lances && !c.presencial && passo('entrar', 'Entrar 30 minutos antes, com internet reserva', 'Queda da sua internet é risco seu: deixe o celular pronto como rede.', { fonte: in73('13') }),
      c.lances && passo('lances', 'Dar lances até o seu mínimo, e parar', c.presencial ? 'Leve o mínimo de cada item anotado.' : 'No sistema federal, lance digitado errado pode ser excluído uma vez, em até 15 segundos.', { acao: ['lance', 'Abrir a ajuda de lance'], ...(!c.presencial && { fonte: in73('21') }) }),
      c.me && c.lances && c.tipo !== 'dispensa' && passo('desempate', 'Ficar para o desempate', `Se vencer uma empresa grande e o seu preço estiver até ${c.tipo === 'pregao' ? '5%' : '10%'} acima, você pode ser chamado para cobrir.${c.tipo === 'pregao' ? ' São só 5 minutos.' : ''}`, { fonte: lc('44 e 45') }),
      passo('chat', 'Acompanhar as mensagens até o fim', 'O órgão convoca pelo sistema, às vezes dias depois, e o prazo corre mesmo que você não veja. Olhe todo dia, inclusive se ficou em 2º ou 3º.'),
    ] },
    { id: 'resultado', nome: 'Habilitação e recurso', etapa: 'disputa', prazo: f.recurso, passos: [
      passo('ajustada', 'Se for chamado, mandar a proposta ajustada ao lance final', 'O edital fixa o prazo. No federal são pelo menos 2 horas, e dá para pedir prorrogação antes de acabar.', { fonte: in73('29') }),
      passo('habilitar', 'Mandar os documentos de habilitação', 'Mande tudo de uma vez: depois da entrega, só dá para completar ou atualizar em casos limitados.', { acao: ['documentos', 'Conferir a lista'], fonte: lei('64') }),
      c.amostra && passo('amostra', 'Entregar a amostra no prazo', 'Mande identificada e peça comprovante.', { fonte: lei('17') }),
      passo('intencao', 'Discorda do resultado? Avisar na hora que vai recorrer', 'A intenção tem que ser registrada logo após o julgamento e após a habilitação. No federal a janela pode ser de só 10 minutos. Sem ela, perde o direito.', { acao: ['intencao', 'Texto da intenção'], fonte: lei('165') }),
      passo('recurso', 'Mandar as razões em 3 dias úteis', 'Quem é atacado pelo recurso tem 3 dias úteis para responder.', { acao: ['prazo-recurso', 'Calcular o prazo'], fonte: lei('165') }),
    ] },
    ...(['perdeu', 'desistiu'].includes(fim) ? [{ id: 'aprender', nome: 'Aprender para a próxima', etapa: fim, passos: [
      fim === 'perdeu' && passo('vencedor', 'Anotar quem ganhou e por quanto', 'É o melhor dado para o seu próximo preço.', { acao: ['ficha', 'Abrir a ficha'] }),
      passo('motivo', fim === 'perdeu' ? 'Anotar por que perdeu: preço, documento ou especificação' : 'Anotar por que desistiu', 'Motivo repetido mostra o que arrumar na empresa ou no filtro da busca.', { acao: ['anotacoes', 'Anotar'] }),
    ] }] : [{ id: 'contrato', nome: 'Contrato, entrega e pagamento', etapa: 'ganhou', prazo: f.vigencia, passos: [
      passo('assinar', c.registro ? 'Assinar a ata ou o contrato no prazo' : 'Assinar o contrato no prazo', 'Dá para pedir uma prorrogação, com motivo, antes de vencer. Recusar sem justificativa pode dar multa e impedimento.', { fonte: lei('90') }),
      c.garantia && passo('garantia', 'Contratar a garantia', 'Você escolhe entre caução, seguro, fiança ou título de capitalização. No seguro-garantia, o edital dá pelo menos 1 mês após a homologação.', { fonte: lei('96') }),
      passo('empenho', 'Só entregar com empenho ou ordem de fornecimento', 'Contrato verbal com o governo é nulo, salvo compras bem pequenas. Pedido por telefone não garante pagamento.', { fonte: lei('95') }),
      passo('receber', 'Entregar e pegar o recebimento por escrito', 'Peça assinatura, nome e data. O recebimento definitivo sai depois da conferência.', { fonte: lei('140') }),
      passo('nota', 'Emitir a nota com o número do empenho e certidões em dia', 'Certidão vencida costuma travar o pagamento.', { acao: ['documentos', 'Ver certidões'] }),
      passo('cobrar', 'Cobrar se o pagamento atrasar', 'O órgão paga por ordem cronológica. Atraso de mais de 2 meses da nota dá direito de pedir o fim do contrato.', { acao: ['cobranca', 'Escrever a cobrança'], fonte: lei('137 e 141') }),
      passo('atestar', 'Pedir o atestado de capacidade técnica', 'Ele abre portas nas próximas licitações. Peça assim que a entrega for aceita.', { acao: ['atestado', 'Pedir o atestado'] }),
      passo('reajuste', 'Contrato longo: ver a data do reajuste', 'O contrato deve trazer o índice, contado da data do orçamento estimado.', { fonte: lei('25 e 92') }),
    ] }]),
  ];
  return fases.map((x) => ({ ...x, passos: x.passos.filter(Boolean) }));
}

const ORDEM = ['analisando', 'preparando', 'enviada', 'disputa', 'ganhou'];
/** Fase de agora: a primeira com passo aberto, sem voltar para antes da etapa em que a pessoa está. */
export function faseAtual(fases, feitos, etapa) {
  const aberta = (f) => f.passos.some((p) => !feitos.includes(p.id));
  const desde = ORDEM.indexOf(etapa);
  const daqui = desde < 0 ? fases.slice(-1) : fases.filter((f) => ORDEM.indexOf(f.etapa) >= desde);
  return daqui.find(aberta) ?? daqui.at(-1);
}
