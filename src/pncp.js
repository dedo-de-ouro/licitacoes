import { buscar } from './rede.js';

const API = 'https://pncp.gov.br/api';
const DIA = 86_400_000;

const linkSeguro = (u) => (/^https?:\/\//i.test(u ?? '') ? u : null);

/** Converte o registro do PNCP; devolve null se não for uma disputa aberta. */
export function converter(c) {
  if (c.situacaoCompraId !== 1) return null; // revogada, anulada, suspensa
  if (c.modalidadeId === 9 || c.tipoInstrumentoConvocatorioCodigo === 3) return null; // contratação direta já decidida
  if (!c.dataEncerramentoProposta) return null;
  if (/presente termo de\s+inexigibilidade/i.test(c.objetoCompra ?? '')) return null;
  const { cnpj } = c.orgaoEntidade;
  return {
    id: `pncp:${c.numeroControlePNCP}`,
    fontes: ['PNCP'],
    objeto: c.objetoCompra?.replace(/^\[[^\]]{3,60}\]\s*-\s*/, '').trim() || '(sem descrição)',
    complemento: c.informacaoComplementar?.trim() || '',
    modalidade: c.modalidadeNome,
    modo: c.modoDisputaNome ?? '',
    registro: c.srp === true,
    numero: c.numeroCompra ?? '',
    processo: c.processo ?? '',
    ano: c.anoCompra,
    orgao: c.orgaoEntidade.razaoSocial,
    unidade: c.unidadeOrgao?.nomeUnidade ?? '',
    municipio: c.unidadeOrgao?.municipioNome ?? null,
    ibge: c.unidadeOrgao?.codigoIbge ?? null,
    valor: c.valorTotalEstimado > 0 ? c.valorTotalEstimado : null,
    publicado: c.dataPublicacaoPncp,
    prazo: `${c.dataEncerramentoProposta}-03:00`,
    links: {
      PNCP: `https://pncp.gov.br/app/editais/${cnpj}/${c.anoCompra}/${c.sequencialCompra}`,
      ...(linkSeguro(c.linkSistemaOrigem) && { 'Portal da disputa': c.linkSistemaOrigem }),
    },
    pncp: { cnpj, ano: c.anoCompra, seq: c.sequencialCompra },
  };
}

export async function coletarPncp({ uf = 'SC', dias = 365, aviso = () => {} } = {}) {
  const dataFinal = new Date(Date.now() + dias * DIA).toISOString().slice(0, 10).replaceAll('-', '');
  const vistos = new Map();
  let descartadas = 0;
  for (let pagina = 1, total = 1; pagina <= total; pagina++) {
    const q = new URLSearchParams({ dataFinal, uf, pagina, tamanhoPagina: 50 });
    const r = await buscar(`${API}/consulta/v1/contratacoes/proposta?${q}`, { tempo: 40_000 });
    if (r.status === 204) break;
    const corpo = await r.json();
    total = corpo.totalPaginas;
    for (const c of corpo.data) {
      const l = converter(c);
      if (l) vistos.set(l.id, l);
      else descartadas++;
    }
    aviso(`PNCP: página ${pagina} de ${total}`);
  }
  return { itens: [...vistos.values()], descartadas };
}

export async function detalhar({ cnpj, ano, seq }) {
  const base = `${API}/pncp/v1/orgaos/${cnpj}/compras/${ano}/${seq}`;
  const ler = async (u) => {
    const r = await buscar(u, { tentativas: 2, tempo: 30_000 });
    return r.status === 204 ? [] : r.json();
  };
  const [itens, arquivos] = await Promise.all([ler(`${base}/itens?pagina=1&tamanhoPagina=50`), ler(`${base}/arquivos`)]);
  return {
    itens: itens.map((i) => ({
      numero: i.numeroItem, descricao: i.descricao, quantidade: i.quantidade, unidade: i.unidadeMedida,
      unitario: i.orcamentoSigiloso ? null : i.valorUnitarioEstimado, beneficio: i.tipoBeneficioNome, tipo: i.materialOuServico,
    })),
    arquivos: arquivos.filter((a) => a.statusAtivo && linkSeguro(a.url)).map((a) => ({ titulo: a.titulo, tipo: a.tipoDocumentoNome, url: a.url })),
  };
}

/** Dados do processo que a busca não traz. Os nomes são os campos da ficha. */
export async function completar({ cnpj, ano, seq }) {
  const ler = async (u) => (await buscar(u, { tentativas: 1, tempo: 7_000 })).json();
  const [c, itens] = await Promise.all([
    ler(`${API}/consulta/v1/orgaos/${cnpj}/compras/${ano}/${seq}`),
    ler(`${API}/pncp/v1/orgaos/${cnpj}/compras/${ano}/${seq}/itens?pagina=1&tamanhoPagina=50`).catch(() => []),
  ]);
  const criterios = [...new Set(itens.map((i) => i.criterioJulgamentoNome).filter(Boolean))];
  const exclusivos = itens.filter((i) => /exclusiva/i.test(i.tipoBeneficioNome ?? '')).length;
  return {
    ...(c.processo && { processo: c.processo }), modo: c.modoDisputaNome, criterio: criterios.length === 1 ? criterios[0] : null, registro: c.srp ? 'Sim' : 'Não',
    reserva: !itens.length ? null : exclusivos === itens.length ? 'Sim, exclusiva' : exclusivos ? 'Parte dos itens' : null,
    legal: c.amparoLegal?.nome, portal: c.usuarioNome,
  };
}
