import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { coletarPncp } from './pncp.js';
import { coletarDomsc } from './domsc.js';
import { converterAto } from './classificar.js';
import * as municipios from './municipios.js';
import { GRAVADOS } from './pastas.js';
import { unir } from './unir.js';
import { ESTADOS } from '../public/estados.js';

const arq = (nome) => new URL(`${nome}.json`, GRAVADOS);
const ler = (nome, padrao) => (existsSync(arq(nome)) ? JSON.parse(readFileSync(arq(nome), 'utf8')) : padrao);
function gravar(nome, dados) {
  const tmp = arq(`${nome}.tmp`);
  writeFileSync(tmp, JSON.stringify(dados));
  renameSync(tmp, arq(nome)); // troca atômica: nunca deixa arquivo pela metade
}

// Cada estado tem o seu arquivo. O diário (DOM/SC) só existe em Santa Catarina.
const arquivoPncp = (uf) => (uf === 'SC' ? 'pncp' : `pncp-${uf.toLowerCase()}`);

export function carregar(uf = 'SC', agora = Date.now()) {
  const pncp = ler(arquivoPncp(uf), { itens: [], quando: null });
  const vazio = { arquivos: {}, atos: {}, quando: null }, dom = uf === 'SC' ? ler('domsc', vazio) : vazio;
  const doDiario = Object.values(dom.atos).map((a) => converterAto(a, municipios)).filter(Boolean);
  const abertas = unir(pncp.itens, doDiario).filter((l) => !l.prazo || Date.parse(l.prazo) > agora);
  return { licitacoes: abertas, atualizado: { pncp: pncp.quando, domsc: dom.quando }, arquivosDomsc: Object.keys(dom.arquivos).length };
}

/** Procura uma licitação do PNCP em todos os estados já coletados. */
export function acharPncp({ cnpj, ano, seq }, agora = Date.now()) {
  for (const uf of Object.keys(ESTADOS)) {
    const l = existsSync(arq(arquivoPncp(uf))) && carregar(uf, agora).licitacoes.find((x) => x.pncp && x.pncp.cnpj === cnpj && x.pncp.ano === ano && x.pncp.seq === seq);
    if (l) return l;
  }
  return null;
}

/** Diz o que houve em vez de "fetch failed". */
export function motivoDaFalha(e) {
  const http = /HTTP (\d+)/.exec(e.message)?.[1];
  if (e.name === 'TimeoutError') return 'o portal demorou demais para responder. Tente de novo mais tarde.';
  if (e.message === 'fetch failed') return 'não deu para conectar ao portal. Veja a sua internet ou tente de novo mais tarde.';
  return http ? `o portal está com problema (erro ${http}). Tente de novo mais tarde.` : e.message;
}

/** Uma fonte fora do ar não impede a outra. `parcial` avisa que já há dados novos ou falhas para mostrar, antes do fim. */
export async function coletar({ uf = 'SC', dias = 15, aviso = () => {}, parcial = () => {} } = {}) {
  const erros = [];
  aviso('PNCP: conectando');
  try {
    const { itens, descartadas } = await coletarPncp({ uf, aviso });
    gravar(arquivoPncp(uf), { itens, quando: new Date().toISOString() });
    aviso(`PNCP: ${itens.length} abertas, ${descartadas} descartadas`);
  } catch (e) { erros.push(`PNCP: ${motivoDaFalha(e)}`); }
  parcial([...erros]);
  if (uf !== 'SC') return { erros };
  try {
    const estado = ler('domsc', { arquivos: {}, atos: {}, quando: null });
    const { falhas } = await coletarDomsc({ estado, dias, aviso, salvar: (lidos) => { gravar('domsc', estado); if (lidos % 5 === 1) parcial([...erros]); } });
    erros.push(...falhas.map((f) => `DOM/SC: ${f}`));
    gravar('domsc', { ...estado, quando: new Date().toISOString() });
  } catch (e) { erros.push(`DOM/SC: ${motivoDaFalha(e)}`); }
  return { erros };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Aceita o estado e, em SC, os dias do diário: node src/coletar.js PR · node src/coletar.js SC 30
  const pedidos = process.argv.slice(2), uf = pedidos.map((p) => p.toUpperCase()).find((p) => ESTADOS[p]) ?? 'SC';
  const { erros } = await coletar({ uf, dias: pedidos.map(Number).find(Boolean) || 15, aviso: (m) => console.log(m) });
  const { licitacoes } = carregar(uf);
  console.log(`Pronto: ${licitacoes.length} licitações abertas ${ESTADOS[uf].em}.`);
  if (erros.length) { console.error(erros.join('\n')); process.exitCode = 1; }
}
