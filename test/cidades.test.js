import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { acharCidades, lerLimite } from '../public/filtros.js';
import { FILTROS, passa } from '../public/nota.js';

const lista = JSON.parse(readFileSync(new URL('../dados/municipios.json', import.meta.url), 'utf8')).filter((m) => m.uf === 'SC');
const nomes = (texto) => acharCidades(texto, lista).achadas.map((x) => lista.find((m) => m.ibge === x).nome);

test('distância digitada: km, horas, vazio e texto que não dá para ler', () => {
  assert.deepEqual(['120', '120 km', 'até 85km', '37,5 km', '', 'Estado todo', '0', 'abc', '-5'].map((t) => lerLimite(t, 'km')), [120, 120, 85, 37, null, null, undefined, undefined, undefined]);
  assert.deepEqual(['90', '90 min', '1h30', '1 h 30', '1:05', '2 h', '2 horas', ''].map((t) => lerLimite(t, 'min')), [90, 90, 90, 90, 65, 120, 120, null]);
});
test('cidades: sem acento, várias de uma vez e nome incompleto', () => {
  assert.deepEqual(nomes('jaragua do sul, JOINVILLE/SC; Blumenau - SC'), ['Jaraguá do Sul', 'Joinville', 'Blumenau']);
  // O nome exato vence os que só começam igual.
  assert.deepEqual(nomes('Itá'), ['Itá']);
  // Nome incompleto é sugestão, nunca inclusão: Curitiba fica no Paraná e Curitibanos, em SC.
  const r = acharCidades('Curitiba, Londrina, ,', lista), curitibanos = lista.find((m) => m.nome === 'Curitibanos').ibge;
  assert.deepEqual(r, { achadas: [], duvida: [{ parte: 'Curitiba', ibges: [curitibanos] }], faltou: ['Londrina'] });
  for (const m of lista) assert.deepEqual(acharCidades(m.nome, lista).achadas, [m.ibge], m.nome);
});
test('modo cidades: passa só o que é das cidades cadastradas, a qualquer distância', () => {
  const v = { ...FILTROS, ramo: false, modo: 'cidades', cidades: ['1'], km: 10, min: 10, cidade: null, modalidade: '', fonte: '' };
  const x = (ibge, km) => ({ l: { ibge, valor: null, fontes: ['PNCP'] }, a: { km, min: km, bate: [], veto: [], dias: 10, facil: { nivel: 'media' } } });
  assert.equal(passa(x('1', 500), v), true);
  assert.equal(passa(x('2', 0), v), false);
  assert.equal(passa(x(null, null), v), false);
  assert.equal(passa(x('1', 0), { ...v, cidades: [] }), false);
  assert.equal(passa(x('1', 500), { ...v, modo: 'km' }), false);
});
