// Estados, com o código do IBGE e o nome com a preposição certa: "licitações do Paraná", "em Goiás".
const e = (codigo, nome, artigo) => ({ codigo, nome, de: `${{ o: 'do ', a: 'da ', '': 'de ' }[artigo]}${nome}`, em: `${{ o: 'no ', a: 'na ', '': 'em ' }[artigo]}${nome}` });
export const ESTADOS = {
  AC: e(12, 'Acre', 'o'), AL: e(27, 'Alagoas', ''), AP: e(16, 'Amapá', 'o'), AM: e(13, 'Amazonas', 'o'), BA: e(29, 'Bahia', 'a'), CE: e(23, 'Ceará', 'o'),
  DF: e(53, 'Distrito Federal', 'o'), ES: e(32, 'Espírito Santo', 'o'), GO: e(52, 'Goiás', ''), MA: e(21, 'Maranhão', 'o'), MT: e(51, 'Mato Grosso', ''), MS: e(50, 'Mato Grosso do Sul', ''),
  MG: e(31, 'Minas Gerais', ''), PA: e(15, 'Pará', 'o'), PB: e(25, 'Paraíba', 'a'), PR: e(41, 'Paraná', 'o'), PE: e(26, 'Pernambuco', ''), PI: e(22, 'Piauí', 'o'),
  RJ: e(33, 'Rio de Janeiro', 'o'), RN: e(24, 'Rio Grande do Norte', 'o'), RS: e(43, 'Rio Grande do Sul', 'o'), RO: e(11, 'Rondônia', ''), RR: e(14, 'Roraima', ''), SC: e(42, 'Santa Catarina', ''),
  SP: e(35, 'São Paulo', ''), SE: e(28, 'Sergipe', ''), TO: e(17, 'Tocantins', 'o'),
};
