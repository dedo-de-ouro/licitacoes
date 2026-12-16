import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const pasta = mkdtempSync(join(tmpdir(), 'licitações com espaço '));
process.env.PASTA_DADOS = join(pasta, 'nova');
const { gravado } = await import('../src/pastas.js');
const { acharPncp, carregar } = await import('../src/coletar.js');
test.after(() => rmSync(pasta, { recursive: true }));

test('instalado, tudo o que o app grava fica na pasta do usuário', () => {
  assert.ok(existsSync(join(pasta, 'nova')));
  assert.equal(gravado('licitacoes.db'), join(pasta, 'nova', 'licitacoes.db'));
  assert.deepEqual(carregar('SC').licitacoes, []); // primeira vez, sem nada coletado
});

test('acha a licitação do PNCP em qualquer estado, para a IA ler o edital', () => {
  const l = { id: 'x', objeto: 'Cadeiras', prazo: '2099-01-01T10:00', fontes: ['PNCP'], links: {}, municipio: 'Curitiba', pncp: { cnpj: '12345678000199', ano: 2026, seq: 7 } };
  writeFileSync(gravado('pncp-pr.json'), JSON.stringify({ itens: [l], quando: null }));
  assert.equal(acharPncp({ cnpj: '12345678000199', ano: 2026, seq: 7 })?.objeto, 'Cadeiras');
  assert.equal(acharPncp({ cnpj: '12345678000199', ano: 2026, seq: 8 }), null);
});
