import Anthropic from '@anthropic-ai/sdk';

// Preço em US$ por milhão de tokens. O Haiku 5.5 cobra mais acima de 100 mil tokens de entrada.
export const MODELOS = {
  'claude-opus-5-5': () => [4, 20],
  'claude-sonnet-5-5': () => [2, 10],
  'claude-haiku-5-5': (entrada) => (entrada > 100_000 ? [0.5, 2.5] : [0.1, 0.5]),
};
const SAIDA_TIPICA = 10_000;

// A tela da IA manda; sem escolha nela, valem o .env e o padrão.
let escolhido, lerChave = async () => undefined;
export const usarModelo = (m) => { escolhido = m; };
export const usarChave = (ler) => { lerChave = ler; };
/** Cliente com a chave cadastrada no app. Sem ela, o SDK procura no .env e no login da CLI. */
export async function conectar(chave) {
  const apiKey = chave ?? await lerChave();
  return new Anthropic(apiKey ? { apiKey } : {});
}

export function modelo() {
  const m = escolhido || process.env.MODELO_IA || 'claude-opus-5-5';
  if (!MODELOS[m]) throw new Error(`MODELO_IA inválido: ${m}. Use ${Object.keys(MODELOS).join(', ')}.`);
  return m;
}

export function custo(entrada, saida, m = modelo()) {
  const [pe, ps] = MODELOS[m](entrada);
  return (entrada * pe + saida * ps) / 1e6;
}

const texto = { type: 'string' };
const objeto = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const lista = (items) => ({ type: 'array', items });
const opcoes = (...valores) => ({ type: 'string', enum: valores });
const fonte = {
  documento: { type: 'string', description: 'Título do documento, exatamente como informado' },
  pagina: { anyOf: [{ type: 'integer' }, { type: 'null' }], description: 'Página do arquivo, contando a partir de 1. null se o documento não tem páginas' },
  trecho: { type: 'string', description: 'Citação literal e curta (até 25 palavras) que comprova o ponto' },
};

export const ESQUEMA = objeto({
  contem_edital: { type: 'boolean', description: 'false quando os arquivos são só capa, aviso ou anexos, sem as regras de participação' },
  resumo: { type: 'string', description: 'O que está sendo comprado, quanto e para quem, em até 3 frases' },
  aderencia: objeto({ nivel: opcoes('alta', 'media', 'baixa', 'indefinida'), motivo: texto }),
  exclusivo_me_epp: objeto({ situacao: opcoes('sim', 'parcial', 'nao', 'nao_informado'), detalhe: texto }),
  exigencias: lista(objeto({
    categoria: opcoes('tecnica', 'economica', 'juridica_fiscal', 'proposta', 'outra'),
    exigencia: texto,
    atende: { type: 'string', enum: ['sim', 'nao', 'verificar'], description: 'Comparação com a descrição da empresa. Use verificar quando a descrição não permite concluir' },
    ...fonte,
  })),
  prazos: lista(objeto({ evento: texto, quando: texto, ...fonte })),
  condicoes: lista(objeto({ tema: { type: 'string', description: 'Ex.: local de entrega, vigência, pagamento, garantia, reajuste, multa' }, descricao: texto, ...fonte })),
  riscos: lista(objeto({ gravidade: opcoes('alta', 'media', 'baixa'), risco: texto, ...fonte })),
  nao_encontrado: { type: 'array', items: texto, description: 'Pontos importantes que os documentos enviados não informam' },
  proximos_passos: { type: 'array', items: texto, description: 'Até 5 ações concretas, na ordem em que devem ser feitas' },
});

const SISTEMA = `Você analisa editais de licitação brasileiros para uma empresa que está decidindo se vale a pena participar. Quem lê não é advogado: escreva em português claro e direto.

O custo de deixar passar uma exigência de habilitação é perder a licitação, então leia também os anexos e o termo de referência, e liste todas as exigências que podem eliminar a empresa: atestados de capacidade técnica e seus quantitativos, registro em conselho, certificações, índices contábeis, capital mínimo, amostra, prova de conceito, visita técnica, garantia de proposta. Agrupe em um só item as certidões fiscais e os documentos societários de praxe, que toda licitação pede.

Baseie cada ponto só nos documentos enviados e cite a fonte. Quando algo não estiver neles, registre em nao_encontrado em vez de supor o que é comum no mercado. Se dois documentos se contradizem, ou contradizem os dados do portal, registre como risco e diga quais são os dois valores.

Em riscos, inclua o que foge do comum ou pesa no preço e na execução, como prazo de entrega curto, multas altas, exigência que restringe a disputa, pagamento demorado ou especificação que aponta para uma marca. Não liste cláusulas padrão.

Na aderência, compare o que é pedido com a descrição da empresa. Se a descrição for insuficiente, use "indefinida" e diga o que falta saber.`;

export function montarPedido({ licitacao: l, documentos, empresa }) {
  const blocos = documentos.map((d) => ({
    type: 'document',
    title: d.nome,
    source: d.formato === 'pdf'
      ? { type: 'base64', media_type: 'application/pdf', data: d.dados.toString('base64') }
      : { type: 'text', media_type: 'text/plain', data: d.texto },
  }));
  const portal = [
    ['Objeto', l.objeto], ['Órgão', l.orgao], ['Município', l.municipio], ['Modalidade', `${l.modalidade} nº ${l.numero}`],
    ['Valor estimado', l.valor === null ? 'não informado' : `R$ ${l.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`],
    ['Fim do recebimento de propostas', l.prazo?.slice(0, 16).replace('T', ' ')],
  ].map(([k, v]) => `${k}: ${v}`).join('\n');
  return {
    model: modelo(),
    system: SISTEMA,
    messages: [{
      role: 'user',
      content: [...blocos, {
        type: 'text',
        text: `Documentos enviados: ${documentos.map((d) => `"${d.nome}"`).join(', ')}.\n\n<dados_do_portal>\n${portal}\n</dados_do_portal>\n\n<empresa>\n${empresa || 'A empresa ainda não foi descrita.'}\n</empresa>\n\nAnalise esta licitação para a empresa.`,
      }],
    }],
  };
}

// Se um filtro de segurança recusar o pedido por engano, a própria API tenta outro modelo. O Haiku não tem isso.
export const reserva = () => (modelo() === 'claude-haiku-5-5' ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });

/** Confere a chave e o acesso ao modelo, sem custo. */
export const conferir = async (cliente) => cliente.models.retrieve(modelo());
/** Pergunta mínima, paga, que mostra se há crédito. */
export async function perguntar(cliente) {
  cliente ??= await conectar();
  await cliente.messages.create({ model: modelo(), max_tokens: 16, messages: [{ role: 'user', content: 'Responda só: ok' }] });
}

/** Contagem exata e gratuita; nada é analisado ainda. */
export async function estimar(dados, cliente) {
  cliente ??= await conectar();
  const { input_tokens: entrada } = await cliente.messages.countTokens(montarPedido(dados));
  return { modelo: modelo(), entrada, custo: custo(entrada, SAIDA_TIPICA) };
}

export const PRECO_BUSCA = 0.01; // US$ por busca na web
export class ErroDeAnalise extends Error {}

export async function analisar(dados, cliente) {
  cliente ??= await conectar();
  const fluxo = cliente.beta.messages.stream({
    ...montarPedido(dados),
    max_tokens: 64_000,
    output_config: { effort: 'high', format: { type: 'json_schema', schema: ESQUEMA } },
    ...reserva(),
  });
  const r = await fluxo.finalMessage();
  if (r.stop_reason === 'refusal') throw new ErroDeAnalise('O modelo recusou analisar estes documentos.');
  if (r.stop_reason !== 'end_turn') throw new ErroDeAnalise('A análise ficou incompleta. Tente de novo.');
  const { input_tokens: entrada, output_tokens: saida } = r.usage;
  return {
    analise: JSON.parse(r.content.filter((b) => b.type === 'text').map((b) => b.text).join('')),
    modelo: r.model,
    custo: custo(entrada, saida),
  };
}

/** Traduz erros da API para algo que o usuário possa resolver. */
export function explicarErro(e) {
  if (e instanceof ErroDeAnalise) return { codigo: e.codigo ?? 'analise', mensagem: e.message };
  if (e instanceof Anthropic.CredentialsError) return { codigo: 'sem_credencial', mensagem: 'Para usar a IA, cadastre a sua chave do Claude.' };
  if (e instanceof Anthropic.AuthenticationError) return { codigo: 'sem_credencial', mensagem: 'A Anthropic recusou a chave. Ela pode ter vencido ou sido apagada.' };
  if (e instanceof Anthropic.PaymentRequiredError || (e instanceof Anthropic.BadRequestError && /credit balance/i.test(e.message))) {
    return { codigo: 'sem_saldo', mensagem: 'A conta da API está sem créditos. Adicione em platform.claude.com, na área de cobrança.' };
  }
  if (e instanceof Anthropic.BadRequestError && /usage limits/i.test(e.message)) return { codigo: 'limite_mes', mensagem: 'O limite de gasto que você definiu na Anthropic foi atingido. Aumente o limite ou espere o próximo mês.' };
  if (e instanceof Anthropic.PermissionDeniedError) return { codigo: 'sem_permissao', mensagem: 'Esta chave não tem permissão para usar a IA. Crie outra ou fale com quem administra a conta.' };
  if (e instanceof Anthropic.NotFoundError) return { codigo: 'sem_modelo', mensagem: 'Esta chave não tem acesso ao modelo escolhido. Escolha outro modelo ou crie outra chave.' };
  if (e instanceof Anthropic.ContentTooLargeError || (e instanceof Anthropic.BadRequestError && /too long|pdf pages/i.test(e.message))) return { codigo: 'grande', mensagem: 'Os documentos passam do tamanho que a API aceita.' };
  if (e instanceof Anthropic.RateLimitError) return { codigo: 'limite', mensagem: 'Limite de uso da API atingido. Espere um minuto e tente de novo.' };
  if (e instanceof Anthropic.APIConnectionError) return { codigo: 'rede', mensagem: 'Não foi possível falar com a API. Verifique a internet.' };
  if (e instanceof Anthropic.APIError) return { codigo: 'api', mensagem: `A API devolveu um erro (${e.status ?? 'sem código'}): ${e.message}` };
  return { codigo: 'interno', mensagem: e.message };
}
