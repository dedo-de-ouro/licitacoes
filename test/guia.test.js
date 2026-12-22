import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco, validarEmpresa, validarFicha } from '../src/banco.js';
import { criarLeitor, janelas, resumirResultados, semelhancas } from '../src/historico.js';
import { fichaInicial } from '../src/minhas.js';
import { avaliarLance, precoMinimo } from '../public/lance.js';
import { MODELOS, modelo } from '../public/modelos.js';
import { lerBusca, normalizar, novaHa } from '../public/nota.js';
import { agendaIcs, uteisAntes, uteisDepois } from '../public/prazos.js';
import { comoDisputa, contexto, faseAtual, roteiro, tetoExclusivo } from '../public/roteiro.js';

const L = { id: 'pncp:1-1-000001/2026', objeto: 'Registro de preço de notebooks', modalidade: 'Pregão - Eletrônico', modo: 'Aberto', numero: '12', ano: 2026, processo: '', valor: 1000, prazo: '2026-12-24T09:00:00-03:00', links: {} };

test('prazos: dias úteis pulam fim de semana, feriado e, para trás, ponto facultativo', () => {
  assert.equal(uteisAntes('2026-12-24', 3), '2026-12-21');
  assert.equal(uteisAntes('2027-01-04T09:00', 3), '2026-12-28'); // pula 1/1 e 31/12
  assert.equal(uteisDepois('2026-12-22', 3), '2026-12-28'); // 23, 24 e 28
  assert.equal(uteisDepois('2026-04-01', 1), '2026-04-02');
  assert.equal(uteisDepois('2026-04-02', 1), '2026-04-06'); // Sexta-feira Santa
  assert.equal(uteisAntes('2026-02-19', 1), '2026-02-13'); // Carnaval e Cinzas
  assert.equal(uteisAntes('2026-06-05', 1), '2026-06-03'); // Corpus Christi
});

test('agenda: horário em UTC, texto escapado e linhas de até 75 bytes', () => {
  const t = agendaIcs([{ id: 'a', titulo: `Enviar proposta; ${'ação '.repeat(30)}`, data: '2026-12-24T09:00', detalhe: 'x\ny' }], 0);
  assert.match(t, /DTSTART:20261224T120000Z\r\n/);
  assert.match(t, /proposta\\;/);
  assert.match(t, /DESCRIPTION:x\\ny/);
  assert.ok(t.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  assert.match(agendaIcs([{ id: 'b', titulo: 'x', data: '2026-12-24' }], 0), /DTSTART:20261225T025900Z/);
});

test('lance: preço mínimo e o que fazer na disputa', () => {
  assert.equal(precoMinimo({ custo: 70, frete: 5, imposto: 10, margem: 15 }), 100);
  assert.equal(precoMinimo({ custo: 70, imposto: 60, margem: 40 }), null);
  assert.equal(precoMinimo({}), null);
  const base = { minimo: 80, intervalo: 1, estimado: 120 };
  assert.deepEqual(avaliarLance({ ...base, melhor: 100, meu: 105 }), { situacao: 'cobrir', proximo: 99, folga: 19, desconto: 1 - 99 / 120, avisos: [] });
  assert.equal(avaliarLance({ ...base, melhor: 80.5, meu: 90 }).situacao, 'parar');
  assert.equal(avaliarLance({ ...base, melhor: 81, meu: 90 }).situacao, 'cobrir');
  assert.equal(avaliarLance({ ...base, melhor: 100, meu: 100 }).situacao, 'frente');
  assert.equal(avaliarLance({ melhor: 100 }).situacao, 'sem-minimo');
  assert.equal(avaliarLance({ melhor: 1, intervalo: 5, minimo: 1 }).situacao, 'parar');
  assert.equal(avaliarLance({}), null);
});

test('lance: avisos de empate, preço baixo demais e acima do estimado', () => {
  const a = (x) => avaliarLance(x).avisos;
  assert.deepEqual(a({ melhor: 100, meu: 105, me: true, estimado: 120 }), ['empate']);
  assert.deepEqual(a({ melhor: 100, meu: 105.01, me: true, estimado: 120 }), []);
  assert.deepEqual(a({ melhor: 100, meu: 110, me: true, pregao: false, estimado: 120 }), ['empate']);
  assert.deepEqual(a({ melhor: 50, estimado: 100 }), ['inexequivel']);
  assert.deepEqual(a({ melhor: 70, estimado: 100, obra: true }), ['inexequivel-obra']);
  assert.deepEqual(a({ melhor: 130, estimado: 100 }), ['acima']);
});

test('roteiro: muda com a modalidade, o porte e o resultado', () => {
  const ids = (s, porte) => roteiro(s, porte).flatMap((f) => f.passos.map((p) => p.id));
  const s = { licitacao: { ...L, pncp: {} }, ficha: {}, etapa: 'analisando' };
  assert.equal(new Set(ids(s)).size, ids(s).length);
  assert.ok(ids(s).includes('impugnar') && ids(s).includes('porte') && !ids(s).includes('beneficio'));
  assert.ok(ids(s, 'ME').includes('desempate') && !ids(s, 'ME').includes('porte'));
  assert.ok(!ids(s, 'Demais').includes('desempate') && !ids(s, 'Demais').includes('porte'));
  const d = { ...s, licitacao: { ...L, modalidade: 'Dispensa' } };
  assert.ok(!ids(d).includes('impugnar') && !ids(d).includes('orgao'));
  assert.ok(ids({ ...s, etapa: 'perdeu' }).includes('vencedor') && !ids({ ...s, etapa: 'perdeu' }).includes('assinar'));
  // Todo passo passa na validação do banco.
  assert.deepEqual(validarFicha({ passos: ids(s, 'ME') }).passos, ids(s, 'ME'));
  assert.equal(contexto(s).registro, true);
  assert.equal(contexto({ licitacao: { objeto: 'Papel para a Secretaria de Obras' } }).obra, false);
  assert.equal(contexto({ licitacao: { objeto: 'Execução de obra de pavimentação' } }).obra, true);
  for (const [modo, titulo] of [['Aberto', 'Modo aberto'], ['Aberto-Fechado', 'Modo aberto e fechado'], ['Fechado-Aberto', 'Modo fechado e aberto'], ['Fechado', 'Modo fechado'], ['', 'Disputa de lances']]) assert.equal(comoDisputa(contexto({ licitacao: { ...L, modo } })).titulo, titulo);
});

test('roteiro: a fase de agora segue a etapa e o que já foi feito', () => {
  const s = { licitacao: L, ficha: {}, etapa: 'analisando' }, f = roteiro(s);
  assert.equal(faseAtual(f, [], 'analisando').id, 'decidir');
  assert.equal(faseAtual(f, f[0].passos.map((p) => p.id), 'analisando').id, 'duvidas');
  assert.equal(faseAtual(f, [], 'enviada').id, 'disputa');
  assert.equal(faseAtual(f, [], 'ganhou').id, 'contrato');
  assert.equal(faseAtual(roteiro({ ...s, etapa: 'perdeu' }), [], 'perdeu').id, 'aprender');
});

test('teto de itens exclusivos muda em 2027', () => {
  assert.equal(tetoExclusivo('2026-12-31').valor, 80_000);
  assert.equal(tetoExclusivo('2027-01-01').valor, 130_984.2);
});

test('modelos: preenche o que sabe e marca o que falta', () => {
  const s = { licitacao: { ...L, orgao: 'Prefeitura X' }, ficha: {} };
  for (const id of Object.keys(MODELOS)) assert.doesNotMatch(modelo(id, s, {}, '2026-12-22'), /undefined|null|NaN/);
  const t = modelo('esclarecimento', s, { razao: 'Loja Y', cnpj: '1' }, '2026-12-22');
  assert.match(t, /Prefeitura X/); assert.match(t, /Loja Y, CNPJ 1/); assert.match(t, /22\/12\/2026/); assert.match(t, /\[nome do representante\]/);
});

test('ficha: sugere o último dia para dúvidas, menos na dispensa', () => {
  assert.equal(fichaInicial(L).esclarecimento, '2026-12-21');
  assert.equal(fichaInicial({ ...L, modalidade: 'Dispensa' }).esclarecimento, undefined);
  assert.throws(() => validarFicha({ passos: ['<b>'] }), /passos/);
});

test('empresa: valida, guarda por conta e leva certidão válida para a licitação nova', async () => {
  assert.throws(() => validarEmpresa({}, { senha: 'x' }), /desconhecido/);
  assert.throws(() => validarEmpresa({}, { validades: { Outra: '2027-01-01' } }), /Validade/);
  const b = abrirBanco(':memory:');
  const dono = async (n) => b.quem((await b.criarConta(n, 'senha de teste')).sessao).id;
  const ana = await dono('Ana'), beto = await dono('Beto');
  b.mudarEmpresa(ana, { razao: ' Loja ', validades: { 'Certidão federal (CND)': '2099-01-01', 'Regularidade do FGTS (CRF)': '2020-01-01' } });
  assert.equal(b.mudarEmpresa(ana, { cnpj: '1' }).razao, 'Loja');
  assert.deepEqual(b.empresa(beto), { validades: {} });
  const docs = b.salvar(ana, L, 'SC', fichaInicial(L)).ficha.documentos;
  const doc = (n) => docs.find((d) => d.nome === n);
  assert.deepEqual([doc('Certidão federal (CND)').ok, doc('Regularidade do FGTS (CRF)').ok, doc('Regularidade do FGTS (CRF)').validade], [true, false, '2020-01-01']);
});

test('busca: palavras em qualquer ordem, trecho exato e exclusão', () => {
  const alvo = normalizar('Aquisição de cadeira de rodas, Prefeitura de Chapecó'), b = (t) => lerBusca(t)(alvo);
  assert.ok(b('chapeco cadeira') && b('"cadeira de rodas"') && b('') && b('  ') && b('cadeira -mesa') && b('cadeira -') && b('"cadeira'));
  assert.ok(!b('cadeira -rodas') && !b('"rodas de cadeira"') && !b('cadeira mesa'));
  const agora = Date.parse('2026-12-22T01:00:00Z'); // ainda dia 21 no Brasil
  assert.equal(novaHa({ publicado: '2026-12-21T10:00:00' }, agora), 0);
  assert.equal(novaHa({ publicado: '2026-12-19' }, agora), 2);
  assert.equal(novaHa({}, agora), Infinity);
});

test('histórico: um pedido por vez, e para quando o portal limita', async () => {
  let juntos = 0, maximo = 0, feitos = 0, hora = 0;
  const pedir = async () => { feitos++; maximo = Math.max(maximo, ++juntos); await new Promise((r) => setTimeout(r, 2)); juntos--; return feitos === 3 ? new Response('', { status: 429, headers: { 'retry-after': '30' } }) : Response.json(feitos); };
  const ler = criarLeitor({ pedir, pausa: 1, agora: () => hora });
  const r = await Promise.allSettled([1, 2, 3, 4, 5].map(() => ler('x')));
  assert.deepEqual([r.map((x) => x.status[0]).join(''), maximo, feitos], ['ffrrr', 1, 3]);
  hora = 31_000;
  assert.equal(await ler('x'), 4);
});

test('histórico: meses inteiros, semelhança e desconto', () => {
  assert.deepEqual(janelas(Date.parse('2027-01-15T12:00:00Z'), 2), [['20270101', '20270115'], ['20261201', '20261231']]);
  const [igual, outra] = semelhancas('Aquisição de pneus para caminhões', ['Compra de pneus e câmaras para caminhões', 'Serviço de pintura de escola']);
  assert.ok(igual > 0.5 && outra === 0);
  const r = resumirResultados([{ valorUnitarioEstimado: 10 }, { valorUnitarioEstimado: 1 }], [[{ nomeRazaoSocialFornecedor: 'A', valorTotalHomologado: 80, quantidadeHomologada: 10 }], null]);
  assert.deepEqual([r.vencedores, Math.round(r.desconto * 100)], [[{ nome: 'A', valor: 80 }], 20]);
  assert.equal(resumirResultados([{ valorUnitarioEstimado: 1 }], [[{ valorTotalHomologado: 80, quantidadeHomologada: 10 }]]).desconto, null);
});
