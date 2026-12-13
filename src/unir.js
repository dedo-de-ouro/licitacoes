import { normalizar } from './texto.js';

const COMUNS = new Set('para com dos das que por uma aquisicao contratacao empresa registro preco precos servico servicos municipio municipal prefeitura secretaria atender demanda demandas necessidades futura eventual pregao eletronico licitacao objeto especializada prestacao fornecimento conforme'.split(' '));
const palavras = (s) => new Set(normalizar(s).match(/[a-z]{4,}/g)?.filter((p) => !COMUNS.has(p)) ?? []);

/** Fração das palavras do menor texto que aparecem no outro (0 a 1). */
export function semelhanca(a, b) {
  const x = palavras(a), y = palavras(b);
  const menor = Math.min(x.size, y.size);
  if (menor < 2) return 0;
  let iguais = 0;
  for (const p of x) if (y.has(p)) iguais++;
  return iguais / menor;
}

const familia = (m) => normalizar(m).split(/[^a-z]/)[0];
const numeros = (l) => new Set([l.numero, l.processo].flatMap((s) => String(s).match(/\d+/g) ?? []).map(Number).filter((n) => n !== l.ano));

/** Mesmo município e número parecido não bastam: o objeto também precisa bater. */
export function mesmaLicitacao(p, d) {
  if (!d.ibge || p.ibge !== d.ibge) return false;
  const texto = semelhanca(p.objeto, `${d.titulo} ${d.objeto}`);
  const numero = d.numero && numeros(p).has(+d.numero) && p.ano === d.ano;
  if (numero && familia(p.modalidade) === familia(d.modalidade)) return texto >= 0.35;
  const mesmoDia = p.prazo && d.prazo && p.prazo.slice(0, 10) === d.prazo.slice(0, 10);
  return Boolean(numero || mesmoDia) && texto >= 0.7;
}

/** Alguns órgãos lançam a mesma disputa duas vezes no PNCP, por sistemas diferentes. */
function semRepetidas(pncp) {
  const saida = [];
  const grupos = new Map();
  for (const l of pncp) {
    const novo = { ...l, fontes: [...l.fontes], links: { ...l.links } };
    const k = l.valor === null ? l.id : [l.ibge, familia(l.modalidade), l.valor, l.prazo.slice(0, 10)].join('|');
    const grupo = grupos.get(k) ?? [];
    // Textos idênticos em processos diferentes existem: exige também um número em comum.
    const nums = numeros(l);
    // Sem ele, só junta quando o mesmo órgão publicou por dois sistemas: um registro tem portal da disputa e o outro não.
    const doisSistemas = (g) => g.pncp?.cnpj === l.pncp?.cnpj && familia(l.modalidade) !== 'credenciamento' && Boolean(g.links['Portal da disputa']) !== Boolean(l.links['Portal da disputa']);
    const igual = grupo.find((g) => semelhanca(g.objeto, l.objeto) >= 0.9 && ([...numeros(g)].some((n) => nums.has(n)) || doisSistemas(g)));
    if (igual) {
      igual.links['PNCP (2º registro)'] ??= l.links.PNCP;
      if (l.links['Portal da disputa']) igual.links['Portal da disputa'] ??= l.links['Portal da disputa'];
      continue;
    }
    grupos.set(k, [...grupo, novo]);
    saida.push(novo);
  }
  return saida;
}

export function unir(pncp, domsc) {
  const saida = semRepetidas(pncp);
  const porMunicipio = Map.groupBy(saida, (l) => l.ibge);
  const unicos = new Map();
  for (const d of [...domsc].sort((a, b) => b.publicado.localeCompare(a.publicado))) {
    const igual = (porMunicipio.get(d.ibge) ?? []).find((p) => mesmaLicitacao(p, d));
    if (igual) {
      if (!igual.fontes.includes('DOM/SC')) {
        igual.fontes.push('DOM/SC');
        Object.assign(igual.links, d.links);
      }
      continue;
    }
    // Republicações e retificações no próprio diário: fica a mais recente.
    const k = d.numero ? `${d.orgao}|${familia(d.modalidade)}|${d.numero}/${d.ano}` : `${d.orgao}|${normalizar(d.titulo)}`;
    if (!unicos.has(k)) unicos.set(k, d);
  }
  return [...saida, ...unicos.values()];
}
