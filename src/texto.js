const ACENTOS = { grave: '̀', acute: '́', circ: '̂', tilde: '̃', uml: '̈', ring: '̊', cedil: '̧' };
const ENTIDADES = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ordm: 'º', ordf: 'ª', deg: '°', sect: '§',
  ndash: '–', mdash: '—', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', sup2: '²', sup3: '³', middot: '·',
  bull: '•', hellip: '…', times: '×', frac12: '½', frac14: '¼', reg: '®', copy: '©', trade: '™', euro: '€', shy: '',
};

export function decodificar(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d?\d?);/gi, (tudo, e) => {
    if (e[0] === '#') {
      const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
    }
    if (e in ENTIDADES) return ENTIDADES[e];
    const m = e.match(/^([a-z])(grave|acute|circ|tilde|uml|ring|cedil)$/i);
    return m ? (m[1] + ACENTOS[m[2]]).normalize('NFC') : tudo;
  });
}

export function limparHtml(html = '') {
  const semTags = html
    .replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return decodificar(semTags).replace(/\s+/g, ' ').trim();
}

/** minúsculas e sem acento; mantém o mesmo comprimento para textos em NFC comuns. */
export function normalizar(s = '') {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
