import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { carregar } from './coletar.js';
import { baixarDocumentos } from './documentos.js';
import { analisar, estimar, explicarErro } from './ia.js';
import { detalhar } from './pncp.js';

const PASTA = new URL('../dados/analises/', import.meta.url);
const tarefas = new Map(); // chave -> { estado, mensagem, ... }
let preparado = null; // só o último conjunto de documentos fica na memória

const arquivo = (chave) => new URL(`${chave}.json`, PASTA);

export function situacao(chave) {
  if (tarefas.has(chave)) return tarefas.get(chave);
  return existsSync(arquivo(chave)) ? { estado: 'pronta', ...JSON.parse(readFileSync(arquivo(chave), 'utf8')) } : { estado: 'nenhuma' };
}

function rodar(chave, mensagem, trabalho) {
  if (['preparando', 'analisando'].includes(tarefas.get(chave)?.estado)) return tarefas.get(chave);
  const t = { estado: 'preparando', mensagem };
  tarefas.set(chave, t);
  trabalho(t).catch((e) => {
    const erro = explicarErro(e);
    if (['interno', 'api'].includes(erro.codigo)) console.error(e);
    tarefas.set(chave, { estado: 'erro', ...erro });
  });
  return t;
}

async function documentosDe(ref, chave, t) {
  if (preparado?.chave === chave) return preparado;
  const licitacao = carregar().licitacoes.find((l) => l.pncp && l.pncp.cnpj === ref.cnpj && l.pncp.ano === ref.ano && l.pncp.seq === ref.seq);
  if (!licitacao) throw new Error('Licitação não está mais entre as abertas.');
  const { arquivos } = await detalhar(ref);
  preparado = { chave, licitacao, ...await baixarDocumentos(arquivos, (m) => { t.mensagem = m; }) };
  return preparado;
}

/** Baixa os documentos e calcula o custo, sem analisar. */
export const preparar = (ref, empresa) => {
  const chave = `${ref.cnpj}-${ref.ano}-${ref.seq}`;
  return rodar(chave, 'Buscando documentos', async (t) => {
    const { licitacao, lidos, fora } = await documentosDe(ref, chave, t);
    if (!lidos.length) { tarefas.set(chave, { estado: 'erro', codigo: 'sem_documento', mensagem: 'Nenhum documento desta licitação pôde ser lido.', fora }); return; }
    t.mensagem = 'Calculando o custo';
    const estimativa = await estimar({ licitacao, documentos: lidos, empresa });
    tarefas.set(chave, { estado: 'estimada', ...estimativa, lidos: lidos.map(({ nome, tipo }) => ({ nome, tipo })), fora });
  });
};

export const iniciar = (ref, empresa) => {
  const chave = `${ref.cnpj}-${ref.ano}-${ref.seq}`;
  return rodar(chave, 'Buscando documentos', async (t) => {
    const { licitacao, lidos, fora } = await documentosDe(ref, chave, t);
    Object.assign(t, { estado: 'analisando', mensagem: 'Lendo o edital', desde: Date.now() });
    const resultado = await analisar({ licitacao, documentos: lidos, empresa });
    const salvo = { ...resultado, empresa, quando: new Date().toISOString(), lidos: lidos.map(({ nome, tipo }) => ({ nome, tipo })), fora };
    mkdirSync(PASTA, { recursive: true });
    const tmp = new URL(`${chave}.tmp`, PASTA);
    writeFileSync(tmp, JSON.stringify(salvo));
    renameSync(tmp, arquivo(chave));
    tarefas.delete(chave);
  });
};

/** Descarta erro ou estimativa e volta ao que estiver salvo. */
export function limpar(chave) {
  if (['erro', 'estimada'].includes(tarefas.get(chave)?.estado)) tarefas.delete(chave);
  return situacao(chave);
}

/** Com outra chave ou outro modelo, erros e custos calculados antes deixam de valer. */
export const limparTodas = () => [...tarefas.keys()].forEach(limpar);
