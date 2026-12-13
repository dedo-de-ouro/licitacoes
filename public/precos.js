// Aba "Itens e preços": calcula o lucro e compara o valor do edital com compras do governo e com lojas.
import { botao, el, icone, lerValor, linkFora, plural, quantidade, reais, recado } from './dom.js';
import { calcular } from './lucro.js';

const guardados = new Map(); // licitação -> estado dos itens, para não perder a consulta ao trocar de aba
const post = async (rota, corpo) => {
  const r = await fetch(rota, { method: 'POST', headers: { 'x-app': 'licitacoes-sc', 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const d = await r.json();
  if (!r.ok) throw Object.assign(new Error(d.erro), { codigo: d.codigo });
  return d;
};
// Custos digitados ficam no navegador, por licitação. O imposto é da empresa e vale para todas.
const CHAVE_LUCRO = 'licitacoes-sc:lucro';
const lerLucro = () => { try { return { imposto: null, licitacoes: {}, ...JSON.parse(localStorage.getItem(CHAVE_LUCRO)) }; } catch { return { imposto: null, licitacoes: {} }; } };
const porcento = (v) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const dinheiro = (v) => (v === null ? '' : reais(v));
const semHtml = (s) => new DOMParser().parseFromString(s, 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
const curto = (s) => {
  const t = s.split(/[.;:](?=\s|$)/)[0].replace(/["“”]/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > 70 ? t.slice(0, 70).replace(/\s\S*$/, '') : t;
};
const cortar = (s, n) => (s.length > n ? `${s.slice(0, n).replace(/[\s,;:(]+\S*$/, '')}…` : s);
const dia = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');
const dolar = (v) => `US$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Só compara quando o produto é o mesmo, a unidade é a mesma e os preços não variam demais. */
export function comparar(i, p) {
  const r = p?.resumo;
  if (!r) return null;
  const espalhado = r.alto > r.baixo * 4;
  const vale = p.exato && !p.servico && r.mesmaUnidade && !espalhado && r.total >= 3;
  return { vale, espalhado, diferenca: vale && i.unitario ? (i.unitario - r.mediana) / r.mediana : null };
}

/** `ufs` diz de que estado é a licitação e de que estado é a empresa. */
export function painelItens(id, itens, { registro = false, uf = 'SC', ufEmpresa = 'SC' } = {}) {
  if (!itens.length) return el('p', { className: 'suave', textContent: 'O órgão não publicou a lista de itens. Veja os documentos na aba Resumo.' });
  if (!guardados.has(id)) guardados.set(id, { itens: itens.map((i) => ({ ...i, descricao: semHtml(i.descricao), estado: 'nenhum', aberto: false })), rodando: false });
  const e = guardados.get(id);
  const topo = el('div', { className: 'resumo-precos', role: 'status' }), lista = el('ol', { className: 'itens' });
  const guardado = lerLucro(), lucro = { desconto: null, frete: null, itens: {}, ...guardado.licitacoes[id], imposto: guardado.imposto };
  // Cada item tem três partes. A do meio, com os campos, nunca é refeita: quem está digitando não perde o lugar.
  const nos = e.itens.map((i, n) => ({ li: el('li'), topo: el('div'), conta: camposDoItem(i, n), detalhe: el('div') }));
  for (const n of nos) n.li.append(n.topo, n.conta.no, n.detalhe);
  lista.append(...nos.map((n) => n.li));
  const ganho = painelLucro();
  e.redesenhar = (n) => { if (n !== undefined) desenharItem(n); desenharTopo(); };

  async function consultar(n, categoria) {
    const i = e.itens[n];
    Object.assign(i, { estado: 'buscando' });
    e.redesenhar(n);
    try { Object.assign(i, { precos: await post(`/api/precos?uf=${uf}`, { descricao: i.descricao, unidade: i.unidade, tipo: i.tipo, categoria }), estado: 'pronto' }); } catch { i.estado = 'erro'; }
    e.redesenhar(n);
  }

  async function consultarTodos() {
    e.rodando = true;
    for (let n = 0; n < e.itens.length && e.rodando; n++) if (!['pronto', 'buscando'].includes(e.itens[n].estado)) await consultar(n);
    const terminou = e.rodando;
    e.rodando = false;
    e.redesenhar();
    if (terminou) recado(`Consulta concluída. ${plural(e.itens.filter((i) => comparar(i, i.precos)?.diferenca != null).length, 'item comparável', 'itens comparáveis')} com o edital.`);
  }

  function desenharTopo() {
    const feitos = e.itens.filter((i) => i.estado === 'pronto' || i.estado === 'erro').length;
    const bons = e.itens.map((i) => ({ i, c: comparar(i, i.precos) })).filter(({ c }) => c?.diferenca != null);
    const partes = [];
    if (e.rodando) {
      partes.push(el('p', { textContent: `Consultando ${feitos + 1 > e.itens.length ? feitos : feitos + 1} de ${e.itens.length}` }), el('progress', { max: e.itens.length, value: feitos, ariaLabel: 'Itens consultados' }), botao('Parar', () => { e.rodando = false; e.redesenhar(); }));
    } else if (feitos < e.itens.length) {
      partes.push(el('p', { textContent: feitos ? `Preços de ${feitos} de ${plural(e.itens.length, 'item', 'itens')}.` : 'Veja quanto o governo pagou por itens iguais nos últimos 12 meses e compare com o valor do edital.' }),
        botao(feitos ? 'Consultar os que faltam' : e.itens.length === 1 ? 'Consultar preço' : `Consultar preços dos ${e.itens.length} itens`, consultarTodos, 'principal'));
    }
    if (bons.length && !e.rodando) {
      const edital = bons.reduce((s, { i }) => s + i.unitario * (i.quantidade || 1), 0), pago = bons.reduce((s, { i }) => s + i.precos.resumo.mediana * (i.quantidade || 1), 0);
      const d = Math.round(((edital - pago) / pago) * 100);
      partes.unshift(el('h3', { textContent: bons.length === e.itens.length ? 'Total dos itens' : `Total de ${bons.length} dos ${e.itens.length} itens, os que deu para comparar` }), el('dl', { className: 'fatos' },
        el('div', {}, el('dt', { textContent: 'Valor no edital' }), el('dd', { textContent: reais(edital, 0) })),
        el('div', {}, el('dt', { textContent: 'Preço já pago pelo governo' }), el('dd', { textContent: reais(pago, 0) })),
        el('div', {}, el('dt', { textContent: 'Edital em relação ao pago' }), el('dd', { className: d >= 0 ? 'bom' : 'atencao', textContent: d === 0 ? 'Igual' : `${Math.abs(d)}% ${d > 0 ? 'acima' : 'abaixo'}` }))));
    }
    const exclusivos = e.itens.filter((i) => /exclusiva/i.test(i.beneficio ?? '')).length;
    if (exclusivos) partes.push(el('p', { className: 'suave', textContent: exclusivos === e.itens.length ? 'Disputa só para ME e EPP.' : `${exclusivos} de ${e.itens.length} itens são só para ME e EPP.` }));
    topo.hidden = !partes.length;
    topo.replaceChildren(...partes);
  }

  function resultado(i) {
    if (i.estado === 'buscando') return el('p', { className: 'suave carregando', textContent: 'Consultando…' });
    if (i.estado === 'erro') return el('p', { className: 'atencao', textContent: 'Não deu para consultar agora.' });
    if (i.estado !== 'pronto') return null;
    const r = i.precos.resumo, c = comparar(i, i.precos);
    if (!r) return el('p', { className: 'suave', textContent: 'Nenhuma compra parecida no último ano.' });
    if (i.precos.faltou) return el('p', { className: 'suave', textContent: `Sem compras com ${i.precos.faltou.toUpperCase()} no último ano. Abra para ver parecidos.` });
    const d = c.diferenca === null ? null : Math.round(c.diferenca * 100);
    // Sem certeza de que é o mesmo produto, diz com o que comparou, para a pessoa ver se faz sentido.
    const nome = (i.precos.categoria?.nome ?? 'item parecido').toLowerCase();
    if (!c.vale && c.espalhado) return el('p', { className: 'suave', textContent: `Preços de "${nome}" variam muito: de ${reais(r.baixo)} a ${reais(r.alto)}.` });
    return el('p', {}, el('strong', { textContent: `${c.vale ? '' : 'cerca de '}${reais(r.mediana)}` }),
      el('span', { className: 'suave', textContent: `${c.vale ? ' pago pelo governo' : ` em "${nome}"`}${r.mesmaUnidade ? '' : `, por ${r.unidade.toLowerCase() || 'outra unidade'}`}` }),
      d !== null && el('span', { className: `selo ${d >= 0 ? 'bom' : 'atencao'}`, textContent: d === 0 ? 'Igual ao edital' : `Edital ${Math.abs(d)}% ${d > 0 ? 'acima' : 'abaixo'}` }),
      d === null && !c.vale && el('span', { className: 'selo neutro', textContent: 'Aproximado' }));
  }

  /* ---------- lucro ---------- */

  function campo(rotulo, valor, formato, aoMudar) {
    const entrada = el('input', { inputMode: 'decimal', autocomplete: 'off', value: valor === null ? '' : formato(valor) });
    entrada.oninput = () => { aoMudar(lerValor(entrada.value)); salvarLucro(); desenharLucro(); };
    entrada.onchange = () => { const v = lerValor(entrada.value); entrada.value = v === null ? '' : formato(v); };
    return { entrada, no: el('label', {}, rotulo, entrada) };
  }

  function camposDoItem(i, n) {
    const dados = () => (lucro.itens[i.numero] ??= { custo: null, lance: null });
    const atual = { custo: null, lance: null, ...lucro.itens[i.numero] };
    const custo = campo('Quanto você paga', atual.custo, dinheiro, (v) => { dados().custo = v; });
    const lance = campo('Seu preço no lance', atual.lance, dinheiro, (v) => { dados().lance = v; });
    custo.entrada.placeholder = 'R$ por unidade';
    const saida = el('output');
    return { no: el('div', { className: 'conta' }, custo.no, lance.no, saida), lance: lance.entrada, saida,
      usarCusto: (v) => { dados().custo = v; custo.entrada.value = dinheiro(v); salvarLucro(); desenharLucro(); } };
  }

  function salvarLucro() {
    const tudo = lerLucro(), usados = Object.fromEntries(Object.entries(lucro.itens).filter(([, x]) => x.custo !== null || x.lance !== null));
    tudo.imposto = lucro.imposto;
    if (Object.keys(usados).length || lucro.frete !== null || lucro.desconto !== null) tudo.licitacoes[id] = { desconto: lucro.desconto, frete: lucro.frete, itens: usados };
    else delete tudo.licitacoes[id];
    localStorage.setItem(CHAVE_LUCRO, JSON.stringify(tudo));
  }

  function painelLucro() {
    const campos = [
      campo('Imposto sobre a venda', lucro.imposto, porcento, (v) => { lucro.imposto = v; }),
      campo('Frete e outros gastos', lucro.frete, dinheiro, (v) => { lucro.frete = v; }),
      campo('Desconto no lance', lucro.desconto, porcento, (v) => { lucro.desconto = v; }),
    ];
    ['%', 'R$ no total', '%'].forEach((t, n) => { campos[n].entrada.placeholder = t; });
    const resumo = el('div', { className: 'ganho-resumo' });
    return { resumo, no: el('section', { className: 'ganho' }, el('h3', { textContent: 'Quanto dá para lucrar' }), resumo, el('div', { className: 'ganho-campos' }, campos.map((c) => c.no)),
      el('p', { className: 'suave', textContent: 'Na disputa o preço costuma cair. Teste um desconto para ver até onde vale a pena.' }),
      registro && el('p', { className: 'suave', textContent: 'É registro de preços: o órgão pode comprar menos que a quantidade do edital, e o lucro cai junto.' })) };
  }

  const sinal = (v) => (v < 0 ? 'ruim' : 'bom');
  function desenharLucro() {
    const { linhas, total } = calcular(e.itens.map((i) => ({ quantidade: i.quantidade, unitario: i.unitario, ...lucro.itens[i.numero] })), lucro);
    linhas.forEach((l, n) => {
      const { lance, saida } = nos[n].conta;
      lance.placeholder = e.itens[n].unitario ? reais(calcular([{ unitario: e.itens[n].unitario }], lucro).linhas[0].preco) : 'R$ por unidade';
      const partes = [];
      if (l.conta) partes.push(el('p', {}, el('strong', { className: sinal(l.lucro), textContent: `${l.lucro < 0 ? 'Prejuízo' : 'Lucro'} de ${reais(Math.abs(l.lucro))}` }), l.lucro > 0 ? `, ${porcento(l.margem * 100)} da venda` : ''),
        el('p', { className: 'suave', textContent: `Para não ter prejuízo, cobre pelo menos ${reais(l.minimo)} por unidade.` }));
      else if (l.custo !== null) partes.push(el('p', { className: 'aviso', textContent: 'O edital não informa o valor. Preencha seu preço no lance.' }));
      if (l.acima) partes.push(el('p', { className: 'aviso', textContent: 'Seu preço está acima do valor do edital, e a proposta pode ser recusada.' }));
      saida.replaceChildren(...partes);
    });
    if (!total.itens) { ganho.resumo.replaceChildren(el('p', { textContent: 'Preencha quanto você paga em cada item da lista abaixo.' })); return; }
    const dado = (nome, valor, classe = '') => el('div', {}, el('dt', { textContent: nome }), el('dd', { className: classe, textContent: valor }));
    ganho.resumo.replaceChildren(
      el('p', { className: `ganho-total ${sinal(total.lucro)}`, textContent: `${total.lucro < 0 ? 'Prejuízo' : 'Lucro'} de ${reais(Math.abs(total.lucro))}` }),
      el('p', { className: 'suave', textContent: [total.lucro > 0 && `${porcento(total.margem * 100)} da venda`, total.itens < e.itens.length ? `contando ${total.itens} de ${e.itens.length} itens` : null, lucro.imposto === null && 'ainda sem imposto'].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase()) }),
      el('dl', { className: 'fatos' }, dado('Você recebe', reais(total.receita)), dado('Você paga', reais(total.custo)), total.imposto > 0 && dado('Imposto', reais(total.imposto)), total.frete > 0 && dado('Frete e gastos', reais(total.frete))));
  }

  function desenharItem(n) {
    const i = e.itens[n], no = nos[n], foco = no.topo.contains(document.activeElement) || no.detalhe.contains(document.activeElement);
    const abrir = el('button', { type: 'button', className: 'item-topo', onclick: () => { i.aberto = !i.aberto; desenharItem(n); if (i.aberto && i.estado === 'nenhum') consultar(n); } },
      el('span', { className: 'item-nome', textContent: i.descricao }), icone('abrir'));
    abrir.ariaExpanded = String(i.aberto);
    no.li.className = i.aberto ? 'aberto' : '';
    no.topo.replaceChildren(abrir,
      el('p', { className: 'suave', textContent: `${quantidade(i.quantidade, i.unidade)}, ${i.unitario ? `${reais(i.unitario)} no edital` : 'valor sigiloso ou não informado'}` }),
      resultado(i) ?? '');
    no.detalhe.replaceChildren(i.aberto ? detalhes(i, n) : '');
    if (foco) abrir.focus();
  }

  function detalhes(i, n) {
    const caixa = el('div', { className: 'item-detalhes' }), p = i.precos, r = p?.resumo;
    if (i.estado === 'erro') caixa.append(botao('Tentar de novo', () => consultar(n)));
    if (p) {
      const c = comparar(i, p);
      if (r) caixa.append(el('p', { textContent: `Metade das ${plural(r.total, 'compra', 'compras')} ficou entre ${reais(r.baixo)} e ${reais(r.alto)}.` }));
      const porque = p.codigo || !r ? null
        : p.faltou ? `Não achei compras com ${p.faltou.toUpperCase()}. Estes são os mais parecidos, então não servem de referência direta.`
        : p.servico ? 'Serviços mudam muito de um edital para outro. Use como ordem de grandeza.'
        : !p.exato ? 'A descrição do edital é curta demais para achar o produto exato.'
        : !r.mesmaUnidade ? 'As compras encontradas usam outra unidade de medida. Converta antes de comparar.'
        : c.espalhado ? 'Os preços variam demais, sinal de produtos diferentes na mesma categoria.' : null;
      if (porque) caixa.append(el('p', { className: 'aviso', textContent: porque }));
      if (p.opcoes.length) {
        const s = el('select', { onchange: (ev) => consultar(n, ev.target.value) }, ...p.opcoes.map((o) => el('option', { value: o.id, textContent: o.nome.toLowerCase().replace(/^./, (x) => x.toUpperCase()) })));
        s.value = p.categoria?.id ?? '';
        caixa.append(el('label', { className: 'categoria' }, 'Comparado com', s));
      }
      if (p.itemUsado) caixa.append(el('p', { className: 'suave', textContent: `Item do catálogo do governo: ${cortar(p.itemUsado.toLowerCase().replace(/ ,/g, ','), 140)}` }));
      if (p.exemplos.length) {
        caixa.append(el('h3', { textContent: 'Compras recentes' }), el('ul', { className: 'compras' }, ...p.exemplos.slice(0, 5).map((x) => el('li', {},
          el('strong', { textContent: reais(x.preco) }),
          el('div', {}, el('p', { textContent: [x.marca && x.marca.length < 60 ? x.marca : null, quantidade(x.quantidade, x.unidade)].filter(Boolean).join(', ') }),
            el('p', { className: 'suave', textContent: [x.municipio ? `${x.municipio}/${x.uf}` : x.orgao, dia(x.data), x.fornecedor].filter(Boolean).join(', ') }))))));
      }
    }
    if (i.estado !== 'buscando') caixa.append(lojas(i, n));
    return caixa;
  }

  function lojas(i, n) {
    const q = encodeURIComponent(curto(i.descricao)), l = i.lojas;
    const caixa = el('div', { className: 'lojas' }, el('h3', { textContent: 'Preço em lojas' }));
    if (l?.ofertas) {
      caixa.append(l.ofertas.length ? el('ul', { className: 'compras' }, ...l.ofertas.map((o) => el('li', {}, el('strong', { textContent: reais(o.preco) }),
        el('div', {}, el('p', {}, linkFora(o.loja, o.url), ` ${o.produto}`), el('p', { className: 'suave', textContent: [o.venda, o.diferenca].filter(Boolean).join(', ') }), botao('Usar como custo', () => { nos[n].conta.usarCusto(o.preco); recado(`Custo do item: ${reais(o.preco)}. Confira se a unidade é a mesma do edital.`); }, 'texto'))))) : el('p', { textContent: 'Nenhuma oferta confiável encontrada.' }),
      el('p', { className: 'suave', textContent: `${l.observacao ? `${l.observacao} ` : ''}Pesquisa de ${new Date(l.quando).toLocaleDateString('pt-BR')}, ${dolar(l.custo)}. Confirme preço e frete na loja.` }));
    } else if (l?.buscando) caixa.append(el('p', { className: 'suave carregando', textContent: 'A IA está pesquisando lojas. Leva cerca de um minuto…' }));
    else {
      if (l?.erro) caixa.append(el('p', { className: 'aviso', textContent: l.erro }));
      caixa.append(el('div', { className: 'botoes' }, linkFora('Google Shopping', `https://www.google.com/search?udm=28&q=${q}`), linkFora('Mercado Livre', `https://lista.mercadolivre.com.br/${q}`), linkFora('Buscapé', `https://www.buscape.com.br/search?q=${q}`)),
        el('div', { className: 'botoes' }, botao('Pesquisar lojas com IA', async () => {
          i.lojas = { buscando: true }; desenharItem(n);
          try { i.lojas = await post(`/api/lojas?uf=${ufEmpresa}`, { descricao: i.descricao, unidade: i.unidade }); } catch (erro) { i.lojas = { erro: erro.codigo === 'sem_credencial' ? 'A pesquisa com IA precisa da chave da API. O passo a passo está na aba Edital com IA.' : erro.message }; }
          e.redesenhar(n);
        }), el('span', { className: 'suave', textContent: 'Cobrado na sua conta da API. Estimativa: até US$ 0,60 por item.' })));
    }
    return caixa;
  }

  nos.forEach((_, n) => desenharItem(n));
  desenharTopo();
  desenharLucro();
  return el('div', { className: 'painel-itens' }, ganho.no, topo, lista, e.itens.length === 50 && el('p', { className: 'suave', textContent: 'Mostrando os primeiros 50 itens. A lista completa está no edital.' }));
}
