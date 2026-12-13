// Mapa do estado que também é o controle de onde participar: por distância, por tempo ou por cidades cadastradas.
import { botao, el, icone, numero, plural, svg } from './dom.js';
import { acharCidades, lerLimite } from './filtros.js';
import { duracao } from './nota.js';

const MODOS = {
  km: { nome: 'Distância', passo: 10, barra: 20, faixa: 60, texto: (v) => `${numero(v)} km`, sub: 'por estrada, saindo de' },
  min: { nome: 'Tempo de viagem', passo: 15, barra: 30, faixa: 60, texto: duracao, sub: 'de carro, saindo de' },
  cidades: { nome: 'Minhas cidades' },
};
const juntar = (nomes) => new Intl.ListFormat('pt-BR').format(nomes);
const ZOOM_MAXIMO = 8;
const TOQUE = 22; // px em volta do ponto que ainda contam como toque nele

/** `aoMudar` recebe só o que mudou nos filtros: { km }, { min }, { modo }, { cidade } ou { cidades }. O estado entra por `trocarEstado`. */
export function criarMapa(aoMudar) {
  let dados, municipios, estado, areas = new Map(), lista = [], L = 1, A = 1;
  const no = document.getElementById('mapa');
  const placa = no.querySelector('.placa'), tela = no.querySelector('.tela'), dica = no.querySelector('.dica');
  const limite = no.querySelector('#limite'), barras = no.querySelector('#barras-km'), modos = no.querySelector('.modos'), escala = no.querySelector('.escala'), proximas = no.querySelector('.proximas');
  const digitado = no.querySelector('#limite-texto'), cadastro = no.querySelector('.cadastro'), nova = no.querySelector('#nova-cidade'), retorno = no.querySelector('.cadastro .retorno');
  const terra = svg('g', { class: 'terra' }), bolhas = svg('g', { class: 'bolhas' }), quantias = svg('g', { class: 'quantias' }), nomes = svg('g', { class: 'nomes' }), deperto = svg('g', { class: 'nomes' });
  const folga = 14;
  const desenho = svg('svg', { role: 'img' });
  desenho.append(terra, bolhas, quantias, deperto, nomes);
  tela.prepend(desenho);
  let e = null, maximo = 0;

  /* ---------- zoom ---------- */

  const entre = (v, a, b) => Math.min(b, Math.max(a, v));
  const [mais, menos, tudo] = ['mais', 'menos', 'tudo'].map((x) => no.querySelector(`#zoom-${x}`));
  let zoom = 1, vx = -folga, vy = -folga, px = 1, rotulados = [];
  /** De perto, dá nome às cidades que couberem sem encostar em outro nome. As com licitação e as cadastradas vêm antes. */
  function nomearDePerto() {
    // Na visão inteira, o nome perto da borda encosta nela para não sair do quadro; com zoom, volta para cima do ponto.
    for (const t of nomes.querySelectorAll('.borda')) t.setAttribute('transform', `translate(${zoom > 1 ? t.dataset.x : dados.largura + folga} ${t.dataset.y})`);
    if (zoom < 1.8 || !e) { deperto.replaceChildren(); return; }
    const letra = parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.75, caixas = [];
    const cabe = ({ ibge, nome, sobe }) => {
      const { x, y } = dados.municipios[ibge], meia = (nome.length * letra * 0.29 + 4) * px, base = y - sobe * px, alto = letra * 1.15 * px;
      if (caixas.some((c) => Math.abs(c.x - x) < c.meia + meia && Math.abs(c.base - base) < Math.max(c.alto, alto))) return false;
      return caixas.push({ x, base, meia, alto });
    };
    rotulados.forEach(cabe);
    const ja = new Set(rotulados.map((r) => r.ibge)), peso = (m) => (e.vista.cidades.includes(m.ibge) ? 1000 : 0) + (e.marcas.get(m.ibge) ?? 0);
    const resto = [...municipios.values()].filter((m) => !ja.has(m.ibge)).sort((a, b) => peso(b) - peso(a)).map((m) => ({ ibge: m.ibge, nome: m.nome, sobe: e.marcas.has(m.ibge) ? e.raio(e.marcas.get(m.ibge)) + 6 : -3 }));
    deperto.replaceChildren(...resto.filter(cabe).map(({ ibge, nome, sobe }) => svg('text', { transform: `translate(${dados.municipios[ibge].x} ${dados.municipios[ibge].y})`, style: `--sobe:${sobe}` }, nome)));
  }
  function enquadrar() {
    if (!dados) return;
    vx = entre(vx, -folga, L - folga - L / zoom);
    vy = entre(vy, -folga, A - folga - A / zoom);
    desenho.setAttribute('viewBox', `${vx} ${vy} ${L / zoom} ${A / zoom}`);
    // Um "px" do mapa: mantém letras e pontos do mesmo tamanho em qualquer largura e zoom.
    const { clientWidth: w, clientHeight: h } = tela;
    if (w && h) { px = Math.max(L / w, A / h) / zoom; desenho.style.setProperty('--px', px); }
    nomearDePerto();
    tela.classList.toggle('ampliado', zoom > 1);
    mais.disabled = zoom >= ZOOM_MAXIMO;
    menos.disabled = zoom <= 1;
    tudo.hidden = zoom <= 1;
    esconderDica();
  }
  const noMapa = (x, y) => new DOMPoint(x, y).matrixTransform(desenho.getScreenCTM().inverse());
  /** Muda o zoom sem tirar do lugar o ponto da tela (x, y). */
  function ampliar(fator, x, y) {
    const p = noMapa(x, y), antes = zoom;
    zoom = entre(zoom * fator, 1, ZOOM_MAXIMO);
    if (zoom < 1.02) zoom = 1;
    vx = p.x - (p.x - vx) * antes / zoom;
    vy = p.y - (p.y - vy) * antes / zoom;
    enquadrar();
  }
  const noCentro = (fator) => { const r = tela.getBoundingClientRect(); ampliar(fator, r.left + r.width / 2, r.top + r.height / 2); };
  mais.onclick = () => noCentro(1.6);
  menos.onclick = () => noCentro(1 / 1.6);
  tudo.onclick = () => { zoom = 1; enquadrar(); mais.focus(); };
  desenho.addEventListener('wheel', (ev) => {
    // Com o mapa inteiro à vista, rolar para trás continua rolando a página.
    if (zoom === 1 && ev.deltaY >= 0) return;
    ev.preventDefault();
    const passo = entre(ev.deltaY * (ev.deltaMode ? 33 : 1), -150, 150);
    ampliar(Math.exp(-passo * (ev.ctrlKey ? 0.01 : 0.0025)), ev.clientX, ev.clientY);
  }, { passive: false });

  // Um dedo (ou o mouse) arrasta o mapa ampliado; dois dedos fazem a pinça.
  const dedos = new Map();
  let arrastou = false, inicio = null;
  desenho.onpointerdown = (ev) => {
    if (ev.pointerType === 'mouse' && ev.button) return;
    if (!dedos.size) { arrastou = false; inicio = [ev.clientX, ev.clientY]; }
    dedos.set(ev.pointerId, [ev.clientX, ev.clientY]);
  };
  function mover(ev) {
    const antes = dedos.get(ev.pointerId);
    if (!antes) return false;
    const agora = [ev.clientX, ev.clientY], outro = [...dedos].find(([id]) => id !== ev.pointerId)?.[1];
    if (!outro && !arrastou && (zoom === 1 || Math.hypot(agora[0] - inicio[0], agora[1] - inicio[1]) < 6)) return false;
    if (!arrastou || outro) desenho.setPointerCapture(ev.pointerId);
    arrastou = true;
    dedos.set(ev.pointerId, agora);
    const meio = (p) => (outro ? [(p[0] + outro[0]) / 2, (p[1] + outro[1]) / 2] : p), de = noMapa(...meio(antes)), para = noMapa(...meio(agora));
    vx += de.x - para.x;
    vy += de.y - para.y;
    enquadrar();
    if (outro) {
      const abertura = (p) => Math.max(10, Math.hypot(p[0] - outro[0], p[1] - outro[1]));
      ampliar(abertura(agora) / abertura(antes), ...meio(agora));
    }
    return true;
  }
  for (const fim of ['pointerup', 'pointercancel']) addEventListener(fim, (ev) => dedos.delete(ev.pointerId));
  new ResizeObserver(enquadrar).observe(tela);

  modos.append(...Object.entries(MODOS).map(([id, m]) => botao(m.nome, () => aoMudar({ modo: id, cidade: null }))));
  limite.oninput = () => { const v = Number(limite.value); aoMudar({ [e.vista.modo]: v >= maximo ? null : v }); };
  digitado.onfocus = () => digitado.select();
  digitado.onkeydown = (ev) => { if (ev.key === 'Enter') digitado.blur(); };
  // O que não der para ler volta ao valor que já valia.
  digitado.onchange = () => { const v = lerLimite(digitado.value, e.vista.modo); aoMudar(v === undefined ? {} : { [e.vista.modo]: v >= maximo ? null : v }); };

  /* ---------- cidades cadastradas ---------- */

  const nomeDe = (ibge) => municipios.get(ibge).nome;
  const mudarCidades = (cidades, texto, desfazer) => {
    const antes = e.vista.cidades;
    aoMudar({ cidades, cidade: null });
    retorno.replaceChildren(texto, ...(desfazer ? [botao('Desfazer', () => { aoMudar({ cidades: antes, cidade: null }); retorno.replaceChildren(); nova.focus(); }, 'texto')] : []));
  };
  const alternar = (ibge) => (e.vista.cidades.includes(ibge)
    ? mudarCidades(e.vista.cidades.filter((x) => x !== ibge), `${nomeDe(ibge)} saiu da lista.`, true)
    : mudarCidades([...e.vista.cidades, ibge], `${nomeDe(ibge)} entrou na lista.`));
  function adicionar() {
    const { achadas, duvida, faltou } = acharCidades(nova.value, lista), novas = [...new Set(achadas)].filter((x) => !e.vista.cidades.includes(x));
    const avisos = [
      novas.length && `${novas.length > 3 ? plural(novas.length, 'cidade', 'cidades') : juntar(novas.map(nomeDe))} ${novas.length > 1 ? 'entraram' : 'entrou'} na lista.`,
      !novas.length && achadas.length && `${juntar(achadas.map(nomeDe))} já ${achadas.length > 1 ? 'estão' : 'está'} na lista.`,
      ...[...duvida.map((d) => d.parte), ...faltou].map((f) => `Não achei "${f}" ${estado.em}.`),
      duvida.length && 'Seria uma destas?',
    ].filter(Boolean).join(' ');
    // Fica no campo só o que ainda precisa de correção.
    nova.value = [...duvida.map((d) => d.parte), ...faltou].join(', ');
    if (novas.length) mudarCidades([...e.vista.cidades, ...novas], avisos); else retorno.replaceChildren(avisos);
    retorno.append(...duvida.flatMap((d) => d.ibges.slice(0, 5)).filter((x) => !e.vista.cidades.includes(x)).map((ibge) => botao(nomeDe(ibge), () => { nova.value = ''; alternar(ibge); nova.focus(); }, 'texto')));
  }
  cadastro.querySelector('form').onsubmit = (ev) => { ev.preventDefault(); adicionar(); nova.focus(); };
  // Escolher uma sugestão já adiciona; enquanto se digita, não ("Itá" não pode atrapalhar "Itajaí").
  nova.oninput = (ev) => { if (!ev.inputType || ev.inputType === 'insertReplacementText') { if (nova.value) adicionar(); } };

  function desenharCadastro({ vista, estradas, origem, marcas }) {
    const foco = cadastro.querySelector('.minhas').contains(document.activeElement);
    cadastro.querySelector('.minhas').replaceChildren(...[...vista.cidades].sort((x, y) => (estradas[x]?.[0] ?? Infinity) - (estradas[y]?.[0] ?? Infinity)).map((ibge) => {
      const q = marcas.get(ibge) ?? 0, ver = botao('', () => aoMudar({ cidade: vista.cidade === ibge ? null : ibge }), 'cidade');
      ver.append(el('b', { textContent: nomeDe(ibge) }), el('span', { textContent: ibge === origem.ibge ? 'aqui' : `${estradas[ibge]?.[0] ?? '–'} km` }), el('span', { className: `quantas ${q ? '' : 'zero'}`, ariaLabel: q ? plural(q, 'licitação', 'licitações') : 'nenhuma licitação', textContent: q }));
      ver.ariaPressed = String(vista.cidade === ibge);
      ver.disabled = !q;
      const tirar = el('button', { type: 'button', className: 'so-icone', ariaLabel: `Tirar ${nomeDe(ibge)}`, title: 'Tirar da lista', onclick: () => alternar(ibge) }, icone('fechar'));
      return el('li', {}, ver, tirar);
    }));
    if (foco) nova.focus();
  }

  function trocarEstado(novo) {
    ({ dados, municipios, estado } = novo);
    lista = [...municipios.values()];
    [L, A] = [dados.largura + 2 * folga, dados.altura + 2 * folga];
    areas = new Map(Object.entries(dados.municipios).map(([ibge, m]) => [ibge, svg('path', { d: m.d, 'data-ibge': ibge })]));
    terra.replaceChildren(...areas.values());
    for (const g of [bolhas, quantias, nomes, deperto]) g.replaceChildren();
    no.querySelector('#nomes-cidades').replaceChildren(...lista.map((m) => el('option', { value: m.nome })));
    // No celular, estado comprido ganha um quadro mais alto.
    tela.style.setProperty('--proporcao', entre(L / A, 0.9, 1.5));
    retorno.replaceChildren();
    nova.value = '';
    e = null;
    zoom = 1;
    enquadrar();
  }

  function desenhar(situacao) {
    e = situacao;
    const { vista, estradas, origem, marcas, distancias } = e, porCidade = vista.modo === 'cidades', modo = porCidade ? 'km' : vista.modo;
    const m = MODOS[modo], n = modo === 'km' ? 0 : 1, teto = porCidade ? null : vista[modo];
    const distancia = (ibge) => estradas[ibge]?.[n] ?? Infinity, todas = Object.values(estradas).map((x) => x[n]), menorDistancia = Math.min(...todas, Infinity);
    maximo = Math.max(2, Math.ceil(Math.max(...todas, 0) / m.passo)) * m.passo;
    const ate = teto === null ? maximo : Math.min(teto, maximo), todo = ate >= maximo;
    const alcanca = (ibge) => (porCidade ? vista.cidades.includes(ibge) : todo || distancia(ibge) <= ate), quantas = vista.cidades.length;

    if (porCidade) placa.replaceChildren(el('strong', { textContent: quantas === 1 ? nomeDe(vista.cidades[0]) : quantas ? `${quantas} cidades` : 'Minhas cidades' }), el('span', { textContent: 'Toque no mapa para incluir ou tirar' }));
    else placa.replaceChildren(el('strong', { textContent: todo ? 'Estado todo' : `Até ${m.texto(ate)}` }), el('span', { textContent: todo ? `Distâncias a partir de ${origem.nome}` : `${m.sub} ${origem.nome}` }));
    [...modos.children].forEach((b, i) => { b.ariaPressed = String(Object.keys(MODOS)[i] === vista.modo); });

    // As cores vão da cidade mais perto à mais longe. Em estado distante, partem da mais próxima dele.
    const base = menorDistancia > 60 ? menorDistancia : 0, faixa = Math.max(m.faixa, (maximo - base) / 11);
    for (const [ibge, area] of areas) {
      area.setAttribute('class', !alcanca(ibge) ? 'fora' : porCidade ? 'f0' : `f${Math.min(5, Math.floor((distancia(ibge) - base) / faixa))}`);
    }
    const maior = Math.max(1, ...marcas.values());
    // Com muitas cidades marcadas, pontos menores para não virar um borrão.
    const [menorR, maiorR] = marcas.size > 150 ? [2.5, 11] : marcas.size > 60 ? [3.5, 13] : [4.5, 17];
    const raio = (q) => menorR + (Math.min(maiorR, 7 + maior) - menorR) * Math.sqrt((q - 1) / Math.max(1, maior - 1));
    e.raio = raio;
    const numeros = [];
    bolhas.replaceChildren(...[...marcas].sort((x, y) => y[1] - x[1]).map(([ibge, q]) => {
      const { x, y } = dados.municipios[ibge], r = raio(q);
      const classe = [!alcanca(ibge) && 'fora', vista.cidade === ibge && 'escolhida', ibge === origem.ibge && 'origem'].filter(Boolean).join(' ');
      const g = svg('g', { transform: `translate(${x} ${y})`, class: classe, 'data-ibge': ibge });
      g.append(svg('circle', { style: `--r:${r.toFixed(1)}` }));
      // O número vai numa camada acima de todos os pontos, para um vizinho não o cobrir.
      if (r >= 9) numeros.push(svg('text', { transform: `translate(${x} ${y})`, class: classe }, String(q)));
      return g;
    }));
    quantias.replaceChildren(...numeros);

    // A empresa pode ser de outro estado: aí não há ponto dela neste mapa.
    const aqui = dados.municipios[origem.ibge];
    rotulados = [];
    const nomear = (m, classe) => {
      const { x, y } = dados.municipios[m.ibge], acima = (marcas.has(m.ibge) ? raio(marcas.get(m.ibge)) : 4) + 6, naBorda = x > dados.largura * 0.86;
      rotulados.push({ ibge: m.ibge, nome: m.nome, sobe: acima });
      return svg('text', { class: `${classe} ${naBorda ? 'borda' : ''}`, transform: `translate(${x} ${y})`, 'data-x': x, 'data-y': y, style: `--sobe:${acima}` }, m.nome);
    };
    // Cidades grandes só para dar orientação; some a que ficaria colada na sua.
    const rotulos = [...municipios.values()].filter((m) => dados.referencias.includes(m.ibge) && (!aqui || Math.hypot(dados.municipios[m.ibge].x - aqui.x, dados.municipios[m.ibge].y - aqui.y) > 110));
    nomes.replaceChildren(...rotulos.map((m) => nomear(m, '')), ...(!aqui || marcas.has(origem.ibge) ? [] : [svg('circle', { class: 'sede', cx: aqui.x, cy: aqui.y })]), ...(aqui ? [nomear(origem, 'origem')] : []));
    nomearDePerto();

    no.classList.toggle('por-cidade', porCidade);
    cadastro.hidden = !porCidade;
    digitado.value = todo ? '' : m.texto(ate);
    digitado.setAttribute('aria-label', modo === 'km' ? 'Distância máxima, em km' : 'Tempo máximo de viagem');
    if (porCidade) {
      desenharCadastro(e);
      desenho.setAttribute('aria-label', `Mapa ${estado.de} com ${plural(quantas, 'cidade marcada', 'cidades marcadas')}.`);
      proximas.hidden = true;
      esconderDica();
      return;
    }

    Object.assign(limite, { min: m.passo, max: maximo, step: m.passo, value: ate });
    limite.setAttribute('aria-valuetext', todo ? 'Estado todo' : `Até ${m.texto(ate)}`);
    const fracao = (v) => Math.max(0, (v - m.passo) / (maximo - m.passo));
    limite.parentElement.style.setProperty('--ate', fracao(ate));
    const barra = m.barra * Math.ceil(maximo / (m.barra * 40)), caixas = Array(Math.ceil(maximo / barra)).fill(0);
    for (const d of distancias[vista.modo]) caixas[Math.min(caixas.length - 1, Math.max(0, Math.ceil(d / barra) - 1))] += 1;
    const alta = Math.max(1, ...caixas);
    barras.replaceChildren(...caixas.map((q, i) => el('i', { className: i * barra < ate ? 'dentro' : '', style: `height:${q ? Math.max(6, (q / alta) * 100) : 0}%` })));
    // Menos números na régua quando a letra é grande ou o espaço é curto.
    let passo = vista.modo === 'km' ? 100 : 120;
    const cabem = (barras.clientWidth || innerWidth - 76) / (parseFloat(getComputedStyle(document.documentElement).fontSize) * 2.6);
    while (maximo / passo > cabem) passo *= 2;
    escala.replaceChildren(...Array.from({ length: Math.floor((maximo - passo * 0.6) / passo) }, (_, i) => (i + 1) * passo).map((v) => el('span', { textContent: vista.modo === 'km' ? v : `${v / 60} h`, style: `left:${fracao(v) * 100}%` })), el('span', { textContent: 'Todo', style: 'left:100%' }));

    const dentro = [...marcas].filter(([ibge]) => alcanca(ibge));
    desenho.setAttribute('aria-label', `Mapa ${estado.de}. ${plural(dentro.length, 'cidade', 'cidades')} com licitação ${todo ? 'no estado' : `até ${m.texto(ate)} de ${origem.nome}`}.`);
    dentro.sort((x, y) => Math.min(distancia(x[0]), 1e6) - Math.min(distancia(y[0]), 1e6));
    proximas.hidden = !dentro.length;
    proximas.lastElementChild.replaceChildren(...dentro.slice(0, 6).map(([ibge, q]) => {
      const b = botao('', () => aoMudar({ cidade: vista.cidade === ibge ? null : ibge }), 'cidade');
      b.append(el('b', { textContent: municipios.get(ibge).nome }), el('span', { textContent: ibge === origem.ibge ? 'aqui' : estradas[ibge] ? m.texto(distancia(ibge)) : 'sem rota' }), el('span', { className: 'quantas', ariaLabel: plural(q, 'licitação', 'licitações'), textContent: q }));
      b.ariaPressed = String(vista.cidade === ibge);
      return b;
    }));
    esconderDica();
  }

  const esconderDica = () => { dica.hidden = true; no.querySelector('.alvo')?.classList.remove('alvo'); };
  function mostrarDica(ibge) {
    esconderDica();
    if (!e || !municipios.has(ibge)) return;
    const m = municipios.get(ibge), p = dados.municipios[ibge], d = e.estradas[ibge], q = e.marcas.get(ibge) ?? 0;
    const t = desenho.getScreenCTM(), c = tela.getBoundingClientRect();
    dica.replaceChildren(el('strong', { textContent: m.nome }), el('span', { textContent: ibge === e.origem.ibge ? 'sua cidade' : d ? `${numero(d[0])} km, ${duracao(d[1])}` : 'sem rota de carro' }), el('span', { textContent: q ? plural(q, 'licitação', 'licitações') : 'nenhuma licitação' }),
      e.vista.modo === 'cidades' && el('span', { textContent: e.vista.cidades.includes(ibge) ? 'Toque para tirar' : 'Toque para incluir' }) || '');
    const x = t.a * p.x + t.e - c.left, y = t.d * p.y + t.f - c.top;
    // Com zoom, a cidade apontada na lista pode estar fora do quadro.
    if (x < 0 || y < 0 || x > c.width || y > c.height) return;
    dica.hidden = false;
    const meia = dica.offsetWidth / 2;
    dica.style.left = `${Math.min(c.width - meia - 4, Math.max(meia + 4, x))}px`;
    dica.style.top = `${y - 14 - dica.offsetHeight < 0 ? y + 14 : y - 14 - dica.offsetHeight}px`;
    (bolhas.querySelector(`[data-ibge="${ibge}"]`) ?? areas.get(ibge)).classList.add('alvo');
  }

  function cidadeEm(ev) {
    if (!e) return null;
    const embaixo = ev.target.closest?.('[data-ibge]')?.dataset.ibge ?? null;
    // No cadastro vale a cidade exata, mesmo sem licitação; nos outros modos, o ponto mais próximo.
    if (e.vista.modo === 'cidades') return embaixo;
    const t = desenho.getScreenCTM();
    let melhor = null, menor = TOQUE;
    for (const ibge of e.marcas.keys()) {
      const p = dados.municipios[ibge], d = Math.hypot(t.a * p.x + t.e - ev.clientX, t.d * p.y + t.f - ev.clientY);
      if (d < menor) { menor = d; melhor = ibge; }
    }
    return melhor ?? embaixo;
  }
  desenho.onpointermove = (ev) => { if (!mover(ev)) mostrarDica(cidadeEm(ev)); };
  desenho.onpointerleave = esconderDica;
  desenho.onclick = (ev) => { if (arrastou) { arrastou = false; return; } const ibge = cidadeEm(ev); if (ibge && e.vista.modo === 'cidades') alternar(ibge); else if (ibge && e.marcas.has(ibge)) aoMudar({ cidade: e.vista.cidade === ibge ? null : ibge }); };

  return { no, trocarEstado, desenhar, destacar: mostrarDica, focar: () => { const c = e?.vista.modo === 'cidades' ? nova : digitado; c.scrollIntoView({ block: 'nearest' }); c.focus(); } };
}
