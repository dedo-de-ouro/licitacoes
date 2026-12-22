// Banco local em SQLite, que já vem no Node. Um arquivo só, sem servidor e sem custo.
import { createHash, randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import { CAMPOS, DOCUMENTOS, EMPRESA, ETAPAS, venceAntes } from '../public/ficha.js';

const scrypt = promisify(scryptCb);
const DIA = 86_400_000, SESSAO = 30 * DIA, LIXEIRA = 30 * DIA;
const TENTATIVAS = 5, ESPERA = 60_000;
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem 0/O e 1/I/L, que se confundem no papel
const erro = (mensagem, status = 400) => Object.assign(new Error(mensagem), { status });

const embaralhar = (texto, sal) => scrypt(texto.normalize('NFKC'), sal, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
async function guardar(texto) {
  const sal = randomBytes(16);
  return `${sal.toString('hex')}:${(await embaralhar(texto, sal)).toString('hex')}`;
}
async function confere(texto, guardado) {
  // Usuário que não existe leva o mesmo tempo, para não revelar quem tem conta.
  const [sal, resumo] = (guardado ?? `${'00'.repeat(16)}:${'00'.repeat(32)}`).split(':').map((h) => Buffer.from(h, 'hex'));
  return timingSafeEqual(await embaralhar(texto, sal), resumo) && Boolean(guardado);
}
const resumoDe = (ficha) => createHash('sha256').update(ficha).digest('hex');
const novoCodigo = () => Array.from({ length: 16 }, () => LETRAS[randomInt(LETRAS.length)]).join('').replace(/(.{4})(?=.)/g, '$1-');
const limparCodigo = (c) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function lerUsuario(nome) {
  const u = String(nome ?? '').trim();
  if (u.length < 3 || u.length > 80) throw erro('O usuário precisa ter de 3 a 80 letras.');
  return u;
}
function lerSenha(senha) {
  if (typeof senha !== 'string' || senha.length < 8) throw erro('A senha precisa ter 8 letras ou mais.');
  if (senha.length > 200) throw erro('A senha pode ter até 200 letras.');
  return senha;
}

/** Só passam campos conhecidos, no formato certo. Vazio apaga o campo. */
export function validarFicha(mudanca) {
  const boa = {};
  for (const [id, v] of Object.entries(mudanca ?? {})) {
    if (id === 'documentos') {
      if (!Array.isArray(v) || v.length > 60) throw erro('Lista de documentos inválida.');
      boa.documentos = v.map((d) => ({ nome: String(d?.nome ?? '').trim().slice(0, 120), ok: d?.ok === true, validade: /^\d{4}-\d\d-\d\d$/.test(d?.validade) ? d.validade : '' })).filter((d) => d.nome);
      continue;
    }
    if (id === 'passos') {
      if (!Array.isArray(v) || v.length > 100 || !v.every((p) => typeof p === 'string' && /^[a-z-]{2,30}$/.test(p))) throw erro('Lista de passos inválida.');
      boa.passos = [...new Set(v)];
      continue;
    }
    const c = CAMPOS.get(id);
    if (!c) throw erro(`Campo desconhecido: ${id.slice(0, 40)}`);
    if (v === null || v === '') boa[id] = null;
    else if (c.tipo === 'valor') {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw erro(`Valor inválido em ${c.nome}.`);
      boa[id] = v;
    } else if (c.tipo === 'data' || c.tipo === 'dia') {
      if (!/^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/.test(v) || Number.isNaN(Date.parse(v))) throw erro(`Data inválida em ${c.nome}.`);
      boa[id] = v;
    } else boa[id] = String(v).slice(0, 2000);
  }
  return boa;
}

/** A lista já vem com as certidões que a empresa tem e que valem até a disputa. */
const documentosDaEmpresa = (validades, ficha) => DOCUMENTOS.map((d) => {
  const validade = validades[d.nome] ?? '';
  return { ...d, validade, ok: Boolean(validade) && !venceAntes({ validade }, { proposta: new Date().toISOString(), ...ficha }) };
});
const DIA_VALIDO = /^\d{4}-\d\d-\d\d$/;
/** Dados da empresa e validade das certidões, que servem para todas as licitações da conta. */
export function validarEmpresa(antes, mudanca) {
  const nova = { ...antes, validades: { ...antes.validades } };
  for (const [id, v] of Object.entries(mudanca ?? {})) {
    if (id === 'validades') {
      for (const [nome, dia] of Object.entries(v ?? {})) {
        if (!DOCUMENTOS.some((d) => d.nome === nome) || (dia && !DIA_VALIDO.test(dia))) throw erro('Validade inválida.');
        if (dia) nova.validades[nome] = dia; else delete nova.validades[nome];
      }
    } else if (!EMPRESA.some((c) => c.id === id)) throw erro(`Campo desconhecido: ${id.slice(0, 40)}`);
    else if (v) nova[id] = String(v).trim().slice(0, 300); else delete nova[id];
  }
  return nova;
}

export function abrirBanco(arquivo, { agora = Date.now } = {}) {
  // Sem arquivos auxiliares: copiar o .db basta como cópia de segurança.
  const db = new DatabaseSync(arquivo);
  db.exec(`PRAGMA journal_mode = DELETE; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS usuarios (id INTEGER PRIMARY KEY, usuario TEXT NOT NULL UNIQUE COLLATE NOCASE, senha TEXT NOT NULL, codigo TEXT NOT NULL, criado INTEGER NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS sessoes (resumo TEXT PRIMARY KEY, dono INTEGER NOT NULL REFERENCES usuarios ON DELETE CASCADE, expira INTEGER NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS salvas (dono INTEGER NOT NULL REFERENCES usuarios ON DELETE CASCADE, id TEXT NOT NULL, uf TEXT NOT NULL, etapa TEXT NOT NULL, licitacao TEXT NOT NULL, ficha TEXT NOT NULL, criada INTEGER NOT NULL, alterada INTEGER NOT NULL, apagada INTEGER, PRIMARY KEY (dono, id)) STRICT;
    CREATE TABLE IF NOT EXISTS historico (n INTEGER PRIMARY KEY, dono INTEGER NOT NULL, id TEXT NOT NULL, quando INTEGER NOT NULL, tipo TEXT NOT NULL, texto TEXT NOT NULL, FOREIGN KEY (dono, id) REFERENCES salvas (dono, id) ON DELETE CASCADE) STRICT;
    CREATE TABLE IF NOT EXISTS empresas (dono INTEGER PRIMARY KEY REFERENCES usuarios ON DELETE CASCADE, dados TEXT NOT NULL) STRICT;
    CREATE INDEX IF NOT EXISTS historico_de ON historico (dono, id, quando);
    PRAGMA user_version = 1;`);
  const sql = (texto) => db.prepare(texto);
  sql('DELETE FROM sessoes WHERE expira < ?').run(agora());
  sql('DELETE FROM salvas WHERE apagada < ?').run(agora() - LIXEIRA);

  const falhas = new Map(); // usuário -> { n, ate }: freia quem tenta adivinhar a senha
  async function tentar(usuario, conferir) {
    const chave = usuario.toLowerCase(), f = falhas.get(chave) ?? { n: 0, ate: 0 };
    if (f.ate > agora()) throw erro('Muitas tentativas. Espere um minuto e tente de novo.', 429);
    f.n += 1; // conta antes de conferir, para pedidos simultâneos não escaparem do limite
    if (f.n >= TENTATIVAS) Object.assign(f, { n: 0, ate: agora() + ESPERA });
    falhas.set(chave, f);
    const certo = await conferir();
    if (certo) falhas.delete(chave);
    return certo;
  }
  function abrirSessao(dono) {
    const ficha = randomBytes(32).toString('base64url');
    sql('INSERT INTO sessoes VALUES (?, ?, ?)').run(resumoDe(ficha), dono, agora() + SESSAO);
    return ficha;
  }
  const achar = (usuario) => sql('SELECT * FROM usuarios WHERE usuario = ?').get(usuario);
  const registrar = (dono, id, tipo, texto) => sql('INSERT INTO historico (dono, id, quando, tipo, texto) VALUES (?, ?, ?, ?, ?)').run(dono, id, agora(), tipo, texto);
  const montar = (s) => ({ id: s.id, uf: s.uf, etapa: s.etapa, licitacao: JSON.parse(s.licitacao), ficha: JSON.parse(s.ficha), criada: s.criada, alterada: s.alterada });
  function pegar(dono, id) {
    const s = sql('SELECT * FROM salvas WHERE dono = ? AND id = ?').get(dono, String(id));
    if (!s) throw erro('Licitação não encontrada.', 404);
    return s;
  }

  return {
    fechar: () => db.close(),
    temContas: () => sql('SELECT 1 FROM usuarios LIMIT 1').get() !== undefined,
    async criarConta(nome, senha) {
      const usuario = lerUsuario(nome), codigo = novoCodigo();
      const s = await guardar(lerSenha(senha)), c = await guardar(limparCodigo(codigo));
      if (achar(usuario)) throw erro('Já existe uma conta com este usuário. Entre com a senha dela.', 409);
      const { lastInsertRowid } = sql('INSERT INTO usuarios (usuario, senha, codigo, criado) VALUES (?, ?, ?, ?)').run(usuario, s, c, agora());
      return { usuario, codigo, sessao: abrirSessao(Number(lastInsertRowid)) };
    },
    async entrar(nome, senha) {
      const usuario = String(nome ?? '').trim().slice(0, 80), u = achar(usuario);
      if (!await tentar(usuario, () => confere(String(senha ?? '').slice(0, 200), u?.senha))) throw erro('Usuário ou senha não conferem.', 401);
      return { usuario: u.usuario, sessao: abrirSessao(u.id) };
    },
    /** O código vale uma vez. Trocar a senha sai de todos os navegadores e gera um código novo. */
    async recuperar(nome, codigo, nova) {
      const usuario = String(nome ?? '').trim().slice(0, 80), u = achar(usuario);
      lerSenha(nova);
      if (!await tentar(usuario, () => confere(limparCodigo(codigo).slice(0, 40), u?.codigo))) throw erro('Usuário ou código não conferem.', 401);
      const outro = novoCodigo();
      const s = await guardar(nova), c = await guardar(limparCodigo(outro));
      sql('UPDATE usuarios SET senha = ?, codigo = ? WHERE id = ?').run(s, c, u.id);
      sql('DELETE FROM sessoes WHERE dono = ?').run(u.id);
      return { usuario: u.usuario, codigo: outro, sessao: abrirSessao(u.id) };
    },
    quem: (ficha) => (ficha ? sql('SELECT u.id, u.usuario FROM sessoes s JOIN usuarios u ON u.id = s.dono WHERE s.resumo = ? AND s.expira > ?').get(resumoDe(ficha), agora()) ?? null : null),
    sair: (ficha) => { if (ficha) sql('DELETE FROM sessoes WHERE resumo = ?').run(resumoDe(ficha)); },

    empresa: (dono) => ({ validades: {}, ...JSON.parse(sql('SELECT dados FROM empresas WHERE dono = ?').get(dono)?.dados ?? '{}') }),
    mudarEmpresa(dono, mudanca) {
      const nova = validarEmpresa(this.empresa(dono), mudanca);
      sql('INSERT INTO empresas VALUES (?, ?) ON CONFLICT (dono) DO UPDATE SET dados = excluded.dados').run(dono, JSON.stringify(nova));
      return nova;
    },

    ids: (dono) => sql('SELECT id FROM salvas WHERE dono = ? AND apagada IS NULL').all(dono).map((s) => s.id),
    listar: (dono) => sql('SELECT * FROM salvas WHERE dono = ? AND apagada IS NULL ORDER BY criada DESC').all(dono).map(montar),
    /** Salvar de novo uma licitação tirada da lista traz a ficha antiga de volta. */
    conhece: (dono, id) => sql('SELECT 1 FROM salvas WHERE dono = ? AND id = ?').get(dono, id) !== undefined,
    salvar(dono, licitacao, uf, ficha = {}) {
      if (this.conhece(dono, licitacao.id)) return this.restaurar(dono, licitacao.id);
      sql('INSERT INTO salvas VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)').run(dono, licitacao.id, uf, 'analisando', JSON.stringify(licitacao), JSON.stringify({ documentos: documentosDaEmpresa(this.empresa(dono).validades, ficha), ...ficha }), agora(), agora());
      registrar(dono, licitacao.id, 'etapa', 'Salva em Minhas licitações');
      return montar(pegar(dono, licitacao.id));
    },
    mudar(dono, id, { etapa, ficha, nota } = {}) {
      const s = pegar(dono, id), nova = { ...JSON.parse(s.ficha), ...validarFicha(ficha) };
      for (const k of Object.keys(nova)) if (nova[k] === null) delete nova[k];
      if (etapa !== undefined && !Object.hasOwn(ETAPAS, etapa)) throw erro('Etapa desconhecida.');
      const texto = String(nota ?? '').trim().slice(0, 4000);
      sql('UPDATE salvas SET ficha = ?, etapa = ?, alterada = ? WHERE dono = ? AND id = ?').run(JSON.stringify(nova), etapa ?? s.etapa, agora(), dono, s.id);
      if (etapa && etapa !== s.etapa) registrar(dono, s.id, 'etapa', `${ETAPAS[s.etapa]} → ${ETAPAS[etapa]}`);
      if (texto) registrar(dono, s.id, 'nota', texto);
      return montar(pegar(dono, id));
    },
    historico: (dono, id) => sql('SELECT n, quando, tipo, texto FROM historico WHERE dono = ? AND id = ? ORDER BY quando DESC, n DESC').all(dono, pegar(dono, id).id).map((h) => ({ ...h })),
    /** Fica 30 dias guardada, para dar tempo de desfazer. */
    tirar(dono, id) { sql('UPDATE salvas SET apagada = ? WHERE dono = ? AND id = ?').run(agora(), dono, pegar(dono, id).id); },
    restaurar(dono, id) { sql('UPDATE salvas SET apagada = NULL WHERE dono = ? AND id = ?').run(dono, pegar(dono, id).id); return montar(pegar(dono, id)); },
  };
}
