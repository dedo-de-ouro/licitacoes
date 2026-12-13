import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { acharNumero, acharObjeto, acharPrazo, acharModalidade, converterAto, encerrada } from '../src/classificar.js';
import { converter } from '../src/pncp.js';
import { linksDaPagina } from '../src/domsc.js';
import { limparHtml } from '../src/texto.js';
import { mesmaLicitacao, unir } from '../src/unir.js';
import * as municipios from '../src/municipios.js';
import { ESTADOS } from '../public/estados.js';
import { estradasDe } from '../src/estradas.js';
import { PERFIL_EXEMPLO, achados, avaliar } from '../public/nota.js';

const navegantes = 'PREGÃO ELETRÔNICO Nº 176/2026 PMN Comunicamos que se encontra aberto o processo do objeto: PREGÃO ELETRÔNICO PARA REGISTRO DE PREÇO VISANDO AQUISIÇÃO DE FERRAMENTAS, EQUIPAMENTOS E UTENSÍLIOS. Entrega das propostas a partir do dia 11/12/2026 até às 08h30 do dia 23/12/2026. Início da sessão em meio eletrônico às 09h00 do dia 23/12/2026.';

test('lê entidades HTML e remove marcação', () => {
  assert.equal(limparHtml('<head><style>a{}</style></head><p>PREG&Atilde;O&nbsp;N&ordm; 1 &#8211; &amp;</p>'), 'PREGÃO Nº 1 – &');
});

test('prazo: usa o fim do recebimento, não o início', () => {
  assert.equal(acharPrazo(navegantes, '2026-12-11 12:00:00'), '2026-12-23T08:30:00-03:00');
});
test('prazo: data por extenso e realização', () => {
  assert.equal(acharPrazo('Abertura: 05 de janeiro de 2027, às 09h00', '2026-12-11'), '2027-01-05T09:00:00-03:00');
  assert.equal(acharPrazo('a realizar no dia 17/12/2026, com horário de início da fase de lances às 08h30min', '2026-12-11'), '2026-12-17T08:30:00-03:00');
});
test('prazo: ignora data de lei', () => {
  assert.equal(acharPrazo('nos termos da Lei nº 14.133, de 01/04/2021 e Decreto de 20/12/2026', '2026-12-11'), null);
});

test('separa avisos de atos já encerrados', () => {
  for (const t of ['HOMOLOGAÇÃO PE 142.2026', 'EXTRATO DO CONTRATO NR. 0279/2026', 'ATA RP 76 S3 SINAL.', 'DISPENSA DE LICITAÇÃO Nº 53/2026 PMV - RATIFICAÇÃO', '2º TERMO DE SUSPENSÃO - CHAMADA PÚBLICA Nº 138/2026']) assert.ok(encerrada(t), t);
  for (const t of ['AVISO DE LICITAÇÃO - PE Nº 176/2026 PMN', 'PREGÃO ELETRÔNICO - AREIA GRANULADA', 'PE 5/2026 GESTÃO DE RECURSOS HÍDRICOS']) assert.ok(!encerrada(t), t);
});

test('número e modalidade', () => {
  assert.deepEqual(acharNumero('AVISO DE LICITAÇÃO - PE Nº 176/2026 PMN'), { numero: '176', ano: 2026 });
  assert.deepEqual(acharNumero('PA Nº 179/2026 - PE Nº 87/2026 - AVISO'), { numero: '87', ano: 2026 });
  assert.deepEqual(acharNumero('PREGÃO ELETRÔNICO Nº. 012/SAMAE/2026'), { numero: '12', ano: 2026 });
  assert.equal(acharModalidade('AVISO DE LICITAÇÃO - PE Nº 176/2026 PMN'), 'Pregão - Eletrônico');
});

test('município pela entidade, sem confundir nomes parecidos', () => {
  assert.equal(municipios.achar('Prefeitura municipal de São José do Cedro').nome, 'São José do Cedro');
  assert.equal(municipios.achar('Câmara de Vereadores de Taió').nome, 'Taió');
  assert.equal(municipios.achar('CINCATARINA'), null);
});

const ato = { codigo: 1, titulo: 'AVISO DE LICITAÇÃO - PE Nº 176/2026 PMN', data: '2026-12-11 12:10:00', municipio: 'Navegantes', entidade: 'Prefeitura municipal de Navegantes', texto: navegantes };
test('aviso vira licitação; dispensa já contratada não', () => {
  const l = converterAto(ato, municipios);
  assert.equal(l.ibge, '4211306');
  assert.match(l.objeto, /FERRAMENTAS/);
  assert.equal(converterAto({ ...ato, titulo: 'AVISO DE DISPENSA DE LICITAÇÃO Nº 232/2026', texto: 'OBJETO: locação de brinquedo CONTRATADO: FULANA' }, municipios), null);
});

const base = {
  situacaoCompraId: 1, modalidadeId: 6, modalidadeNome: 'Pregão - Eletrônico', tipoInstrumentoConvocatorioCodigo: 1, dataEncerramentoProposta: '2026-12-23T08:30:00',
  orgaoEntidade: { cnpj: '1', razaoSocial: 'MUNICIPIO DE NAVEGANTES' }, unidadeOrgao: { codigoIbge: '4211306', municipioNome: 'Navegantes' }, numeroControlePNCP: 'x', numeroCompra: '176',
  anoCompra: 2026, objetoCompra: 'Aquisição de ferramentas, equipamentos e utensílios', valorTotalEstimado: 0, linkSistemaOrigem: 'javascript:alert(1)', dataPublicacaoPncp: '2026-12-11T10:00:00',
};
test('PNCP: descarta revogadas e link inseguro; valor zero é não informado', () => {
  assert.equal(converter({ ...base, situacaoCompraId: 2 }), null);
  const l = converter(base);
  assert.equal(l.valor, null);
  assert.deepEqual(Object.keys(l.links), ['PNCP']);
});
test('une a mesma licitação das duas fontes e preserva as diferentes', () => {
  const p = converter(base), d = converterAto(ato, municipios);
  const r = unir([p], [d]);
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].fontes, ['PNCP', 'DOM/SC']);
  assert.ok(!mesmaLicitacao({ ...p, objeto: 'Aquisição de medicamentos para farmácia básica' }, d));
});

test('título de aviso com vencedor no corpo não é disputa aberta', () => {
  const texto = 'PROCESSO Nº 205/2026 DISPENSA Nº 147/2026 TERMO DE HOMOLOGAÇÃO E RATIFICAÇÃO Trata-se de contratação de músico a ser realizada em 17/12/2026';
  assert.equal(converterAto({ ...ato, titulo: 'DISPENSA N. 147/2026', texto }, municipios), null);
});
test('objeto sem a palavra "objeto"', () => {
  assert.match(acharObjeto('DL 113/2026', 'N° DA DISPENSA: 113/2026 CONTRATANTE: CONTRATAÇÃO DE EMPRESA SEGURADORA PARA SEGURO VEICULAR TOTAL. DATA DA SESSÃO: 17/12/2026'), /^CONTRATAÇÃO DE EMPRESA SEGURADORA PARA SEGURO VEICULAR TOTAL\.?$/);
});
test('objeto não corta palavra acentuada', () => {
  assert.match(acharObjeto('x', 'O objeto da licitação: REGISTRO DE PREÇOS PARA AQUISIÇÃO DE PNEUS NOVOS.'), /^REGISTRO DE PREÇOS/);
});
test('junta registro repetido no PNCP', () => {
  const a = converter({ ...base, valorTotalEstimado: 666582 }), b = { ...a, id: 'pncp:y' };
  assert.equal(unir([a, b], []).length, 1);
  assert.equal(unir([a, { ...b, numero: '999' }], []).length, 2);
  assert.equal(unir([a, { ...b, objeto: 'Compra de medicamentos para farmácia básica' }], []).length, 2);
});

test('lista de ZIPs não repete links', () => {
  const a = '<a href="https://dados.ciga.sc.gov.br/dataset/x/resource/y/download/cigadados_publicacoes_2026_12_11_1200_1559.zip">';
  assert.deepEqual(linksDaPagina(a + a).map((l) => l.dia), ['2026-12-11']);
});

test('termos: plural, acento e palavra inteira', () => {
  assert.deepEqual(achados('Aquisição de COMPUTADORES e licenças de uso', ['computador', 'licença de uso', 'ti']), ['computador', 'licença de uso']);
  assert.deepEqual(achados('website e garantia on-site', ['site']), []);
});
test('nota: ramo, distância, veto', () => {
  const agora = Date.parse('2026-12-12T12:00:00-03:00');
  const l = { objeto: 'Licença de uso de software', valor: 50_000, prazo: '2026-12-30T09:00:00-03:00' };
  const nota = (km, perfil = PERFIL_EXEMPLO, x = l) => avaliar(x, perfil, km === null ? null : [km, km], agora);
  assert.equal(nota(0).nota, 96);
  assert.equal(nota(0).nivel, 'alto');
  assert.equal(nota(30).nota, 96);
  assert.equal(nota(400).nota, 66);
  assert.equal(nota(600).nota, 66);
  assert.equal(nota(null).km, null);
  assert.equal(nota(120).partes.reduce((s, x) => s + x.pontos, 0), nota(120).nota);
  assert.equal(nota(0, PERFIL_EXEMPLO, { ...l, objeto: 'Compra de pneus' }).nivel, 'baixo');
  assert.equal(nota(0, { ...PERFIL_EXEMPLO, excluir: ['software'] }).nota, 0);
});

test('distância por estrada: completa, plausível e sem volta desnecessária', () => {
  const id = (nome) => municipios.achar(nome).ibge, de = estradasDe(id('Florianópolis'));
  assert.equal(Object.keys(de).length, municipios.lista.length);
  assert.ok(municipios.lista.every((m) => Object.values(estradasDe(m.ibge)).every(([km, min]) => km !== null && min !== null)));
  assert.deepEqual(de[id('Florianópolis')], [0, 0]);
  // A rota mais rápida do OSRM ia pelo norte, com 669 km.
  assert.ok(de[id('Chapecó')][0] > 520 && de[id('Chapecó')][0] < 580, String(de[id('Chapecó')]));
  assert.ok(de[id('Blumenau')][0] > 130 && de[id('Blumenau')][0] < 165);
  assert.equal(estradasDe('0000000'), null);
});

test('mapa: todo município tem contorno e ponto dentro do desenho', () => {
  const mapas = Object.fromEntries(Object.keys(ESTADOS).map((uf) => [uf, JSON.parse(readFileSync(new URL(`../dados/mapas/${uf}.json`, import.meta.url), 'utf8'))]));
  assert.equal(municipios.todos.length, 5570);
  for (const mapa of Object.values(mapas)) assert.ok(mapa.referencias.length && mapa.referencias.every((r) => mapa.municipios[r]));
  for (const m of municipios.todos) {
    const mapa = mapas[m.uf], x = mapa.municipios[m.ibge];
    assert.ok(x?.d.startsWith('M') && x.x >= 0 && x.x <= mapa.largura && x.y >= 0 && x.y <= mapa.altura, m.nome);
  }
});
