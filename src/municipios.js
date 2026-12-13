import { readFileSync } from 'node:fs';
import { normalizar } from './texto.js';

/** Municípios do Brasil: { ibge, nome, uf, lat, lon }. */
export const todos = JSON.parse(readFileSync(new URL('../dados/municipios.json', import.meta.url), 'utf8'));
/** Os de SC. O DOM/SC traz só o nome da cidade, e é nesta lista que ele é procurado. */
export const lista = todos.filter((m) => m.uf === 'SC');
const chave = (s) => normalizar(s).replace(/[^a-z]+/g, ' ').trim();
const porNome = new Map(lista.map((m) => [chave(m.nome), m]));
// Do nome mais longo para o mais curto: "São José do Cedro" antes de "São José".
const ordenada = [...porNome].sort((a, b) => b[0].length - a[0].length);

export function achar(nome) {
  if (!nome) return null;
  const n = chave(nome);
  if (porNome.has(n)) return porNome.get(n);
  return ordenada.find(([k]) => ` ${n} `.endsWith(` de ${k} `))?.[1] ?? null;
}
