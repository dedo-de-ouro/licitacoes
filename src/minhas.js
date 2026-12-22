// Rotas de conta e de "Minhas licitações".
import { randomUUID } from 'node:crypto';
import { carregar } from './coletar.js';
import { PRAZO_DUVIDA, uteisAntes } from '../public/prazos.js';
import { completar } from './pncp.js';

const COOKIE = 'licitacoes';
const lerCookie = (req) => (req.headers.cookie ?? '').split(/; */).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
// HttpOnly: nenhum código da página lê a sessão. SameSite: outros sites não conseguem usá-la.
const cookie = (valor, dias) => ({ 'set-cookie': `${COOKIE}=${valor}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${dias * 86_400}` });

/** O que já se sabe da licitação vira o começo da ficha. */
export function fichaInicial(l, extra = {}) {
  const prazo = l.prazo ? new Date(Date.parse(l.prazo) - 3 * 3_600_000).toISOString().slice(0, 16) : null;
  const registro = extra.registro ?? (/registros? de pre[cç]o/i.test(`${l.objeto} ${l.complemento ?? ''}`) ? 'Sim' : null);
  const numero = l.numero && (/\d{4}$/.test(l.numero) && l.numero.includes('/') ? l.numero : `${l.numero}/${l.ano}`);
  const tudo = { processo: l.processo, numero, modalidade: l.modalidade, estimado: l.valor, proposta: prazo, ...extra, registro };
  // Na dispensa não há esse prazo na lei: vale o que o aviso disser.
  if (prazo && /preg[aã]o|concorr[eê]ncia/i.test(l.modalidade ?? '')) tudo.esclarecimento = uteisAntes(prazo, PRAZO_DUVIDA);
  return Object.fromEntries(Object.entries(tudo).filter(([, v]) => v !== null && v !== undefined && v !== ''));
}

/** Devolve { dados, status, cabecalhos }, ou null se a rota não é daqui. */
export async function atender(banco, req, url, uf, lerCorpo) {
  const { pathname } = url, { method } = req;
  if (!/^\/api\/(conta|minhas)(\/|$)/.test(pathname)) return null;
  const sessao = lerCookie(req), eu = banco.quem(sessao);

  if (pathname === '/api/conta') return { dados: { usuario: eu?.usuario ?? null, temContas: banco.temContas() } };
  if (method === 'POST' && pathname.startsWith('/api/conta/')) {
    const c = await lerCorpo(req), acao = pathname.slice('/api/conta/'.length);
    if (acao === 'sair') { banco.sair(sessao); return { dados: { usuario: null }, cabecalhos: cookie('', 0) }; }
    const r = acao === 'criar' ? await banco.criarConta(c.usuario, c.senha) : acao === 'entrar' ? await banco.entrar(c.usuario, c.senha)
      : acao === 'recuperar' ? await banco.recuperar(c.usuario, c.codigo, c.senha) : null;
    if (!r) return { dados: { erro: 'Não encontrado' }, status: 404 };
    const { sessao: nova, ...dados } = r;
    return { dados, cabecalhos: cookie(nova, 30) };
  }

  if (!eu) return { dados: { erro: 'Entre na sua conta para continuar.' }, status: 401 };
  const id = url.searchParams.get('id') ?? '';
  if (pathname === '/api/minhas/empresa') return { dados: method === 'PATCH' ? banco.mudarEmpresa(eu.id, await lerCorpo(req)) : banco.empresa(eu.id) };
  if (pathname === '/api/minhas/ids') return { dados: banco.ids(eu.id) };
  if (pathname === '/api/minhas/historico') return { dados: banco.historico(eu.id, id) };
  if (pathname === '/api/minhas/restaurar' && method === 'POST') return { dados: banco.restaurar(eu.id, id) };
  if (pathname !== '/api/minhas') return { dados: { erro: 'Não encontrado' }, status: 404 };
  if (method === 'GET') return { dados: banco.listar(eu.id) };
  if (method === 'DELETE') { banco.tirar(eu.id, id); return { dados: { ok: true } }; }
  if (method === 'PATCH') return { dados: banco.mudar(eu.id, id, await lerCorpo(req)) };
  if (method === 'POST') {
    const c = await lerCorpo(req);
    if (c.manual) return { dados: banco.salvar(eu.id, { id: `manual:${randomUUID()}`, manual: true, fontes: [], links: {} }, uf) };
    const l = carregar(uf).licitacoes.find((x) => x.id === c.id);
    if (!l) return { dados: { erro: 'Esta licitação não está mais entre as abertas.' }, status: 404 };
    if (banco.conhece(eu.id, l.id)) return { dados: banco.salvar(eu.id, l, uf) };
    // Se o PNCP não responder, salva com o que já tem.
    const extra = l.pncp ? await completar(l.pncp).catch(() => ({})) : {};
    return { dados: banco.salvar(eu.id, l, uf, fichaInicial(l, extra)) };
  }
  return { dados: { erro: 'Pedido inválido' }, status: 405 };
}
