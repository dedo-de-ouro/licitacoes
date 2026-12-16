// Peças do detalhe usadas na busca e em "Minhas licitações".
import { botao, el } from './dom.js';

/** abas: [id, nome, montar]. `aoTrocar` recebe o id, para a tela lembrar onde a pessoa estava. */
export function barraDeAbas(abas, inicial, corpo, aoTrocar) {
  let atual = Math.max(0, abas.findIndex(([id]) => id === inicial));
  const trocar = (n, focar) => {
    atual = n;
    aoTrocar(abas[n][0]);
    [...barra.children].forEach((b, i) => { b.ariaSelected = String(i === n); b.tabIndex = i === n ? 0 : -1; });
    corpo.replaceChildren(abas[n][2]());
    if (focar) barra.children[n].focus();
  };
  const barra = el('div', { className: 'abas', role: 'tablist' }, abas.map(([, nome], n) => el('button', { type: 'button', role: 'tab', textContent: nome, onclick: () => trocar(n) })));
  barra.onkeydown = (ev) => {
    const passo = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (passo) trocar((atual + passo + abas.length) % abas.length, true);
  };
  trocar(atual);
  return barra;
}

const detalhes = new Map();
/** Busca itens e documentos no PNCP uma vez e monta a parte da tela que depende deles. */
export function comDetalhe(l, montar) {
  const caixa = el('div', {}, el('p', { className: 'suave carregando', textContent: 'Carregando…' }));
  const chave = `${l.pncp.cnpj}/${l.pncp.ano}/${l.pncp.seq}`;
  if (!detalhes.has(chave)) detalhes.set(chave, fetch(`/api/detalhe/${chave}`).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.erro); return d; }));
  detalhes.get(chave).then((d) => caixa.replaceChildren(montar(d)), () => {
    detalhes.delete(chave);
    caixa.replaceChildren(el('p', { className: 'aviso', textContent: 'O PNCP não respondeu agora.' }), botao('Tentar de novo', () => caixa.replaceWith(comDetalhe(l, montar))));
  });
  return caixa;
}
