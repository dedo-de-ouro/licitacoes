// Compras já feitas por um órgão, pelo PNCP: o que foi parecido, quem ganhou e com quanto desconto.
import { normalizar, oQueEh } from '../public/nota.js';
import { esperar } from './rede.js';

const API = 'https://pncp.gov.br/api', MESES = 4, ITENS = 4, MODALIDADES = [6, 8]; // pregão eletrônico e dispensa
const VAZIAS = new Set('para com das dos que uma por aos nas nos sob pela pelo destinado destinada atender atendimento necessidades aquisicao contratacao empresa especializada servico servicos fornecimento registro preco precos futura eventual municipio municipal secretaria secretarias prefeitura conforme termo referencia edital publica publico objeto prestacao execucao materiais material demanda demandas diversos diversas unidades unidade uso visando incluindo'.split(' '));
/** Palavras que dizem o que está sendo comprado. */
export const palavras = (t) => [...new Set(normalizar(t).match(/[a-z]{4,}/g) ?? [])].filter((p) => !VAZIAS.has(p)).map((p) => p.replace(/s$/, ''));
/** Quanto cada compra lembra o objeto, de 0 a 1. Palavra que aparece em muitas compras do órgão, como o nome da cidade, quase não conta. */
export function semelhancas(objeto, textos) {
  const outras = textos.map((t) => new Set(palavras(t))), n = textos.length + 1;
  const peso = (p) => Math.log(n / (1 + outras.filter((o) => o.has(p)).length)) + 0.01;
  // O objeto vem primeiro; o que passa disso costuma ser justificativa.
  const alvo = palavras(oQueEh(objeto)).slice(0, 8).map((p) => [p, peso(p)]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const total = alvo.reduce((s, [, x]) => s + x, 0);
  return outras.map((o) => (total ? alvo.reduce((s, [p, x]) => s + (o.has(p) ? x : 0), 0) / total : 0));
}

/** Janelas de um mês: o PNCP demora demais com períodos longos. */
export function janelas(agora, n = MESES) {
  const f = (d) => d.toISOString().slice(0, 10).replaceAll('-', ''), d = new Date(agora);
  return Array.from({ length: n }, (_, i) => {
    const de = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)), ate = i ? new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i + 1, 0)) : d;
    return [f(de), f(ate)];
  });
}
const LIMITE = 'O PNCP limitou a quantidade de consultas. Espere um ou dois minutos e tente de novo.';
/** Um pedido por vez, com pausa: o PNCP recusa rajadas. Depois de uma recusa, para de pedir por um tempo. */
export function criarLeitor({ pedir = fetch, pausa = 700, agora = Date.now } = {}) {
  let fila = Promise.resolve(), parado = 0;
  const ler = async (url) => {
    if (agora() < parado) throw Object.assign(new Error(LIMITE), { limite: true });
    const r = await pedir(url, { signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'licitacoes-sc/0.1' } });
    if (r.status === 429) {
      parado = agora() + Math.min(Math.max(Number(r.headers.get('retry-after')) || 60, 10), 300) * 1000;
      throw Object.assign(new Error(LIMITE), { limite: true });
    }
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.status === 204 ? null : r.json();
  };
  return (url) => { const vez = fila.then(() => ler(url)); fila = vez.catch((e) => e).then((e) => (e?.limite ? null : esperar(pausa))); return vez; };
}
const ler = criarLeitor();
/** Resultado de cada tarefa, ou null na que falhou. */
async function tentar(itens, fazer) {
  let limite = false;
  const saida = await Promise.all(itens.map((x) => fazer(x).catch((e) => { limite ||= Boolean(e.limite); return null; })));
  return Object.assign(saida, { limite });
}
const mediana = (v) => { const o = [...v].sort((a, b) => a - b), m = o.length >> 1; return !o.length ? null : o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };

const guardadas = new Map(); // cnpj, mês e modalidade -> { quando, compras }
/** Guarda cada mês que respondeu: tentar de novo só pede os que faltaram. */
async function comprasDe(cnpj, agora) {
  const pedidos = janelas(agora).flatMap(([de, ate]) => MODALIDADES.map((m) => ({ de, ate, m })));
  const paginas = await tentar(pedidos, async ({ de, ate, m }) => {
    const chave = `${cnpj} ${de} ${m}`, g = guardadas.get(chave);
    if (g && agora - g.quando < 6 * 3_600_000) return g.compras;
    const q = new URLSearchParams({ dataInicial: de, dataFinal: ate, codigoModalidadeContratacao: m, cnpj, pagina: 1, tamanhoPagina: 50 });
    const compras = (await ler(`${API}/consulta/v1/contratacoes/publicacao?${q}`))?.data ?? [];
    guardadas.set(chave, { quando: agora, compras });
    if (guardadas.size > 600) guardadas.delete(guardadas.keys().next().value);
    return compras;
  });
  const falhas = paginas.filter((p) => p === null).length;
  if (falhas === pedidos.length) throw new Error(paginas.limite ? LIMITE : 'O PNCP não respondeu agora. Tente de novo em alguns minutos.');
  return { compras: paginas.flatMap((p) => p ?? []), falhas, limite: paginas.limite };
}

/** Vencedores e desconto de uma compra. O desconto só soma itens que têm estimado e resultado. */
export function resumirResultados(itens, resultados) {
  const quem = new Map();
  let estimado = 0, pago = 0;
  itens.forEach((i, n) => {
    for (const r of resultados[n] ?? []) {
      if (r.dataCancelamento || !(r.valorTotalHomologado > 0)) continue;
      const nome = r.nomeRazaoSocialFornecedor ?? 'Fornecedor não informado';
      quem.set(nome, (quem.get(nome) ?? 0) + r.valorTotalHomologado);
      if (!i.orcamentoSigiloso && i.valorUnitarioEstimado > 0 && r.quantidadeHomologada > 0) { estimado += i.valorUnitarioEstimado * r.quantidadeHomologada; pago += r.valorTotalHomologado; }
    }
  });
  const desconto = estimado ? 1 - pago / estimado : null;
  // Acima do estimado não pode ser aceito, e desconto quase total não existe: fora da faixa é erro de unidade ou digitação no portal.
  return { vencedores: [...quem].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor), desconto: desconto !== null && desconto > -0.02 && desconto < 0.95 ? desconto : null };
}

export async function historico(cnpj, objeto, agora = Date.now()) {
  const { compras, falhas, limite } = await comprasDe(cnpj, agora);
  const notas = semelhancas(objeto, compras.map((c) => c.objetoCompra ?? ''));
  const parecidas = compras.map((c, n) => ({ c, s: notas[n] })).filter((x) => x.s >= 0.5).sort((a, b) => b.s - a.s || (a.c.dataPublicacaoPncp < b.c.dataPublicacaoPncp ? 1 : -1));
  const comResultado = parecidas.filter(({ c }) => c.valorTotalHomologado > 0).slice(0, 5);
  const lidas = await tentar(comResultado, async ({ c }) => {
    const base = `${API}/pncp/v1/orgaos/${cnpj}/compras/${c.anoCompra}/${c.sequencialCompra}`;
    // Sem os itens, a compra aparece assim mesmo, com o valor final que veio na lista.
    const todos = await ler(`${base}/itens?pagina=1&tamanhoPagina=50`).catch(() => null);
    const itens = (todos ?? []).filter((i) => i.temResultado).slice(0, ITENS);
    const r = await tentar(itens, (i) => ler(`${base}/itens/${i.numeroItem}/resultados`));
    return { objeto: c.objetoCompra.replace(/^\[[^\]]{3,60}\]\s*-\s*/, ''), data: c.dataPublicacaoPncp?.slice(0, 10), estimado: c.valorTotalEstimado || null, final: c.valorTotalHomologado, link: `https://pncp.gov.br/app/editais/${cnpj}/${c.anoCompra}/${c.sequencialCompra}`, falhou: !todos || r.includes(null), parcial: itens.length === ITENS, disputa: c.modalidadeId === 6 || /com disputa/i.test(c.modoDisputaNome ?? ''), ...resumirResultados(itens, r) };
  });
  return { meses: MESES, total: compras.length, parecidas: parecidas.length, incompleto: falhas > 0 || lidas.some((x) => x.falhou), limite, desconto: mediana(lidas.filter((x) => x.disputa).map((x) => x.desconto).filter((d) => d !== null)), compras: lidas };
}
