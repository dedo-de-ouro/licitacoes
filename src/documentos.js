import { buscar } from './rede.js';
import { limparHtml, normalizar } from './texto.js';
import { lerZip } from './zip.js';

const MB = 1024 * 1024;
const MAX_ARQUIVO = 40 * MB;
// A API aceita 32 MB por pedido; em base64 o arquivo cresce um terço.
const MAX_TOTAL = 22 * MB;

const APOIO = /\b(etp|dfd|dod|capa|parecer|portaria|publicacao|comunicado|mapa de risco|cotac|orcamentos? de)|estudo.{0,3}tecnico|formalizac|pesquisa de preco|estimativa/;

/** 0 = essencial, 1 = útil, 2 = apoio interno do órgão (não vai para a IA se houver algo melhor). */
export function prioridade({ nome, tipo = '' }) {
  const n = normalizar(nome.replace(/[_-]+/g, ' ')), t = normalizar(tipo);
  if (APOIO.test(n) || /estudo tecnico|formalizacao|mapa de riscos/.test(t)) return 2;
  if (/edital|termo.{0,3}de.{0,3}referencia|\btr\b|projeto basico|aviso/.test(n) || /^edital|termo de referencia|projeto basico|aviso/.test(t)) return 0;
  return 1;
}

function textoDocx(dados) {
  const doc = lerZip(dados).find((f) => f.nome === 'word/document.xml');
  return doc ? limparHtml(doc.dados.toString('utf8').replace(/<\/w:p>/g, ' \n ')) : null;
}

/** Abre PDF, DOCX e ZIP com esses formatos dentro. Os outros voltam com o motivo de não terem sido lidos. */
export function abrir({ nome, tipo, dados }, nivel = 0) {
  const inicio = dados.toString('latin1', 0, 1024);
  if (inicio.includes('%PDF-')) return [{ nome, tipo, formato: 'pdf', dados, bytes: dados.length }];
  if (inicio.startsWith('PK\x03\x04')) {
    try {
      const texto = textoDocx(dados);
      if (texto) return [{ nome, tipo, formato: 'texto', texto, bytes: Buffer.byteLength(texto) }];
      if (nivel < 2) return lerZip(dados).flatMap((f) => abrir({ nome: f.nome.split('/').pop(), tipo, dados: f.dados }, nivel + 1));
    } catch (e) {
      return [{ nome, tipo, motivo: `não foi possível abrir o ZIP (${e.message})` }];
    }
  }
  return [{ nome, tipo, motivo: 'formato não suportado' }];
}

/** Separa o que vai para a IA do que fica de fora, sempre dizendo o porquê. */
export function escolher(docs) {
  const lidos = [], fora = docs.filter((d) => d.motivo);
  const bons = docs.filter((d) => !d.motivo).map((d) => ({ ...d, prioridade: prioridade(d) })).sort((a, b) => a.prioridade - b.prioridade);
  const temPrincipal = bons.some((d) => d.prioridade === 0);
  let total = 0;
  for (const d of bons) {
    if (d.prioridade === 2 && temPrincipal) fora.push({ ...d, motivo: 'documento interno do órgão' });
    else if (total + d.bytes > MAX_TOTAL) fora.push({ ...d, motivo: 'passou do limite de tamanho por análise' });
    else { total += d.bytes; lidos.push(d); }
  }
  // Alguns órgãos publicam tudo como "EDITAL.pdf"; nomes únicos evitam citação ambígua.
  const vistos = new Map();
  for (const d of lidos) {
    const n = (vistos.get(d.nome) ?? 0) + 1;
    vistos.set(d.nome, n);
    if (n > 1) d.nome = `${d.nome} (${n})`;
  }
  return { lidos, fora: fora.map(({ nome, tipo, motivo }) => ({ nome, tipo, motivo })) };
}

export async function baixarDocumentos(arquivos, aviso = () => {}) {
  const docs = [];
  for (const [i, a] of arquivos.entries()) {
    aviso(`Baixando documento ${i + 1} de ${arquivos.length}`);
    if (new URL(a.url).hostname !== 'pncp.gov.br') { docs.push({ nome: a.titulo, tipo: a.tipo, motivo: 'endereço fora do PNCP' }); continue; }
    try {
      const r = await buscar(a.url, { tentativas: 3 });
      if (Number(r.headers.get('content-length')) > MAX_ARQUIVO) throw new Error('arquivo grande demais');
      const dados = Buffer.from(await r.arrayBuffer());
      if (dados.length > MAX_ARQUIVO) throw new Error('arquivo grande demais');
      docs.push(...abrir({ nome: a.titulo, tipo: a.tipo, dados }));
    } catch (e) {
      docs.push({ nome: a.titulo, tipo: a.tipo, motivo: `falha ao baixar (${e.message})` });
    }
  }
  return escolher(docs);
}
