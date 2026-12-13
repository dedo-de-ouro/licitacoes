import { normalizar } from './texto.js';

const FIM = /homolog|adjudica|ratifica|\bcontrato\b|aditivo|apostila|\bata\b|\batas\b|revoga|\banula|fracassad|desert[ao]|resultado|julgamento|classificacao|autorizacao|rescis|convocacao|extrato d[eo] (contrato|inex|termo|dispensa)|contratacao direta|suspens(ao|o|a) d[aeo]s? (licit|preg|edital|proc|conc|disp|sess)|cancelament|termo de suspens|retirada de lote|vagas remanescentes|impugna|\brecurso\b|esclarecimento|parecer|intencao de registro|justificativa|relacao d[eo]s? credenciad|magisterio|professor|processo seletivo|eleic/;
// Frases do corpo que mostram que já existe vencedor, mesmo com título de aviso.
const DECIDIDA = /contratad[oa]:|fornecedor vencedor|empresa vencedora:|termo de (homologacao|ratificacao|adjudicacao|dispensa|inexigibilidade)|(autorizo|ratifico|homologo)\b/;
// Chamamentos que não são compra: vagas em conselhos, escolha de representantes.
const NAO_COMPRA = /(escolha|indicacao|eleicao|selecao) (e \w+ )?d[aeo]s? (representantes|conselheir|membros)|profissionais do magisterio|processo seletivo|contratacao temporaria de/;
const MODALIDADES = [
  ['Pregão - Eletrônico', /pregao eletronico|\bp\.?e\.? ?(n|\d)/],
  ['Pregão - Presencial', /pregao/],
  ['Concorrência - Eletrônica', /concorrencia (publica )?eletronica/],
  ['Concorrência - Presencial', /concorrencia/],
  ['Credenciamento', /credenciamento/],
  ['Chamada pública', /chamada publica|chamamento/],
  ['Leilão', /leilao/],
  ['Concurso', /concurso de projetos/],
  ['Dispensa', /dispensa|contratacao direta/],
];
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DATA = new RegExp(`(\\d{1,2})(?:[/.](\\d{1,2})[/.]|(?:º|o)? de (${MESES.join('|')}) (?:de )?)(20\\d\\d)`, 'g');
const HORA = /(\d{1,2}) ?(?:h|:)(?:oras?)? ?(\d{2})?/;
const DIA = 86_400_000;

export const encerrada = (titulo) => FIM.test(normalizar(titulo));

export function acharModalidade(titulo, texto = '') {
  for (const alvo of [normalizar(titulo), normalizar(texto.slice(0, 1200))]) {
    const m = MODALIDADES.find(([, re]) => re.test(alvo));
    if (m) return m[0];
  }
  return null;
}

/** Procura a data-limite da disputa. Devolve ISO com fuso de Brasília ou null. */
export function acharPrazo(texto, publicado) {
  const t = normalizar(texto);
  const pub = Date.parse(`${publicado.slice(0, 10)}T00:00:00-03:00`);
  let melhor = null;
  for (const m of t.matchAll(DATA)) {
    const dia = +m[1], mes = m[2] ? +m[2] : MESES.indexOf(m[3]) + 1;
    if (dia < 1 || dia > 31 || mes < 1 || mes > 12) continue;
    const antes = t.slice(Math.max(0, m.index - 90), m.index);
    const depois = t.slice(m.index + m[0].length, m.index + m[0].length + 80);
    let peso = 0;
    if (/propost|envelope|document|inscri|credenciamento/.test(antes)) peso += 1;
    if (/\bate\b[^.;]{0,40}$|encerra|limite|termino|fim d/.test(antes)) peso += 3;
    if (/abertura|sessao|disputa|lances|realiza|julgamento/.test(antes)) peso += 2;
    if (/a partir d[^.;]{0,15}$|\blei\b[^.;]{0,25}$|decreto[^.;]{0,25}$|portaria[^.;]{0,25}$|vigencia[^.;]{0,40}$|esclarec[^.;]{0,60}$|impugna[^.;]{0,60}$/.test(antes)) peso -= 4;
    if (peso < 2) continue;
    const colada = antes.match(/(\d{1,2}) ?(?:h|:)(?:oras?)? ?(\d{2})?(?: ?min\w*| ?h\w*)? (?:do )?dia $/);
    const h = colada ?? depois.match(HORA);
    const hh = h && +h[1] < 24 ? h[1].padStart(2, '0') : '23';
    const mm = h && +h[1] < 24 ? (h[2] && +h[2] < 60 ? h[2] : '00') : '59';
    const iso = `${m[4]}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}T${hh}:${mm}:00-03:00`;
    const quando = Date.parse(iso);
    if (!(quando >= pub && quando <= pub + 180 * DIA)) continue;
    if (!melhor || peso > melhor.peso) melhor = { iso, peso };
  }
  return melhor?.iso ?? null;
}

const COMPRA = /aquisic|contrata|registro de preco|fornec|prestac|execuc|locac|concess|alienac|credenci|permiss|cessao|reforma|construc|paviment/;
const CORTE = /(?:[.;] (?=[A-ZÀ-Ú])| (?=(?:DATA|VALOR|ENTREGA|ABERTURA|LOCAL|INÍCIO|RECEBIMENTO|PRAZO|MODALIDADE|TIPO|REGIMENTO|FUNDAMENTO)\b ?(?:D[AEO]S?\b|:|LIMITE|TOTAL)))/;

export function acharObjeto(titulo, texto) {
  // "objeto" aparece várias vezes num edital; vale a primeira seguida de uma compra de fato.
  const declarados = [...texto.matchAll(/\bobjeto\b(?: d[aeo] \p{L}+)?\s*(?:[:–-]|é)?\s*(?=(.{25,600}))/giu)].map((m) => m[1]);
  const trecho = declarados.find((t) => COMPRA.test(normalizar(t.slice(0, 90))) && !/^(dest[ae]|d[aeo]s?|e|licitad[oa]|contratad[oa]|[^\p{L}"“]) /iu.test(t) && !/^[,.;)\d]/.test(t))
    ?? texto.match(/\b((?:futuras? |eventua(?:l|is) |e )*(?:contratação d|aquisiç(?:ão|ões) |locação d|fornecimento d|prestação de serviço|execução d[ae] (?:obra|serviço|reforma|paviment)|credenciamento de |concessão (?:de|comum|onerosa)|alienação d).{15,600})/i)?.[1];
  if (!trecho) return titulo;
  const corpo = trecho.split(CORTE)[0].replace(/^[aoeé] /i, '').trim();
  return corpo.length >= 25 ? corpo.slice(0, 400) : titulo;
}

export function acharValor(texto) {
  const m = texto.match(/valor (?:total |global |máximo |estimado |de referência |previsto )+[^R]{0,60}R\$ ?([\d.]+,\d{2})/i);
  const v = m ? Number(m[1].replaceAll('.', '').replace(',', '.')) : 0;
  return v > 0 ? v : null;
}

export function acharNumero(titulo) {
  const n = normalizar(titulo);
  const m = n.match(/(?:pregao|\bpe\b|concorrencia|dispensa|\bdl\b|credenciamento|chama\w+|leilao|edital)[^\d]{0,40}(\d{1,5}) ?[/.-] ?(?:\w{2,10} ?[/-] ?)?(20\d\d)/)
    ?? n.match(/(\d{1,5}) ?[/.-] ?(?:\w{2,10} ?[/-] ?)?(20\d\d)/);
  return m ? { numero: String(+m[1]), ano: +m[2] } : null;
}

/** Transforma um ato do DOM/SC em licitação; null quando não é uma disputa aberta. */
export function converterAto(a, municipios) {
  if (encerrada(a.titulo)) return null;
  const inicio = normalizar(a.texto.slice(0, 2500));
  if (DECIDIDA.test(inicio) || NAO_COMPRA.test(inicio)) return null;
  const modalidade = acharModalidade(a.titulo, a.texto);
  if (!modalidade || (/inexigibilidade/.test(normalizar(a.titulo)) && !/Chamada|Credenciamento/.test(modalidade))) return null;
  const prazo = acharPrazo(a.texto, a.data);
  if (!prazo && !/aviso de (licitacao|dispensa|pregao|concorrencia|leilao|chama)|^edital|edital de/.test(normalizar(a.titulo))) return null;
  const mun = municipios.achar(a.municipio) ?? municipios.achar(a.entidade);
  const num = acharNumero(a.titulo);
  return {
    id: `domsc:${a.codigo}`,
    fontes: ['DOM/SC'],
    objeto: acharObjeto(a.titulo, a.texto),
    titulo: a.titulo,
    complemento: a.texto.slice(0, 1500),
    modalidade,
    numero: num?.numero ?? '',
    processo: '',
    ano: num?.ano ?? +a.data.slice(0, 4),
    orgao: a.entidade,
    unidade: '',
    municipio: mun?.nome ?? a.municipio ?? null,
    ibge: mun?.ibge ?? null,
    valor: acharValor(a.texto),
    publicado: a.data.replace(' ', 'T'),
    prazo,
    links: { 'DOM/SC': `https://diariomunicipal.sc.gov.br/atos/${a.codigo}` },
  };
}
