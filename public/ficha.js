// Campos da ficha de "Minhas licitações". O servidor usa esta lista para validar; a tela, para desenhar.
export const ETAPAS = {
  analisando: 'Analisando', preparando: 'Preparando proposta', enviada: 'Proposta enviada', disputa: 'Em disputa',
  ganhou: 'Ganhei', perdeu: 'Perdi', desistiu: 'Desisti',
};
export const ENCERRADAS = ['ganhou', 'perdeu', 'desistiu'];

const campo = (id, nome, tipo = 'texto', extra = {}) => ({ id, nome, tipo, ...extra });
export const SECOES = [
  { id: 'processo', nome: 'Processo', campos: [
    campo('processo', 'Nº do processo'), campo('numero', 'Nº do edital'),
    campo('modalidade', 'Modalidade', 'opcao', { opcoes: ['Pregão - Eletrônico', 'Pregão - Presencial', 'Dispensa', 'Concorrência - Eletrônica', 'Concorrência - Presencial', 'Credenciamento', 'Inexigibilidade', 'Concurso', 'Diálogo Competitivo', 'Leilão - Eletrônico', 'Leilão - Presencial'] }),
    campo('modo', 'Modo de disputa', 'opcao', { opcoes: ['Aberto', 'Fechado', 'Aberto-Fechado', 'Fechado-Aberto', 'Dispensa Com Disputa', 'Dispensa Sem Disputa', 'Não se aplica'] }),
    campo('criterio', 'Critério de julgamento', 'opcao', { opcoes: ['Menor preço', 'Maior desconto', 'Técnica e preço', 'Melhor técnica ou conteúdo artístico', 'Maior lance', 'Maior retorno econômico', 'Não se aplica'] }),
    campo('julgamento', 'Julgamento por', 'opcao', { opcoes: ['Item', 'Lote', 'Global'] }),
    campo('registro', 'Registro de preços', 'opcao', { opcoes: ['Sim', 'Não'] }),
    campo('reserva', 'Reserva para ME e EPP', 'opcao', { opcoes: ['Sim, exclusiva', 'Parte dos itens', 'Não'] }),
    campo('legal', 'Base legal'), campo('portal', 'Portal da disputa'),
  ] },
  { id: 'datas', nome: 'Datas', campos: [
    campo('esclarecimento', 'Esclarecimento ou impugnação até', 'data'), campo('visita', 'Visita técnica', 'data'),
    campo('proposta', 'Enviar proposta até', 'data'), campo('sessao', 'Sessão de disputa', 'data'),
    campo('amostra', 'Entregar amostra até', 'data'), campo('recurso', 'Recurso até', 'data'),
  ] },
  { id: 'valores', nome: 'Proposta e disputa', campos: [
    campo('estimado', 'Valor estimado', 'valor'), campo('ofertado', 'Valor da sua proposta', 'valor'),
    campo('minimo', 'Seu lance mínimo', 'valor'), campo('intervalo', 'Intervalo mínimo entre lances', 'valor', { exemplo: 'Está no edital' }), campo('final', 'Seu valor final', 'valor', { exemplo: 'Último lance ou contrato' }),
    campo('validade', 'Validade da proposta', 'texto', { exemplo: '60 dias' }), campo('garantia', 'Garantia exigida', 'texto', { exemplo: '5% do contrato' }),
    campo('colocacao', 'Sua colocação', 'texto', { exemplo: '2º lugar' }), campo('vencedor', 'Vencedor e valor'),
  ] },
  { id: 'contrato', nome: 'Entrega e contrato', campos: [
    campo('entrega', 'Prazo de entrega', 'texto', { exemplo: '15 dias após o empenho' }), campo('local', 'Local de entrega'),
    campo('pagamento', 'Forma de pagamento', 'texto', { exemplo: '30 dias após a nota' }), campo('contrato', 'Nº do contrato ou da ata'),
    campo('empenho', 'Nº do empenho'), campo('vigencia', 'Vigência até', 'dia'),
  ] },
  { id: 'contato', nome: 'Contato no órgão', campos: [
    campo('pregoeiro', 'Pregoeiro ou responsável'), campo('telefone', 'Telefone'), campo('email', 'E-mail'), campo('horario', 'Horário de atendimento'),
  ] },
];
/** Só nas licitações cadastradas à mão; nas outras, estes dados vêm do portal. */
export const MANUAIS = [campo('objeto', 'O que está sendo comprado', 'longo'), campo('orgao', 'Órgão'), campo('municipio', 'Cidade'), campo('link', 'Endereço do edital na internet')];
export const CAMPOS = new Map([...SECOES.flatMap((s) => s.campos), ...MANUAIS].map((c) => [c.id, c]));

/** Documentos comuns na habilitação. Cada edital pede os seus. */
export const DOCUMENTOS = ['Contrato social', 'Cartão do CNPJ', 'Certidão federal (CND)', 'Certidão estadual', 'Certidão municipal', 'Regularidade do FGTS (CRF)', 'Certidão trabalhista (CNDT)', 'Certidão de falência', 'Balanço patrimonial', 'Atestado de capacidade técnica', 'Declarações do edital', 'Proposta de preços']
  .map((nome) => ({ nome, ok: false, validade: '' }));

/** Dados da empresa usados nos modelos de texto e nas dicas. */
export const EMPRESA = [campo('razao', 'Razão social'), campo('cnpj', 'CNPJ'), campo('porte', 'Porte', 'opcao', { opcoes: ['MEI', 'ME', 'EPP', 'Demais'] }), campo('representante', 'Representante legal'),
  campo('endereco', 'Endereço'), campo('cidade', 'Cidade e estado'), campo('telefone', 'Telefone'), campo('email', 'E-mail')];
/** Onde emitir de graça as que têm endereço único no país. Estadual e municipal mudam conforme a sede. */
export const EMISSAO = {
  'Cartão do CNPJ': 'https://solucoes.receita.fazenda.gov.br/servicos/cnpjreva/cnpjreva_solicitacao.asp',
  'Certidão federal (CND)': 'https://servicos.receitafederal.gov.br/servico/certidoes',
  'Regularidade do FGTS (CRF)': 'https://consulta-crf.caixa.gov.br/consultacrf/pages/consultaEmpregador.jsf',
  'Certidão trabalhista (CNDT)': 'https://cndt-certidao.tst.jus.br/',
};
export const COM_VALIDADE = DOCUMENTOS.map((d) => d.nome).filter((n) => /certid|FGTS/i.test(n));

const DATAS = { esclarecimento: 'Esclarecimento', visita: 'Visita técnica', proposta: 'Proposta', sessao: 'Sessão', amostra: 'Amostra', recurso: 'Recurso' };
/** As datas são gravadas no horário de Brasília, sem fuso: "2026-12-21T09:00". */
export const instante = (data) => Date.parse(`${data.length === 10 ? `${data}T23:59` : data}:00-03:00`);
export const datasFuturas = (ficha, agora = Date.now()) => Object.entries(DATAS)
  .filter(([id]) => ficha[id] && instante(ficha[id]) > agora).map(([id, nome]) => ({ id, nome, data: ficha[id], quando: instante(ficha[id]) })).sort((a, b) => a.quando - b.quando);
/** Documento que vence antes do dia da sessão (ou da proposta) não serve para a habilitação. */
export const venceAntes = (documento, ficha) => {
  const dia = (ficha.sessao || ficha.proposta || '').slice(0, 10);
  return Boolean(documento.validade && dia && documento.validade < dia);
};
