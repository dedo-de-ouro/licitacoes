// Leitura do edital por IA, dentro dos detalhes de uma licitação.
import { el } from './dom.js';

const ATENDE = { nao: 'Não atende', verificar: 'Verificar', sim: 'Atende' };
const CATEGORIA = { tecnica: 'Técnica', economica: 'Econômica', juridica_fiscal: 'Jurídica e fiscal', proposta: 'Proposta', outra: 'Outra' };
const ADERENCIA = { alta: ['Boa aderência', 'alto'], media: ['Aderência parcial', 'medio'], baixa: ['Pouca aderência', 'baixo'], indefinida: ['Aderência indefinida', 'baixo'] };
const GRAVIDADE = { alta: 'Alto', media: 'Médio', baixa: 'Baixo' };
const ME_EPP = { sim: 'Só para ME e EPP', parcial: 'Parte reservada a ME e EPP', nao: 'Aberta a empresas de qualquer porte', nao_informado: 'Reserva a ME e EPP não informada' };
const dolar = (v) => (v < 0.01 ? 'menos de US$ 0,01' : `US$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const ordenar = (itens, campo, ordem) => [...itens].sort((x, y) => ordem.indexOf(x[campo]) - ordem.indexOf(y[campo]));

const fonte = (x) => el('p', { className: 'fonte', textContent: `${x.documento}${x.pagina ? `, p. ${x.pagina}` : ''}${x.trecho ? `: “${x.trecho}”` : ''}` });
const secao = (titulo, ...filhos) => el('section', {}, el('h3', { textContent: titulo }), ...filhos);
const listaDe = (itens, montar) => el('ul', { className: 'pontos' }, ...itens.map((x) => el('li', {}, ...[montar(x)].flat())));
const botao = (textContent, onclick, className = '') => el('button', { type: 'button', textContent, onclick, className });

export function painelAnalise({ cnpj, ano, seq }, lerEmpresa) {
  const corpo = el('div', { role: 'status' });
  const caixa = el('div', { className: 'ia' }, corpo);
  const base = `/api/analise/${cnpj}/${ano}/${seq}`;

  async function chamar(acao) {
    try {
      const r = await fetch(acao ? `${base}/${acao}` : base, acao ? {
        method: 'POST', headers: { 'x-app': 'licitacoes-sc', 'content-type': 'application/json' }, body: JSON.stringify({ empresa: lerEmpresa() }),
      } : undefined);
      const s = await r.json();
      if (!r.ok) throw new Error(s.erro);
      mostrar(s);
    } catch {
      mostrar({ estado: 'erro', mensagem: 'O servidor do app não respondeu. Veja se ele está rodando.' });
    }
  }

  function mostrar(s) {
    corpo.replaceChildren(...telas[s.estado](s).filter(Boolean));
    if (['preparando', 'analisando'].includes(s.estado)) setTimeout(() => { if (caixa.isConnected) chamar(); }, 1500);
  }

  const semDescricao = () => !lerEmpresa() && el('p', { className: 'aviso', textContent: 'Preencha "Sobre a empresa" no perfil da empresa para a IA dizer o que você atende ou não.' });
  const deFora = (fora) => fora?.length > 0 && el('details', {}, el('summary', { textContent: `${fora.length} ${fora.length === 1 ? 'documento não será lido' : 'documentos não serão lidos'}` }), listaDe(fora, (d) => `${d.nome}: ${d.motivo}`));

  const telas = {
    nenhuma: () => [
      el('p', { textContent: 'O Claude lê o edital e os anexos e lista exigências, prazos e riscos, com a página de cada um. Você vê o custo antes de confirmar.' }),
      semDescricao(),
      botao('Ver custo da análise', () => chamar('preparar'), 'principal'),
    ],
    preparando: (s) => [el('p', { textContent: `${s.mensagem}…` })],
    analisando: (s) => [el('p', { textContent: `${s.mensagem}… ${Math.max(0, Math.round((Date.now() - s.desde) / 1000))} s. Costuma levar alguns minutos; você pode continuar usando a lista.` })],
    estimada: (s) => [
      el('p', { textContent: `A IA vai ler ${s.lidos.length === 1 ? '1 documento' : `${s.lidos.length} documentos`}: ${s.lidos.map((d) => d.nome).join(', ')}.` }),
      deFora(s.fora),
      el('p', {}, 'Custo aproximado: ', el('strong', { textContent: dolar(s.custo) }), `, cobrado na sua conta da API (${s.modelo}).`),
      semDescricao(),
      el('div', { className: 'botoes' }, botao('Analisar edital', () => chamar('iniciar'), 'principal'), botao('Cancelar', () => chamar('limpar'))),
    ],
    erro: (s) => [
      el('p', { className: 'aviso', textContent: s.mensagem }),
      s.codigo === 'sem_credencial' && el('ol', {},
        el('li', {}, 'Crie uma chave em ', el('a', { href: 'https://platform.claude.com/keys/api-keys', target: '_blank', rel: 'noopener noreferrer', textContent: 'platform.claude.com' }), '. A conta da API é separada do plano do Claude.'),
        el('li', { textContent: 'Na pasta do projeto, copie .env.example para .env e cole a chave nele.' }),
        el('li', { textContent: 'Reinicie o app.' })),
      deFora(s.fora),
      el('div', { className: 'botoes' }, botao('Tentar de novo', () => chamar('preparar')), botao('Voltar', () => chamar('limpar'))),
    ],
    pronta: (s) => {
      const a = s.analise, [rotulo, cor] = ADERENCIA[a.aderencia.nivel];
      return [
        !a.contem_edital && el('p', { className: 'aviso', textContent: 'Os arquivos publicados não trazem o edital completo. Busque o edital no portal da disputa antes de decidir.' }),
        s.empresa !== lerEmpresa() && el('p', { className: 'aviso', textContent: 'A descrição da empresa mudou depois desta análise. Refaça para atualizar a comparação.' }),
        el('p', {}, el('strong', { className: cor, textContent: `${rotulo}. ` }), a.aderencia.motivo),
        el('p', { textContent: a.resumo }),
        el('p', {}, el('strong', { textContent: `${ME_EPP[a.exclusivo_me_epp.situacao]}. ` }), a.exclusivo_me_epp.detalhe),
        a.proximos_passos.length > 0 && secao('Próximos passos', el('ol', { className: 'pontos' }, ...a.proximos_passos.map((p) => el('li', { textContent: p })))),
        a.exigencias.length > 0 && secao('Exigências para participar', listaDe(ordenar(a.exigencias, 'atende', ['nao', 'verificar', 'sim']), (x) => [
          el('p', {}, el('span', { className: `selo ${x.atende}`, textContent: ATENDE[x.atende] }), ` ${x.exigencia} `, el('span', { className: 'meta', textContent: `(${CATEGORIA[x.categoria]})` })), fonte(x)])),
        a.riscos.length > 0 && secao('Riscos', listaDe(ordenar(a.riscos, 'gravidade', ['alta', 'media', 'baixa']), (x) => [
          el('p', {}, el('span', { className: `selo risco-${x.gravidade}`, textContent: GRAVIDADE[x.gravidade] }), ` ${x.risco}`), fonte(x)])),
        a.prazos.length > 0 && secao('Prazos', listaDe(a.prazos, (x) => [el('p', {}, el('strong', { textContent: `${x.evento}: ` }), x.quando), fonte(x)])),
        a.condicoes.length > 0 && secao('Condições do contrato', listaDe(a.condicoes, (x) => [el('p', {}, el('strong', { textContent: `${x.tema}: ` }), x.descricao), fonte(x)])),
        a.nao_encontrado.length > 0 && secao('O que os documentos não informam', listaDe(a.nao_encontrado, (x) => x)),
        el('p', { className: 'meta', textContent: `Análise de ${new Date(s.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} com ${s.modelo}, ${dolar(s.custo)}. Lidos: ${s.lidos.map((d) => d.nome).join(', ')}. A IA pode errar: confira as páginas citadas antes de decidir.` }),
        botao('Refazer análise', () => chamar('preparar')),
      ];
    },
  };

  chamar();
  return caixa;
}
