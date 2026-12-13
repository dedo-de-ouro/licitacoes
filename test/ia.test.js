import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import Anthropic from '@anthropic-ai/sdk';
import { abrir, escolher, prioridade } from '../src/documentos.js';
import { ESQUEMA, analisar, custo, estimar, explicarErro } from '../src/ia.js';
import { apiFalsa } from '../apoio/api-falsa.js';

delete process.env.MODELO_IA;
const licitacao = { objeto: 'Licença de software', orgao: 'MUNICIPIO X', municipio: 'Timbó', modalidade: 'Pregão - Eletrônico', numero: '10', valor: 50_000, prazo: '2026-12-30T09:00:00-03:00' };
const documentos = [{ nome: 'Edital.pdf', formato: 'pdf', dados: Buffer.from('%PDF-1.4 teste') }, { nome: 'TR.docx', formato: 'texto', texto: 'Termo de referência' }];
const dados = { licitacao, documentos, empresa: 'ME de software em Blumenau' };
const cliente = (api) => new Anthropic({ apiKey: 'teste', baseURL: api.url, maxRetries: 0 });

function zip(arquivos) {
  const partes = [], central = [];
  let pos = 0;
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    const n = Buffer.from(nome), c = deflateRawSync(conteudo);
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(8, 8); l.writeUInt32LE(c.length, 18); l.writeUInt32LE(conteudo.length, 22); l.writeUInt16LE(n.length, 26);
    const d = Buffer.alloc(46); d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(8, 10); d.writeUInt32LE(c.length, 20); d.writeUInt32LE(conteudo.length, 24); d.writeUInt16LE(n.length, 28); d.writeUInt32LE(pos, 42);
    partes.push(l, n, c); central.push(d, n); pos += 30 + n.length + c.length;
  }
  const cd = Buffer.concat(central), f = Buffer.alloc(22);
  f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(Object.keys(arquivos).length, 10); f.writeUInt32LE(cd.length, 12); f.writeUInt32LE(pos, 16);
  return Buffer.concat([...partes, cd, f]);
}

test('abre ZIP com PDF e DOCX e explica o que não lê', () => {
  const docx = zip({ 'word/document.xml': Buffer.from('<w:p><w:t>Prazo de 5 dias</w:t></w:p>') });
  const r = abrir({ nome: 'tudo.zip', tipo: 'Edital', dados: zip({ 'a/Edital.pdf': Buffer.from('%PDF-1.4'), 'TR.docx': docx, 'x.xlsm': Buffer.from('zzz') }) });
  assert.deepEqual(r.map((d) => [d.nome, d.formato ?? d.motivo]), [['Edital.pdf', 'pdf'], ['TR.docx', 'texto'], ['x.xlsm', 'formato não suportado']]);
  assert.match(r[1].texto, /Prazo de 5 dias/);
});

test('edital vem antes; ETP marcado como edital fica de fora, salvo se for o único', () => {
  assert.equal(prioridade({ nome: 'ETP_-_Assentos.pdf', tipo: 'Edital' }), 2);
  assert.equal(prioridade({ nome: 'TERMO_DE_REFERENCIA.pdf', tipo: 'Edital' }), 0);
  const d = (nome, bytes = 10) => ({ nome, tipo: 'Edital', formato: 'pdf', bytes });
  assert.deepEqual(escolher([d('ETP.pdf'), d('EDITAL.pdf'), d('EDITAL.pdf')]).lidos.map((x) => x.nome), ['EDITAL.pdf', 'EDITAL.pdf (2)']);
  assert.equal(escolher([d('ETP.pdf')]).lidos.length, 1);
  assert.match(escolher([d('EDITAL.pdf'), d('Anexo edital.pdf', 30 * 1024 * 1024)]).fora[0].motivo, /limite de tamanho/);
});

test('esquema exige todos os campos e proíbe extras', () => {
  (function conferir(s) {
    if (s.type === 'object') {
      assert.equal(s.additionalProperties, false);
      assert.deepEqual(s.required, Object.keys(s.properties));
      Object.values(s.properties).forEach(conferir);
    }
    if (s.type === 'array') conferir(s.items);
  })(ESQUEMA);
});

test('pedido: documentos antes da pergunta, formato estruturado e dados da empresa', async (t) => {
  const api = await apiFalsa({ resposta: { resumo: 'ok' } });
  t.after(api.fechar);
  const r = await analisar(dados, cliente(api));
  assert.deepEqual(r.analise, { resumo: 'ok' });
  assert.equal(r.custo, 0.56); // 110 mil x US$ 4 + 6 mil x US$ 20, por milhão
  const { corpo, cabecalhos } = api.pedidos[0];
  assert.equal(corpo.model, 'claude-opus-5-5');
  assert.equal(corpo.stream, true);
  assert.equal(corpo.output_config.format.type, 'json_schema');
  assert.equal(corpo.fallbacks, 'default');
  assert.match(cabecalhos['anthropic-beta'], /server-side-fallback-2026-07-01/);
  const blocos = corpo.messages[0].content;
  assert.deepEqual(blocos.map((b) => b.type), ['document', 'document', 'text']);
  assert.equal(Buffer.from(blocos[0].source.data, 'base64').toString(), '%PDF-1.4 teste');
  assert.match(blocos[2].text, /ME de software em Blumenau/);
  assert.match(blocos[2].text, /R\$ 50\.000,00/);
});

test('estimativa não manda analisar', async (t) => {
  const api = await apiFalsa({});
  t.after(api.fechar);
  const r = await estimar(dados, cliente(api));
  assert.equal(r.entrada, 110_000);
  assert.equal(r.custo.toFixed(2), '0.64');
  assert.ok(api.pedidos.every((p) => p.caminho.includes('count_tokens')));
});

test('recusa e resposta cortada viram erro, nunca análise parcial', async (t) => {
  for (const [parada, msg] of [['refusal', /recusou/], ['max_tokens', /incompleta/]]) {
    const api = await apiFalsa({ resposta: { resumo: 'x' }, parada });
    t.after(api.fechar);
    await assert.rejects(analisar(dados, cliente(api)), msg);
  }
});

test('erros da API em linguagem que dá para resolver', async (t) => {
  const casos = [
    [401, { type: 'authentication_error', message: 'invalid x-api-key' }, 'sem_credencial'],
    [400, { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API' }, 'sem_saldo'],
    [429, { type: 'rate_limit_error', message: 'x' }, 'limite'],
    [413, { type: 'request_too_large', message: 'x' }, 'grande'],
  ];
  for (const [status, erro, codigo] of casos) {
    const api = await apiFalsa({ status, erro });
    t.after(api.fechar);
    await estimar(dados, cliente(api)).then(() => assert.fail(), (e) => assert.equal(explicarErro(e).codigo, codigo));
  }
});

test('preço do Haiku muda acima de 100 mil tokens', () => {
  assert.equal(custo(100_000, 0, 'claude-haiku-5-5'), 0.01);
  assert.equal(custo(200_000, 0, 'claude-haiku-5-5'), 0.1);
});
