import { buscar, esperar } from './rede.js';
import { limparHtml } from './texto.js';
import { encerrada } from './classificar.js';
import { lerZip } from './zip.js';

// O robots.txt do portal veta /api/ e pede 10 s entre acessos: usamos só a página pública e os ZIPs.
const PORTAL = 'https://dados.ciga.sc.gov.br';
const PAUSA = 10_000;
const CATEGORIAS = new Set(['Licitações', 'Edital', 'Chamadas Públicas', 'Leilões']);
const DIA = 86_400_000;

export function atosDoArquivo(json) {
  const ordinarias = [json.edicao_ordinaria ?? []].flat().flatMap((e) => e.atos ?? []);
  return [...(json.autopublicacoes ?? []), ...ordinarias];
}

export function linksDaPagina(html) {
  const achados = html.matchAll(/href="(https:\/\/dados\.ciga\.sc\.gov\.br\/dataset\/[^"]+\/(cigadados_publicacoes_(\d{4})_(\d\d)_(\d\d)_[^"]+\.zip))"/g);
  return [...new Map([...achados].map((m) => [m[2], { url: m[1], nome: m[2], dia: `${m[3]}-${m[4]}-${m[5]}` }])).values()];
}

/** Atualiza `estado` ({ arquivos, atos }) só com os arquivos ainda não lidos. */
export async function coletarDomsc({ estado, dias = 15, aviso = () => {}, salvar = () => {} }) {
  const corte = new Date(Date.now() - dias * DIA).toISOString().slice(0, 10);
  const hoje = new Date().toISOString().slice(0, 10);
  const meses = [...new Set([corte, hoje].map((d) => `${d.slice(5, 7)}-${d.slice(0, 4)}`))];

  const pendentes = [];
  for (const mes of meses) {
    aviso(`DOM/SC: lendo lista de ${mes.replace('-', '/')}`);
    try {
      const r = await buscar(`${PORTAL}/dataset/domsc-publicacoes-de-${mes}`);
      pendentes.push(...linksDaPagina(await r.text()).filter((l) => l.dia >= corte && !estado.arquivos[l.nome]));
    } catch (e) {
      // Na virada do mês o conjunto novo pode ainda não existir.
      if (!/HTTP 404/.test(e.message)) throw e;
    }
    await esperar(PAUSA);
  }

  pendentes.sort((a, b) => b.nome.localeCompare(a.nome)); // mais recentes primeiro
  const falhas = [];
  for (const [i, arq] of pendentes.entries()) {
    aviso(`DOM/SC: arquivo ${i + 1} de ${pendentes.length}`);
    try {
      const r = await buscar(arq.url);
      for (const { dados } of lerZip(Buffer.from(await r.arrayBuffer()))) {
        for (const a of atosDoArquivo(JSON.parse(dados.toString('utf8')))) {
          if (!CATEGORIAS.has(a.categoria) || encerrada(a.titulo)) continue;
          estado.atos[a.codigo] = {
            codigo: a.codigo, titulo: a.titulo, data: a.data ?? arq.dia, municipio: a.municipio,
            entidade: a.entidade, categoria: a.categoria, link: a.link, texto: limparHtml(a.texto).slice(0, 8000),
          };
        }
      }
      estado.arquivos[arq.nome] = true;
      salvar(i + 1);
    } catch (e) {
      falhas.push(`${arq.nome}: ${e.message}`);
    }
    if (i < pendentes.length - 1) await esperar(PAUSA);
  }
  for (const [k, a] of Object.entries(estado.atos)) if (a.data.slice(0, 10) < corte) delete estado.atos[k];
  salvar();
  return { lidos: pendentes.length - falhas.length, falhas };
}
