import test from 'node:test';
import assert from 'node:assert/strict';
import { calcular } from '../src/estradas.js';
import { lista, todos } from '../src/municipios.js';
import { estradasDe } from '../src/estradas.js';
import { ESTADOS } from '../public/estados.js';
import { avaliar, estimar, PERFIL_EXEMPLO, semGritar } from '../public/nota.js';

const cidade = (nome, uf) => todos.find((m) => m.nome === nome && m.uf === uf);

test('estados: os 27, com a preposição certa', () => {
  assert.equal(Object.keys(ESTADOS).length, 27);
  assert.deepEqual([ESTADOS.PR.de, ESTADOS.BA.em, ESTADOS.SC.de, ESTADOS.SP.em], ['do Paraná', 'na Bahia', 'de Santa Catarina', 'em São Paulo']);
  // Os dois primeiros dígitos do código do município são os do estado.
  for (const m of todos) assert.equal(Number(m.ibge.slice(0, 2)), ESTADOS[m.uf].codigo, m.nome);
});
test('rotas: divide em blocos, mantém a ordem e deixa de fora quem não tem estrada', async () => {
  const origem = cidade('Joinville', 'SC'), destinos = todos.filter((m) => m.uf === 'PR'), pedidos = [];
  const ler = async (u) => {
    const pontos = u.split('/driving/')[1].split('?')[0].split(';').slice(1);
    pedidos.push(pontos.length);
    return { code: 'Ok', distances: [pontos.map((_, k) => (pedidos.length === 1 && k === 0 ? null : (pedidos.length * 1000 + k) * 1000))], durations: [pontos.map(() => 600)] };
  };
  const r = await calcular(origem, destinos, { ler, pausa: 0 });
  assert.deepEqual(pedidos, [99, 99, 99, 99, 3]);
  assert.equal(r[destinos[0].ibge], undefined);
  assert.deepEqual(r[destinos[100].ibge], [2001, 10]);
  assert.equal(Object.keys(r).length, 398);
  assert.deepEqual((await calcular(origem, [origem], { ler, pausa: 0 })), { [origem.ibge]: [0, 0] });
  await assert.rejects(calcular(origem, destinos, { ler: async () => ({ code: 'TooBig' }), pausa: 0 }));
});
test('distância aproximada fica perto da rota de verdade', () => {
  const de = cidade('Florianópolis', 'SC'), real = estradasDe(de.ibge), conta = estimar(de, lista);
  assert.deepEqual(conta[de.ibge], [0, 0]);
  const erros = lista.filter((m) => real[m.ibge][0] > 50).map((m) => Math.abs(conta[m.ibge][0] / real[m.ibge][0] - 1)).sort((a, b) => a - b);
  assert.ok(erros[Math.floor(erros.length / 2)] < 0.15, `erro do meio: ${erros[Math.floor(erros.length / 2)]}`);
});
test('textos: nome de qualquer estado e cidade sem rota', () => {
  assert.equal(semGritar('AQUISIÇÃO DE PNEUS PARA O GOVERNO DO MATO GROSSO DO SUL E DO PARANÁ', 'Dourados'), 'aquisição de pneus para o governo do Mato Grosso do Sul e do Paraná');
  const a = avaliar({ objeto: 'x', ibge: '2605459', prazo: null }, PERFIL_EXEMPLO, undefined);
  assert.equal(a.partes[1].motivo, 'Sem rota de carro até lá');
});
