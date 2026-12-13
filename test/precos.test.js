import test from 'node:test';
import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { categorias, criarIndice, ehServico, medidas } from '../src/catalogo.js';
import { parecidos, precosPagos, resumir, unidade } from '../src/precos.js';
import { precosEmLojas } from '../src/lojas.js';
import { FILTROS, PUBLICOS, duracao, facilidade, oQueEh, passa, publicoDe, valorReal } from '../public/nota.js';
import { lerValor, quantidade, reaisCurto } from '../public/dom.js';
import { unir } from '../src/unir.js';
import { apiFalsa } from '../apoio/api-falsa.js';

const perto = (a, b) => assert.ok(Math.abs(a - b) < 0.001, `${a} != ${b}`);

test('medidas: pneu, capacidade, papel, padrão', () => {
  assert.deepEqual(medidas('Pneu 295/80 R22,5'), ['295/80r22.5']);
  assert.deepEqual(medidas('PNEU 275/80R22.5'), ['275/80r22.5']);
  assert.deepEqual(medidas('HD SATA 14TB, 7.200 RPM'), ['14tb', '7200rpm']);
  assert.deepEqual(medidas('memória DDR4 de 16 GB'), ['16gb', 'ddr4']);
});

test('categoria: nome do produto pesa mais que os detalhes', () => {
  const i = criarIndice([['PNEU VEÍCULO AUTOMOTIVO', 0], ['DISCO RÍGIDO REMOVÍVEL', 0], ['NOTEBOOK', 0], ['FRUTA', 0], ['BALANCEAMENTO EM VEICULO AUTOMOTIVO', 1]].map(([nome, s], codigo) => ({ codigo, nome, servico: s === 1 })));
  const primeira = (d, t) => categorias(i, d, t)[0]?.nome;
  assert.equal(primeira('HD SATA 3.5 14TB', 'M'), 'DISCO RÍGIDO REMOVÍVEL');
  assert.equal(primeira('Notebook, processador i5, 16GB, SSD 512GB', 'M'), 'NOTEBOOK');
  assert.equal(primeira('BANANA BRANCA IN NATURA', 'M'), 'FRUTA');
  assert.equal(primeira('BALANCEAMENTO PNEU ARO 13', 'M'), 'BALANCEAMENTO EM VEICULO AUTOMOTIVO');
  assert.ok(ehServico('Locação de veículo', 'M') && !ehServico('Pneu novo', 'M'));
});

test('sem a medida principal, não é o mesmo produto', () => {
  const lista = [{ codigo: 1, descricao: 'DISCO RÍGIDO REMOVÍVEL, CAPACIDADE: 1 TB, INTERFACE: SATA' }, { codigo: 2, descricao: 'DISCO RÍGIDO REMOVÍVEL, CAPACIDADE: 14 TB, INTERFACE: SATA' }];
  const sim = parecidos(lista, 'HD SATA 14TB', 'DISCO RÍGIDO REMOVÍVEL');
  assert.deepEqual([sim.exato, sim.escolhidos.map((x) => x.codigo)], [true, [2]]);
  const nao = parecidos(lista.slice(0, 1), 'HD SATA 14TB', 'DISCO RÍGIDO REMOVÍVEL');
  assert.deepEqual([nao.exato, nao.faltou], [false, '14tb']);
});

test('unidades escritas de jeitos diferentes', () => {
  assert.deepEqual(['UND (UND)', 'Unidades (UN)', 'PEÇA', 'Quilograma/Kilograma', 'KILOGRAMA (KG)', 'METROS (MTS)', 'PACOTE (PC)', 'Metro Cúbico'].map(unidade), ['un', 'un', 'un', 'kg', 'kg', 'm', 'pacote', 'm3']);
});

test('converte preço por quilo para a embalagem do item', () => {
  const c = (preco, unid, capacidade = 0, medida = null) => ({ preco, unidade: unid, capacidade, medida });
  const r = resumir([c(8, 'QUILOGRAMA'), c(10, 'QUILOGRAMA'), c(6, 'PACOTE', 500, 'G')], { descricao: 'Achocolatado em pó 500 g', unidade: 'PACOTE' });
  assert.equal(r.total, 3);
  perto(r.mediana, 5); // 4, 5 e 6 por pacote de 500 g
  assert.equal(r.mesmaUnidade, true);
});

test('unidade que não dá para converter é avisada', () => {
  const r = resumir([1, 2, 3].map((preco) => ({ preco, unidade: 'CAIXA', capacidade: 0 })), { descricao: 'Caneta azul', unidade: 'UN' });
  assert.deepEqual([r.mesmaUnidade, r.unidade], [false, 'CAIXA']);
  assert.equal(resumir([], { descricao: 'x', unidade: 'UN' }), null);
});

const l = (objeto, valor, modalidade = 'Pregão - Eletrônico') => ({ objeto, valor, modalidade });
test('exigência: obra é exigente, compra pequena é fácil', () => {
  assert.equal(facilidade(l('Aquisição de cadeiras', 20_000), 10).nivel, 'facil');
  assert.equal(facilidade(l('Execução de obra de pavimentação asfáltica', 900_000, 'Concorrência - Eletrônica'), 20).nivel, 'exigente');
  assert.equal(facilidade(l('Aquisição de lixeiras para a Secretaria Municipal de Obras', 50_000), 10).nivel, 'facil');
  assert.equal(facilidade(l('Aquisição de livros e obras literárias', 50_000), 10).nivel, 'facil');
  assert.equal(facilidade(l('Alienação de veículos', 20_000, 'Leilão - Eletrônico'), 10).nivel, 'exigente');
});
const aberta = { ...FILTROS, ramo: false, modo: 'km', km: null, min: null, cidade: null, modalidade: '', fonte: '' };
const item = (x, a = {}) => ({ l: { fontes: ['PNCP'], ibge: '1', ...x }, a: { bate: [], veto: [], km: 100, min: 95, dias: 10, facil: facilidade(x, 10), ...a } });
test('seleções preenchem os filtros e se reconhecem por eles', () => {
  const aceita = (id, x) => passa(item(x), { ...aberta, ...PUBLICOS.find((p) => p.id === id).filtros });
  assert.equal(valorReal(l('x', 0.01)), null);
  assert.equal(aceita('comecando', l('Aquisição de cadeiras', 0.01)), false);
  assert.equal(aceita('comecando', l('Aquisição de cadeiras', 80_000)), true);
  assert.equal(aceita('crescendo', l('Aquisição de cadeiras', 200_000)), true);
  assert.equal(aceita('crescendo', l('Execução de obra de pavimentação', 200_000)), false);
  assert.equal(aceita('experiente', l('Execução de obra de pavimentação', 400_000)), true);
  for (const p of PUBLICOS) assert.equal(publicoDe({ ...aberta, ...p.filtros }), p);
  assert.equal(publicoDe({ ...aberta, maximo: 50_000 }), undefined);
});
test('limite de distância em km ou em minutos', () => {
  const x = item(l('Aquisição de cadeiras', 5000)), sem = item(l('Aquisição de cadeiras', 5000), { km: null, min: null });
  assert.equal(passa(x, { ...aberta, km: 100 }), true);
  assert.equal(passa(x, { ...aberta, km: 99 }), false);
  assert.equal(passa(x, { ...aberta, km: 99 }, ['alcance']), true);
  assert.equal(passa(x, { ...aberta, modo: 'min', km: 10, min: 95 }), true);
  assert.equal(passa(x, { ...aberta, modo: 'min', min: 90 }), false);
  assert.equal(passa(sem, { ...aberta, km: 500 }), false);
  assert.equal(passa(sem, aberta), true);
});
test('tempo e valor curtos', () => {
  assert.deepEqual([45, 60, 68, 150].map(duracao), ['45 min', '1 h', '1 h 08', '2 h 30']);
  assert.deepEqual([8500, 80_000, 1_000_000, 1_500_000, 5_000_000].map((v) => reaisCurto(v).replace(/\s/g, ' ')), ['R$ 8.500', 'R$ 80 mil', 'R$ 1 milhão', 'R$ 1,5 milhão', 'R$ 5 milhões']);
});

test('valor digitado de qualquer jeito', () => {
  assert.deepEqual(['R$ 35.000,50', '35000', '35.000', '35,90', '35.90', ''].map(lerValor), [35000.5, 35000, 35000, 35.9, 35.9, null]);
});

test('mesmo órgão, mesmo pregão em dois sistemas vira um só', () => {
  const a = { id: 'a', ibge: '1', ano: 2027, numero: '3', processo: '47/2026', modalidade: 'Pregão - Eletrônico', valor: 28414, prazo: '2027-01-11T13:30:00-03:00', fontes: ['PNCP'], objeto: 'licenças de softwares Adobe Premiere', orgao: 'x', links: { PNCP: 'p1', 'Portal da disputa': 'd' }, pncp: { cnpj: '1' } };
  const b = { ...a, id: 'b', ano: 2026, numero: 'PE 22', processo: 'PE 22/2026', links: { PNCP: 'p2' } };
  assert.equal(unir([b, a], []).length, 1);
  assert.equal(unir([b, a], [])[0].links['Portal da disputa'], 'd');
  assert.equal(unir([b, { ...a, links: { PNCP: 'p1' } }], []).length, 2);
});

test('lojas: descarta oferta cujo endereço não veio da busca', async (t) => {
  const oferta = (url, preco) => ({ loja: 'X', produto: 'Y', preco, venda: '1 unidade', url, diferenca: '' });
  const api = await apiFalsa({
    parada: 'tool_use',
    blocos: [
      { type: 'web_search_tool_result', tool_use_id: 's1', content: [{ type: 'web_search_result', url: 'https://loja.com.br/a', title: 'A', encrypted_content: 'x' }] },
      { type: 'tool_use', id: 't1', name: 'registrar_ofertas', input: { ofertas: [oferta('https://loja.com.br/a', 90), oferta('https://inventada.com', 10)], observacao: '' } },
    ],
  });
  t.after(api.fechar);
  const r = await precosEmLojas({ descricao: 'Teclado', unidade: 'UN' }, new Anthropic({ apiKey: 'teste', baseURL: api.url, maxRetries: 0 }));
  assert.deepEqual(r.ofertas.map((o) => o.url), ['https://loja.com.br/a']);
  const { corpo } = api.pedidos[0];
  assert.equal(corpo.tools[0].type, 'web_search_20260318');
  assert.equal(corpo.tool_choice, undefined);
});

test('preço pago: pede início e fim do período e descarta compra antiga', async (t) => {
  const pedidos = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    pedidos.push(String(url));
    const c = (precoUnitario, dataCompra) => ({ precoUnitario, dataCompra, quantidade: 1, nomeUnidadeFornecimento: 'UNIDADE' });
    return Response.json({ totalPaginas: 1, resultado: [c(10, '2026-11-01'), c(12, '2026-10-01'), c(11, '2026-09-01'), c(999, '2024-01-01')] });
  });
  const r = await precosPagos({ descricao: 'Item qualquer CATMAT 123456', unidade: 'UN' }, Date.parse('2026-12-12T12:00:00Z'));
  assert.match(pedidos[0], /dataCompraInicio=2025-12-12&dataCompraFim=2026-12-12/);
  assert.deepEqual([r.resumo.total, r.resumo.mediana], [3, 11]);
});

test('quantidade no plural', () => {
  assert.deepEqual([quantidade(20, 'Unidade (UN)'), quantidade(1, 'CAIXA'), quantidade(5, 'KG'), quantidade(null, 'Serviço'), quantidade(9, 'Peça')], ['20 unidades', '1 caixa', '5 kg', 'serviço', '9 peças']);
});

test('título do cartão começa pelo que está sendo comprado', () => {
  assert.equal(oQueEh('O presente pregão tem como objeto a Contratação de empresa especializada para o fornecimento de licença de uso de plataforma'), 'Licença de uso de plataforma');
  assert.equal(oQueEh('Registro de preços para futura e eventual aquisição de pneus novos'), 'Aquisição de pneus novos');
  assert.equal(oQueEh('CONTRATAÇÃO DE EMPRESA PARA SERVIÇO DE REPAVIMENTAÇÃO'), 'Serviço de repavimentação');
  assert.equal(oQueEh('AQUISIÇÃO DE LÂMPADAS LED E CABOS CAT6 PARA O CRAS DE SÃO JOSÉ', 'São José'), 'Aquisição de lâmpadas LED e cabos CAT6 para o CRAS de São José');
  assert.equal(oQueEh('Credenciamento de empresa especializada para aquisição de certificados digitais'), 'Aquisição de certificados digitais');
  assert.equal(oQueEh('Registro de preços'), 'Registro de preços');
  assert.equal(oQueEh('Aquisição de cadeiras'), 'Aquisição de cadeiras');
  assert.equal(oQueEh(''), '');
});
