// Dias úteis e agenda. Datas como texto, no horário de Brasília: "2026-12-21" ou "2026-12-21T09:00".
const DIA = 86_400_000;
const utc = (dia) => Date.parse(`${dia.slice(0, 10)}T00:00:00Z`);
const texto = (ms) => new Date(ms).toISOString().slice(0, 10);

function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(ano, mes - 1, dia);
}
const FIXOS = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];
const feriado = (ms) => FIXOS.includes(texto(ms).slice(5)) || ms === pascoa(new Date(ms).getUTCFullYear()) - 2 * DIA;
/** Carnaval, Quarta de Cinzas, Corpus Christi e as vésperas de fim de ano: muitos órgãos não abrem. */
const facultativo = (ms) => ['12-24', '12-31'].includes(texto(ms).slice(5)) || [-48, -47, -46, 60].includes((ms - pascoa(new Date(ms).getUTCFullYear())) / DIA);
const util = (ms, { folga = false } = {}) => ![0, 6].includes(new Date(ms).getUTCDay()) && !feriado(ms) && !(folga && facultativo(ms));

function andar(dia, n, passo, opcoes) {
  let ms = utc(dia);
  for (let falta = n; falta > 0;) { ms += passo * DIA; if (util(ms, opcoes)) falta--; }
  return texto(ms);
}
// Na dúvida, a conta erra para o lado seguro: ponto facultativo antecipa o limite para trás e não estica o limite para a frente.
/** Último dia para agir "até n dias úteis antes" da data. Não conta o próprio dia. */
export const uteisAntes = (dia, n) => andar(dia, n, -1, { folga: true });
/** Último dia de um prazo de n dias úteis que começa a contar depois da data. */
export const uteisDepois = (dia, n) => andar(dia, n, 1);
export const PRAZO_DUVIDA = 3, PRAZO_RECURSO = 3;

const limpo = (t) => String(t).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
/** Linha de até 75 bytes, como o formato pede; continuação começa com espaço. */
function dobrar(linha) {
  const saida = [];
  let atual = '', bytes = 0;
  for (const c of linha) {
    const n = new TextEncoder().encode(c).length;
    if (bytes + n > 74) { saida.push(atual); atual = ' '; bytes = 1; }
    atual += c; bytes += n;
  }
  return [...saida, atual].join('\r\n');
}
/** Arquivo de agenda (.ics) com aviso um dia e duas horas antes. eventos: { id, titulo, data, detalhe }. */
export function agendaIcs(eventos, agora = Date.now()) {
  const carimbo = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
  const linhas = eventos.flatMap(({ id, titulo, data, detalhe = '' }) => {
    const inicio = Date.parse(`${data.length === 10 ? `${data}T23:59` : data}:00-03:00`);
    const aviso = (antes) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${limpo(titulo)}`, `TRIGGER:-${antes}`, 'END:VALARM'];
    return ['BEGIN:VEVENT', `UID:${limpo(id)}@licitacoes.local`, `DTSTAMP:${carimbo(agora)}`, `DTSTART:${carimbo(inicio)}`, `DTEND:${carimbo(inicio + 1_800_000)}`, `SUMMARY:${limpo(titulo)}`, `DESCRIPTION:${limpo(detalhe)}`, ...aviso('P1D'), ...aviso('PT2H'), 'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Licitacoes//PT-BR', ...linhas, 'END:VCALENDAR', ''].map(dobrar).join('\r\n');
}
