// Ajuda de ponta a ponta: como participar (na busca) e o passo a passo, o lance e os modelos (em Minhas licitações).
import { api } from './conta.js';
import { botao, el, icone, lerValor, linkFora, plural, reais, recado } from './dom.js';
import { COM_VALIDADE, EMISSAO, EMPRESA } from './ficha.js';
import { avaliarLance, precoMinimo } from './lance.js';
import { MODELOS, modelo } from './modelos.js';
import { PRAZO_DUVIDA, PRAZO_RECURSO, agendaIcs, uteisAntes, uteisDepois } from './prazos.js';
import { CONFERIDO, comoDisputa, contexto, faseAtual, roteiro, tetoExclusivo } from './roteiro.js';

export const hojeBr = () => new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
const diaBr = (d) => d.slice(0, 10).split('-').reverse().join('/');
const comSemana = (d) => `${new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'UTC' })}, ${diaBr(d)}`;
const passou = (d) => d.slice(0, 10) < hojeBr();
const fonte = (f) => f && el('span', { className: 'fonte-lei' }, linkFora(f[0], f[1]));
const AVISO = `Regras federais conferidas em ${CONFERIDO}. Estados, cidades e portais podem ter as suas: o edital é que vale.`;

function janela(titulo, corpo, rodape = []) {
  const d = el('dialog', { className: 'ajuda' });
  d.ariaLabel = titulo;
  d.append(el('form', { method: 'dialog' }, el('div', { className: 'cabeca' }, el('h2', { textContent: titulo }), el('button', { type: 'button', className: 'so-icone', ariaLabel: 'Fechar', onclick: () => d.close() }, icone('fechar'))),
    el('div', { className: 'campos' }, corpo), el('div', { className: 'rodape' }, rodape.length ? rodape : [botao('Fechar', () => d.close(), 'principal')])));
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
  return d;
}

/* ---------- na busca ---------- */

const blocoDisputa = (como) => el('div', { className: 'como-disputa' }, el('h4', { textContent: como.titulo }), el('ul', { className: 'pontos-guia' }, como.pontos.map((p) => el('li', { textContent: p }))), fonte(como.fonte));

export function comoParticipar(l, prazoLocal) {
  const c = contexto({ licitacao: l }), fases = roteiro({ licitacao: l, etapa: 'analisando' }), teto = tetoExclusivo(l.publicado);
  if (/leil[aã]o/i.test(l.modalidade ?? '')) return el('p', { textContent: 'Isto é um leilão: o órgão vende e você compra. O passo a passo do app é para quem quer vender ao governo.' });
  const datas = [], comDuvida = prazoLocal && ['pregao', 'concorrencia'].includes(c.tipo);
  if (comDuvida) { const d = uteisAntes(prazoLocal, PRAZO_DUVIDA); datas.push(['Tirar dúvidas ou impugnar', `até ${comSemana(d)}`, passou(d)]); }
  if (prazoLocal) datas.push(['Enviar proposta', `até ${comSemana(prazoLocal)}, ${prazoLocal.slice(11, 16)}`, passou(prazoLocal)]);
  return el('div', { className: 'resumo guia' },
    el('p', {}, 'Nunca participou? ', el('a', { href: '/primeira', textContent: 'Veja Minha primeira licitação' }), ', que explica tudo desde o começo.'),
    datas.length > 0 && el('section', {}, el('h3', { textContent: 'Seus prazos' }), el('dl', { className: 'prazos' }, datas.flatMap(([nome, quando, foi]) => [el('dt', { textContent: nome }), el('dd', { className: foi ? 'suave' : '' }, quando, foi && ' (já passou)')])),
      comDuvida && el('p', { className: 'suave', textContent: 'O prazo de dúvidas é de 3 dias úteis antes da abertura, contado aqui pelo fim das propostas e com feriados nacionais. Confira a data no edital.' })),
    el('section', {}, el('h3', { textContent: 'Como é a disputa' }), blocoDisputa(comoDisputa(c)),
      c.registro && el('p', { textContent: 'É registro de preços: quem ganha se compromete com o preço, mas o órgão compra só o que precisar.' })),
    el('section', {}, el('h3', { textContent: 'Se a sua empresa é MEI, ME ou EPP' }), el('p', {}, `Na regra geral, itens de até ${teto.texto} são disputados só entre pequenas. Veja a reserva de cada item em "Itens e preços".`), fonte(teto.fonte)),
    el('section', {}, el('h3', { textContent: 'O caminho até receber' }), el('ol', { className: 'caminho' }, fases.map((f) => el('li', {}, el('b', { textContent: f.nome }), el('span', { className: 'suave', textContent: plural(f.passos.length, 'passo', 'passos') })))),
      el('p', { textContent: 'Salve a licitação para seguir passo a passo, com prazos, modelos de texto e ajuda na hora dos lances.' })),
    l.pncp && el('section', {}, el('h3', { textContent: 'Compras parecidas deste órgão' }), el('p', { className: 'suave', textContent: 'Quem ganhou e por quanto, nos últimos meses.' }), blocoHistorico(l)),
    el('p', { className: 'suave', textContent: AVISO }));
}

/* ---------- histórico do órgão ---------- */

const historicos = new Map();
export function blocoHistorico(l, jaAbre = false) {
  const caixa = el('div', { className: 'historico-orgao' });
  const abrir = async () => {
    caixa.replaceChildren(el('p', { className: 'suave carregando', role: 'status', textContent: 'Lendo as compras no PNCP. Costuma levar de 20 a 60 segundos.' }));
    try {
      if (!historicos.has(l.id)) historicos.set(l.id, await api(`/api/historico/${l.pncp.cnpj}?objeto=${encodeURIComponent(l.objeto.slice(0, 1000))}`));
      caixa.replaceChildren(...desenhar(historicos.get(l.id)));
      if (historicos.get(l.id).incompleto) historicos.delete(l.id);
    } catch (e) { caixa.replaceChildren(el('p', { className: 'aviso', textContent: e.status ? e.message : 'O PNCP não respondeu agora.' }), botao('Tentar de novo', abrir)); }
  };
  function desenhar(h) {
    const falta = h.incompleto && el('p', { className: 'aviso' }, h.limite ? 'O PNCP limitou as consultas e a lista está incompleta. Espere um ou dois minutos. ' : 'O PNCP deixou de responder parte dos pedidos. A lista pode estar incompleta. ', botao('Tentar de novo', abrir, 'texto'));
    const base = `${plural(h.total, 'compra', 'compras')} por pregão eletrônico e dispensa nos últimos ${h.meses} meses`;
    if (!h.compras.length) return [falta, el('p', { textContent: `${base}, nenhuma parecida com resultado publicado.` })].filter(Boolean);
    const comDesconto = h.compras.filter((c) => c.disputa && c.desconto !== null).length;
    return [falta, h.desconto !== null && el('p', {}, 'Desconto sobre o estimado: ', el('b', { textContent: `${Math.round(h.desconto * 100)}%` }), ` no meio de ${plural(comDesconto, 'compra com disputa', 'compras com disputa')}.${comDesconto < 3 ? ' É pouca amostra: use só como pista.' : ''}`),
      el('ul', { className: 'compras-orgao' }, h.compras.map((c) => el('li', {}, linkFora(c.objeto.length > 150 ? `${c.objeto.slice(0, 150).trim()}…` : c.objeto, c.link),
        el('p', {}, el('b', { textContent: reais(c.final) }), c.estimado && ` de ${reais(c.estimado)} estimados`, c.desconto > 0.005 && `, ${Math.round(c.desconto * 100)}% de desconto nos itens`),
        c.vencedores.length > 0 && el('p', { textContent: `Ganhou: ${c.vencedores.slice(0, 3).map((v) => v.nome).join('; ')}${c.vencedores.length > 3 ? ` e mais ${c.vencedores.length - 3}` : ''}` }),
        el('p', { className: 'suave', textContent: `${c.data ? diaBr(c.data) : ''}${c.disputa ? '' : ', sem disputa de lances'}${c.parcial ? ', vencedores só dos 4 primeiros itens' : ''}` })))),
      el('p', { className: 'suave', textContent: `${base}. A semelhança é pelas palavras do objeto: abra para conferir.` })].filter(Boolean);
  }
  if (jaAbre) abrir(); else caixa.append(botao('Ver compras parecidas', abrir));
  return caixa;
}

/* ---------- modelos e empresa ---------- */

export function abrirModelo(id, s, empresa, irParaEmpresa) {
  const texto = el('textarea', { rows: 16, value: modelo(id, s, empresa), spellcheck: true });
  const copiar = botao('Copiar texto', async () => {
    try { await navigator.clipboard.writeText(texto.value); copiar.textContent = 'Copiado'; } catch { texto.select(); }
  }, 'principal');
  const faltam = () => (texto.value.match(/\[[^\]]+\]/g) ?? []).length, conta = el('p', { role: 'status', className: 'suave' });
  const contar = () => { const n = faltam(); conta.textContent = n ? `${plural(n, 'trecho', 'trechos')} entre colchetes para completar.` : 'Tudo preenchido. Leia uma vez antes de enviar.'; };
  texto.oninput = contar; contar();
  const d = janela(MODELOS[id], [el('p', { textContent: 'Ponto de partida, não parecer jurídico. Complete, confira com o edital e envie pelo canal que ele indicar.' }), el('label', {}, 'Texto', texto), conta,
    !empresa.razao && el('div', {}, botao('Preencher os dados da empresa', () => { d.close(); irParaEmpresa(); }, 'texto'))], [copiar]);
}

export function abrirEmpresa(empresa, aoSalvar) {
  const campos = Object.fromEntries(EMPRESA.map((c) => {
    const e = c.tipo === 'opcao' ? el('select', {}, el('option', { value: '', textContent: 'Não informado' }), ...c.opcoes.map((o) => el('option', { value: o, textContent: o }))) : el('input', { maxLength: 300, autocomplete: 'off' });
    e.value = empresa[c.id] ?? '';
    return [c.id, e];
  }));
  const datas = Object.fromEntries(COM_VALIDADE.map((n) => [n, el('input', { type: 'date', max: '2099-12-31', value: empresa.validades?.[n] ?? '', ariaLabel: `Validade de ${n}` })]));
  const aviso = el('p', { className: 'urgente', role: 'alert' });
  const salvar = botao('Salvar', async () => {
    const pela = Object.entries(datas).find(([, e]) => e.validity.badInput);
    if (pela) { aviso.textContent = `Complete a data de ${pela[0]}.`; return; }
    salvar.disabled = true;
    try {
      const nova = await api('/api/minhas/empresa', { metodo: 'PATCH', corpo: { ...Object.fromEntries(Object.entries(campos).map(([k, e]) => [k, e.value.trim()])), validades: Object.fromEntries(Object.entries(datas).map(([k, e]) => [k, e.value])) } });
      d.close(); aoSalvar(nova); recado('Empresa salva. Os modelos e as próximas licitações já usam estes dados.');
    } catch (e) { aviso.textContent = e.status ? e.message : 'Não deu para salvar. O que você digitou continua aqui.'; salvar.disabled = false; }
  }, 'principal');
  const d = janela('Sua empresa', [
    el('div', { className: 'grade' }, EMPRESA.map((c) => el('label', {}, c.nome, campos[c.id]))),
    el('section', { className: 'certidoes' }, el('h3', { textContent: 'Validade das certidões' }), el('p', { className: 'suave', textContent: 'Preencha uma vez: a validade entra sozinha nas licitações que você salvar.' }),
      el('ul', {}, COM_VALIDADE.map((n) => el('li', {}, el('span', {}, n, EMISSAO[n] && el('span', { className: 'emitir' }, linkFora('Emitir', EMISSAO[n]))), datas[n])))),
    aviso, el('p', { className: 'suave', textContent: 'Fica só no banco deste computador.' })], [salvar]);
}

/** Certidões da empresa vencidas ou que vencem em até 15 dias. */
export function certidoesVencendo(empresa) {
  const limite = new Date(Date.now() + 15 * 86_400_000).toISOString().slice(0, 10);
  return Object.entries(empresa.validades ?? {}).filter(([, d]) => d <= limite).sort((a, b) => (a[1] < b[1] ? -1 : 1)).map(([nome, d]) => ({ nome, dia: diaBr(d), vencida: d < hojeBr() }));
}

/* ---------- agenda ---------- */

export function baixarAgenda(eventos, nome = 'licitacoes.ics') {
  const url = URL.createObjectURL(new Blob([agendaIcs(eventos)], { type: 'text/calendar' }));
  const a = el('a', { href: url, download: nome });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  recado('Agenda baixada. Abra o arquivo para pôr as datas no calendário, com aviso um dia e duas horas antes.');
}

/* ---------- passo a passo ---------- */

/** f: { anotar(campos), empresa(), irPara(aba), mudarEtapa(etapa), editarEmpresa() } */
export function abaPassos(s, f) {
  const caixa = el('div', { className: 'guia' });
  if (/leil[aã]o/i.test(s.ficha.modalidade ?? s.licitacao.modalidade ?? '')) { caixa.append(el('p', { textContent: 'Isto é um leilão: o órgão vende e você compra. O passo a passo é para quem quer vender ao governo.' })); return caixa; }
  const fases = roteiro(s, f.empresa().porte), feitos = () => s.ficha.passos ?? [];
  const atual = faseAtual(fases, feitos(), s.etapa);
  const total = fases.reduce((n, x) => n + x.passos.length, 0);
  const conta = el('p', { role: 'status' }), barra = el('progress', { max: total, ariaLabel: 'Passos feitos' });
  const contar = () => { const n = fases.flatMap((x) => x.passos).filter((p) => feitos().includes(p.id)).length; conta.textContent = `${n} de ${total} passos feitos`; barra.value = n; };

  const acoes = {
    historico: () => janela('Compras parecidas deste órgão', [blocoHistorico(s.licitacao, true)]),
    empresa: () => f.editarEmpresa(),
    'prazo-recurso': () => calcularRecurso(s, f),
  };
  const agir = (id) => { if (MODELOS[id]) abrirModelo(id, s, f.empresa(), f.editarEmpresa); else if (acoes[id]) acoes[id](); else f.irPara(id); };

  function desenharFase(x, n) {
    const resta = el('span', { className: 'suave' }), marcados = () => x.passos.filter((p) => feitos().includes(p.id)).length;
    const contarFase = () => { const m = marcados(); resta.textContent = m === x.passos.length ? 'Pronto' : `${m} de ${x.passos.length}`; d.classList.toggle('pronta', m === x.passos.length); };
    const d = el('details', { className: `fase${x === atual ? ' agora' : ''}`, open: x === atual },
      el('summary', {}, el('span', { className: 'numero', textContent: n + 1 }), el('h3', { textContent: x.nome }), x === atual && el('span', { className: 'selo-agora', textContent: 'Agora' }), resta, icone('abrir')),
      x.prazo && el('p', { className: passou(x.prazo) ? 'suave' : 'prazo-fase' }, `${passou(x.prazo) ? 'O prazo era' : 'Até'} ${comSemana(x.prazo)}${x.prazo.length > 10 ? `, ${x.prazo.slice(11, 16)}` : ''}`),
      x.como && blocoDisputa(x.como),
      el('ul', { className: 'tarefas' }, x.passos.map((p) => {
        const c = el('input', { type: 'checkbox', checked: feitos().includes(p.id), onchange: () => {
          f.anotar({ passos: c.checked ? [...feitos(), p.id] : feitos().filter((y) => y !== p.id) });
          contar(); contarFase();
          if (c.checked && marcados() === x.passos.length) avancar(x);
        } });
        return el('li', {}, el('label', { className: 'marcar' }, c, el('span', { textContent: p.texto })), el('div', { className: 'explica' }, el('p', { textContent: p.dica }),
          (p.acao || p.fonte) && el('p', { className: 'acoes-passo' }, p.acao && botao(p.acao[1], () => agir(p.acao[0]), 'texto'), fonte(p.fonte))));
      })));
    contarFase();
    return d;
  }
  /** Terminar uma fase sugere a etapa seguinte; quem decide é a pessoa. */
  function avancar(x) {
    const seguinte = { decidir: ['preparando', 'Decidido.'], proposta: ['enviada', 'Proposta pronta.'], disputa: ['disputa', 'Disputa concluída.'] }[x.id];
    if (seguinte && !['ganhou', 'perdeu', 'desistiu', seguinte[0]].includes(s.etapa)) recado(seguinte[1], { texto: { preparando: 'Mudar para Preparando proposta', enviada: 'Mudar para Proposta enviada', disputa: 'Mudar para Em disputa' }[seguinte[0]], fazer: () => f.mudarEtapa(seguinte[0]) });
  }
  contar();
  caixa.append(conta, barra, el('div', { className: 'fases' }, fases.map(desenharFase)),
    el('details', { className: 'todos-modelos' }, el('summary', { textContent: 'Todos os modelos de texto' }), el('div', { className: 'botoes' }, Object.entries(MODELOS).map(([id, nome]) => botao(nome, () => abrirModelo(id, s, f.empresa(), f.editarEmpresa))))),
    el('p', { className: 'suave', textContent: AVISO }));
  return caixa;
}

function calcularRecurso(s, f) {
  const dia = el('input', { type: 'date', max: '2099-12-31', value: hojeBr() }), saida = el('p', { role: 'status' });
  const conta = () => (dia.value >= '2000' ? uteisDepois(dia.value, PRAZO_RECURSO) : null);
  const mostrar = () => { const d = conta(); saida.replaceChildren(...(d ? ['Último dia: ', el('b', { textContent: comSemana(d) })] : ['Escolha o dia.'])); };
  dia.oninput = mostrar; mostrar();
  const d = janela('Prazo do recurso', [el('label', {}, 'Dia da ata ou do aviso no sistema', dia), saida, el('p', { className: 'suave', textContent: 'São 3 dias úteis, sem contar o primeiro. A conta usa só feriados nacionais: feriado da cidade pode mudar o dia. Veja também a hora que o sistema fecha.' })],
    [botao('Anotar na ficha', () => { const x = conta(); if (!x) return; f.anotar({ recurso: `${x}T23:59` }); d.close(); recado(`Recurso até ${diaBr(x)} anotado.`); f.irPara('passos'); }, 'principal')]);
}

/* ---------- lance ---------- */

export function abaLance(s, f) {
  const c = contexto(s, f.empresa().porte), v = s.ficha;
  if (c.tipo === 'credenciamento') return el('p', { textContent: 'Credenciamento não tem lances: o preço é o do edital.' });
  if (/desconto|t[eé]cnica|maior/i.test(v.criterio ?? '')) return el('p', { textContent: `Esta ajuda é para disputa por menor preço. Nesta, o critério é "${v.criterio}".` });
  const campo = (nome, valor, aoMudar, dica) => {
    const e = el('input', { inputMode: 'decimal', autocomplete: 'off', placeholder: 'R$', value: valor == null ? '' : reais(valor) });
    e.oninput = () => { aoMudar(lerValor(e.value)); calcular(); };
    e.onchange = () => { const n = lerValor(e.value); e.value = n === null ? '' : reais(n); };
    return { e, rotulo: el('label', {}, nome, dica && el('small', { textContent: dica }), e) };
  };
  const agora = { melhor: null, meu: v.ofertado ?? null };
  const minimo = campo('Seu mínimo', v.minimo, (n) => f.anotar({ minimo: n })), intervalo = campo('Intervalo entre lances', v.intervalo, (n) => f.anotar({ intervalo: n })), estimado = campo('Valor estimado', v.estimado, () => {}, 'Mudar aqui não altera a ficha.');
  const melhor = campo('Melhor lance da sala', null, (n) => { agora.melhor = n; }), meu = campo('Seu último lance', agora.meu, (n) => { agora.meu = n; });
  const saida = el('div', { className: 'placar', role: 'status' });
  const AVISOS = {
    empate: () => `Você está na faixa de desempate de ME e EPP (até ${c.tipo === 'pregao' ? '5' : '10'}% acima). Se quem lidera não for pequena, fique na sala: podem chamar você para cobrir.`,
    inexequivel: () => 'Abaixo de 50% do estimado: o órgão pode pedir prova de que o preço se paga. Tenha as cotações à mão.',
    'inexequivel-obra': () => 'Abaixo de 75% do estimado: em obra e engenharia, a proposta é considerada inexequível.',
    acima: () => 'Ainda acima do estimado: fechando assim, a proposta é desclassificada.',
  };
  function calcular() {
    const r = avaliarLance({ ...agora, minimo: lerValor(minimo.e.value), intervalo: lerValor(intervalo.e.value), estimado: lerValor(estimado.e.value), obra: c.obra, me: c.me && c.tipo !== 'dispensa', pregao: c.tipo === 'pregao' });
    if (!r) { saida.className = 'placar'; saida.replaceChildren(el('p', { textContent: 'Digite o melhor lance da sala para ver o que fazer.' })); return; }
    const [titulo, texto] = {
      frente: ['Você está na frente', 'Não baixe o próprio preço. Espere alguém cobrir.'],
      cobrir: [`Próximo lance: ${reais(r.proximo ?? 0)}`, `Sobram ${reais(r.folga ?? 0)} até o seu mínimo.`],
      parar: ['Pare aqui', r.proximo === null ? 'O intervalo é maior que o melhor lance. Confira os valores.' : `Cobrir exigiria ${reais(r.proximo)}, que é ${reais(-(r.folga ?? 0))} abaixo do seu mínimo.`],
      'sem-minimo': [`Para cobrir: ${reais(r.proximo ?? 0)}`, 'Você ainda não definiu o seu mínimo. Defina antes de dar o lance.'],
    }[r.situacao];
    saida.className = `placar ${r.situacao}`;
    saida.replaceChildren(el('strong', { textContent: titulo }), el('p', { textContent: texto }), r.desconto > 0 && el('p', { className: 'suave', textContent: `${(r.desconto * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% abaixo do estimado` }) || '', ...r.avisos.map((a) => el('p', { className: 'aviso', textContent: AVISOS[a]() })));
  }
  // Conta do mínimo
  const x = { custo: null, frete: null, imposto: null, margem: null }, resultado = el('p', { role: 'status' });
  const usar = botao('Usar como meu mínimo', () => { const n = precoMinimo(x); if (n === null) return; minimo.e.value = reais(n); f.anotar({ minimo: n }); calcular(); recado(`Seu mínimo agora é ${reais(n)}.`); });
  const recontar = () => { const n = precoMinimo(x); usar.disabled = n === null; resultado.replaceChildren(...(n === null ? [x.custo === null ? 'Comece pelo custo.' : 'Imposto e margem juntos precisam ser menores que 100%.'] : ['Menor preço: ', el('b', { textContent: reais(n) })])); };
  const parte = (id, nome, dica) => { const e = el('input', { inputMode: 'decimal', autocomplete: 'off', placeholder: dica }); e.oninput = () => { x[id] = lerValor(e.value); recontar(); }; return el('label', {}, nome, e); };
  recontar(); calcular();
  return el('div', { className: 'lance' }, el('p', { className: 'suave', textContent: 'Use o mesmo tipo de valor em todos os campos: ou tudo unitário, ou tudo total do item ou lote. O app não envia lances: digite no portal.' }),
    el('div', { className: 'grade' }, melhor.rotulo, meu.rotulo), saida, el('div', { className: 'grade' }, minimo.rotulo, intervalo.rotulo, estimado.rotulo),
    el('details', { open: v.minimo == null }, el('summary', { textContent: 'Calcular o meu mínimo' }), el('div', { className: 'grade' }, parte('custo', 'Custo', 'R$'), parte('frete', 'Frete e outros gastos', 'R$'), parte('imposto', 'Imposto sobre a venda (%)', 'Pergunte ao contador'), parte('margem', 'Lucro que você quer (%)', '% do preço')), resultado, usar));
}
