// Distância de carro da cidade da empresa até as cidades de um estado: { ibge: [km, minutos] }.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { todos } from './municipios.js';
import { GRAVADOS } from './pastas.js';
import { buscar, esperar } from './rede.js';

const OSRM = 'https://router.project-osrm.org/table/v1/driving/';
const PASTA = new URL('rotas/', GRAVADOS);
const PAUSA = 2000, BLOCO = 99; // o servidor público aceita 100 pontos por pedido e pede no máximo 1 pedido por segundo

let tabela;
/** Dentro de SC a tabela já vem pronta. */
export function estradasDe(ibge) {
  tabela ??= JSON.parse(readFileSync(new URL('../dados/estradas-sc.json', import.meta.url), 'utf8'));
  const i = tabela.ordem.indexOf(ibge);
  return i < 0 ? null : Object.fromEntries(tabela.ordem.map((id, j) => [id, [tabela.km[i][j], tabela.min[i][j]]]));
}

/** Cidade sem rota (ilha, ou só por rio) fica fora do resultado. */
export async function calcular(origem, destinos, { ler = async (u) => (await buscar(u, { tentativas: 2, tempo: 20_000 })).json(), pausa = PAUSA } = {}) {
  const saida = {}, outros = destinos.filter((m) => m.ibge !== origem.ibge);
  if (outros.length < destinos.length) saida[origem.ibge] = [0, 0];
  for (let i = 0; i < outros.length; i += BLOCO) {
    if (i) await esperar(pausa);
    const parte = outros.slice(i, i + BLOCO);
    const r = await ler(`${OSRM}${[origem, ...parte].map((m) => `${m.lon},${m.lat}`).join(';')}?annotations=distance,duration&sources=0&destinations=${parte.map((_, k) => k + 1).join(';')}`);
    if (r.code !== 'Ok') throw new Error(`Serviço de rotas: ${r.code}`);
    parte.forEach((m, k) => { if (r.distances[0][k] !== null) saida[m.ibge] = [Math.round(r.distances[0][k] / 1000), Math.round(r.durations[0][k] / 60)]; });
  }
  return saida;
}

const andamento = new Map();
let fila = Promise.resolve();
/** Cada par cidade e estado é calculado uma vez e fica em dados/rotas/. Um cálculo por vez, para respeitar o limite do serviço. */
export async function estradas(ibge, uf) {
  const origem = todos.find((m) => m.ibge === ibge);
  if (!origem) return null;
  if (origem.uf === 'SC' && uf === 'SC') return estradasDe(ibge);
  const nome = `${ibge}-${uf}`, arquivo = new URL(`${nome}.json`, PASTA);
  if (existsSync(arquivo)) return JSON.parse(readFileSync(arquivo, 'utf8'));
  if (!andamento.has(nome)) {
    const conta = fila.then(async () => {
      const r = await calcular(origem, todos.filter((m) => m.uf === uf));
      mkdirSync(PASTA, { recursive: true });
      writeFileSync(arquivo, JSON.stringify(r));
      return r;
    }).finally(() => andamento.delete(nome));
    andamento.set(nome, conta);
    fila = conta.catch(() => {}).then(() => esperar(PAUSA));
  }
  return andamento.get(nome);
}
