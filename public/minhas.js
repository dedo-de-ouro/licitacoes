// Página "Minhas licitações": a lista das salvas e a ficha de cada uma.
import { painelAnalise } from './analise.js';
import { api, pedirConta } from './conta.js';
import { barraDeAbas, comDetalhe } from './detalhes.js';
import { $, botao, el, icone, lerValor, linkFora, plural, reais, recado } from './dom.js';
import { ESTADOS } from './estados.js';
import { DOCUMENTOS, EMISSAO, ENCERRADAS, ETAPAS, MANUAIS, SECOES, datasFuturas, venceAntes } from './ficha.js';
import { abaLance, abaPassos, abrirEmpresa, baixarAgenda, certidoesVencendo } from './guia.js';
import { PERFIL_EXEMPLO, normalizar, oQueEh, semGritar } from './nota.js';
import { painelItens } from './precos.js';

const DIA = 86_400_000;
const largo = matchMedia('(min-width: 46em)');
const ler = (chave, padrao) => { try { return { ...padrao, ...JSON.parse(localStorage.getItem(chave)) }; } catch { return padrao; } };
const perfil = ler('licitacoes-sc:perfil', PERFIL_EXEMPLO), ufBusca = ler('licitacoes-sc:filtros', { uf: 'SC' }).uf;
const ufEmpresa = Object.keys(ESTADOS).find((uf) => String(ESTADOS[uf].codigo) === perfil.cidade.slice(0, 2)) ?? 'SC';

const GRUPOS = { andamento: ['Em andamento', (s) => !ENCERRADAS.includes(s.etapa)], encerradas: ['Encerradas', (s) => ENCERRADAS.includes(s.etapa)], todas: ['Todas', () => true] };
let empresa = { validades: {} };
let salvas = [], grupo = 'andamento', aba = 'passos', mostrada = null, rolagem = 0, veioDaLista = false;

const titulo = (s) => (s.licitacao.objeto ? oQueEh(s.licitacao.objeto, s.licitacao.municipio) : s.ficha.objeto || 'Licitação sem descrição');
const orgao = (s) => s.licitacao.orgao ?? s.ficha.orgao ?? '';
const cidade = (s) => { const m = s.licitacao.municipio ?? s.ficha.municipio; return m ? `${m}/${s.uf}` : ''; };
const valorDe = (s) => s.ficha.final ?? s.ficha.ofertado ?? s.ficha.estimado ?? null;
const quando = (data) => { const [d, h] = data.split('T'); return `${d.split('-').reverse().join('/')}${h && h !== '23:59' ? `, ${h}` : ''}`; };
function daqui(ms) {
  const n = Math.floor((ms - Date.now()) / DIA);
  return n < 1 ? 'em menos de 24 h' : `em ${plural(n, 'dia', 'dias')}`;
}
const urgente = (ms) => ms - Date.now() < 3 * DIA;
// Depois de enviada a proposta, o prazo dela deixa de ser pendência.
const datasDe = (s) => (ENCERRADAS.includes(s.etapa) ? [] : datasFuturas(s.ficha).filter((d) => d.id !== 'proposta' || !['enviada', 'disputa'].includes(s.etapa)));
const proxima = (s) => datasDe(s)[0];

const eventosDe = (s) => datasDe(s).map((d) => ({ id: `${s.id}-${d.id}`, titulo: `${d.nome}: ${titulo(s)}`.slice(0, 160), data: d.data, detalhe: [orgao(s), cidade(s), s.ficha.numero && `Edital ${s.ficha.numero}`, Object.values(s.licitacao.links ?? {})[0]].filter(Boolean).join('\n') }));
const editarEmpresa = () => abrirEmpresa(empresa, (nova) => { empresa = nova; desenharAgenda(); if (mostrada) mostrar(mostrada); });

/* ---------- salvar sem botão ---------- */

// O que foi digitado e ainda não chegou ao banco: id -> campos.
const pendentes = new Map();
let relogio, enviando = false;
function situacao(texto, classe = 'suave', acao) {
  const s = $('situacao');
  if (s) { s.className = classe; s.replaceChildren(texto, ...(acao ? [acao] : [])); }
}
function anotar(s, campos) {
  Object.assign(s.ficha, campos);
  pendentes.set(s.id, { ...pendentes.get(s.id), ...campos });
  situacao('Salvando…');
  clearTimeout(relogio);
  relogio = setTimeout(enviar, 600);
}
async function enviar() {
  clearTimeout(relogio);
  if (enviando) return;
  enviando = true;
  try {
    while (pendentes.size) {
      const [id, ficha] = pendentes.entries().next().value;
      pendentes.delete(id);
      try { await api(`/api/minhas?id=${encodeURIComponent(id)}`, { metodo: 'PATCH', corpo: { ficha } }); } catch (e) {
        pendentes.set(id, { ...ficha, ...pendentes.get(id) }); // volta para a fila sem passar por cima do que foi digitado depois
        throw e;
      }
    }
    situacao('Tudo salvo');
    desenharLista();
  } catch (e) {
    situacao(e.status && e.status !== 401 ? e.message : 'Não deu para salvar. O que você digitou continua na tela.', 'urgente', botao(e.status === 401 ? 'Entrar' : 'Tentar de novo', async () => { if (e.status !== 401 || await pedirConta('Entre para salvar o que você digitou.', 'entrar')) enviar(); }, 'texto'));
  } finally { enviando = false; }
}
addEventListener('pagehide', () => { for (const [id, ficha] of pendentes) api(`/api/minhas?id=${encodeURIComponent(id)}`, { metodo: 'PATCH', corpo: { ficha }, keepalive: true }).catch(() => {}); });
addEventListener('beforeunload', (ev) => { if (pendentes.size) { enviar(); ev.preventDefault(); } });

async function mudarEtapa(s, etapa) {
  const antes = s.etapa;
  try {
    s.etapa = (await api(`/api/minhas?id=${encodeURIComponent(s.id)}`, { metodo: 'PATCH', corpo: { etapa } })).etapa;
    recado(`Etapa: ${ETAPAS[etapa]}.`, { texto: 'Desfazer', fazer: () => mudarEtapa(s, antes) });
  } catch (e) { recado(e.message); }
  desenharLista();
  if (mostrada === s) mostrar(s);
}

/* ---------- lista ---------- */

function desenharLista() {
  const texto = normalizar($('texto').value.trim());
  const achou = (s) => !texto || normalizar([titulo(s), s.licitacao.objeto, orgao(s), cidade(s), s.ficha.processo, s.ficha.numero].join(' ')).includes(texto);
  const nomes = Object.entries(GRUPOS);
  if (!$('grupos').children.length) $('grupos').append(...nomes.map(([id]) => botao('', () => { grupo = id; desenharLista(); })));
  nomes.forEach(([id, [nome, cabe]], n) => { const b = $('grupos').children[n]; b.textContent = `${nome} (${salvas.filter(cabe).length})`; b.ariaPressed = String(id === grupo); });
  // Primeiro o que tem data mais próxima; sem data, as mais novas.
  const lista = salvas.filter((s) => GRUPOS[grupo][1](s) && achou(s)).sort((a, b) => (proxima(a)?.quando ?? Infinity) - (proxima(b)?.quando ?? Infinity) || b.criada - a.criada);
  document.querySelector('.cabeca-lista').hidden = !lista.length;
  $('contagem').textContent = plural(lista.length, 'licitação', 'licitações');
  $('lista').replaceChildren(...lista.map(cartao));
  $('vazio').hidden = lista.length > 0;
  if (!lista.length) $('vazio').replaceChildren(...(!salvas.length
    ? [el('h2', { textContent: 'Nenhuma licitação salva ainda' }), el('p', { textContent: 'Na busca, abra uma licitação e toque em Salvar. Ela vem para cá com os dados do processo já preenchidos.' }), el('a', { href: '/', className: 'como-botao', textContent: 'Buscar licitações' })]
    : [el('h2', { textContent: texto ? 'Nada com esse texto aqui' : `Nenhuma ${grupo === 'encerradas' ? 'encerrada' : 'em andamento'}` }), botao('Ver todas', () => { grupo = 'todas'; $('texto').value = ''; desenharLista(); })]));
  desenharAgenda();
  desenharProxima();
  marcar();
}

function cartao(s) {
  const p = proxima(s), v = valorDe(s);
  return el('li', {}, el('a', { href: `#${encodeURIComponent(s.id)}`, className: 'cartao' },
    el('strong', { className: 'titulo-cartao', textContent: titulo(s) }),
    el('span', { className: 'suave', textContent: [orgao(s), cidade(s)].filter(Boolean).join(', ') || 'Órgão não informado' }),
    el('span', { className: 'resumo-cartao' }, el('span', { className: `etapa ${s.etapa}`, textContent: ETAPAS[s.etapa] }), v !== null && el('span', { className: 'valor', textContent: reais(v, 0) }),
      p && el('span', { className: urgente(p.quando) ? 'urgente' : 'suave', textContent: `${p.nome} ${daqui(p.quando)}` }))));
}
function marcar() { for (const c of document.querySelectorAll('.cartao')) c.ariaCurrent = decodeURIComponent(c.hash.slice(1)) === mostrada?.id ? 'true' : null; }

function desenharAgenda() {
  const datas = salvas.filter(GRUPOS.andamento[1]).flatMap((s) => datasDe(s).map((d) => ({ ...d, s }))).sort((a, b) => a.quando - b.quando).slice(0, 12);
  const soma = (cabe) => { const l = salvas.filter(cabe); return [l.length, l.reduce((t, s) => t + (valorDe(s) ?? 0), 0)]; };
  const total = (nome, [n, v]) => el('div', {}, el('dt', { textContent: nome }), el('dd', { className: 'grande', textContent: n }), el('dd', { className: 'suave', textContent: v ? reais(v, 0) : '–' }));
  const certidoes = certidoesVencendo(empresa);
  $('agenda').replaceChildren(...(!salvas.length ? [] : [
    el('dl', { className: 'fatos' }, total('Em andamento', soma(GRUPOS.andamento[1])), total('Aguardando resultado', soma((s) => ['enviada', 'disputa'].includes(s.etapa))), total('Ganhas', soma((s) => s.etapa === 'ganhou'))),
    certidoes.length > 0 && el('section', { className: 'vencendo' }, el('h2', { textContent: 'Certidões para renovar' }), el('ul', {}, certidoes.map((c) => el('li', {}, el('b', { textContent: c.nome }), el('span', { className: c.vencida ? 'urgente' : 'atencao', textContent: `${c.vencida ? 'Venceu' : 'Vence'} em ${c.dia}` }), EMISSAO[c.nome] && linkFora('Emitir', EMISSAO[c.nome])))), botao('Atualizar validades', editarEmpresa)),
    el('div', { className: 'titulo-agenda' }, el('h2', { textContent: 'Próximas datas' }), datas.length > 0 && botao('Pôr no meu calendário', () => baixarAgenda(salvas.filter(GRUPOS.andamento[1]).flatMap(eventosDe)), 'texto')),
    datas.length ? el('ol', { className: 'datas' }, datas.map((d) => el('li', {}, el('a', { href: `#${encodeURIComponent(d.s.id)}` },
      el('span', { className: urgente(d.quando) ? 'urgente' : '', textContent: quando(d.data) }), el('span', {}, el('b', { textContent: d.nome }), ` ${daqui(d.quando)}`), el('span', { className: 'suave uma-linha', textContent: titulo(d.s) })))))
      : el('p', { className: 'suave', textContent: 'Nenhuma data marcada. Preencha as datas na ficha de cada licitação.' })].filter(Boolean)));
}

/* ---------- ficha ---------- */

function entrada(s, c) {
  const v = s.ficha[c.id];
  if (c.tipo === 'opcao') {
    const opcoes = v && !c.opcoes.includes(v) ? [v, ...c.opcoes] : c.opcoes;
    const e = el('select', {}, el('option', { value: '', textContent: 'Não informado' }), ...opcoes.map((o) => el('option', { value: o, textContent: o })));
    e.value = v ?? '';
    e.onchange = () => anotar(s, { [c.id]: e.value || null });
    return e;
  }
  if (c.tipo === 'data' || c.tipo === 'dia') {
    const e = el('input', { type: c.tipo === 'dia' ? 'date' : 'datetime-local', value: v ?? '', max: c.tipo === 'dia' ? '2099-12-31' : '2099-12-31T23:59' });
    // Data pela metade chega como vazia: espera terminar, para não apagar a que estava salva.
    e.onchange = () => { if (!e.validity.badInput && (!e.value || e.value >= '2000')) anotar(s, { [c.id]: e.value || null }); };
    return e;
  }
  if (c.tipo === 'valor') {
    const e = el('input', { inputMode: 'decimal', autocomplete: 'off', value: v == null ? '' : reais(v), placeholder: c.exemplo ?? 'R$' });
    e.oninput = () => anotar(s, { [c.id]: lerValor(e.value) });
    e.onchange = () => { const n = lerValor(e.value); e.value = n === null ? '' : reais(n); };
    return e;
  }
  const e = el(c.tipo === 'longo' ? 'textarea' : 'input', { value: v ?? '', maxLength: 2000, autocomplete: 'off', placeholder: c.exemplo ?? '' });
  if (c.tipo === 'longo') e.rows = 3;
  e.oninput = () => anotar(s, { [c.id]: e.value.trim() || null });
  if (['objeto', 'orgao', 'municipio'].includes(c.id)) e.onchange = () => { document.querySelector('#detalhe h2').textContent = titulo(s); };
  return e;
}

const abertas = new Set(['manual', 'processo', 'datas']);
function secao(s, { id, nome, campos }) {
  const conta = el('span', { className: 'suave' });
  const contar = () => { conta.textContent = `${campos.filter((c) => s.ficha[c.id] != null).length} de ${campos.length} preenchidos`; };
  const d = el('details', { className: 'secao', open: abertas.has(id) }, el('summary', {}, el('h3', { textContent: nome }), conta, icone('abrir')),
    el('div', { className: 'grade' }, campos.map((c) => el('label', { className: c.tipo === 'longo' ? 'inteiro' : '' }, c.nome, entrada(s, c)))));
  d.ontoggle = () => { if (d.open) abertas.add(id); else abertas.delete(id); };
  d.addEventListener('input', contar);
  d.addEventListener('change', contar);
  contar();
  return d;
}
function abaFicha(s) {
  return el('div', {}, s.licitacao.manual && secao(s, { id: 'manual', nome: 'Licitação', campos: MANUAIS }), SECOES.map((x) => secao(s, x)),
    el('p', { className: 'suave nota-ficha', textContent: s.licitacao.manual ? 'Preencha só o que for útil. Dá para voltar depois.' : 'O que veio do portal já está preenchido. Confira com o edital, que é quem vale.' }),
    botao('Tirar de Minhas licitações', () => tirar(s), 'texto tirar'));
}

/** Validade digitada aqui passa a valer para a empresa, se for mais nova que a guardada. */
async function daEmpresa(d) {
  if (!d.validade || !DOCUMENTOS.some((x) => x.nome === d.nome) || d.validade <= (empresa.validades?.[d.nome] ?? '')) return;
  try { empresa = await api('/api/minhas/empresa', { metodo: 'PATCH', corpo: { validades: { [d.nome]: d.validade } } }); desenharAgenda(); } catch { /* a validade já ficou salva nesta licitação */ }
}
function abaDocumentos(s) {
  const lista = s.ficha.documentos ?? [], gravar = () => { anotar(s, { documentos: lista }); contar(); };
  const conta = el('p', { role: 'status' }), barra = el('progress', { ariaLabel: 'Documentos prontos' }), ol = el('ul', { className: 'papeis' });
  const contar = () => { const n = lista.filter((d) => d.ok).length; conta.textContent = lista.length ? `${n} de ${lista.length} prontos` : 'Nenhum documento na lista.'; barra.hidden = !lista.length; barra.max = lista.length || 1; barra.value = n; };
  function desenhar() {
    ol.replaceChildren(...lista.map((d, n) => {
      const ok = el('input', { type: 'checkbox', checked: d.ok, onchange: () => { d.ok = ok.checked; gravar(); } });
      const aviso = el('p', { className: 'aviso' }), avisar = () => { aviso.textContent = venceAntes(d, s.ficha) ? 'Vence antes da disputa. Renove antes de enviar.' : ''; };
      const validade = el('input', { type: 'date', value: d.validade, max: '2099-12-31', ariaLabel: `Validade de ${d.nome}`, onchange: () => { if (!validade.validity.badInput) { d.validade = validade.value; avisar(); gravar(); daEmpresa(d); } } });
      // Certidão renovada em outra licitação: oferece a data mais nova.
      const nova = empresa.validades?.[d.nome], trazer = nova && nova > (d.validade || '') && botao(`Usar a da empresa, válida até ${quando(nova)}`, () => { d.validade = nova; d.ok = true; desenhar(); gravar(); }, 'texto');
      avisar();
      return el('li', {}, el('label', { className: 'marcar' }, ok, el('span', { textContent: d.nome })), el('label', { className: 'validade' }, el('span', { textContent: 'Vence em' }), validade),
        el('button', { type: 'button', className: 'so-icone', ariaLabel: `Tirar ${d.nome}`, onclick: () => { lista.splice(n, 1); desenhar(); gravar(); recado(`${d.nome} saiu da lista.`, { texto: 'Desfazer', fazer: () => { lista.splice(n, 0, d); desenhar(); gravar(); } }); } }, icone('fechar')), aviso, (EMISSAO[d.nome] || trazer) && el('div', { className: 'extras' }, EMISSAO[d.nome] && linkFora('Emitir', EMISSAO[d.nome]), trazer));
    }));
    contar();
  }
  const novo = el('input', { maxLength: 120, autocomplete: 'off', enterKeyHint: 'done' });
  const form = el('form', { className: 'em-linha', onsubmit: (ev) => { ev.preventDefault(); const nome = novo.value.trim(); if (!nome) return; lista.push({ nome, ok: false, validade: '' }); novo.value = ''; desenhar(); gravar(); novo.focus(); } }, el('label', {}, 'Outro documento', novo), el('button', { type: 'submit', textContent: 'Adicionar' }));
  desenhar();
  return el('section', {}, conta, barra, el('p', { className: 'suave', textContent: 'Lista comum de habilitação. Cada edital pede os seus: tire os que não precisar.' }), ol, form);
}

function abaAnotacoes(s) {
  const texto = el('textarea', { rows: 3, maxLength: 4000, placeholder: 'Ligação com o órgão, dúvida, decisão…' }), ol = el('ol', { className: 'historico' }), aviso = el('p', { className: 'urgente', role: 'alert' });
  const rota = `/api/minhas/historico?id=${encodeURIComponent(s.id)}`;
  const carregar = async () => { try {
    ol.replaceChildren(...(await api(rota)).map((h) => el('li', { className: h.tipo === 'nota' ? 'minha' : '' }, el('p', { textContent: h.texto }), el('p', { className: 'suave', textContent: new Date(h.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) }))));
  } catch { aviso.textContent = 'Não deu para abrir o histórico agora.'; } };
  const form = el('form', { onsubmit: async (ev) => {
    ev.preventDefault();
    if (!texto.value.trim()) return;
    try { await api(`/api/minhas?id=${encodeURIComponent(s.id)}`, { metodo: 'PATCH', corpo: { nota: texto.value } }); texto.value = ''; aviso.textContent = ''; carregar(); } catch { aviso.textContent = 'Não deu para anotar. O texto continua aqui.'; }
  } }, el('label', {}, 'Nova anotação', texto), el('button', { type: 'submit', textContent: 'Anotar' }));
  carregar();
  return el('section', { className: 'anotacoes' }, form, aviso, ol);
}

function abaPortal(l) {
  return el('div', { className: 'resumo' },
    el('section', {}, el('h3', { textContent: 'Arquivos do edital' }), comDetalhe(l, (d) => (d.arquivos.length
      ? el('ul', { className: 'documentos' }, d.arquivos.map((x) => el('li', {}, linkFora(x.titulo, x.url), el('span', { className: 'suave', textContent: x.tipo })))) : el('p', { textContent: 'Nenhum documento publicado.' })))),
    el('section', {}, el('h3', { textContent: 'Leitura por IA' }), painelAnalise(l.pncp, () => perfil.descricao ?? '')));
}

function mostrar(s) {
  mostrada = s;
  const d = $('detalhe');
  if (!s) { d.replaceChildren(); return; }
  const l = s.licitacao, corpo = el('div', { className: 'corpo' });
  const texto = l.objeto ? semGritar(l.objeto, l.municipio).replace(/^./u, (c) => c.toUpperCase()) : titulo(s);
  const objeto = el('h2', { textContent: texto, className: texto.length > 220 ? 'cortado' : '' });
  const etapa = el('select', { onchange: () => mudarEtapa(s, etapa.value) }, ...Object.entries(ETAPAS).map(([id, nome]) => el('option', { value: id, textContent: nome })));
  etapa.value = s.etapa;
  const links = Object.entries(l.links ?? {});
  if (/^https?:\/\//i.test(s.ficha.link ?? '')) links.push(['Edital', s.ficha.link]);
  const ajuda = { anotar: (campos) => anotar(s, campos), empresa: () => empresa, editarEmpresa, mudarEtapa: (e) => mudarEtapa(s, e), irPara: (id) => { aba = id; mostrar(s); const b = d.querySelector('.abas [aria-selected=true]'); b?.focus({ preventScroll: true }); b?.scrollIntoView({ block: 'nearest' }); } };
  const abas = [['passos', 'Passo a passo', () => abaPassos(s, ajuda)], ['ficha', 'Ficha', () => abaFicha(s)], ['documentos', 'Documentos', () => abaDocumentos(s)], ['lance', 'Lance', () => abaLance(s, ajuda)], ['anotacoes', 'Anotações', () => abaAnotacoes(s)],
    ...(l.pncp ? [['itens', 'Itens e lucro', () => comDetalhe(l, (x) => painelItens(l.id, x.itens, { registro: s.ficha.registro === 'Sim', uf: s.uf, ufEmpresa }))], ['edital', 'Edital', () => abaPortal(l)]] : [])];
  d.replaceChildren(...[
    el('button', { type: 'button', className: 'voltar texto', onclick: () => { if (!largo.matches && veioDaLista) history.back(); else location.hash = ''; } }, icone('voltar'), el('span', { className: 'so-estreito', textContent: 'Voltar à lista' }), el('span', { className: 'so-largo', textContent: 'Voltar às próximas datas' })),
    (orgao(s) || cidade(s)) && el('p', { className: 'suave', textContent: [orgao(s), cidade(s)].filter(Boolean).join(', ') }),
    objeto, objeto.className && botao('Mostrar texto completo', (ev) => { objeto.className = ''; ev.currentTarget.remove(); }, 'texto'),
    el('div', { className: 'andamento' }, el('label', {}, 'Etapa', etapa),
      el('p', { id: 'proxima' }),
      el('p', { id: 'situacao', className: 'suave', role: 'status' })),
    links.length > 0 && el('div', { className: 'botoes portais' }, links.map(([nome, href]) => linkFora(nome, href))),
    barraDeAbas(abas, aba, corpo, (id) => { aba = id; }),
    corpo].filter(Boolean));
  desenharProxima();
}
function desenharProxima() {
  const p = mostrada && proxima(mostrada);
  $('proxima')?.replaceChildren(...(p ? [el('span', { className: 'suave', textContent: p.nome }), el('strong', { className: urgente(p.quando) ? 'urgente' : '', textContent: quando(p.data) }), el('span', { className: 'suave', textContent: daqui(p.quando) }), botao('Pôr no calendário', () => baixarAgenda(eventosDe(mostrada), 'licitacao.ics'), 'texto')] : []));
}

function navegar(evento) {
  const id = decodeURIComponent(location.hash.slice(1)), s = salvas.find((x) => x.id === id) ?? null, vendo = document.body.classList.contains('vendo');
  if (s && !vendo) { rolagem = scrollY; veioDaLista = Boolean(evento); }
  document.body.classList.toggle('vendo', Boolean(s));
  if (s !== mostrada) mostrar(s);
  if (largo.matches) $('direita').scrollTop = 0;
  else if (s) { scrollTo(0, 0); $('detalhe').focus({ preventScroll: true }); } else scrollTo(0, rolagem);
  marcar();
}

async function tirar(s) {
  await enviar();
  try { await api(`/api/minhas?id=${encodeURIComponent(s.id)}`, { metodo: 'DELETE' }); } catch (e) { recado(e.message); return; }
  salvas = salvas.filter((x) => x !== s);
  location.hash = '';
  desenharLista();
  recado('Saiu de Minhas licitações.', { texto: 'Desfazer', fazer: async () => { salvas.push(await api(`/api/minhas/restaurar?id=${encodeURIComponent(s.id)}`, { metodo: 'POST' })); desenharLista(); } });
}

/* ---------- início ---------- */

async function abrir() {
  const { usuario, temContas } = await api('/api/conta');
  document.querySelector('.barra').hidden = !usuario;
  $('sair').hidden = !usuario;
  $('quem').textContent = usuario ?? '';
  if (!usuario) {
    salvas = []; mostrada = null; document.body.classList.remove('vendo');
    $('lista').replaceChildren(); $('agenda').replaceChildren(); $('detalhe').replaceChildren(); document.querySelector('.cabeca-lista').hidden = true;
    const ir = async (modo) => { if (await pedirConta('', modo)) abrir(); };
    $('vazio').hidden = false;
    $('vazio').replaceChildren(el('h2', { textContent: 'Guarde as licitações que interessam' }), el('p', { textContent: 'Cada uma ganha uma ficha com processo, datas, proposta, documentos e anotações. A conta fica só neste computador.' }),
      el('div', { className: 'botoes' }, botao(temContas ? 'Entrar' : 'Criar conta', () => ir(temContas ? 'entrar' : 'criar'), 'principal'), temContas && botao('Criar conta', () => ir('criar'))));
    return;
  }
  [salvas, empresa] = await Promise.all([api('/api/minhas'), api('/api/minhas/empresa')]);
  desenharLista();
  navegar();
}

$('texto').oninput = desenharLista;
$('minha-empresa').onclick = editarEmpresa;
$('nova').onclick = async () => {
  try {
    const s = await api(`/api/minhas?uf=${ufBusca}`, { metodo: 'POST', corpo: { manual: true } });
    salvas.push(s); grupo = 'andamento'; aba = 'ficha'; $('texto').value = '';
    abertas.add('manual');
    location.hash = encodeURIComponent(s.id);
    desenharLista();
    setTimeout(() => document.querySelector('#detalhe textarea')?.focus(), 50);
  } catch (e) { recado(e.message); }
};
$('sair').onclick = async () => { await enviar(); if (pendentes.size) return; await api('/api/conta/sair', { metodo: 'POST', corpo: {} }); location.hash = ''; abrir(); };
addEventListener('hashchange', navegar);
try { await abrir(); } catch (e) {
  console.error(e);
  $('erros').hidden = false;
  $('erros').textContent = 'O servidor do app não respondeu. Veja se ele está rodando e recarregue a página.';
}
