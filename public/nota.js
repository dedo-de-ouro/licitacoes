// Cálculo da nota. Roda no navegador (muda na hora ao editar o perfil) e nos testes.
import { ESTADOS } from './estados.js';

export const PERFIL_EXEMPLO = {
  cidade: '4205407',
  termos: ['software', 'sistema de gestão', 'licença de uso', 'desenvolvimento de sistema', 'tecnologia da informação', 'informática', 'computador', 'hospedagem em nuvem', 'site', 'aplicativo'],
  excluir: [],
  descricao: '',
};

export const normalizar = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** 75 -> "1 h 15". */
export const duracao = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}` : ''}`);
/** Distância aproximada, em linha reta com folga de 30% e a 65 km/h. Vale só enquanto a rota de verdade não chega. */
export function estimar(origem, destinos) {
  const rad = Math.PI / 180;
  return Object.fromEntries(destinos.map((m) => {
    const h = Math.sin(((m.lat - origem.lat) * rad) / 2) ** 2 + Math.cos(origem.lat * rad) * Math.cos(m.lat * rad) * Math.sin(((m.lon - origem.lon) * rad) / 2) ** 2;
    const km = Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 1.3);
    return [m.ibge, [km, Math.round((km * 60) / 65)]];
  }));
}
export const percurso = ({ km, min }) => (km === null ? '' : km === 0 ? 'na sua cidade' : `${km.toLocaleString('pt-BR')} km, ${duracao(min)}`);

const cache = new Map();
/** Palavra inteira, ignorando acento e aceitando plural simples em cada palavra. */
function padrao(termo) {
  if (!cache.has(termo)) {
    const partes = normalizar(termo).trim().split(/\s+/).map((p) => `${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:s|es)?`);
    cache.set(termo, new RegExp(`(?<![a-z0-9-])${partes.join('\\s+')}(?![a-z0-9])`));
  }
  return cache.get(termo);
}
export const achados = (texto, termos) => {
  const t = normalizar(texto);
  return termos.filter((x) => x.trim() && padrao(x).test(t));
};

/** Nota de 0 a 100: ramo 50, distância por estrada 30, prazo 20. Os filtros não mudam a nota. */
export function avaliar(l, perfil, estrada, agora = Date.now()) {
  const texto = `${l.titulo ?? ''} ${l.objeto}`;
  const bate = achados(texto, perfil.termos);
  const veto = achados(texto, perfil.excluir);
  const [km, min] = estrada ?? [null, null];
  const dias = l.prazo ? (Date.parse(l.prazo) - agora) / 86_400_000 : null;

  const ramo = [0, 38, 46, 50][Math.min(bate.length, 3)];
  // Até 30 km vale tudo; a partir de 400 km, nada.
  const distancia = km === null ? 10 : Math.round(30 * Math.min(1, Math.max(0, 1 - (km - 30) / 370)));
  const prazo = dias === null ? 7 : dias < 1 ? 0 : dias < 3 ? 5 : dias < 7 ? 13 : 20;

  const partes = [
    { nome: 'Ramo', pontos: ramo, max: 50, motivo: bate.length ? `Cita ${bate.join(', ')}` : perfil.termos.length ? 'Nenhum termo do seu ramo no objeto' : 'Você ainda não disse o que vende' },
    { nome: 'Distância', pontos: distancia, max: 30, motivo: km === null ? (l.ibge ? 'Sem rota de carro até lá' : 'Município não identificado') : km === 0 ? 'Na sua cidade' : `${percurso({ km, min })} por estrada` },
    { nome: 'Prazo', pontos: prazo, max: 20, motivo: dias === null ? 'Não encontrado no texto; confira o aviso' : dias < 1 ? 'Encerra em menos de 24 horas' : `${Math.floor(dias)} ${Math.floor(dias) === 1 ? 'dia' : 'dias'} para enviar proposta` },
  ];
  let nota = ramo + distancia + prazo;
  if (veto.length) nota = 0;
  const nivel = veto.length || !bate.length ? 'baixo' : nota >= 75 ? 'alto' : nota >= 55 ? 'medio' : 'baixo';
  return { nota, nivel, km, min, dias, partes, bate, veto };
}

const OBRA = /\b(obras?|construcao|reformas?|pavimentacao|engenharia|edificacao|drenagem|ampliacao|recapeamento|terraplenagem|arquitetonic\w*|muro|ponte|sondagem)\b/;
const EQUIPE = /\b(mao[- ]de[- ]obra|vigilancia|terceiriza\w+|postos? de (trabalho|servicos?)|servicos? continuad\w+|limpeza e conservacao|portaria|dedicacao exclusiva)\b/;
const SAUDE = /\b(medicamentos?|hospitalar\w*|farmac\w+|laboratori\w+|odontologic\w+|cirurgic\w+)\b/;
const PRODUTO = /\b(aquisic\w+|compras?|fornecimento|generos alimenticios)\b/;
const SERVICO = /\b(servicos?|locacao|execucao|prestacao|consultoria|manutencao|instalacao|concessao|permissao|credenciamento)\b/;

/** Quanto a disputa costuma exigir de quem participa. É estimativa pelo tipo, valor e objeto: o edital decide. */
export function facilidade(l, dias) {
  // "Secretaria de Obras" e "obras literárias" não são obra.
  const t = normalizar(`${l.titulo ?? ''} ${l.objeto}`).replace(/secretarias?( municipa(l|is))? (de|da) [^.;]{0,80}/g, ' ').replace(/obras? (literari|de arte)\w*/g, ' ');
  const m = normalizar(l.modalidade), motivos = [];
  const obra = t.replace(/mao[- ]de[- ]obra/g, '').search(OBRA), produto = t.search(PRODUTO);
  let pontos = 0;
  const soma = (n, texto) => { pontos += n; motivos.push({ bom: n > 0, texto }); };
  if (/leilao/.test(m)) soma(-5, 'Leilão: aqui o órgão vende, não compra');
  if (/dispensa/.test(m)) soma(2, 'Dispensa: processo mais curto, com menos documentos');
  if (/credenciamento/.test(m)) soma(2, 'Credenciamento: sem disputa de preço, entra quem cumpre os requisitos');
  if (/agricultura familiar/.test(t)) soma(-4, 'Reservada à agricultura familiar');
  if (l.valor !== null && l.valor <= 80_000) soma(2, 'Valor até R$ 80 mil');
  else if (l.valor !== null && l.valor <= 300_000) soma(1, 'Valor até R$ 300 mil');
  else if (l.valor !== null && l.valor > 1_000_000) soma(-2, 'Acima de R$ 1 milhão: costuma pedir balanço e capital mínimo');
  if (obra >= 0 && (produto < 0 || obra < produto)) soma(-3, 'Obra ou engenharia: costuma pedir registro no CREA ou CAU e atestado técnico');
  else if (EQUIPE.test(t)) soma(-2, 'Serviço com equipe fixa: costuma pedir atestado e capital de giro');
  else if (produto >= 0 && !SERVICO.test(t)) soma(1, 'Entrega de produto, sem equipe no local');
  if (SAUDE.test(t)) soma(-1, 'Área da saúde: pode pedir licença da Anvisa ou da vigilância sanitária');
  if (/presencial/.test(m)) soma(-1, 'Sessão presencial');
  if (dias !== null && dias < 5) soma(-1, 'Menos de 5 dias para reunir documentos');
  return { nivel: pontos >= 2 ? 'facil' : pontos >= -1 ? 'media' : 'exigente', pontos, motivos };
}

// Abaixo disso o portal costuma trazer valor simbólico (R$ 0,01), taxa ou percentual.
export const valorReal = (l) => (l.valor !== null && l.valor >= 100 ? l.valor : null);

/** Filtros abertos: sem recorte de valor, prazo ou exigência. */
export const FILTROS = { minimo: null, maximo: null, semValor: true, prazo: 0, exigencia: 'exigente' };

/** Seleções prontas, da empresa que nunca vendeu para o governo à que já tem estrutura. Cada uma só preenche os filtros. */
export const PUBLICOS = [
  { id: 'todas', nome: 'Todas', ordem: 'nota', filtros: FILTROS },
  { id: 'comecando', nome: 'Começando', ordem: 'facil', filtros: { minimo: null, maximo: 80_000, semValor: false, prazo: 3, exigencia: 'facil' } },
  { id: 'crescendo', nome: 'Crescendo', ordem: 'nota', filtros: { minimo: 80_000, maximo: 1_000_000, semValor: false, prazo: 0, exigencia: 'media' } },
  { id: 'experiente', nome: 'Experiente', ordem: 'valor', filtros: { minimo: 300_000, maximo: null, semValor: true, prazo: 0, exigencia: 'exigente' } },
];
export const publicoDe = (v) => PUBLICOS.find((p) => Object.entries(p.filtros).every(([k, x]) => v[k] === x));

/** Dias desde a publicação; sem data, conta como antiga. */
export const novaHa = (l, agora = Date.now()) => { const d = Date.parse(String(l.publicado ?? '').slice(0, 10)); return Number.isNaN(d) ? Infinity : Math.max(0, Math.floor((agora - 3 * 3_600_000 - d) / 86_400_000)); };
/** Busca por palavras em qualquer ordem. "entre aspas" exige o trecho; -palavra tira da lista. */
export function lerBusca(texto) {
  const partes = [...normalizar(texto).matchAll(/(-?)(?:"([^"]+)"|(\S+))/g)].map(([, menos, trecho, palavra]) => [Boolean(menos), (trecho ?? palavra).replaceAll('"', '')]).filter(([, p]) => p && p !== '-');
  return (alvo) => partes.every(([menos, p]) => alvo.includes(p) !== menos);
}

const GRAU = { facil: 0, media: 1, exigente: 2 };
/** Um teste por filtro. `v` é o que está escolhido na tela: `modo` diz se vale o limite em km, o limite em minutos ou a lista de cidades. */
export const TESTES = {
  ramo: ({ a }, v) => !v.ramo || (a.bate.length > 0 && !a.veto.length),
  alcance: ({ l, a }, v) => (v.modo === 'cidades' ? v.cidades.includes(l.ibge) : v[v.modo] === null || (a[v.modo] !== null && a[v.modo] <= v[v.modo])),
  valor: ({ l }, v) => {
    if (v.minimo === null && v.maximo === null) return true;
    const x = valorReal(l);
    return x === null ? v.semValor : x >= (v.minimo ?? 0) && x <= (v.maximo ?? Infinity);
  },
  prazo: ({ a }, v) => !v.prazo || a.dias === null || a.dias >= v.prazo,
  exigencia: ({ a }, v) => GRAU[a.facil.nivel] <= GRAU[v.exigencia],
  cidade: ({ l }, v) => !v.cidade || l.ibge === v.cidade,
  modalidade: ({ l }, v) => !v.modalidade || l.modalidade === v.modalidade,
  publicada: ({ l }, v) => !v.publicada || novaHa(l) < v.publicada,
  descartadas: ({ l }, v) => !v.descartadas?.has(l.id),
  fonte: ({ l }, v) => !v.fonte || (v.fonte === 'so-dom' ? !l.fontes.includes('PNCP') : l.fontes.includes(v.fonte)),
};
/** Passa em todos os filtros, menos nos citados em `sem`. */
export const passa = (x, v, sem = []) => Object.entries(TESTES).every(([nome, teste]) => sem.includes(nome) || teste(x, v));

// Começos de praxe dos editais. Tirados só do cartão, para a lista mostrar logo o que está sendo comprado.
const PRAXE = [
  /^(o |a )?(presente |referido )?(processo|procedimento|pregão|edital|licitação|dispensa|credenciamento|certame|objeto|instrumento|termo)( eletrônic[oa]| licitatóri[oa]| administrativ[oa])?( (d[oae]s?|dest[ea]|n[oae]s?) (presente |referid[oa] )?(processo|procedimento|pregão|edital|licitação|dispensa|certame|instrumento|termo)( eletrônic[oa]| licitatóri[oa])?)*( (tem|têm) (por|como) (objeto|objetivo|finalidade)| é| visa| destina-se| consiste (em|na|no)|:)( [oaà] )?[\s:]*/i,
  /^(constitui(-se)?|é) (o )?objeto (d[oae]s?|dest[ea]) (presente )?\S+( [oa] )?[\s:]*/i,
  /^(seleção|escolha) d[ae] (melhor )?proposta( mais vantajosa)?,? (para|visando)( [oa])?\s+/i,
  /^(sistema de )?registro(s)? de preços?(,? (pelo|com) [^,]{3,60},)?(,? *(para|visando|objetivando|com vistas|destinado|por meio de|[-–:])( a| à| ao| o)?(?= ))?[\s:–-]*/i,
  /^((uma?|[oa]s?) )?(futur[oa]s?(\(s\))?|eventua(l|is)(\(is\))?|possíve(l|is)|parcelad[oa]s?)([\s,/]*(e\/ou|e|ou)?[\s,/]*(futur[oa]s?(\(s\))?|eventua(l|is)(\(is\))?|parcelad[oa]s?))*,?\s+/i,
  /^(a )?contrataç(ão|ões)( direta)? de (uma )?(empresas?|pessoas?)(\(s\))?( jurídicas?(\(s\))?)?( técnica)?( do ramo( pertinente)?| especializadas?(\(s\))?| habilitadas?(\(s\))?)*,? (para( [oa])?|n[oa]|em|visando( [oa])?|com vistas [àa]|que forneça)\s+/i,
  /^((edital de )?chamamento( público)? (para|de) (o )?)?credenciamento (de|para( [ao])? contratação de) (empresas?|pessoas? jurídicas?)( especializadas?| interessadas?)*,? (para( [oa])?|n[oa]|em|visando( [oa])?)\s+/i,
  /^(a )?(prestação|execução|contratação) de (?=serviços?)/i,
  /^(o )?fornecimento( parcelado)? d[eoa]s? (?=\p{L}{4,})/iu,
];
const SIGLAS = new Set('SUS TI TIC EPI EPIS CRAS CREAS UBS UPA UTI SAMU SAMAE CASAN CELESC PEAD LED ME EPP MEI CBUQ CNH CAU CREA ANVISA INMETRO ABNT APAE SENAI SENAC FUNDEB PNAE USB CPU IA RH GLP CEI CEIM EEB EMEB EMEI ESF CAPS IPTU ISO NFE SAAS AVCB UV EVA UHF'.split(' '));
const ESTADO_CERTO = new Map(Object.values(ESTADOS).map(({ nome }) => [nome.toLowerCase(), nome]));
const NOMES_ESTADOS = new RegExp(`(?<!\\p{L})(${[...ESTADO_CERTO.keys()].sort((a, b) => b.length - a.length).join('|')})(?!\\p{L})`, 'gu');
/** TEXTO TODO EM MAIÚSCULAS vira texto corrido. Ficam as siglas, os códigos e o nome da cidade. */
export function semGritar(t, cidade) {
  // O começo decide: é ele que aparece no cartão.
  const letras = t.slice(0, 80).match(/\p{L}/gu) ?? [], altas = letras.filter((c) => c !== c.toLowerCase());
  if (letras.length < 12 || altas.length < letras.length * 0.7) return t;
  t = t.replace(/[\p{L}\d]+/gu, (p) => (/\d/.test(p) || p !== p.toUpperCase() || SIGLAS.has(p) || (p.length > 1 && !/[AEIOUÀ-Ü]/.test(p)) ? p : p.toLowerCase()));
  if (cidade) t = t.replaceAll(cidade.toLowerCase(), cidade);
  return t.replace(NOMES_ESTADOS, (n) => ESTADO_CERTO.get(n));
}
/** "Contratação de empresa especializada para o fornecimento de pneus" -> "Pneus". */
export function oQueEh(objeto, cidade) {
  let t = objeto.replace(/\s+/g, ' ').trim();
  for (let mudou = true; mudou;) {
    mudou = false;
    for (const r of PRAXE) {
      const s = t.replace(r, '');
      if (s !== t && s.length >= 12) { t = s; mudou = true; }
    }
  }
  t = semGritar(t, cidade);
  return t[0] ? t[0].toUpperCase() + t.slice(1) : t;
}
