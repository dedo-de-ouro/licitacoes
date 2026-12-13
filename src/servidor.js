import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { carregar, coletar } from './coletar.js';
import { detalhar } from './pncp.js';
import { estradas } from './estradas.js';
import { todos } from './municipios.js';
import { ESTADOS } from '../public/estados.js';
import { iniciar, limpar, preparar, situacao } from './analises.js';
import { explicarErro } from './ia.js';
import { precosEmLojas } from './lojas.js';
import { precosPagos } from './precos.js';

try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch { /* .env é opcional */ }

const PORTA = Number(process.env.PORT) || 4173;
const TIPOS = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const FONTE = 'overpass.woff2';
const ESTATICOS = new Set(['index.html', 'app.js', 'nota.js', 'analise.js', 'precos.js', 'lucro.js', 'dom.js', 'mapa.js', 'filtros.js', 'estados.js', 'estilo.css']);
// Uma coleta por vez. Pedir outro estado durante uma coleta entra na fila.
const coleta = { uf: null, mensagem: '', fila: [], erros: {} };
const detalhes = new Map();

const json = (res, dados, status = 200) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(dados));
};

async function lerCorpo(req) {
  let corpo = '';
  for await (const parte of req) {
    corpo += parte;
    if (corpo.length > 20_000) throw new Error('Pedido grande demais');
  }
  return corpo ? JSON.parse(corpo) : {};
}

function iniciarColeta(uf) {
  if (coleta.uf === uf || coleta.fila.includes(uf)) return;
  if (coleta.uf) { coleta.fila.push(uf); return; }
  Object.assign(coleta, { uf, mensagem: 'Iniciando' });
  coletar({ uf, aviso: (m) => { coleta.mensagem = m; } })
    .then(({ erros }) => { coleta.erros[uf] = erros; }, (e) => { coleta.erros[uf] = [e.message]; })
    .finally(() => { coleta.uf = null; if (coleta.fila.length) iniciarColeta(coleta.fila.shift()); });
}
const situacaoColeta = (uf) => {
  const espera = coleta.fila.includes(uf);
  return { rodando: coleta.uf === uf || espera, mensagem: espera ? `Na fila, depois ${ESTADOS[coleta.uf].de}` : coleta.uf === uf ? coleta.mensagem : '', erros: coleta.erros[uf] ?? [] };
};

createServer(async (req, res) => {
  try {
    // Só atende a própria máquina, inclusive contra sites que apontem um domínio para cá.
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? '')) return json(res, { erro: 'Host não permitido' }, 403);
    // O cabeçalho próprio impede que outro site aberto no navegador dispare ações (e gastos) aqui.
    if (req.method !== 'GET' && req.headers['x-app'] !== 'licitacoes-sc') return json(res, { erro: 'Pedido inválido' }, 403);
    const url = new URL(req.url, 'http://localhost');
    const uf = url.searchParams.get('uf') ?? 'SC';
    if (!Object.hasOwn(ESTADOS, uf)) return json(res, { erro: 'Estado não encontrado' }, 404);
    if (url.pathname === '/api/municipios') return json(res, todos);
    if (url.pathname === '/api/licitacoes') return json(res, carregar(uf));
    if (url.pathname === '/api/mapa') return json(res, JSON.parse(await readFile(new URL(`../dados/mapas/${uf}.json`, import.meta.url), 'utf8')));
    const e = url.pathname.match(/^\/api\/estradas\/(\d{7})$/);
    if (e) {
      const linha = await estradas(e[1], uf);
      return linha ? json(res, linha) : json(res, { erro: 'Município não encontrado' }, 404);
    }
    if (url.pathname === `/${FONTE}`) {
      res.writeHead(200, { 'content-type': 'font/woff2', 'cache-control': 'max-age=604800' });
      return res.end(await readFile(new URL(`../public/${FONTE}`, import.meta.url)));
    }
    if (url.pathname === '/api/coleta') {
      if (req.method === 'POST') iniciarColeta(uf);
      return json(res, situacaoColeta(uf));
    }
    const d = url.pathname.match(/^\/api\/detalhe\/(\d{14})\/(\d{4})\/(\d{1,9})$/);
    if (d) {
      if (!detalhes.has(d[0])) detalhes.set(d[0], await detalhar({ cnpj: d[1], ano: d[2], seq: d[3] }));
      return json(res, detalhes.get(d[0]));
    }
    const a = url.pathname.match(/^\/api\/analise\/(\d{14})\/(\d{4})\/(\d{1,9})(?:\/(preparar|iniciar|limpar))?$/);
    if (a) {
      const ref = { cnpj: a[1], ano: +a[2], seq: +a[3] }, chave = `${a[1]}-${+a[2]}-${+a[3]}`;
      if (req.method === 'GET') return json(res, situacao(chave));
      if (a[4] === 'limpar') return json(res, limpar(chave));
      const empresa = String((await lerCorpo(req)).empresa ?? '').slice(0, 4000);
      if (a[4] === 'preparar') return json(res, preparar(ref, empresa));
      if (a[4] === 'iniciar') return json(res, iniciar(ref, empresa));
    }
    if (req.method === 'POST' && (url.pathname === '/api/precos' || url.pathname === '/api/lojas')) {
      const c = await lerCorpo(req);
      const pedido = { descricao: String(c.descricao ?? '').trim().slice(0, 1500), unidade: String(c.unidade ?? '').slice(0, 60), tipo: ['M', 'S'].includes(c.tipo) ? c.tipo : null, categoria: /^[MS]\d{1,7}$/.test(c.categoria ?? '') ? c.categoria : null, uf };
      if (!pedido.descricao) return json(res, { erro: 'Falta a descrição do item.' }, 400);
      if (url.pathname === '/api/precos') return json(res, await precosPagos(pedido));
      try { return json(res, await precosEmLojas(pedido)); } catch (e) { return json(res, { erro: explicarErro(e).mensagem, codigo: explicarErro(e).codigo }, 502); }
    }
    const nome = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (!ESTATICOS.has(nome)) return json(res, { erro: 'Não encontrado' }, 404);
    const corpo = await readFile(new URL(`../public/${nome}`, import.meta.url));
    res.writeHead(200, { 'content-type': `${TIPOS[nome.split('.').pop()]}; charset=utf-8`, 'cache-control': 'no-store' });
    res.end(corpo);
  } catch (e) {
    console.error(e);
    json(res, { erro: e.message }, 502);
  }
}).listen(PORTA, '127.0.0.1', () => console.log(`Abra http://localhost:${PORTA}`));
