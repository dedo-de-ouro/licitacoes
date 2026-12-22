import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AULAS, DUVIDAS, EXEMPLO, PERGUNTAS, TERMOS, montarPlano, partir } from '../public/aulas.js';

const respostas = { porte: 'MEI', vende: 'produto', certidoes: 'sim', atestado: 'sim', cadastro: 'sim', caixa: 'medio' };
const textos = (x) => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(textos) : []);

test('primeira: toda palavra marcada tem explicação', () => {
  const planos = Object.keys(PERGUNTAS[0].opcoes).flatMap((porte) => ['produto', 'servico', 'obra'].map((vende) => montarPlano({ ...respostas, porte, vende, certidoes: 'nao', atestado: 'nao', cadastro: 'nao' })));
  for (const t of textos([AULAS, DUVIDAS, planos])) for (const m of t.matchAll(/\[\[([^\]|]+)/g)) assert.ok(TERMOS[m[1]], m[1]);
  assert.deepEqual(partir('Leia o [[edital]] e o [[tr|termo]].'), ['Leia o ', { id: 'edital', texto: 'edital' }, ' e o ', { id: 'tr', texto: 'termo' }, '.']);
});

test('primeira: aulas sem repetição, com teste e links seguros', () => {
  assert.equal(new Set(AULAS.map((a) => a.id)).size, AULAS.length);
  for (const a of AULAS) {
    assert.ok(a.pergunta.opcoes[a.pergunta.certa], a.id);
    for (const [, href] of [...(a.links ?? []), ...(a.fontes ?? [])]) assert.match(href, /^https:\/\//);
  }
});

test('primeira: a conta do exemplo fecha', () => {
  const e = EXEMPLO;
  assert.equal(e.minimo, 182.93);
  assert.equal(e.empate, 163.05);
  assert.ok(e.lance > e.minimo && e.lance < e.estimado);
  assert.deepEqual([e.recebe, e.pagaCusto, e.pagaImposto, e.sobra], [18_900, 15_000, 1_512, 2_388]);
});

test('primeira: o plano só sai completo e muda com as respostas', () => {
  const ids = (r) => montarPlano({ ...respostas, ...r }).itens.map((i) => i.id);
  assert.equal(montarPlano({ ...respostas, caixa: undefined }), null);
  assert.equal(montarPlano({ ...respostas, porte: 'toString' }), null);
  assert.deepEqual(ids({}), ['atividade', 'limite', 'fornecedor', 'empresa', 'escolher']);
  assert.equal(ids({ porte: 'sem' })[0], 'cnpj');
  assert.ok(ids({ vende: 'obra' }).includes('registro'));
  for (const [r, id] of [[{ certidoes: 'naosei' }, 'certidoes'], [{ atestado: 'nao' }, 'atestado'], [{ cadastro: 'nao' }, 'sicaf']]) assert.ok(ids(r).includes(id));
});
