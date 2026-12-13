// Preço de venda em lojas, com a busca na web do Claude. Usa a API paga.
import Anthropic from '@anthropic-ai/sdk';
import { ESTADOS } from '../public/estados.js';
import { ErroDeAnalise, PRECO_BUSCA, custo, modelo } from './ia.js';

const campos = {
  loja: { type: 'string' },
  produto: { type: 'string', description: 'Nome do produto como aparece na loja' },
  preco: { type: 'number', description: 'Preço à vista em reais, por unidade de venda' },
  venda: { type: 'string', description: 'O que vem por esse preço. Ex.: 1 unidade, pacote com 100, fardo de 10 kg' },
  url: { type: 'string', description: 'Endereço exato da página, como veio no resultado da busca' },
  diferenca: { type: 'string', description: 'O que muda em relação ao item pedido. Vazio se for equivalente' },
};
const ferramentas = (uf) => [
  { type: 'web_search_20260318', name: 'web_search', max_uses: 4, allowed_callers: ['direct'], user_location: { type: 'approximate', country: 'BR', region: ESTADOS[uf].nome, timezone: 'America/Sao_Paulo' } },
  {
    name: 'registrar_ofertas', strict: true, description: 'Entrega o resultado da pesquisa. Chame uma única vez, no fim.',
    input_schema: {
      type: 'object', additionalProperties: false, required: ['ofertas', 'observacao'],
      properties: {
        ofertas: { type: 'array', items: { type: 'object', additionalProperties: false, required: Object.keys(campos), properties: campos } },
        observacao: { type: 'string', description: 'Uma frase útil para quem vai montar a proposta, ou vazio' },
      },
    },
  },
];
const SISTEMA = `Você pesquisa preços de venda no Brasil para uma empresa montar proposta em licitação. Busque lojas e distribuidores brasileiros que vendam o item descrito, registre de 3 a 6 ofertas com registrar_ofertas e pare.

Registre só preços que aparecem nos resultados da busca, com o endereço da página de onde vieram. Prefira fornecedores de atacado ou para empresas quando houver. Se o item pedido não aparecer, registre o equivalente mais próximo e diga o que muda. Sem preço confiável, registre a lista vazia e explique em observacao.`;

const guardados = new Map();
export async function precosEmLojas({ descricao, unidade, uf = 'SC' }, cliente = new Anthropic()) {
  const chave = `${descricao}|${unidade}|${uf}`;
  if (guardados.has(chave)) return guardados.get(chave);
  const mensagens = [{ role: 'user', content: `<item>\n${descricao}\n</item>\nUnidade do edital: ${unidade || 'não informada'}` }];
  const vistos = new Set();
  let entrada = 0, saida = 0, buscas = 0;
  for (let volta = 0; volta < 5; volta++) {
    const r = await cliente.beta.messages.stream({
      model: modelo(), max_tokens: 16_000, system: SISTEMA, messages: mensagens, tools: ferramentas(uf),
      output_config: { effort: 'low' }, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    }).finalMessage();
    entrada += r.usage.input_tokens; saida += r.usage.output_tokens; buscas += r.usage.server_tool_use?.web_search_requests ?? 0;
    for (const b of r.content) if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const x of b.content) vistos.add(x.url);
    if (r.stop_reason === 'refusal') throw new ErroDeAnalise('O modelo recusou pesquisar este item.');
    if (r.stop_reason === 'pause_turn') { mensagens.push({ role: 'assistant', content: r.content }); continue; }
    const uso = r.stop_reason === 'tool_use' && r.content.find((b) => b.type === 'tool_use' && b.name === 'registrar_ofertas');
    if (!uso) break;
    const resposta = {
      // Só passa oferta cujo endereço veio mesmo da busca: protege contra link ou preço inventado.
      ofertas: uso.input.ofertas.filter((o) => vistos.has(o.url) && /^https?:\/\//i.test(o.url) && o.preco > 0).sort((a, b) => a.preco - b.preco),
      observacao: uso.input.observacao, modelo: r.model, custo: custo(entrada, saida) + buscas * PRECO_BUSCA, quando: new Date().toISOString(),
    };
    guardados.set(chave, resposta);
    return resposta;
  }
  throw new ErroDeAnalise('A pesquisa terminou sem resultado. Tente de novo ou use os links das lojas.');
}
