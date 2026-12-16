import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco, validarFicha } from '../src/banco.js';
import { atender, fichaInicial } from '../src/minhas.js';
import { datasFuturas, venceAntes } from '../public/ficha.js';

const L = { id: 'pncp:1-1-000001/2026', objeto: 'Registro de preço de notebooks', modalidade: 'Dispensa', numero: '12', ano: 2026, processo: '', valor: 1000, prazo: '2026-12-21T09:00:00-03:00', links: {} };

test('conta: entra, sai e não aceita senha errada', async () => {
  const b = abrirBanco(':memory:');
  assert.equal(b.temContas(), false);
  const c = await b.criarConta(' Ana ', 'senha de teste');
  assert.equal(b.quem(c.sessao).usuario, 'Ana');
  assert.match(c.codigo, /^([A-Z0-9]{4}-){3}[A-Z0-9]{4}$/);
  await assert.rejects(b.criarConta('ana', 'outra senha'), /Já existe/);
  await assert.rejects(b.criarConta('Beto', 'curta'), /8 letras/);
  await assert.rejects(b.entrar('ana', 'errada errada'), { status: 401 });
  await assert.rejects(b.entrar('ninguém', 'errada errada'), { message: 'Usuário ou senha não conferem.' });
  const e = await b.entrar('ANA', 'senha de teste');
  b.sair(e.sessao);
  assert.equal(b.quem(e.sessao), null);
  assert.equal(b.quem(c.sessao).usuario, 'Ana');
});

test('conta: sessão vence, tentativas têm limite e o código vale uma vez', async () => {
  let hora = 1_000_000;
  const b = abrirBanco(':memory:', { agora: () => hora });
  const c = await b.criarConta('Ana', 'senha de teste');
  const r = await Promise.allSettled(Array.from({ length: 8 }, () => b.entrar('Ana', 'errada errada')));
  assert.deepEqual(r.map((x) => x.reason.status), [401, 401, 401, 401, 401, 429, 429, 429]);
  await assert.rejects(b.entrar('Ana', 'senha de teste'), { status: 429 });
  hora += 61_000;
  const n = await b.recuperar('ana', c.codigo.toLowerCase().replaceAll('-', ' '), 'senha nova aqui');
  assert.equal(b.quem(c.sessao), null);
  assert.equal(b.quem(n.sessao).usuario, 'Ana');
  await assert.rejects(b.recuperar('ana', c.codigo, 'senha nova dois'), { status: 401 });
  await b.entrar('Ana', 'senha nova aqui');
  hora += 31 * 86_400_000;
  assert.equal(b.quem(n.sessao), null);
});

test('minhas: cada conta só vê e muda as suas', async () => {
  const b = abrirBanco(':memory:');
  const a = b.quem((await b.criarConta('Ana', 'senha de teste')).sessao).id, z = b.quem((await b.criarConta('Zeca', 'senha de teste')).sessao).id;
  b.salvar(a, L, 'SC', fichaInicial(L));
  assert.deepEqual([b.ids(a), b.ids(z)], [[L.id], []]);
  for (const proibido of [() => b.mudar(z, L.id, { etapa: 'ganhou' }), () => b.tirar(z, L.id), () => b.restaurar(z, L.id), () => b.historico(z, L.id)]) assert.throws(proibido, { status: 404 });
  const s = b.mudar(a, L.id, { etapa: 'enviada', ficha: { processo: '9/2026', modalidade: '' }, nota: 'Liguei para o órgão' });
  assert.deepEqual([s.etapa, s.ficha.processo, s.ficha.modalidade, s.ficha.estimado], ['enviada', '9/2026', undefined, 1000]);
  assert.deepEqual(b.historico(a, L.id).map((h) => h.texto), ['Liguei para o órgão', 'Analisando → Proposta enviada', 'Salva em Minhas licitações']);
  b.tirar(a, L.id);
  assert.deepEqual(b.ids(a), []);
  // Salvar de novo traz a ficha de volta, sem apagar o que foi preenchido.
  assert.equal(b.salvar(a, L, 'SC').ficha.processo, '9/2026');
  assert.deepEqual(b.ids(a), [L.id]);
  assert.throws(() => b.mudar(a, L.id, { etapa: 'constructor' }), /Etapa/);
});

test('rotas: sem conta não entra, e a sessão vai em cookie fechado', async () => {
  const b = abrirBanco(':memory:');
  const pedir = (method, rota, corpo, cookie) => atender(b, { method, headers: { cookie } }, new URL(rota, 'http://localhost'), 'SC', async () => corpo);
  assert.equal(await pedir('GET', '/api/mapa'), null);
  for (const [m, r] of [['GET', '/api/minhas'], ['GET', '/api/minhas/ids'], ['PATCH', '/api/minhas?id=x'], ['DELETE', '/api/minhas?id=x']]) assert.equal((await pedir(m, r, {})).status, 401);
  const c = await pedir('POST', '/api/conta/criar', { usuario: 'Ana', senha: 'senha de teste' });
  assert.equal(c.dados.sessao, undefined);
  assert.match(c.cabecalhos['set-cookie'], /^licitacoes=[\w-]{43}; Path=\/; HttpOnly; SameSite=Strict/);
  const cookie = `outro=1; ${c.cabecalhos['set-cookie'].split(';')[0]}`;
  const nova = (await pedir('POST', '/api/minhas', { manual: true }, cookie)).dados;
  assert.match(nova.id, /^manual:/);
  assert.equal((await pedir('GET', '/api/minhas', null, cookie)).dados.length, 1);
  await pedir('POST', '/api/conta/sair', {}, cookie);
  assert.equal((await pedir('GET', '/api/minhas', null, cookie)).status, 401);
});

test('ficha: aceita só campos e formatos conhecidos', () => {
  assert.deepEqual(validarFicha({ processo: 'x', estimado: 10.5, sessao: '2026-12-21T09:00', vigencia: '' }), { processo: 'x', estimado: 10.5, sessao: '2026-12-21T09:00', vigencia: null });
  for (const ruim of [{ outro: 1 }, { constructor: 'a' }, { estimado: '10' }, { estimado: -1 }, { sessao: 'amanhã' }, { documentos: 'x' }]) assert.throws(() => validarFicha(ruim), { status: 400 });
  assert.deepEqual(validarFicha({ documentos: [{ nome: ' CND ', ok: 1, validade: 'x' }, { nome: '' }] }).documentos, [{ nome: 'CND', ok: false, validade: '' }]);
});

test('ficha: começa preenchida e acha a próxima data', () => {
  const f = fichaInicial(L, { modo: 'Aberto', criterio: null });
  assert.deepEqual(f, { numero: '12/2026', modalidade: 'Dispensa', estimado: 1000, proposta: '2026-12-21T09:00', modo: 'Aberto', registro: 'Sim' });
  assert.deepEqual(datasFuturas({ ...f, sessao: '2026-12-20T10:00', visita: '2026-01-01T10:00' }, Date.parse('2026-12-16T12:00:00Z')).map((d) => d.id), ['sessao', 'proposta']);
  assert.equal(venceAntes({ validade: '2026-12-20' }, f), true);
  assert.equal(venceAntes({ validade: '2026-12-21' }, f), false);
});
