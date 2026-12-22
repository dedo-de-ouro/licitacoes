// Página "Minha primeira licitação": aulas, plano, palavras e dúvidas. O texto fica em aulas.js.
import { AULAS, DUVIDAS, PERGUNTAS, TERMOS, montarPlano, partir } from './aulas.js';
import { barraDeAbas } from './detalhes.js';
import { $, botao, el, icone, linkFora, plural } from './dom.js';
import { normalizar } from './nota.js';
import { CONFERIDO } from './roteiro.js';

const CHAVE = 'licitacoes-sc:primeira';
const estado = { lidas: [], respostas: {}, feitos: [] };
try { const g = JSON.parse(localStorage.getItem(CHAVE)) ?? {}; for (const k of ['lidas', 'feitos']) if (Array.isArray(g[k])) estado[k] = g[k]; if (g.respostas && typeof g.respostas === 'object') estado.respostas = g.respostas; } catch { /* começa do zero */ }
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch { /* sem espaço: segue sem guardar */ } };
const marcar = (lista, id, sim) => { estado[lista] = [...estado[lista].filter((x) => x !== id), ...(sim ? [id] : [])]; guardar(); };

/* ---------- palavras explicadas ---------- */

function explicar(id, origem) {
  const [nome, texto, exemplo] = TERMOS[id], j = $('palavra');
  j.replaceChildren(el('h2', { id: 'palavra-nome', textContent: nome }), el('p', { textContent: texto }), exemplo && el('p', { className: 'exemplo-curto', textContent: `Exemplo: ${exemplo}` }) || '',
    el('div', { className: 'botoes' }, botao('Fechar', () => j.hidePopover()), botao('Ver todas as palavras', () => { j.hidePopover(); location.hash = 'palavras'; }, 'texto')));
  j.showPopover();
  const r = origem.getClientRects()[0], abaixo = r.bottom + 6;
  j.style.setProperty('--x', `${Math.max(12, Math.min(r.left, innerWidth - j.offsetWidth - 12))}px`);
  j.style.setProperty('--y', `${abaixo + j.offsetHeight > innerHeight - 12 ? Math.max(12, r.top - j.offsetHeight - 6) : abaixo}px`);
  j.focus({ preventScroll: true });
}
// O valor não se separa do R$ na quebra de linha.
const rico = (texto) => partir(texto).map((t) => (typeof t === 'string' ? t.replaceAll('R$ ', 'R$\u00a0') : el('button', { type: 'button', className: 'termo', ariaHasPopup: 'dialog', onclick: (ev) => explicar(t.id, ev.currentTarget) }, t.texto)));

/* ---------- aulas ---------- */

const tabela = (linhas) => el('dl', { className: 'conta-aula' }, linhas.flatMap(([nome, valor]) => [el('dt', { textContent: nome }), el('dd', { textContent: valor })]));
function parte(x) {
  if (x.p) return el('p', {}, rico(x.p));
  if (x.lista) return el('ul', { className: 'pontos-guia' }, x.lista.map((t) => el('li', {}, rico(t))));
  if (x.ordem) return el('ol', { className: 'pontos-guia em-ordem' }, x.ordem.map((t) => el('li', {}, rico(t))));
  if (x.exemplo) return el('div', { className: 'quadro' }, el('h4', { textContent: 'Na prática' }), el('p', {}, rico(x.exemplo)), x.conta && tabela(x.conta));
  return el('div', { className: 'quadro alerta' }, el('h4', {}, icone('atencao'), 'Cuidado'), el('p', {}, rico(x.cuidado)));
}

function pergunta({ texto, opcoes, certa, porque }) {
  const resposta = el('p', { role: 'status' });
  const botoes = opcoes.map((o, i) => botao(o, () => {
    const acertou = i === certa;
    botoes.forEach((b, k) => { b.ariaPressed = String(k === i); b.className = k === i ? (acertou ? 'certa' : 'errada') : ''; });
    resposta.replaceChildren(el('strong', { textContent: acertou ? 'Isso mesmo. ' : 'Ainda não. Tente outra.' }), acertou ? porque : '');
    resposta.className = acertou ? 'bom' : 'aviso';
  }));
  return el('div', { className: 'quadro teste', role: 'group', ariaLabel: 'Teste rápido' }, el('h4', { textContent: 'Teste rápido' }), el('p', { textContent: texto }), el('div', { className: 'opcoes' }, botoes), resposta);
}

function telaAulas(aberta) {
  const proxima = () => AULAS.find((a) => !estado.lidas.includes(a.id));
  const quantas = el('p', { role: 'status' }), medida = el('progress', { max: AULAS.length, ariaLabel: 'Aulas concluídas' });
  const linhas = new Map();
  const atualizar = () => {
    const n = AULAS.filter((a) => estado.lidas.includes(a.id)).length, agora = proxima();
    medida.value = n;
    quantas.textContent = n === AULAS.length ? 'Você concluiu todas as aulas. O próximo passo é o seu plano.' : n ? `${n} de ${plural(AULAS.length, 'aula', 'aulas')} concluídas.` : `${AULAS.length} aulas curtas, com o mesmo exemplo do começo ao fim.`;
    for (const [id, l] of linhas) {
      const lida = estado.lidas.includes(id);
      l.classList.toggle('pronta', lida); l.classList.toggle('agora', id === agora?.id);
      l.querySelector('.numero').replaceChildren(lida ? icone('sim') : String(AULAS.findIndex((a) => a.id === id) + 1));
      l.querySelector('.lida').textContent = lida ? 'Concluída' : '';
      l.querySelector('.concluir').textContent = AULAS.every((a) => a.id === id || estado.lidas.includes(a.id)) ? 'Concluir e montar meu plano' : 'Entendi, ir para a próxima';
    }
  };
  const irPara = (id) => { const l = linhas.get(id); l.open = true; l.scrollIntoView({ block: 'start' }); l.querySelector('summary').focus({ preventScroll: true }); };
  const montar = (a) => {
    const l = el('details', { className: 'fase aula', id: `aula-${a.id}`, name: 'aulas' },
      el('summary', {}, el('span', { className: 'numero' }), el('span', { className: 'nome-aula' }, el('h3', { textContent: a.nome }), el('span', { className: 'suave', textContent: a.resumo })), el('span', { className: 'lida bom' }), icone('abrir')),
      el('div', { className: 'texto-aula' }, a.partes.map(parte),
        a.links && el('div', { className: 'links-aula' }, a.links.map(([nome, href]) => linkFora(nome, href))),
        a.fazer && el('div', {}, el('a', { className: 'como-botao salvar', href: a.fazer[1], textContent: a.fazer[0] })),
        pergunta(a.pergunta),
        el('div', {}, botao('', () => {
          marcar('lidas', a.id, true); atualizar();
          const outra = AULAS.slice(AULAS.indexOf(a) + 1).find((x) => !estado.lidas.includes(x.id)) ?? proxima();
          if (outra) irPara(outra.id); else location.hash = 'plano';
        }, 'principal concluir')),
        a.fontes && el('p', { className: 'fontes-aula' }, 'Na lei: ', a.fontes.map(([nome, href]) => linkFora(nome, href)))));
    linhas.set(a.id, l);
    return l;
  };
  const tela = el('div', { className: 'grupo' }, el('div', { className: 'andar-aulas' }, quantas, medida), el('div', {}, AULAS.map(montar)),
    el('p', { className: 'suave', textContent: `A Ana e os valores dela são inventados. Regras federais conferidas em ${CONFERIDO}; estados, cidades e portais podem ter as suas. O edital é que vale.` }));
  atualizar();
  const inicial = AULAS.find((a) => a.id === aberta) ?? proxima();
  if (inicial) linhas.get(inicial.id).open = true;
  if (aberta && inicial?.id === aberta) requestAnimationFrame(() => irPara(aberta));
  return tela;
}

/* ---------- plano ---------- */

function telaPlano() {
  const saida = el('div', { className: 'grupo', role: 'region', ariaLabel: 'Seu plano' });
  const desenhar = () => {
    const plano = montarPlano(estado.respostas);
    if (!plano) {
      const faltam = PERGUNTAS.filter((p) => !Object.hasOwn(p.opcoes, estado.respostas[p.id] ?? '')).length;
      saida.replaceChildren(el('p', { className: 'suave', role: 'status', textContent: faltam === 1 ? 'Falta 1 resposta para montar o plano.' : `Faltam ${faltam} respostas para montar o plano.` }));
      return;
    }
    const conta = el('p', { className: 'suave', role: 'status' });
    const contar = () => { const n = plano.itens.filter((i) => estado.feitos.includes(i.id)).length; conta.textContent = n === plano.itens.length ? 'Tudo pronto. Boa sorte na primeira!' : `${n} de ${plano.itens.length} prontos.`; };
    contar();
    saida.replaceChildren(
      el('section', { className: 'quadro' }, el('h3', { textContent: 'Por onde começar' }), el('p', {}, rico(plano.caminho)), plano.avisos.map((t) => el('p', { textContent: t }))),
      el('section', {}, el('h3', { textContent: 'Antes da primeira proposta' }), conta,
        el('ol', { className: 'tarefas' }, plano.itens.map((i) => el('li', {},
          el('label', { className: 'marcar' }, el('input', { type: 'checkbox', checked: estado.feitos.includes(i.id), onchange: (ev) => { marcar('feitos', i.id, ev.target.checked); contar(); } }), el('span', { textContent: i.texto })),
          el('div', { className: 'explica' }, el('p', {}, rico(i.porque)), i.links.length > 0 && el('div', { className: 'acoes-passo' }, i.links.map(([nome, href]) => (href.startsWith('/') ? el('a', { href, textContent: nome }) : linkFora(nome, href))))))))));
  };
  const form = el('form', { className: 'perguntas' }, PERGUNTAS.map((p) => el('fieldset', {}, el('legend', { textContent: p.texto }),
    el('div', { className: 'escolhas' }, Object.entries(p.opcoes).map(([id, nome]) => el('label', {}, el('input', { type: 'radio', name: p.id, value: id, checked: estado.respostas[p.id] === id, onchange: () => { estado.respostas[p.id] = id; guardar(); desenhar(); } }), nome))))));
  desenhar();
  return el('div', { className: 'grupo' }, el('p', { textContent: 'Responda seis perguntas e veja o que falta para a sua primeira proposta. As respostas ficam só neste navegador.' }), form, saida);
}

/* ---------- palavras e dúvidas ---------- */

function comBusca(rotulo, itens, nenhum) {
  const campo = el('input', { type: 'search', placeholder: rotulo, ariaLabel: rotulo }), vazio = el('p', { role: 'status', className: 'suave' });
  campo.oninput = () => {
    const partes = normalizar(campo.value).split(/\s+/).filter(Boolean);
    let n = 0;
    for (const { no, texto } of itens) { no.hidden = !partes.every((p) => texto.includes(p)); if (!no.hidden) n++; }
    vazio.textContent = n ? '' : nenhum;
  };
  return el('div', { className: 'grupo' }, el('label', { className: 'busca' }, icone('busca'), campo), vazio, el('div', {}, itens.map((i) => i.no)));
}
const telaPalavras = () => comBusca('Buscar uma palavra', Object.values(TERMOS).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR')).map(([nome, texto, exemplo]) => ({
  texto: normalizar(`${nome} ${texto}`),
  no: el('section', { className: 'verbete' }, el('h3', { textContent: nome }), el('p', { textContent: texto }), exemplo && el('p', { className: 'exemplo-curto', textContent: `Exemplo: ${exemplo}` })),
})), 'Nenhuma palavra encontrada. Tente só o começo dela.');
const telaDuvidas = () => comBusca('Buscar nas dúvidas', DUVIDAS.map(([q, r]) => ({
  texto: normalizar(`${q} ${partir(r).map((t) => t.texto ?? t).join('')}`),
  no: el('details', { className: 'fase duvida' }, el('summary', {}, el('h3', { textContent: q }), icone('abrir')), el('p', {}, rico(r))),
})), 'Nada encontrado. Tente outra palavra ou veja as aulas.');

/* ---------- abas ---------- */

const NOMES = [['aulas', 'Aulas'], ['plano', 'Meu plano'], ['palavras', 'Palavras'], ['duvidas', 'Dúvidas']];
const TELAS = { plano: telaPlano, palavras: telaPalavras, duvidas: telaDuvidas };
let atual = null;
function abrir() {
  const h = location.hash.slice(1), aula = h.startsWith('aula-') ? h.slice(5) : null, aba = Object.hasOwn(TELAS, h) ? h : 'aulas';
  if (aba === atual && !aula) return;
  let primeira = true;
  $('abas').replaceChildren(barraDeAbas(NOMES.map(([id, nome]) => [id, nome, () => (id === 'aulas' ? telaAulas(primeira ? aula : null) : TELAS[id]())]), aba, $('corpo'), (id) => {
    atual = id;
    // Trocar de aba pelo clique muda o endereço, para o botão Voltar funcionar.
    if (!primeira && location.hash.slice(1) !== id) history.pushState(null, '', `#${id}`);
  }));
  primeira = false;
  if (!aula) { document.querySelector('.ajustes').scrollTop = 0; scrollTo(0, 0); }
}
addEventListener('hashchange', abrir);
addEventListener('popstate', abrir);
abrir();
