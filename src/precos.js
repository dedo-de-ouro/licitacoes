// Preços unitários que o governo pagou nos últimos 12 meses, pela API aberta do Compras.gov.br.
import { readFileSync } from 'node:fs';
import { categorias, criarIndice, limpar, medidas, palavras } from './catalogo.js';
import { buscar, esperar } from './rede.js';

const API = 'https://dadosabertos.compras.gov.br';
const DIA = 86_400_000;
let indice, nomes;
function carregarCatalogo() {
  if (indice) return;
  const lista = JSON.parse(readFileSync(new URL('../dados/catalogo.json', import.meta.url), 'utf8')).map(([codigo, nome, s]) => ({ codigo, nome, servico: s === 1 }));
  nomes = new Map(lista.map((x) => [`${x.servico ? 'S' : 'M'}${x.codigo}`, x]));
  indice = criarIndice(lista);
}

// Uma consulta por vez, com intervalo, para não pesar no servidor público.
let fila = Promise.resolve();
const ler = (caminho) => {
  const vez = fila.then(async () => (await buscar(`${API}${caminho}`, { tentativas: 3, tempo: 45_000 })).json());
  fila = vez.catch(() => {}).then(() => esperar(400));
  return vez;
};

const MEDIDA = { kg: ['kg', 1], g: ['kg', 0.001], mg: ['kg', 1e-6], l: ['l', 1], ml: ['l', 0.001] };
/** "UND (UND)", "Unidades (UN)", "PACOTE" -> sigla comparável. */
export function unidade(s = '') {
  const t = limpar(s).replace(/[^a-z0-9 ]/g, ' ').trim();
  const regras = [[/^(un|und|unid|unidade|peca|pc|pca)/, 'un'], [/^(kg|quilo|kilo)/, 'kg'], [/^(l|lt|litro)s?\b/, 'l'], [/^(m2|metro quadrado)/, 'm2'], [/^(m3|metro cubico)/, 'm3'],
    [/^(m|mt|metro)s?\b/, 'm'], [/^(cx|caixa)/, 'caixa'], [/^(pct|pacote|pc)/, 'pacote'], [/^(resma)/, 'resma'], [/^(par)\b/, 'par'], [/^(h|hora)s?\b/, 'hora'], [/^(serv|sv)/, 'servico'], [/^(mes|mensal)/, 'mes'],
    [/^(frasco|fr)\b/, 'frasco'], [/^(galao|gl)\b/, 'galao'], [/^(rolo|rl)/, 'rolo'], [/^(g|grama)s?\b/, 'g'], [/^(ml|mililitro)/, 'ml']];
  return regras.find(([r]) => r.test(t))?.[1] ?? (t.split(' ')[0] || 'un');
}

/** Peso ou volume de um item vendido por embalagem: "pacote 500 g" -> { base: 'kg', quanto: 0.5 }. */
function conteudo(descricao, un) {
  if (['kg', 'l'].includes(un)) return { base: un, quanto: 1 };
  if (!['un', 'pacote', 'frasco', 'galao', 'g', 'ml'].includes(un)) return null;
  const m = medidas(descricao).map((x) => x.match(/^([\d.]+)(kg|g|l|ml)$/)).find(Boolean);
  return m ? { base: MEDIDA[m[2]][0], quanto: Number(m[1]) * MEDIDA[m[2]][1] } : null;
}

const posicao = (v, q) => { const i = (v.length - 1) * q, a = Math.floor(i); return v[a] + ((v[a + 1] ?? v[a]) - v[a]) * (i - a); };

/** Passa os preços para a unidade do item e resume. Só compara o que é comparável. */
export function resumir(compras, { descricao, unidade: u }) {
  const un = unidade(u), cont = conteudo(descricao, un);
  const grupos = new Map();
  const por = (chave, c, preco) => grupos.set(chave, [...(grupos.get(chave) ?? []), { ...c, preco }]);
  for (const c of compras) {
    if (!(c.preco > 0)) continue;
    const cu = unidade(c.unidade), cm = MEDIDA[unidade(c.medida ?? '')];
    if (cont && MEDIDA[cu]?.[0] === cont.base) por('igual', c, (c.preco / MEDIDA[cu][1]) * cont.quanto);
    else if (cont && c.capacidade > 0 && cm?.[0] === cont.base) por('igual', c, (c.preco / (c.capacidade * cm[1])) * cont.quanto);
    else if (cu === un && !(c.capacidade > 0 && cm && !cont)) por(cont ? 'mesma' : 'igual', c, c.preco);
    else por(cu, c, c.preco);
  }
  const ordem = ['igual', 'mesma'].map((k) => [k, grupos.get(k) ?? []]).find(([, g]) => g.length >= 3)
    ?? [...grupos].sort((a, b) => b[1].length - a[1].length)[0];
  if (!ordem) return null;
  const [chave, lista] = ordem, mesmaUnidade = chave === 'igual' || chave === 'mesma';
  const v = lista.map((c) => c.preco).sort((a, b) => a - b);
  return { total: v.length, mediana: posicao(v, 0.5), baixo: posicao(v, 0.25), alto: posicao(v, 0.75), mesmaUnidade, unidade: mesmaUnidade ? u : lista[0].unidade, lista };
}

const compra = (x) => ({
  preco: x.precoUnitario, quantidade: x.quantidade, data: x.dataCompra, marca: x.marca?.trim() || null, fornecedor: x.nomeFornecedor, orgao: x.nomeUasg, municipio: x.municipio, uf: x.estado,
  unidade: x.nomeUnidadeFornecimento ?? x.siglaUnidadeFornecimento ?? x.nomeUnidadeMedida ?? '', capacidade: x.capacidadeUnidadeFornecimento ?? 0, medida: x.siglaUnidadeMedida,
  descricao: (x.descricaoDetalhadaItem || x.descricaoItem || '').trim().slice(0, 400), numero: String(x.idCompraItem ?? x.idCompra ?? '').slice(0, 17),
});

const itensDaCategoria = new Map();
async function itens(codigo) {
  if (!itensDaCategoria.has(codigo)) {
    const todos = [];
    for (let p = 1, total = 1; p <= Math.min(total, 6); p++) {
      const d = await ler(`/modulo-material/4_consultarItemMaterial?codigoPdm=${codigo}&pagina=${p}&tamanhoPagina=500`);
      total = d.totalPaginas;
      todos.push(...d.resultado.map((x) => ({ codigo: x.codigoItem, descricao: x.descricaoItem })));
    }
    itensDaCategoria.set(codigo, todos);
  }
  return itensDaCategoria.get(codigo);
}

const tipoDeMedida = (m) => (m.includes('/') ? 'pneu' : m.replace(/^([a-z ]*)[\d.]+/, '$1'));

/** Escolhe, dentro da categoria, os itens com as mesmas medidas e mais palavras em comum. */
export function parecidos(lista, descricao, nomeCategoria) {
  const querMedidas = medidas(descricao).filter((m) => !/^[\d.]+v$/.test(m));
  const ignora = new Set(palavras(nomeCategoria));
  const quer = new Set(palavras(descricao).filter((p) => !ignora.has(p)));
  const notas = lista.map((x) => {
    const tem = new Set(medidas(x.descricao));
    const iguais = querMedidas.filter((m) => tem.has(m));
    // Mesma grandeza com outro valor (8 GB x 16 GB, DDR3 x DDR4) indica outro produto.
    const tipos = new Set([...tem].map(tipoDeMedida));
    const diferentes = querMedidas.filter((m) => !tem.has(m) && tipos.has(tipoDeMedida(m)) && !iguais.some((i) => tipoDeMedida(i) === tipoDeMedida(m)));
    return { ...x, iguais, pontos: iguais.length * 3 - diferentes.length * 3 + [...new Set(palavras(x.descricao))].filter((p) => quer.has(p)).length };
  }).sort((a, b) => b.pontos - a.pontos);
  const melhor = notas[0]?.pontos ?? 0;
  const escolhidos = notas.filter((x) => x.pontos >= Math.max(1, melhor * 0.75)).slice(0, 6);
  // A primeira medida costuma definir o produto (14 TB, 295/80 R22,5). Sem ela, o preço é só aproximado.
  // Peso e volume ficam de fora: o resumo já converte o preço para a embalagem do item.
  const principal = querMedidas.find((m) => !/[\d](kg|g|mg|l|ml)$/.test(m));
  const exato = escolhidos.length > 0 && (principal ? escolhidos.some((x) => x.iguais.includes(principal)) : melhor >= 1);
  return { escolhidos: exato && principal ? escolhidos.filter((x) => x.iguais.includes(principal)) : escolhidos, exato, faltou: exato ? null : principal ?? null };
}

const memoria = new Map();
export async function precosPagos({ descricao, tipo = null, unidade: u = '', categoria = null, uf = 'SC' }, agora = Date.now()) {
  const chave = JSON.stringify([descricao, tipo, u, categoria, uf]);
  const guardado = memoria.get(chave);
  if (guardado && agora - guardado.quando < DIA) return guardado.resposta;
  carregarCatalogo();
  const opcoes = categorias(indice, descricao, tipo).map(({ codigo, nome, servico, nota }) => ({ id: `${servico ? 'S' : 'M'}${codigo}`, nome, nota }));
  let escolhida = nomes.get(categoria ?? opcoes[0]?.id);
  const [inicio, fim] = [agora - 365 * DIA, agora].map((d) => new Date(d).toISOString().slice(0, 10));
  // A API ignora a data inicial quando a final não vai junto. O filtro em lerCompras garante o período mesmo assim.
  const periodo = `&dataCompraInicio=${inicio}&dataCompraFim=${fim}&pagina=1&tamanhoPagina=500`;
  const lerCompras = async (caminho) => ((await ler(`/modulo-pesquisa-preco/${caminho}${periodo}`)).resultado ?? []).map(compra).filter((c) => c.data >= inicio);
  const direto = !categoria && descricao.match(/\b(CATMAT|CATSER)\D{0,12}(\d{3,6})\b/i);
  const precosDe = (codigo, servico) => lerCompras(servico ? `3_consultarServico?codigoItemCatalogo=${codigo}` : `1_consultarMaterial?tipo=codigoItemCatalogo&codigo=${codigo}`);

  let compras = [], exato = false, faltou = null, codigo = null, itemUsado = null;
  if (direto) {
    compras = await precosDe(direto[2], /ser/i.test(direto[1]));
    exato = compras.length > 0;
    if (exato) codigo = `${direto[1].toUpperCase()} ${direto[2]}`;
  }
  // Categoria sem nenhuma compra no ano costuma ser nome antigo do catálogo: tenta a seguinte, se for quase tão boa.
  const tentar = categoria ? [escolhida] : opcoes.filter((o) => o.nota >= opcoes[0].nota * 0.6).slice(0, 3).map((o) => nomes.get(o.id));
  for (const c of tentar) {
    if (compras.length || !c) break;
    if (c.servico) compras = await precosDe(c.codigo, true);
    else {
      const p = parecidos(await itens(c.codigo), descricao, c.nome);
      ({ exato, faltou } = p);
      let comCompras = 0;
      for (const x of p.escolhidos) {
        if (comCompras === 3) break;
        const achadas = await precosDe(x.codigo, false);
        if (achadas.length) { comCompras++; compras.push(...achadas); itemUsado ??= x.descricao.trim(); }
      }
      if (!compras.length) {
        exato = false;
        compras = await lerCompras(`1_consultarMaterial?tipo=codigoPdm&codigo=${c.codigo}`);
      }
    }
    if (compras.length) escolhida = c;
  }
  const r = resumir(compras, { descricao, unidade: u });
  // Exemplos: primeiro os do mesmo estado, depois os mais recentes.
  const exemplos = r?.lista.sort((a, b) => (b.uf === uf) - (a.uf === uf) || (b.data ?? '').localeCompare(a.data ?? '')).slice(0, 8) ?? [];
  if (r) delete r.lista;
  const usada = escolhida ? { id: `${escolhida.servico ? 'S' : 'M'}${escolhida.codigo}`, nome: escolhida.nome } : null;
  // O catálogo tem nomes repetidos: cada nome aparece uma vez, e a categoria usada sempre está na lista.
  const semRepetir = [...new Map([...opcoes, ...(usada ? [usada] : [])].map(({ id, nome }) => [nome, { id, nome }])).values()];
  const resposta = { categoria: usada, codigo, itemUsado, opcoes: semRepetir, servico: Boolean(escolhida?.servico), exato, faltou, resumo: r, exemplos };
  memoria.set(chave, { quando: agora, resposta });
  return resposta;
}
