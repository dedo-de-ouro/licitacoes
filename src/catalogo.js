// Liga a descrição livre de um item ao catálogo de compras do governo (CATMAT e CATSER).
const VAZIAS = new Set(('a o e de da do das dos em com sem para por no na nos nas ao aos um uma ou que se sua seu tipo modelo marca item lote kit conforme minimo minima maximo maxima aproximadamente cada '
  + 'unidade und un referencia termo descricao especificacao especificacoes aquisicao fornecimento contratacao empresa especializada registro preco precos eventual futura material materiais produto novo nova qualidade primeira alta cor medindo dimensoes').split(' '));
// Como o edital costuma chamar -> como o catálogo chama.
const SINONIMOS = [
  [/\bhds?\b|\bhard disk\b/, 'disco rigido removivel'], [/\bssd\b/, 'disco rigido removivel'], [/\bnotebooks?\b|\blaptop\b/, 'notebook'],
  [/\bpapel (sulfite )?a-?4\b|\bpapel sulfite\b|\bfolha a-?4\b/, 'papel impressao formatado'], [/\btoners?\b/, 'cartucho toner impressora'],
  [/\bpneus?\b/, 'pneu veiculo automotivo'], [/\bimpressoras?\b/, 'impressora'], [/\bpao frances\b/, 'pao'],
  [/\bar.condicionado\b/, 'ar condicionado'], [/\bcamisetas?\b/, 'camiseta'], [/\bcarne bovina\b/, 'carne bovina in natura'], [/\bdesktop\b|\bcomputador\b/, 'microcomputador'], [/\bcamis(a|eta)s? (gola )?polo\b/, 'camiseta'], [/\bsardinha\b|\batum\b/, 'peixe em conserva'],
  [/^\W*(banana|abacaxi|abacate|maca|pera|laranja|mamao|manga|melancia|melao|uva|limao|bergamota|tangerina|morango|goiaba|kiwi|maracuja|ameixa|pessego)s?\b/, 'fruta'],
  [/^\W*(alface|couve|repolho|rucula|brocolis|espinafre|salsa|salsinha|cebolinha|agriao|acelga|tempero verde)s?\b/, 'verdura in natura'],
  [/^\W*(cebola|batata|cenoura|tomate|beterraba|vagem|abobora|abobrinha|chuchu|pepino|alho|aipim|mandioca|pimentao|moranga|inhame)s?\b/, 'legume in natura'],
];

export const limpar = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const raiz = (p) => (p.length > 4 ? p.replace(/oes$/, 'ao').replace(/(?<=[rzl])es$/, '').replace(/s$/, '') : p);
export const palavras = (s) => (limpar(s).match(/[a-z]{2,}/g) ?? []).filter((p) => !VAZIAS.has(p)).map(raiz);

/** Medidas e padrões que mudam o preço: 14tb, 295/80r22.5, 500ml, a4, ddr4, cat6. */
export function medidas(s) {
  const t = limpar(s).replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2').replace(/(\d),(\d)/g, '$1.$2');
  const achadas = [...t.matchAll(/(\d+(?:\.\d+)?)\s*(tb|gb|mb|kg|g|mg|ml|l|litros?|mm|cm|m2|m3|mpa|w|v|btus?|rpm|pol|hp|cv|kva|ah|mah|folhas|fls)\b/g)]
    .map(([, n, u]) => `${Number(n)}${u.replace(/^litros?$/, 'l').replace(/^btus$/, 'btu').replace(/^fls$/, 'folhas')}`);
  const pneu = [...t.matchAll(/\b(\d{3})\s*\/\s*(\d{2})\s*z?r?\s*-?\s*(\d{2}(?:\.\d)?)/g)].map(([, a, b, c]) => `${a}/${b}r${Number(c)}`);
  const papel = [...t.matchAll(/\ba-?([345])\b/g)].map(([, n]) => `a${n}`);
  const padroes = [...t.matchAll(/\b(ddr|cat|usb|core i|wi-?fi)\s*-?\s*(\d(?:\.\d)?[a-z]?)\b/g)].map(([, f, n]) => `${f.replace('-', '')}${n}`);
  return [...new Set([...achadas, ...pneu, ...papel, ...padroes])];
}

export function criarIndice(catalogo) {
  const entradas = catalogo.map((x) => ({ ...x, p: [...new Set(palavras(x.nome))] })).filter((x) => x.p.length);
  const freq = new Map(), porPalavra = new Map();
  for (const x of entradas) for (const p of x.p) { freq.set(p, (freq.get(p) ?? 0) + 1); porPalavra.set(p, [...(porPalavra.get(p) ?? []), x]); }
  const peso = (p) => Math.log(1 + entradas.length / (freq.get(p) ?? 0.5));
  return { porPalavra, peso };
}

const SERVICO = /^\W*(prestacao|servicos?|consertos?|balanceamento|cambagem|geometria|montagem|desmontagem|manutencao|instalacao|locacao|aluguel|lavagem|recapagem|vulcanizacao|reforma|substituicao|limpeza|confeccao|transporte|consultoria|treinamento|elaboracao)\b/;
export const ehServico = (descricao, tipo) => tipo === 'S' || SERVICO.test(limpar(descricao));

/** Categorias do catálogo que mais combinam com a descrição, da melhor para a pior. */
export function categorias({ porPalavra, peso }, descricao, tipo = null, quantas = 6) {
  const texto = limpar(descricao), servico = ehServico(descricao, tipo);
  const extra = SINONIMOS.filter(([r]) => r.test(texto.slice(0, 28))).map(([, n]) => n).join(' ');
  const ordem = [...palavras(extra), ...palavras(descricao)].slice(0, 30);
  const posicao = new Map();
  ordem.forEach((p, i) => { if (!posicao.has(p)) posicao.set(p, i); });
  const vistos = new Map();
  for (const p of posicao.keys()) for (const x of porPalavra.get(p) ?? []) {
    if (vistos.has(x)) continue;
    let ganho = 0, perda = 0;
    x.p.forEach((q, i) => {
      const onde = posicao.get(q);
      // O nome do produto vem primeiro, na descrição e no catálogo; o resto são detalhes.
      const w = peso(q) * (i === 0 ? 1.6 : 1);
      if (onde === undefined) perda += w; else ganho += w / (1 + onde * 0.22);
    });
    // O portal marca cada item como material ou serviço, mas às vezes errado: pesa, sem excluir.
    vistos.set(x, (ganho - perda * 0.35) * ((tipo || servico) && x.servico !== servico ? 0.4 : 1));
  }
  return [...vistos].sort((a, b) => b[1] - a[1]).slice(0, quantas).filter(([, n]) => n > 0).map(([x, n]) => ({ codigo: x.codigo, nome: x.nome, servico: x.servico, nota: Math.round(n * 10) / 10 }));
}
