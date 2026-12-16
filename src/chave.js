// Chave da API cadastrada pelo cliente. Nunca volta para a tela nem vai para o banco ou para o log.
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ErroDeAnalise, MODELOS, conectar, conferir, custo, explicarErro, modelo, perguntar, usarChave, usarModelo } from './ia.js';

const erro = (status, mensagem) => Object.assign(new Error(mensagem), { status });

// No Windows, a proteção de dados do sistema (DPAPI): só abre neste computador e neste usuário.
// O texto vai pela entrada padrão, para não aparecer na lista de processos.
function windows(acao, texto) {
  const script = `$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $t=[Console]::In.ReadToEnd().Trim(); ${acao === 'guardar'
    ? "[Console]::Out.Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($t),$null,'CurrentUser')))"
    : "[Console]::Out.Write([Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String($t),$null,'CurrentUser')))"}`;
  const programa = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  return new Promise((ok, falha) => {
    const p = execFile(programa, ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, timeout: 20_000 }, (e, saida) => (e || !saida ? falha(new Error('Falha na proteção de dados do Windows')) : ok(saida)));
    p.stdin.on('error', () => {});
    p.stdin.end(texto);
  });
}
const NO_WINDOWS = process.platform === 'win32';

export function abrirChave(arquivo) {
  let dados = {}, aberta = null;
  try { dados = JSON.parse(readFileSync(arquivo, 'utf8')); } catch { /* ainda não existe */ }
  if (dados.modelo && !Object.hasOwn(MODELOS, dados.modelo)) delete dados.modelo;

  const gravar = (novos) => {
    if (!Object.keys(novos).length) rmSync(arquivo, { force: true });
    else {
      mkdirSync(dirname(arquivo), { recursive: true });
      writeFileSync(`${arquivo}.tmp`, JSON.stringify(novos), { mode: 0o600 });
      renameSync(`${arquivo}.tmp`, arquivo);
    }
    dados = novos;
  };

  /** A chave cadastrada, ou undefined para o SDK procurar no .env ou no login da CLI. */
  async function ler() {
    if (!dados.chave) return undefined;
    if (aberta) return aberta;
    try { aberta = dados.protecao === 'windows' ? await windows('abrir', dados.chave) : dados.chave; } catch {
      throw Object.assign(new ErroDeAnalise('A chave foi cadastrada em outro computador ou usuário do Windows. Cadastre de novo.'), { codigo: 'sem_credencial' });
    }
    return aberta;
  }
  usarChave(ler);
  usarModelo(dados.modelo);

  return {
    ler,
    situacao: () => ({
      origem: dados.chave ? 'app' : process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN ? 'ambiente' : null,
      fim: dados.fim ?? null, modelo: modelo(),
      modelos: Object.keys(MODELOS).map((id) => ({ id, exemplo: custo(100_000, 10_000, id) })),
    }),
    async guardar(chave) {
      const protegida = NO_WINDOWS ? await windows('guardar', chave).catch(() => { throw erro(500, 'O Windows não conseguiu proteger a chave. Nada foi salvo.'); }) : chave;
      gravar({ ...dados, chave: protegida, protecao: NO_WINDOWS ? 'windows' : 'arquivo', fim: chave.slice(-4) });
      aberta = chave;
    },
    trocarModelo(m) {
      if (!Object.hasOwn(MODELOS, m)) throw erro(400, 'Modelo desconhecido.');
      gravar({ ...dados, modelo: m });
      usarModelo(m);
    },
    tirar() {
      const { modelo: m } = dados;
      gravar(m ? { modelo: m } : {});
      aberta = null;
    },
  };
}

/** Uma pergunta curta: só ela mostra se a conta tem crédito. */
async function testar(cliente) {
  try { await perguntar(cliente); return { certo: true }; } catch (e) { return { certo: false, ...explicarErro(e) }; }
}

/** Rotas de /api/ia. `aoMudar` roda quando a chave ou o modelo muda. */
export async function atenderIA(chave, req, url, lerCorpo, aoMudar = () => {}) {
  if (!/^\/api\/ia(\/testar)?$/.test(url.pathname)) return null;
  const pronto = (extra) => ({ status: 200, dados: { ...chave.situacao(), ...extra } });
  if (url.pathname.endsWith('/testar')) {
    if (req.method !== 'POST') throw erro(405, 'Pedido inválido');
    const teste = await testar();
    if (teste.certo) aoMudar();
    return pronto({ teste });
  }
  if (req.method === 'GET') return pronto();
  if (req.method === 'POST') {
    const nova = String((await lerCorpo(req)).chave ?? '').trim();
    if (!/^[\x21-\x7e]{20,400}$/.test(nova)) throw erro(400, 'Isso não parece uma chave. Copie de novo no site, do começo ao fim.');
    if (nova.startsWith('sk-ant-admin')) throw erro(400, 'Esta é uma chave de administração. Crie uma chave comum, em API keys.');
    const cliente = await conectar(nova);
    try { await conferir(cliente); } catch (e) {
      const { codigo, mensagem } = explicarErro(e);
      throw erro(400, codigo === 'sem_credencial' ? 'A Anthropic não aceitou esta chave. Veja se copiou inteira e se ela não venceu.' : mensagem);
    }
    await chave.guardar(nova);
    aoMudar();
    return pronto({ teste: await testar(cliente) });
  }
  if (req.method === 'PATCH') { chave.trocarModelo((await lerCorpo(req)).modelo); aoMudar(); return pronto(); }
  if (req.method === 'DELETE') { chave.tirar(); aoMudar(); return pronto(); }
  throw erro(405, 'Pedido inválido');
}
