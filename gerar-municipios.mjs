// Gera os dados geográficos em dados/. Rode só se a malha de municípios mudar: node gerar-municipios.mjs
//   municipios.json    nome, estado e coordenada da sede dos municípios do Brasil (IBGE e Wikidata)
//   mapas/UF.json      contornos para desenhar o mapa de cada estado (IBGE)
//   estradas-sc.json   só com --estradas: km e minutos de carro entre as sedes de SC (OSRM, com dados © colaboradores do OpenStreetMap, ODbL)
import { mkdirSync, writeFileSync } from 'node:fs';
import { ESTADOS } from './public/estados.js';

const QUEM = { 'user-agent': 'tabela-distancias/1.0' };
const ler = async (u, extra = {}) => {
  const r = await fetch(u, { headers: { ...QUEM, ...extra } });
  if (!r.ok) throw new Error(`HTTP ${r.status} em ${new URL(u).host}`);
  return r.json();
};
const salvar = (nome, dados) => writeFileSync(new URL(`./dados/${nome}`, import.meta.url), JSON.stringify(dados));

const IBGE = 'https://servicodados.ibge.gov.br/api';
const nomes = new Map((await ler(`${IBGE}/v1/localidades/municipios?view=nivelado`)).map((m) => [String(m['municipio-id']), { nome: m['municipio-nome'], uf: m['UF-sigla'] }]));
const consulta = 'SELECT ?ibge ?c WHERE { ?m wdt:P1585 ?ibge ; wdt:P625 ?c . }';
const sedes = new Map((await ler(`https://query.wikidata.org/sparql?query=${encodeURIComponent(consulta)}`, { accept: 'application/sparql-results+json' })).results.bindings
  .map((b) => [b.ibge.value, b.c.value.match(/-?[\d.]+/g).map(Number)]));
const populacao = new Map((await ler(`${IBGE}/v3/agregados/4709/periodos/2022/variaveis/93?localidades=N6[all]`))[0].resultados[0].series.map((s) => [s.localidade.id, Number(s.serie['2022']) || 0]));

const aneisDe = (g) => (g.type === 'Polygon' ? g.coordinates : g.coordinates.flat());
function centro(anel) {
  let a = 0, x = 0, y = 0;
  for (let i = 0; i < anel.length - 1; i++) {
    const [x0, y0] = anel[i], [x1, y1] = anel[i + 1], k = x0 * y1 - x1 * y0;
    a += k; x += (x0 + x1) * k; y += (y0 + y1) * k;
  }
  return { area: Math.abs(a / 2), ponto: [x / (3 * a), y / (3 * a)] };
}
const dentro = ([x, y], aneis) => aneis.reduce((s, anel) => {
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [xi, yi] = anel[i], [xj, yj] = anel[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) s = !s;
  }
  return s;
}, false);

const NORONHA = '2605459';
const CAPITAIS = new Set('1200401 2704302 1600303 1302603 2927408 2304400 5300108 3205309 5208707 2111300 5103403 5002704 3106200 1501402 2507507 4106902 2611606 2211001 3304557 2408102 4314902 1100205 1400100 4205407 3550308 2800308 1721000'.split(' '));
const todos = [], trocadas = [];
mkdirSync(new URL('./dados/mapas/', import.meta.url), { recursive: true });
for (const [uf, { codigo }] of Object.entries(ESTADOS)) {
  const malha = await ler(`${IBGE}/v3/malhas/estados/${codigo}?formato=application/vnd.geo%2Bjson&intrarregiao=municipio&qualidade=intermediaria`);
  // Lagoas da malha não são municípios e ficam de fora.
  const areas = malha.features.map((f) => ({ ibge: String(f.properties.codarea), aneis: aneisDe(f.geometry) })).filter((a) => nomes.has(a.ibge));
  const municipios = areas.map(({ ibge, aneis }) => {
    // A coordenada precisa cair dentro do próprio município; senão, vale o centro da área.
    let ponto = sedes.get(ibge);
    if (!ponto || !dentro(ponto, aneis)) {
      trocadas.push(`${nomes.get(ibge).nome}/${uf}`);
      ponto = aneis.map(centro).sort((p, q) => q.area - p.area)[0].ponto;
    }
    return { ibge, nome: nomes.get(ibge).nome, uf, lat: +ponto[1].toFixed(4), lon: +ponto[0].toFixed(4) };
  }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  todos.push(...municipios);
  desenhar(uf, areas, municipios);
  process.stdout.write(`${uf} ${municipios.length}  `);
}
salvar('municipios.json', todos);
console.log(`\n${todos.length} municípios. Sem sede confiável, usado o centro da área (${trocadas.length}): ${trocadas.join(', ') || 'nenhum'}`);

/* ---------- mapa ---------- */
function desenhar(uf, areas, municipios) {
  const sede = new Map(municipios.map((m) => [m.ibge, [m.lon, m.lat]]));
  // Fernando de Noronha fica a 350 km da costa: entra perto dela, como nos mapas impressos. Ilhas oceânicas sem sede (Trindade, no ES) ficam de fora.
  const mover = (ibge, [lon, lat]) => (ibge === NORONHA ? [lon - 2, lat - 3.6] : [lon, lat]);
  const limites = [...sede].map(([ibge, p]) => mover(ibge, p)), faixa = (n) => [Math.min(...limites.map((p) => p[n])) - 2.5, Math.max(...limites.map((p) => p[n])) + 2.5];
  const [fx, fy] = [faixa(0), faixa(1)];
  areas = areas.map(({ ibge, aneis }) => ({ ibge, aneis: aneis.map((anel) => anel.map((p) => mover(ibge, p))).filter((anel) => anel.some(([x, y]) => x > fx[0] && x < fx[1] && y > fy[0] && y < fy[1])) }));
  const pontos = areas.flatMap((a) => a.aneis.flat());
  const [oeste, leste] = [Math.min, Math.max].map((f) => pontos.reduce((m, p) => f(m, p[0]), pontos[0][0]));
  const [sul, norte] = [Math.min, Math.max].map((f) => pontos.reduce((m, p) => f(m, p[1]), pontos[0][1]));
  const LARGURA = 1000, aperto = Math.cos(((norte + sul) / 2) * (Math.PI / 180)), escala = LARGURA / ((leste - oeste) * aperto);
  const px = ([lon, lat]) => [Math.round((lon - oeste) * aperto * escala), Math.round((norte - lat) * escala)];
  const tracar = (anel) => {
    const saida = [];
    for (const p of anel.map(px)) if (!saida.length || p[0] !== saida.at(-1)[0] || p[1] !== saida.at(-1)[1]) saida.push(p);
    return saida.length < 4 ? '' : `M${saida[0]}l${saida.slice(1).map((p, i) => `${p[0] - saida[i][0]} ${p[1] - saida[i][1]}`).join(' ')}z`;
  };
  const altura = Math.round((norte - sul) * escala);
  const desenho = Object.fromEntries(areas.map(({ ibge, aneis }) => {
    const [x, y] = px(mover(ibge, sede.get(ibge)));
    return [ibge, { x, y, d: aneis.map(tracar).join('') }];
  }));
  // Cidades que orientam no mapa: a capital e as mais populosas, longe umas das outras.
  const peso = (m) => (CAPITAIS.has(m.ibge) ? 1e9 : populacao.get(m.ibge) ?? 0);
  const referencias = [];
  for (const { ibge } of [...municipios].sort((a, b) => peso(b) - peso(a))) {
    const longe = (r) => Math.hypot(desenho[r].x - desenho[ibge].x, desenho[r].y - desenho[ibge].y) > Math.max(LARGURA, altura) * 0.2;
    if (referencias.length < 6 && referencias.every(longe)) referencias.push(ibge);
  }
  salvar(`mapas/${uf}.json`, { largura: LARGURA, altura, referencias, municipios: desenho });
}

if (!process.argv.includes('--estradas')) process.exit();
const municipios = todos.filter((m) => m.uf === 'SC');

/* ---------- estradas ---------- */
/** O OSRM devolve a rota mais rápida, que às vezes dá uma volta grande para ganhar minutos. Fica a mais curta entre as que levam até 10% a mais, passando por outro município. */
function encurtar(km, min) {
  const kmAntes = km.map((l) => [...l]), minAntes = min.map((l) => [...l]);
  for (let i = 0; i < km.length; i++) {
    for (let j = 0; j < km.length; j++) {
      const teto = minAntes[i][j] * 1.1;
      for (let k = 0; k < km.length; k++) {
        const d = kmAntes[i][k] + kmAntes[k][j], t = minAntes[i][k] + minAntes[k][j];
        if (d < km[i][j] && t <= teto) { km[i][j] = d; min[i][j] = t; }
      }
    }
  }
}
// Servidor público do OSRM: no máximo 1 pedido por segundo e sem uso pesado. São 36 pedidos, um a cada 2 segundos.
const BLOCO = 50, n = municipios.length;
const km = municipios.map(() => Array(n).fill(null)), min = municipios.map(() => Array(n).fill(null));
for (let i = 0; i < n; i += BLOCO) {
  for (let j = 0; j < n; j += BLOCO) {
    const de = municipios.slice(i, i + BLOCO), para = municipios.slice(j, j + BLOCO);
    const coordenadas = [...de, ...para].map((m) => `${m.lon},${m.lat}`).join(';');
    const r = await ler(`https://router.project-osrm.org/table/v1/driving/${coordenadas}?annotations=distance,duration&sources=${de.map((_, k) => k).join(';')}&destinations=${para.map((_, k) => de.length + k).join(';')}`);
    if (r.code !== 'Ok') throw new Error(`OSRM: ${r.code}`);
    de.forEach((_, a) => para.forEach((_, b) => {
      if (r.distances[a][b] === null) return;
      km[i + a][j + b] = Math.round(r.distances[a][b] / 1000);
      min[i + a][j + b] = Math.round(r.durations[a][b] / 60);
    }));
    process.stdout.write('.');
    await new Promise((ok) => setTimeout(ok, 2000));
  }
}
encurtar(km, min);
salvar('estradas-sc.json', { ordem: municipios.map((m) => m.ibge), km, min });
const i = (nome) => municipios.findIndex((m) => m.nome === nome);
console.log('\nJaraguá do Sul a Itajaí:', km[i('Jaraguá do Sul')][i('Itajaí')], 'km. Florianópolis a Chapecó:', km[i('Florianópolis')][i('Chapecó')], 'km. Sem rota:', km.flat().filter((v) => v === null).length);
