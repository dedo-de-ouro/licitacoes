// Baixa os nomes do catálogo de compras do governo (materiais e serviços) para dados/catalogo.json.
import { writeFileSync } from 'node:fs';
import { buscar, esperar } from './src/rede.js';

const API = 'https://dadosabertos.compras.gov.br';
async function paginas(caminho, converter) {
  const tudo = [];
  for (let p = 1, total = 1; p <= total; p++) {
    const d = await (await buscar(`${API}${caminho}pagina=${p}&tamanhoPagina=500`)).json();
    total = d.totalPaginas;
    tudo.push(...d.resultado.map(converter).filter(Boolean));
    await esperar(200);
  }
  return tudo;
}
const materiais = await paginas('/modulo-material/3_consultarPdmMaterial?statusPdm=1&', (x) => !x.nomePdm.trim().endsWith('*') && [x.codigoPdm, x.nomePdm.trim(), 0]);
const servicos = await paginas('/modulo-servico/6_consultarItemServico?', (x) => x.statusServico && [x.codigoServico, x.nomeServico.trim(), 1]);
writeFileSync(new URL('dados/catalogo.json', import.meta.url), JSON.stringify([...materiais, ...servicos]));
console.log(`${materiais.length} materiais e ${servicos.length} serviços`);
