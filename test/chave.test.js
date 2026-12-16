import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apiFalsa } from '../apoio/api-falsa.js';
import { abrirChave, atenderIA } from '../src/chave.js';
import { analisar, estimar, modelo } from '../src/ia.js';

for (const v of ['MODELO_IA', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_BASE_URL']) delete process.env[v];
const CHAVE = 'chave-de-teste-sem-valor-1234';
const dados = { licitacao: { objeto: 'x', modalidade: 'Pregão', numero: '1', valor: null }, documentos: [], empresa: '' };
function preparar(t) {
  const pasta = mkdtempSync(join(tmpdir(), 'licitacoes-')), arquivo = join(pasta, 'ia.json');
  t.after(() => { rmSync(pasta, { recursive: true }); delete process.env.ANTHROPIC_BASE_URL; });
  const c = abrirChave(arquivo);
  let mudancas = 0;
  const pedir = (method, corpo, rota = '/api/ia') => atenderIA(c, { method }, new URL(rota, 'http://localhost'), async () => corpo, () => { mudancas++; });
  return { arquivo, c, pedir, mudancas: () => mudancas };
}

test('cadastra, guarda protegida e usa a chave nas análises', async (t) => {
  const { arquivo, c, pedir, mudancas } = preparar(t), api = await apiFalsa({});
  t.after(api.fechar);
  process.env.ANTHROPIC_BASE_URL = api.url;
  assert.equal((await pedir('GET')).dados.origem, null);
  const r = await pedir('POST', { chave: `  ${CHAVE}\n` });
  assert.deepEqual([r.dados.origem, r.dados.fim, r.dados.teste.certo, mudancas()], ['app', '1234', true, 1]);
  assert.ok(!JSON.stringify(r).includes(CHAVE));
  if (process.platform === 'win32') assert.ok(!readFileSync(arquivo, 'utf8').includes(CHAVE));
  assert.equal(await abrirChave(arquivo).ler(), CHAVE); // depois de reiniciar
  await estimar(dados);
  assert.ok(api.pedidos.every((p) => p.cabecalhos.authorization === `Bearer ${CHAVE}`));
  await pedir('DELETE');
  assert.equal((await pedir('GET')).dados.origem, null);
  assert.equal(await c.ler(), undefined);
});

test('chave recusada não é salva nem apaga a anterior', async (t) => {
  const { c, pedir } = preparar(t), api = await apiFalsa({ status: 401, erro: { type: 'authentication_error', message: 'x' } });
  t.after(api.fechar);
  process.env.ANTHROPIC_BASE_URL = api.url;
  await c.guardar(CHAVE);
  await assert.rejects(pedir('POST', { chave: 'outra-chave-que-nao-serve' }), { status: 400, message: /não aceitou/ });
  await assert.rejects(pedir('POST', { chave: 'curta' }), /não parece/);
  await assert.rejects(pedir('POST', { chave: 'sk-ant-admin-teste-sem-valor' }), /administração/);
  assert.equal(await c.ler(), CHAVE);
});

test('conta sem crédito: a chave fica salva e a tela avisa', async (t) => {
  const { pedir } = preparar(t), api = await apiFalsa({ semCredito: true });
  t.after(api.fechar);
  process.env.ANTHROPIC_BASE_URL = api.url;
  const r = await pedir('POST', { chave: CHAVE });
  assert.deepEqual([r.dados.origem, r.dados.teste.codigo], ['app', 'sem_saldo']);
});

test('modelo escolhido vale, fica salvo e o Haiku vai sem troca automática', async (t) => {
  const { arquivo, c, pedir } = preparar(t), api = await apiFalsa({ resposta: { resumo: 'ok' } });
  t.after(api.fechar);
  process.env.ANTHROPIC_BASE_URL = api.url;
  await c.guardar(CHAVE);
  await pedir('PATCH', { modelo: 'claude-haiku-5-5' });
  await analisar(dados);
  assert.equal(api.pedidos[0].corpo.model, 'claude-haiku-5-5');
  assert.equal(api.pedidos[0].corpo.fallbacks, undefined);
  await assert.rejects(pedir('PATCH', { modelo: 'outro' }), { status: 400 });
  await pedir('DELETE');
  abrirChave(arquivo);
  assert.equal(modelo(), 'claude-haiku-5-5');
});

test('chave de outro computador pede novo cadastro', { skip: process.platform !== 'win32' }, async (t) => {
  const { arquivo } = preparar(t);
  writeFileSync(arquivo, JSON.stringify({ chave: 'AQAA', protecao: 'windows', fim: '1234' }));
  await assert.rejects(abrirChave(arquivo).ler(), { codigo: 'sem_credencial' });
});
