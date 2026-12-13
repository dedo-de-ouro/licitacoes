// Conta de lucro. Roda no navegador e nos testes.
const centavos = (v) => Math.round(v * 100) / 100;

/**
 * itens: [{ quantidade, unitario, custo, lance }], com custo e lance por unidade.
 * O frete é da licitação inteira e se divide entre os itens na proporção do custo.
 * Só entram no total os itens com custo e preço.
 */
export function calcular(itens, { imposto = 0, frete = 0, desconto = 0 } = {}) {
  const i = Math.min(90, imposto ?? 0) / 100, gastos = frete ?? 0;
  const linhas = itens.map((x) => {
    const q = x.quantidade || 1;
    const preco = x.lance ?? (x.unitario ? centavos(x.unitario * (1 - Math.min(100, desconto ?? 0) / 100)) : null);
    return { q, preco, custo: x.custo ?? null, conta: x.custo != null && preco !== null, acima: Boolean(x.unitario && preco > x.unitario + 0.005) };
  });
  const contam = linhas.filter((l) => l.conta);
  const custoTotal = contam.reduce((s, l) => s + l.custo * l.q, 0);
  for (const l of contam) {
    const custo = l.custo * l.q, parte = gastos * (custoTotal ? custo / custoTotal : 1 / contam.length);
    l.receita = l.preco * l.q;
    l.lucro = l.receita * (1 - i) - custo - parte;
    l.margem = l.receita ? l.lucro / l.receita : null;
    l.minimo = Math.ceil(((custo + parte) / (l.q * (1 - i))) * 100 - 1e-6) / 100;
  }
  const receita = contam.reduce((s, l) => s + l.receita, 0), lucro = contam.reduce((s, l) => s + l.lucro, 0);
  return { linhas, total: { itens: contam.length, receita, custo: custoTotal, imposto: receita * i, frete: contam.length ? gastos : 0, lucro, margem: receita ? lucro / receita : null } };
}
