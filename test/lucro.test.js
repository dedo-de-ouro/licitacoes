import test from 'node:test';
import assert from 'node:assert/strict';
import { calcular } from '../public/lucro.js';

const perto = (a, b) => assert.ok(Math.abs(a - b) < 0.005, `${a} ≠ ${b}`);

test('lucro: preço do edital menos custo, imposto e frete', () => {
  const { linhas: [l], total } = calcular([{ quantidade: 10, unitario: 100, custo: 60 }], { imposto: 6, frete: 50 });
  perto(l.lucro, 1000 - 60 - 600 - 50);
  perto(l.margem, 0.29);
  perto(total.lucro, l.lucro);
  perto(total.imposto, 60);
});
test('lucro: no preço mínimo não sobra nem falta', () => {
  const itens = [{ quantidade: 10, unitario: 100, custo: 60 }, { quantidade: 4, unitario: 900, custo: 500 }], opcoes = { imposto: 8.5, frete: 130 };
  const { linhas } = calcular(itens, opcoes);
  const noLimite = calcular(itens.map((x, n) => ({ ...x, lance: linhas[n].minimo })), opcoes);
  // Arredondar o mínimo para cima deixa no máximo um centavo por unidade.
  for (const l of noLimite.linhas) assert.ok(l.lucro >= 0 && l.lucro <= 0.01 * l.q, String(l.lucro));
  assert.ok(calcular(itens.map((x, n) => ({ ...x, lance: linhas[n].minimo - 0.01 })), opcoes).total.lucro < 0);
});
test('lucro: desconto, lance próprio e prejuízo', () => {
  perto(calcular([{ quantidade: 2, unitario: 100, custo: 85 }], { desconto: 20 }).total.lucro, -10);
  // O lance digitado vale mais que o desconto geral.
  perto(calcular([{ quantidade: 2, unitario: 100, custo: 85, lance: 95 }], { desconto: 20 }).total.lucro, 20);
  assert.equal(calcular([{ quantidade: 1, unitario: 100, custo: 85, lance: 101 }]).linhas[0].acima, true);
});
test('lucro: sem custo ou sem valor no edital, o item não entra', () => {
  const { linhas, total } = calcular([{ quantidade: 1, unitario: 100 }, { quantidade: 1, unitario: null, custo: 50 }, { quantidade: 1, unitario: null, custo: 50, lance: 70 }], { frete: null, imposto: null, desconto: null });
  assert.deepEqual(linhas.map((l) => l.conta), [false, false, true]);
  assert.equal(total.itens, 1);
  perto(total.lucro, 20);
  assert.equal(calcular([]).total.margem, null);
});
