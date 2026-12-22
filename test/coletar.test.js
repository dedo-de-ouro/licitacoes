import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { avaliar } from '../public/nota.js';

const pasta = mkdtempSync(join(tmpdir(), 'licitacoes-'));
process.env.PASTA_DADOS = pasta; // antes de carregar o app, para não mexer nos dados de verdade
const { carregar, coletar, motivoDaFalha } = await import('../src/coletar.js');
const original = globalThis.fetch;
after(() => { globalThis.fetch = original; rmSync(pasta, { recursive: true, force: true }); });

test('primeira busca: avisa a parte pronta e mostra o que chegou', async () => {
  globalThis.fetch = async () => Response.json({ totalPaginas: 1, data: [{ situacaoCompraId: 1, modalidadeId: 6, modalidadeNome: 'Pregão - Eletrônico', dataEncerramentoProposta: '2099-01-10T09:00:00', dataPublicacaoPncp: '2026-12-22T10:00:00', objetoCompra: 'Compra de cadeiras', numeroControlePNCP: 'x-1-1/2026', anoCompra: 2026, sequencialCompra: 1, orgaoEntidade: { cnpj: '00000000000000', razaoSocial: 'Prefeitura' }, unidadeOrgao: { municipioNome: 'Curitiba', codigoIbge: '4106902' } }] });
  assert.equal(carregar('PR').atualizado.pncp, null);
  const partes = [];
  const { erros } = await coletar({ uf: 'PR', parcial: (e) => partes.push([e, carregar('PR').licitacoes.length]) });
  assert.deepEqual([erros, partes], [[], [[[], 1]]]);
});

test('portal fora do ar: a falha chega em português e não apaga o que havia', async () => {
  globalThis.fetch = async () => { throw Object.assign(new Error('HTTP 503 em /x'), { definitivo: true }); };
  const { erros } = await coletar({ uf: 'PR' });
  assert.match(erros[0], /^PNCP: o portal está com problema \(erro 503\)/);
  assert.equal(carregar('PR').licitacoes.length, 1);
  assert.match(motivoDaFalha(new TypeError('fetch failed')), /não deu para conectar/);
});

test('sem termos cadastrados, a nota explica o que falta', () => {
  const a = avaliar({ objeto: 'Compra de cadeiras', prazo: null }, { termos: [], excluir: [] }, [10, 12]);
  assert.equal(a.partes[0].motivo, 'Você ainda não disse o que vende');
});
