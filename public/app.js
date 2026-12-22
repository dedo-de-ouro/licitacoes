import { painelAnalise } from './analise.js';
import { api, pedirConta } from './conta.js';
import { barraDeAbas, comDetalhe } from './detalhes.js';
import { $, botao, el, icone, linkFora, plural, reais, recado } from './dom.js';
import { ESTADOS } from './estados.js';
import { ligarValor, posicionarJanelas, textoValor } from './filtros.js';
import { criarMapa } from './mapa.js';
import { comoParticipar } from './guia.js';
import { FILTROS, PERFIL_EXEMPLO, PUBLICOS, avaliar, duracao, estimar, facilidade, lerBusca, normalizar, novaHa, oQueEh, passa, percurso, publicoDe, semGritar, valorReal } from './nota.js';
import { painelItens } from './precos.js';

const PAGINA = 40;
const CHAVE = 'licitacoes-sc:perfil', CHAVE_VISTA = 'licitacoes-sc:filtros';
const NIVEIS = { alto: 'Nota alta', medio: 'Nota média', baixo: 'Nota baixa' };
const EXIGENCIA = { facil: 'Fácil', exigente: 'Exigente' };
const largo = matchMedia('(min-width: 46em)');
const dataHora = (iso) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
// 23:59 significa "até o fim do dia": mostra só a data.
const dataLimite = (iso) => (iso.includes('T23:59') ? dataHora(iso).slice(0, 10) : dataHora(iso));
const faltam = (dias) => {
  if (dias === null) return '';
  if (dias < 0) return 'Encerrada';
  if (dias < 1) return 'Encerra em menos de 24 h';
  const n = Math.floor(dias);
  return `${n === 1 ? 'Falta' : 'Faltam'} ${plural(n, 'dia', 'dias')}`;
};
const valorCurto = (l) => (l.valor === null ? 'Valor não informado' : valorReal(l) === null ? 'Valor simbólico' : reais(l.valor, 0));

const ler = (chave, padrao) => { try { return { ...padrao, ...JSON.parse(localStorage.getItem(chave)) }; } catch { return padrao; } };
let dados = { licitacoes: [], atualizado: {} };
// `todos` tem os municípios do Brasil; `municipios`, só os do estado escolhido.
let todos = new Map(), municipios = new Map(), estradas = {}, coletando = false;
let avaliadas = [], mapa, limite = PAGINA, aba = 'resumo', mostrada = null, rolagem = 0, veioDaLista = false;
let perfil = ler(CHAVE, PERFIL_EXEMPLO);
// App recém-instalado: antes de buscar, pergunta de onde é a empresa e o que ela vende.
let primeiraVez = !localStorage.getItem(CHAVE);
// Onde participar fica no mapa: limite de distância ou de tempo, ou as cidades cadastradas. Quem já tinha um raio salvo no perfil começa por ele.
const ABERTA = { ...FILTROS, ramo: true, modo: 'km', km: null, min: null, cidade: null, modalidade: '', fonte: '', publicada: 0, ordem: 'nota' };
// `porEstado` guarda a distância e as cidades de cada estado que já foi aberto.
const vista = ler(CHAVE_VISTA, { ...ABERTA, uf: 'SC', porEstado: {}, cidades: [], km: perfil.raio ?? 150, min: 120 });
// Vindo de "Minha primeira licitação": já abre com a seleção de quem está começando.
const pedidoInicial = new URLSearchParams(location.search);
if (pedidoInicial.has('comecando')) { const p = PUBLICOS.find((x) => x.id === 'comecando'); Object.assign(vista, p.filtros, { ordem: p.ordem, modalidade: '', fonte: '', publicada: 0 }); }
if (location.search) history.replaceState(null, '', location.pathname + location.hash);
const guardarVista = () => localStorage.setItem(CHAVE_VISTA, JSON.stringify({ ...vista, cidade: null }));
if (pedidoInicial.has('comecando')) guardarVista();
// "Não interessa" some da lista, mas fica guardado e dá para rever.
const CHAVE_FORA = 'licitacoes-sc:descartadas';
let descartadas = new Set(); try { descartadas = new Set(JSON.parse(localStorage.getItem(CHAVE_FORA)) ?? []); } catch { /* começa vazio */ }
let revendo = false;
const escolha = () => ({ ...vista, descartadas: revendo ? null : descartadas });
function descartar(id, fora) {
  if (fora) descartadas.add(id); else descartadas.delete(id);
  localStorage.setItem(CHAVE_FORA, JSON.stringify([...descartadas].slice(-3000)));
  if (!descartadas.size) revendo = false;
}
const doRamo = (a) => a.bate.length > 0 && !a.veto.length;
const porCidade = () => vista.modo === 'cidades';
const textoCidades = () => (vista.cidades.length === 1 ? municipios.get(vista.cidades[0]).nome : vista.cidades.length ? `${vista.cidades.length} cidades` : 'Minhas cidades');
const textoLimite = () => (porCidade() || vista[vista.modo] === null ? '' : vista.modo === 'km' ? `${vista.km.toLocaleString('pt-BR')} km` : duracao(vista.min));
const estado = () => ESTADOS[vista.uf];
const empresa = () => todos.get(perfil.cidade);
const licitacoes = (n) => plural(n, 'licitação', 'licitações');

/* ---------- lista ---------- */

function recalcular() {
  const origem = empresa();
  avaliadas = dados.licitacoes.map((l) => {
    const a = avaliar(l, perfil, estradas[l.ibge]);
    return { l, a: { ...a, facil: facilidade(l, a.dias) }, busca: normalizar(`${l.titulo ?? ''} ${l.objeto} ${l.orgao} ${l.unidade} ${l.municipio} ${l.numero}`) };
  });
  limite = PAGINA;
  $('empresa-resumo').textContent = primeiraVez ? 'Sua empresa' : `${origem ? origem.nome + (origem.uf === vista.uf ? '' : `/${origem.uf}`) : 'Escolha a cidade'}, ${perfil.termos.length ? plural(perfil.termos.length, 'termo', 'termos') : 'sem ramo'}`;
  desenhar();
}

function filtrar(...sem) {
  const serve = lerBusca($('texto').value), v = escolha();
  return avaliadas.filter((x) => passa(x, v, sem) && (!revendo || descartadas.has(x.l.id)) && serve(x.busca));
}

const ordemValor = (x, y, falta) => { const a = valorReal(x.l) ?? falta, b = valorReal(y.l) ?? falta; return a === b ? 0 : a - b; };
const ORDENS = {
  nota: (x, y) => y.a.nota - x.a.nota || (x.a.dias ?? 999) - (y.a.dias ?? 999),
  facil: (x, y) => y.a.facil.pontos - x.a.facil.pontos || (x.a.dias === null) - (y.a.dias === null) || ordemValor(x, y, Infinity) || y.a.nota - x.a.nota,
  menor: (x, y) => ordemValor(x, y, Infinity) || y.a.nota - x.a.nota,
  valor: (x, y) => ordemValor(y, x, -1) || y.a.nota - x.a.nota,
  novas: (x, y) => novaHa(x.l) - novaHa(y.l) || y.a.nota - x.a.nota,
  prazo: (x, y) => (x.a.dias ?? 9999) - (y.a.dias ?? 9999),
  km: (x, y) => (x.a[porCidade() ? 'km' : vista.modo] ?? 9999) - (y.a[porCidade() ? 'km' : vista.modo] ?? 9999) || y.a.nota - x.a.nota,
};

let pedido = 0;
function mudarVista(mudanca) {
  Object.assign(vista, mudanca);
  limite = PAGINA;
  guardarVista();
  // Arrastar um cursor dispara muitas mudanças: desenha uma vez por quadro.
  if (document.hidden) desenhar();
  else { cancelAnimationFrame(pedido); pedido = requestAnimationFrame(desenhar); }
}

function desenhar() {
  const publico = publicoDe(vista);
  if (!$('publicos').children.length) $('publicos').append(...PUBLICOS.map((p) => botao(p.nome, () => mudarVista({ ...p.filtros, ordem: p.ordem }))));
  PUBLICOS.forEach((p, n) => { $('publicos').children[n].ariaPressed = String(p === publico); });
  for (const id of ['prazo', 'exigencia', 'modalidade', 'fonte', 'publicada', 'ordem']) $(id).value = vista[id];
  $('ramo').ariaPressed = String(vista.ramo);
  const rotulo = (id, texto, ativo) => { $(id).querySelector('span').textContent = texto; $(id).classList.toggle('ativo', ativo); };
  rotulo('abrir-mapa', porCidade() ? textoCidades() : textoLimite() ? `Até ${textoLimite()}` : 'Estado todo', porCidade() || Boolean(textoLimite()));
  rotulo('abrir-valor', textoValor(vista), vista.minimo !== null || vista.maximo !== null);
  const outros = [vista.modalidade, vista.fonte, vista.publicada].filter(Boolean).length;
  rotulo('abrir-mais', outros ? `Mais (${outros})` : 'Mais', outros > 0);
  $('prazo').classList.toggle('ativo', vista.prazo > 0);
  $('exigencia').classList.toggle('ativo', vista.exigencia !== FILTROS.exigencia);
  $('limpar').hidden = publico === PUBLICOS[0] && !porCidade() && !textoLimite() && !outros && !vista.cidade && !$('texto').value;

  const lista = filtrar().sort(ORDENS[vista.ordem] ?? ORDENS.nota);
  $('contagem').textContent = licitacoes(lista.length);
  desenharAvisos(lista);
  $('lista').replaceChildren(...lista.slice(0, limite).map(cartao));
  $('mais').hidden = lista.length <= limite;
  $('vazio').hidden = lista.length > 0;
  if (!lista.length) desenharVazio();
  desenharValor(vista, filtrar('valor').map(({ l }) => valorReal(l)).filter((v) => v !== null));
  desenharMapa(lista);
  if (!escolhidaNoEndereco()) mostrar(null);
  marcar();
}

function desenharAvisos(lista) {
  const avisos = [];
  if (vista.cidade) avisos.push(el('button', { type: 'button', className: 'ficha', ariaLabel: `Só ${municipios.get(vista.cidade).nome}. Tirar este filtro`, onclick: () => mudarVista({ cidade: null }) }, `Só ${municipios.get(vista.cidade).nome}`, icone('fechar')));
  else if (textoLimite() && lista.length) {
    const alem = filtrar('alcance').length - lista.length;
    if (alem) avisos.push(botao(`Mais ${alem.toLocaleString('pt-BR')} além de ${textoLimite()}`, () => mudarVista({ [vista.modo]: null }), 'texto'));
  }
  const fora = avaliadas.filter(({ l }) => descartadas.has(l.id)).length;
  if (revendo) avisos.push(botao('Voltar à lista normal', () => { revendo = false; mudarVista({}); }, 'texto'));
  else if (fora) avisos.push(botao(`Rever ${plural(fora, 'descartada', 'descartadas')}`, () => { revendo = true; mudarVista({}); }, 'texto'));
  $('avisos-lista').replaceChildren(...avisos);
}

function desenharMapa(lista) {
  const origem = empresa();
  if (!mapa || !origem) return;
  const todas = filtrar('alcance', 'cidade'), marcas = new Map();
  for (const { l } of todas) if (municipios.has(l.ibge)) marcas.set(l.ibge, (marcas.get(l.ibge) ?? 0) + 1);
  const com = todas.filter(({ a }) => a.km !== null);
  mapa.desenhar({ vista, estradas, origem, marcas, distancias: { km: com.map(({ a }) => a.km), min: com.map(({ a }) => a.min) } });
  $('ver-lista').textContent = lista.length ? `Ver ${licitacoes(lista.length)}` : 'Voltar à lista';
}

const SOLTAR = {
  alcance: [() => (porCidade() ? { modo: 'km', km: null } : { [vista.modo]: null }), () => (porCidade() ? 'Ver o estado todo' : `Ver além de ${textoLimite()}`)],
  valor: [() => ({ minimo: null, maximo: null }), () => 'Ver qualquer valor'],
  prazo: [() => ({ prazo: 0 }), () => 'Ver qualquer prazo'],
  exigencia: [() => ({ exigencia: FILTROS.exigencia }), () => 'Ver qualquer exigência'],
  cidade: [() => ({ cidade: null }), () => 'Ver outras cidades'],
  modalidade: [() => ({ modalidade: '' }), () => 'Ver qualquer modalidade'],
  publicada: [() => ({ publicada: 0 }), () => 'Ver as mais antigas'],
  fonte: [() => ({ fonte: '' }), () => 'Ver todas as fontes'],
  ramo: [() => ({ ramo: false }), () => 'Ver todos os ramos'],
};
function desenharVazio() {
  const v = $('vazio');
  if (!dados.licitacoes.length) {
    const demora = vista.uf === 'SC' ? 'A primeira busca leva de 10 a 15 minutos, porque um dos portais pede pausas entre acessos. As licitações vão aparecendo antes do fim.' : 'A primeira busca de cada estado leva de 1 a 10 minutos, conforme o tamanho dele e o movimento do portal. Depois, os dados ficam guardados.';
    const falhou = !coletando && !$('erros').hidden;
    v.replaceChildren(...(coletando ? [el('h2', { className: 'carregando', textContent: `Buscando as licitações ${estado().de}` }), el('p', { textContent: demora })]
      : [el('h2', { textContent: falhou ? 'A busca não trouxe nada' : `Ainda não há licitações ${estado().de}` }), el('p', { textContent: falhou ? 'O motivo está no alto da tela.' : demora }), botao(falhou ? 'Tentar de novo' : 'Buscar licitações', coletar, 'principal')]));
    return;
  }
  if (porCidade() && !vista.cidades.length) {
    v.replaceChildren(el('h2', { textContent: 'Cadastre as cidades em que quer participar' }), el('p', { textContent: 'A lista mostra só as licitações delas. O cadastro fica guardado neste navegador.' }), botao('Adicionar cidade', () => irAoMapa(true), 'principal'));
    return;
  }
  // Só oferece soltar os filtros que de fato trazem resultado, com a quantidade à vista.
  const saidas = Object.entries(SOLTAR).map(([nome, [mudanca, texto]]) => ({ n: filtrar(nome).length, mudanca, texto })).filter((s) => s.n).sort((x, y) => x.n - y.n).slice(0, 3);
  v.replaceChildren(el('h2', { textContent: 'Nenhuma licitação assim agora' }),
    el('p', { textContent: saidas.length ? 'Solte um dos filtros para ver mais:' : 'Os filtros juntos não deixam passar nada.' }),
    el('div', { className: 'botoes' }, saidas.length ? saidas.map((s) => botao(`${s.texto()} (${s.n.toLocaleString('pt-BR')})`, () => mudarVista(s.mudanca()))) : botao('Limpar filtros', limparFiltros)));
}

function cartao({ l, a }) {
  return el('li', {}, el('a', { href: `#${encodeURIComponent(l.id)}`, className: 'cartao' },
    el('strong', { className: 'titulo-cartao', textContent: oQueEh(l.objeto, l.municipio) }),
    el('span', { className: `nota ${a.nivel}`, title: NIVEIS[a.nivel], style: `--n:${a.nota}` }, el('span', { className: 'so-leitor', textContent: 'Nota ' }), el('span', { textContent: a.nota })),
    el('span', { className: 'suave', textContent: [l.municipio ?? 'Município não identificado', percurso(a)].filter(Boolean).join(', ') }),
    el('span', { className: 'resumo-cartao' },
      el('span', { className: valorReal(l) === null ? 'suave' : 'valor', textContent: valorCurto(l) }),
      el('span', { className: a.dias !== null && a.dias < 3 ? 'urgente' : 'suave', textContent: faltam(a.dias) || 'Prazo não identificado' }),
      novaHa(l) < 2 && el('span', { className: 'selo novo', textContent: 'Nova' }),
      EXIGENCIA[a.facil.nivel] && el('span', { className: `selo ${a.facil.nivel === 'facil' ? 'bom' : 'neutro'}`, textContent: EXIGENCIA[a.facil.nivel] }),
      minhas.has(l.id) && el('span', { className: 'salva' }, icone('salva'), 'Salva'))));
}

/* ---------- detalhe ---------- */

const escolhidaNoEndereco = () => { const id = decodeURIComponent(location.hash.slice(1)); return id ? avaliadas.find(({ l }) => l.id === id) : undefined; };

function marcar() {
  for (const c of document.querySelectorAll('.cartao')) c.ariaCurrent = decodeURIComponent(c.hash.slice(1)) === mostrada?.l.id ? 'true' : null;
}

function navegar(evento) {
  const x = escolhidaNoEndereco(), vendo = document.body.classList.contains('vendo');
  if (x && !vendo) { rolagem = scrollY; veioDaLista = Boolean(evento); }
  document.body.classList.toggle('vendo', Boolean(x));
  mostrar(x ?? null);
  if (largo.matches) $('direita').scrollTop = 0;
  else if (x) { scrollTo(0, 0); $('detalhe').focus({ preventScroll: true }); } else scrollTo(0, rolagem);
  marcar();
}

const voltar = () => { if (!largo.matches && veioDaLista) history.back(); else location.hash = ''; };
const rota = (para) => `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${encodeURIComponent(`${empresa()?.nome}, ${empresa()?.uf}`)}&destination=${encodeURIComponent(`${para}, ${vista.uf}`)}`;
const fato = (nome, valor, classe = '', extra = '') => el('div', {}, el('dt', { textContent: nome }), el('dd', { className: classe, textContent: valor }), extra && el('dd', { className: 'suave' }, extra));

function mostrar(x) {
  if (x && mostrada && x.l.id === mostrada.l.id && x.a === mostrada.a) return;
  mostrada = x ?? null;
  const d = $('detalhe');
  if (!x) { d.replaceChildren(); return; }
  const { l, a } = x;
  const objeto = el('h2', { textContent: semGritar(l.objeto, l.municipio).replace(/^./u, (c) => c.toUpperCase()), className: l.objeto.length > 220 ? 'cortado' : '' });
  const corpo = el('div', { className: 'corpo' });
  const facil = a.facil.nivel;
  const exigencia = { facil: ['Fácil', 'bom'], media: ['Médio', ''], exigente: ['Exigente', 'atencao'] }[facil];
  const partes = [
    el('button', { type: 'button', className: 'voltar texto', onclick: voltar }, icone('voltar'), el('span', { className: 'so-estreito', textContent: 'Voltar à lista' }), el('span', { className: 'so-largo', textContent: 'Voltar ao mapa' })),
    el('p', { className: 'suave', textContent: [l.modalidade, l.numero && `nº ${l.numero}`, l.orgao].filter(Boolean).join(', ') }),
    objeto,
    objeto.className && botao('Mostrar texto completo', (ev) => { objeto.className = ''; ev.currentTarget.remove(); }, 'texto'),
    el('dl', { className: 'fatos' },
      fato('Valor estimado', valorCurto(l), valorReal(l) === null ? '' : 'grande'),
      fato('Enviar proposta até', l.prazo ? dataLimite(l.prazo) : 'Não identificado', a.dias !== null && a.dias < 3 ? 'urgente' : '', faltam(a.dias)),
      fato('Local', l.municipio ?? 'Não identificado', '', a.km ? linkFora(percurso(a), rota(l.municipio)) : percurso(a)),
      fato('Para atender', exigencia[0], exigencia[1], 'Estimativa')),
    el('div', { className: 'botoes portais' }, botaoSalvar(l), !minhas.has(l.id) && botaoDescartar(l), Object.entries(l.links).map(([nome, href]) => linkFora(nome, href))),
    barraDeAbas(abasDe(l, a), aba, corpo, (id) => { aba = id; }), corpo,
  ];
  d.replaceChildren(...partes.filter(Boolean));

}

const abasDe = (l, a) => [
  ['resumo', 'Resumo', () => abaResumo(l, a)],
  ['participar', 'Como participar', () => comoParticipar(l, l.prazo ? new Date(Date.parse(l.prazo) - 3 * 3_600_000).toISOString().slice(0, 16) : '')],
  ...(!l.pncp ? [] : [['itens', 'Itens e preços', () => comDetalhe(l, (d) => painelItens(l.id, d.itens, { registro: /registros? de pre[cç]o/i.test(`${l.objeto} ${l.complemento ?? ''}`), uf: vista.uf, ufEmpresa: empresa()?.uf }))],
  ['edital', 'Edital com IA', () => painelAnalise(l.pncp, () => perfil.descricao)]]),
];

/* ---------- salvar ---------- */

function botaoDescartar(l) {
  const fora = descartadas.has(l.id);
  return botao(fora ? 'Voltar para a lista' : 'Não interessa', () => {
    descartar(l.id, !fora);
    location.hash = '';
    mudarVista({});
    recado(fora ? 'Voltou para a lista.' : 'Saiu da lista.', { texto: 'Desfazer', fazer: () => { descartar(l.id, fora); mudarVista({}); } });
  });
}
let minhas = new Set();
async function lerMinhas() {
  try { minhas = new Set((await api('/api/conta')).usuario ? await api('/api/minhas/ids') : []); } catch { /* a busca funciona sem conta */ }
  $('quantas-minhas').textContent = minhas.size ? ` (${minhas.size})` : '';
}
function botaoSalvar(l) {
  if (minhas.has(l.id)) return el('a', { href: `/minhas#${encodeURIComponent(l.id)}`, className: 'como-botao salvar' }, icone('salva'), 'Salva. Abrir a ficha');
  const b = el('button', { type: 'button', className: 'principal salvar' }, icone('salvar'), 'Salvar');
  b.onclick = async () => {
    b.disabled = true;
    try {
      let s;
      const salvar = () => api(`/api/minhas?uf=${vista.uf}`, { metodo: 'POST', corpo: { id: l.id } });
      try { b.lastChild.textContent = 'Salvando…'; s = await salvar(); } catch (e) {
        if (e.status !== 401) throw e;
        if (!await pedirConta('A conta guarda suas licitações neste computador.')) return;
        s = await salvar();
      }
      await lerMinhas();
      minhas.add(s.id);
      recado('Salva em Minhas licitações, com os dados do processo.', { texto: 'Abrir a ficha', fazer: () => { location.href = `/minhas#${encodeURIComponent(s.id)}`; } });
      desenhar();
    } catch (e) { recado(e.status ? e.message : 'Não deu para salvar. Veja se o app está rodando.'); } finally { if (b.isConnected) b.replaceWith(botaoSalvar(l)); }
  };
  return b;
}

function abaResumo(l, a) {
  const motivos = a.facil.motivos.map((m) => el('li', { className: m.bom ? 'bom' : 'atencao' }, icone(m.bom ? 'sim' : 'atencao'), el('span', { textContent: m.texto })));
  return el('div', { className: 'resumo' },
    el('section', {}, el('h3', { textContent: 'O que esperar desta disputa' }),
      motivos.length ? el('ul', { className: 'motivos' }, motivos) : el('p', { textContent: 'Nada fora do comum pelo tipo, valor e objeto.' }),
      el('p', { className: 'suave', textContent: 'Estimativa pelo tipo, valor e objeto. O edital é que decide.' })),
    el('section', {}, el('h3', { textContent: `Por que a nota é ${a.nota}` }),
      a.veto.length > 0 && el('p', { className: 'aviso', textContent: `Nota zerada porque cita ${a.veto.join(', ')}.` }),
      el('dl', { className: 'partes' }, a.partes.flatMap((p) => [el('dt', { textContent: p.nome }), el('dd', {}, el('span', { textContent: p.motivo }), el('b', { textContent: `${p.pontos} de ${p.max}` }), el('i', { style: `--n:${p.pontos / p.max}` }))]))),
    l.pncp ? el('section', {}, el('h3', { textContent: 'Documentos' }), comDetalhe(l, (d) => (d.arquivos.length
      ? el('ul', { className: 'documentos' }, d.arquivos.map((x) => el('li', {}, linkFora(x.titulo, x.url), el('span', { className: 'suave', textContent: x.tipo }))))
      : el('p', { textContent: 'Nenhum documento publicado.' }))))
      : el('p', { className: 'aviso', textContent: 'Esta licitação só aparece no DOM/SC, que não publica a lista de itens nem o edital. Abra o aviso para achar o portal da disputa.' }),
    l.complemento && el('section', {}, el('h3', { textContent: l.pncp ? 'Informações do órgão' : 'Trecho do aviso' }), el('p', { textContent: l.complemento })));
}

/* ---------- empresa ---------- */

let perfilAntes;
function listarCidades() {
  $('cidade').replaceChildren(el('option', { value: '', textContent: $('estado-empresa').value ? 'Escolha' : 'Estado primeiro' }), ...[...todos.values()].filter((m) => m.uf === $('estado-empresa').value).map((m) => el('option', { value: m.ibge, textContent: m.nome })));
}
function abrirPerfil() {
  perfilAntes = perfil;
  $('perfil-titulo').textContent = primeiraVez ? 'Vamos começar' : 'Sua empresa';
  $('concluir').textContent = primeiraVez ? 'Buscar licitações' : 'Concluir';
  $('fechar-perfil').hidden = primeiraVez;
  for (const x of document.querySelectorAll('#perfil .depois')) x.hidden = primeiraVez;
  $('boas-vindas').hidden = !primeiraVez;
  $('estado-empresa').value = primeiraVez ? '' : empresa()?.uf ?? vista.uf;
  listarCidades();
  $('cidade').value = primeiraVez ? '' : perfil.cidade;
  $('termos').value = primeiraVez ? '' : perfil.termos.join('\n');
  $('excluir').value = perfil.excluir.join('\n');
  $('descricao').value = perfil.descricao;
  $('exemplo').hidden = primeiraVez || perfil.termos.join() !== PERFIL_EXEMPLO.termos.join();
  $('perfil').showModal();
}

function lerPerfil() {
  const linhas = (id) => [...new Set($(id).value.split(/[\n,;]/).map((s) => s.trim()).filter(Boolean))];
  return { cidade: $('cidade').value, termos: linhas('termos'), excluir: linhas('excluir'), descricao: $('descricao').value.trim() };
}

async function aplicarPerfil(p) {
  const mudouCidade = p.cidade !== perfil.cidade, ufAntes = empresa()?.uf;
  perfil = p;
  // Sem termos, "Meu ramo" esconderia tudo.
  if (!p.termos.length) { vista.ramo = false; guardarVista(); }
  localStorage.setItem(CHAVE, JSON.stringify(p));
  mostrada = null;
  // Empresa que muda de estado passa a ver as licitações do estado novo.
  if (empresa().uf !== ufAntes && empresa().uf !== vista.uf) return trocarEstado(empresa().uf);
  if (mudouCidade) { vista.cidade = null; await carregarEstradas(); }
  recalcular();
  navegar();
}

$('perfil').onclose = async () => {
  const novo = lerPerfil(), antes = perfilAntes;
  if (!novo.cidade) { if (primeiraVez) abrirPerfil(); return; } // o segundo Esc fecha a janela mesmo sem a cidade
  if (primeiraVez) {
    primeiraVez = false;
    await aplicarPerfil(novo);
    // Trocar de estado já busca sozinho.
    if (!dados.atualizado.pncp && !coletando) coletar();
    return;
  }
  if (Object.keys(novo).every((k) => JSON.stringify(novo[k]) === JSON.stringify(antes[k]))) return;
  await aplicarPerfil(novo);
  recado(!dados.licitacoes.length ? 'Empresa atualizada.' : `Empresa atualizada: ${plural(avaliadas.filter(({ a }) => doRamo(a)).length, 'licitação', 'licitações')} do seu ramo.`, { texto: 'Desfazer', fazer: () => aplicarPerfil(antes) });
};

/* ---------- dados ---------- */

let vezRotas = 0;
/** Mostra a distância aproximada se a rota demorar; quando ela chega, refaz a conta. */
async function carregarEstradas() {
  const vez = ++vezRotas, aviso = $('rotas');
  estradas = estimar(empresa(), [...municipios.values()]);
  const busca = fetch(`/api/estradas/${perfil.cidade}?uf=${vista.uf}`).then(async (r) => { if (!r.ok) throw new Error(); return r.json(); });
  let chegou = false, esperando = true;
  const fim = busca.then((r) => {
    if (vez !== vezRotas) return;
    chegou = true; estradas = r;
    aviso.replaceChildren();
    if (!esperando) recalcular();
  }, () => {
    if (vez !== vezRotas) return;
    chegou = true;
    aviso.replaceChildren('O serviço de rotas não respondeu. As distâncias são aproximadas.', botao('Tentar de novo', async () => { await carregarEstradas(); recalcular(); }, 'texto'));
  });
  await Promise.race([fim, new Promise((ok) => setTimeout(ok, 500))]);
  esperando = false;
  if (!chegou && vez === vezRotas) aviso.replaceChildren('Calculando as rotas. Por enquanto, as distâncias são aproximadas.');
}

async function lerRota(rota) { const r = await fetch(rota); if (!r.ok) throw new Error((await r.json()).erro); return r.json(); }
let noMapa = null, partes = 0;
async function carregar() {
  const uf = vista.uf;
  if (!todos.size) todos = new Map((await lerRota('/api/municipios')).map((m) => [m.ibge, m]));
  if (!todos.has(perfil.cidade)) perfil = { ...perfil, cidade: PERFIL_EXEMPLO.cidade };
  const [novos, desenho] = await Promise.all([lerRota(`/api/licitacoes?uf=${uf}`), noMapa === uf ? null : lerRota(`/api/mapa?uf=${uf}`)]);
  if (uf !== vista.uf) return; // já escolheram outro estado
  dados = novos;
  municipios = new Map([...todos].filter(([, m]) => m.uf === uf));
  $('estado').value = uf;
  document.title = `Licitações ${estado().de}`;
  // O diário oficial dos municípios (DOM/SC) só existe em Santa Catarina.
  $('campo-fonte').hidden = uf !== 'SC';
  if (uf !== 'SC') vista.fonte = '';
  const nomes = [...new Set(dados.licitacoes.map((l) => l.modalidade))].sort((x, y) => x.localeCompare(y, 'pt-BR'));
  $('modalidade').replaceChildren(el('option', { value: '', textContent: 'Qualquer' }), ...nomes.map((n) => el('option', { value: n, textContent: n })));
  if (!nomes.includes(vista.modalidade)) vista.modalidade = '';
  vista.cidades = vista.cidades.filter((ibge) => municipios.has(ibge));
  await carregarEstradas();
  if (uf !== vista.uf) return;
  mapa ??= criarMapa(mudarVista);
  if (desenho) { mapa.trocarEstado({ dados: desenho, municipios, estado: estado() }); noMapa = uf; }
  const quando = [dados.atualizado.pncp, dados.atualizado.domsc].filter(Boolean).sort()[0];
  $('atualizado').textContent = quando ? `Dados de ${dataHora(quando).replace(/\/\d{4}/, '')}` : '';
  recalcular();
}

/** Cada estado volta como foi deixado. Um estado novo abre inteiro, a não ser o da empresa. */
async function trocarEstado(uf) {
  const { modo, km, min, cidades } = vista, daqui = empresa()?.uf === uf;
  vista.porEstado = { ...vista.porEstado, [vista.uf]: { modo, km, min, cidades } };
  Object.assign(vista, { modo: 'km', km: daqui ? 150 : null, min: daqui ? 120 : null, cidades: [] }, vista.porEstado[uf], { uf, cidade: null });
  guardarVista();
  $('estado').value = uf;
  mostrada = null;
  location.hash = '';
  $('contagem').textContent = 'Carregando…';
  $('avisos-lista').replaceChildren();
  $('vazio').hidden = true; $('mais').hidden = true; $('limpar').hidden = true;
  $('lista').replaceChildren(...esperas());
  try {
    await carregar();
    if (uf !== vista.uf) return;
    navegar();
    if (dados.atualizado.pncp) acompanhar(); else coletar();
  } catch (e) { falhou(e); }
}

async function acompanhar(estavaRodando = false, uf = vista.uf) {
  const c = await lerRota(`/api/coleta?uf=${uf}`);
  if (uf !== vista.uf) return;
  $('erros').hidden = !c.erros.length;
  if (coletando !== c.rodando) { coletando = c.rodando; if (!dados.licitacoes.length) desenharVazio(); }
  $('coletar').disabled = c.rodando;
  $('coletar').classList.toggle('girando', c.rodando);
  $('erros').textContent = c.erros.length ? `Parte dos dados não foi atualizada.\n${c.erros.join('\n')}` : '';
  if (c.rodando) {
    // O que já chegou aparece sem esperar o fim da busca.
    if (c.partes > partes) { partes = c.partes; await carregar(); if (uf !== vista.uf) return; }
    $('atualizado').textContent = c.mensagem;
    setTimeout(acompanhar, 2000, true, uf);
  } else if (estavaRodando) {
    partes = 0;
    const antes = new Set(dados.licitacoes.map((l) => l.id));
    await carregar();
    if (uf !== vista.uf) return;
    const novas = dados.licitacoes.filter((l) => !antes.has(l.id)).length;
    recado(!antes.size && novas ? `${licitacoes(novas)} ${estado().de}.` : novas ? `${plural(novas, 'licitação nova', 'licitações novas')}.` : c.erros.length ? 'A busca não terminou. Veja o motivo no alto da tela.' : 'Nenhuma licitação nova desde a última busca.');
  }
}

async function coletar() {
  await fetch(`/api/coleta?uf=${vista.uf}`, { method: 'POST', headers: { 'x-app': 'licitacoes-sc' } });
  partes = 0;
  acompanhar(true);
}

function limparFiltros() {
  const antes = { ...vista }, texto = $('texto').value;
  $('texto').value = '';
  mudarVista({ ...ABERTA, ramo: vista.ramo, modo: porCidade() ? 'km' : vista.modo, ordem: vista.ordem });
  recado('Filtros limpos.', { texto: 'Desfazer', fazer: () => { $('texto').value = texto; mudarVista(antes); } });
}

/* ---------- controles ---------- */

// O mapa é um só: fica ao lado da lista na tela larga e numa folha própria no celular.
function acomodarMapa() {
  if (largo.matches) { $('folha').close(); $('direita').prepend($('mapa')); } else $('folha-corpo').append($('mapa'));
}
function irAoMapa(digitar) {
  if (!largo.matches) $('folha').showModal();
  else { location.hash = ''; document.body.classList.remove('vendo'); }
  // No celular, focar o campo abriria o teclado por cima do mapa.
  if (largo.matches || digitar) mapa?.focar();
}
$('abrir-mapa').onclick = () => irAoMapa(false);
for (const id of ['fechar-folha', 'ver-lista']) $(id).onclick = () => $('folha').close();

const desenharValor = ligarValor(mudarVista);
posicionarJanelas();
const opcoes = () => Object.entries(ESTADOS).sort(([, a], [, b]) => a.nome.localeCompare(b.nome, 'pt-BR')).map(([uf, { nome }]) => el('option', { value: uf, textContent: nome }));
$('estado').append(...opcoes());
$('estado-empresa').append(el('option', { value: '', textContent: 'Escolha' }), ...opcoes());
$('perfil').oncancel = (ev) => { if (primeiraVez) ev.preventDefault(); };
$('estado').value = vista.uf;
$('estado').onchange = (ev) => trocarEstado(ev.target.value);
$('estado-empresa').onchange = listarCidades;
$('empresa').onclick = abrirPerfil;
$('coletar').onclick = coletar;
$('limpar').onclick = limparFiltros;
$('ramo').onclick = () => (perfil.termos.length || vista.ramo ? mudarVista({ ramo: !vista.ramo }) : abrirPerfil());
$('texto').oninput = () => mudarVista({});
$('publicada').oninput = (ev) => mudarVista({ publicada: Number(ev.target.value) });
for (const id of ['exigencia', 'modalidade', 'fonte', 'ordem']) $(id).oninput = (ev) => mudarVista({ [id]: ev.target.value });
$('prazo').oninput = (ev) => mudarVista({ prazo: Number(ev.target.value) });
$('mais').onclick = () => { limite += PAGINA; desenhar(); };
// Passar pela lista mostra no mapa onde fica cada licitação.
$('lista').onpointerover = (ev) => { const c = ev.target.closest('.cartao'); mapa?.destacar(c && avaliadas.find(({ l }) => l.id === decodeURIComponent(c.hash.slice(1)))?.l.ibge); };
$('lista').onpointerleave = () => mapa?.destacar(null);
addEventListener('hashchange', navegar);
largo.addEventListener('change', () => { acomodarMapa(); navegar(); });

acomodarMapa();
const esperas = () => Array.from({ length: 5 }, () => el('li', { className: 'espera' }));
const falhou = (e) => {
  console.error(e);
  $('lista').replaceChildren();
  $('contagem').textContent = '';
  $('erros').hidden = false;
  $('erros').textContent = 'O servidor do app não respondeu. Veja se ele está rodando e recarregue a página.';
};
$('lista').replaceChildren(...esperas());
try {
  await Promise.all([carregar(), lerMinhas()]);
  desenhar();
  navegar();
  acompanhar();
  if (primeiraVez || pedidoInicial.has('empresa') || (pedidoInicial.has('comecando') && perfil.termos.join() === PERFIL_EXEMPLO.termos.join())) abrirPerfil();
} catch (e) {
  falhou(e);
}
