export const $ = (id) => document.getElementById(id);

/** Cria um elemento. Texto entra sempre como texto, nunca como HTML. */
export const el = (tag, props = {}, ...filhos) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...filhos.flat().filter((f) => f != null && f !== false));
  return e;
};

export function svg(tag, atributos = {}, texto) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
  if (texto !== undefined) e.textContent = texto;
  return e;
}

export function icone(nome) {
  const s = svg('svg', { class: 'icone', 'aria-hidden': 'true' });
  s.append(svg('use', { href: `#i-${nome}` }));
  return s;
}

export const botao = (texto, onclick, className = '') => el('button', { type: 'button', onclick, className }, texto);
export const linkFora = (texto, href) => el('a', { href, target: '_blank', rel: 'noopener noreferrer', className: 'fora' }, texto, icone('fora'));
export const reais = (v, casas = 2) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: casas, maximumFractionDigits: casas });
/** 1500000 -> "R$ 1,5 milhão". Para rótulos, onde o centavo só atrapalha. */
export const reaisCurto = (v) => (v >= 999_500 ? `R$ ${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${v < 1_950_000 ? 'milhão' : 'milhões'}`
  : v >= 10_000 ? `R$ ${Math.round(v / 1000)} mil` : reais(v, 0));
export const numero = (v) => v.toLocaleString('pt-BR');
export const plural = (n, um, varios) => `${numero(n)} ${n === 1 ? um : varios}`;
/** (20, "UNIDADE (UN)") -> "20 unidades". Siglas ficam como estão. */
export function quantidade(n, unidade) {
  const u = (unidade ?? '').replace(/\(.*\)/, '').trim().toLowerCase();
  return [n ? numero(n) : '', n > 1 && /^\p{L}{3,}[aeo]$/u.test(u) ? `${u}s` : u].filter(Boolean).join(' ');
}

/** Aceita "R$ 35.000,50", "35000" e "35000.5". */
export function lerValor(s) {
  let t = s.replace(/[^\d.,]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return t === '' || Number.isNaN(Number(t)) ? null : Number(t);
}

let some;
export function recado(texto, acao) {
  const r = document.getElementById('recado');
  r.replaceChildren(el('span', { textContent: texto }), ...(acao ? [botao(acao.texto, () => { r.hidden = true; acao.fazer(); })] : []));
  r.hidden = false;
  clearTimeout(some);
  some = setTimeout(() => { r.hidden = true; }, acao ? 9000 : 5000);
}
