// Leitura do que se digita em "onde participar", faixa de valor com dois cursores e campos para digitar, e a posição das janelas de filtro.
import { $, el, lerValor, reais, reaisCurto } from './dom.js';
import { normalizar } from './nota.js';

/** "120 km" -> 120. Em tempo: "1h30", "1:30", "2 h" e "90 min" viram minutos. Vazio é null; o que não dá para ler, undefined. */
export function lerLimite(texto, modo) {
  const t = normalizar(texto).replace(/\s+/g, '').replace(/^ate/, '');
  if (!t || /^(estado)?todo$/.test(t)) return null;
  if (modo === 'min') {
    const h = t.match(/^(\d{1,2})(?:h|:|horas?)(\d{1,2})?(?:min|m|minutos)?$/);
    if (h) return Number(h[1]) * 60 + Number(h[2] ?? 0) || undefined;
  }
  const n = t.match(modo === 'min' ? /^(\d{1,4})(?:min|m|minutos?)?$/ : /^(\d{1,4})(?:[.,]\d+)?(?:km|quilometros?)?$/);
  return n ? Number(n[1]) || undefined : undefined;
}

const nomeSimples = (s) => normalizar(s).replace(/[^a-z0-9]+/g, ' ').trim();
/** Acha cidades pelo nome, sem exigir acento. Aceita várias, separadas por vírgula. Nome incompleto vira dúvida: "Curitiba" não pode incluir Curitibanos. */
export function acharCidades(texto, lista) {
  const r = { achadas: [], duvida: [], faltou: [] };
  for (const parte of texto.split(/[,;\n]/).map((s) => s.trim().replace(/\s*[-/(]\s*sc\)?$/i, '')).filter(Boolean)) {
    const p = nomeSimples(parte), iguais = lista.filter((m) => nomeSimples(m.nome) === p);
    const serve = iguais.length || !p ? iguais : lista.filter((m) => nomeSimples(m.nome).startsWith(p));
    if (iguais.length) r.achadas.push(iguais[0].ibge);
    else if (serve.length) r.duvida.push({ parte, ibges: serve.map((m) => m.ibge) });
    else r.faltou.push(parte);
  }
  return r;
}

const PASSOS = [0, 10_000, 20_000, 40_000, 80_000, 150_000, 300_000, 600_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000, Infinity];
const FIM = PASSOS.length - 1;
const posicao = (v, vazio) => (v === null ? vazio : PASSOS.reduce((m, p, i) => (Math.abs(p - v) < Math.abs(PASSOS[m] - v) ? i : m), 0));

export const textoValor = ({ minimo, maximo }) => (minimo === null && maximo === null ? 'Qualquer valor'
  : minimo === null ? `Até ${reaisCurto(maximo)}` : maximo === null ? `A partir de ${reaisCurto(minimo)}` : `${reaisCurto(minimo)} a ${reaisCurto(maximo)}`);

/** `aoMudar` recebe { minimo, maximo } ou { semValor }. */
export function ligarValor(aoMudar) {
  const de = $('valor-de'), ate = $('valor-ate'), tDe = $('texto-de'), tAte = $('texto-ate');
  for (const r of [de, ate]) Object.assign(r, { min: 0, max: FIM, step: 1 });
  const mudar = () => aoMudar({ minimo: PASSOS[de.value] || null, maximo: PASSOS[ate.value] === Infinity ? null : PASSOS[ate.value] });
  // Os cursores não se cruzam: sempre sobra pelo menos um degrau entre eles.
  de.oninput = () => { de.value = Math.min(de.value, ate.value - 1); mudar(); };
  ate.oninput = () => { ate.value = Math.max(ate.value, Number(de.value) + 1); mudar(); };
  const digitar = () => {
    let [minimo, maximo] = [lerValor(tDe.value) || null, lerValor(tAte.value) || null];
    if (minimo !== null && maximo !== null && minimo > maximo) [minimo, maximo] = [maximo, minimo];
    aoMudar({ minimo, maximo });
  };
  tDe.onchange = digitar; tAte.onchange = digitar;
  $('sem-valor').onchange = (ev) => aoMudar({ semValor: ev.target.checked });

  return ({ minimo, maximo, semValor }, valores) => {
    const a = Math.min(posicao(minimo, 0), FIM - 1), b = Math.max(posicao(maximo, FIM), a + 1);
    de.value = a; ate.value = b;
    de.setAttribute('aria-valuetext', minimo === null ? 'Sem mínimo' : reais(minimo, minimo % 1 ? 2 : 0));
    ate.setAttribute('aria-valuetext', maximo === null ? 'Sem máximo' : reais(maximo, maximo % 1 ? 2 : 0));
    tDe.value = minimo === null ? '' : reais(minimo, minimo % 1 ? 2 : 0);
    tAte.value = maximo === null ? '' : reais(maximo, maximo % 1 ? 2 : 0);
    $('sem-valor').checked = semValor;
    $('sem-valor').disabled = minimo === null && maximo === null;
    const trilho = de.parentElement;
    trilho.style.setProperty('--de', a / FIM);
    trilho.style.setProperty('--ate', b / FIM);
    const caixas = PASSOS.slice(1).map((p, i) => valores.filter((v) => v > PASSOS[i] && v <= p).length), alta = Math.max(1, ...caixas);
    $('barras-valor').replaceChildren(...caixas.map((q, i) => el('i', { className: i >= a && i < b ? 'dentro' : '', style: `height:${q ? Math.max(6, (q / alta) * 100) : 0}%` })));
  };
}

/** Abre a janela de filtro logo abaixo do botão. Em tela estreita o CSS a prende embaixo. */
export function posicionarJanelas() {
  for (const j of document.querySelectorAll('[popover]')) {
    const b = document.querySelector(`[popovertarget="${j.id}"]`);
    j.addEventListener('toggle', (ev) => {
      b.ariaExpanded = String(ev.newState === 'open');
      if (ev.newState !== 'open') return;
      const r = b.getBoundingClientRect();
      j.style.setProperty('--x', `${Math.max(12, Math.min(r.left, innerWidth - j.offsetWidth - 12))}px`);
      j.style.setProperty('--y', `${r.bottom + 6}px`);
    });
  }
}
