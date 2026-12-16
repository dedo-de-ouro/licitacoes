// Página da IA: cadastro da chave, escolha do modelo e passo a passo.
import { api } from './conta.js';
import { barraDeAbas } from './detalhes.js';
import { $, botao, el, icone, linkFora } from './dom.js';

const MODELOS = {
  'claude-opus-5-5': ['Opus 5.5', 'O mais cuidadoso. Recomendado para editais.'],
  'claude-sonnet-5-5': ['Sonnet 5.5', 'Metade do preço do Opus.'],
  'claude-haiku-5-5': ['Haiku 5.5', 'O mais barato. Confira com mais atenção o que ele listar.'],
};
const dolar = (v) => `US$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const semServidor = (e) => (e.status ? e.message : 'O servidor do app não respondeu. Veja se ele está rodando.');
let s, trocando = false, teste = null;

function resultado() {
  if (!teste) return null;
  if (teste.certo) return el('p', { className: 'bom forte' }, icone('sim'), 'Funcionou. A IA está pronta para usar.');
  return el('div', {}, el('p', { className: 'aviso', textContent: teste.mensagem }),
    teste.codigo === 'sem_saldo' && el('p', {}, linkFora('Comprar créditos', 'https://platform.claude.com/settings/billing')));
}

function formulario() {
  const campo = el('input', { type: 'password', required: true, maxLength: 400, autocomplete: 'off', spellcheck: false, placeholder: 'sk-ant-…' });
  const ver = el('input', { type: 'checkbox', onchange: () => { campo.type = ver.checked ? 'text' : 'password'; } });
  const aviso = el('p', { className: 'urgente', role: 'alert' }), enviar = el('button', { type: 'submit', className: 'principal', textContent: 'Salvar e testar' });
  const form = el('form', { className: 'grupo' },
    el('div', {}, el('label', {}, 'Chave da API', campo), el('label', { className: 'marcar' }, ver, 'Mostrar a chave')),
    aviso,
    el('div', { className: 'botoes' }, enviar, s.origem === 'app'
      ? botao('Cancelar', () => { trocando = false; desenhar(); }, 'texto')
      : botao('Não tenho uma chave', () => abrir('como'), 'texto')),
    el('p', { className: 'suave', textContent: 'O teste faz uma pergunta curta ao Claude. Custa menos de US$ 0,01.' }));
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    enviar.disabled = true; enviar.textContent = 'Testando…'; aviso.textContent = '';
    try {
      s = await api('/api/ia', { metodo: 'POST', corpo: { chave: campo.value } });
      teste = s.teste; trocando = false;
      desenhar();
    } catch (e) {
      aviso.textContent = semServidor(e);
      enviar.disabled = false; enviar.textContent = 'Salvar e testar';
      campo.focus();
    }
  };
  return form;
}

function cadastrada() {
  const testar = botao('Testar', async () => {
    testar.disabled = true; testar.textContent = 'Testando…';
    try { s = await api('/api/ia/testar', { metodo: 'POST' }); teste = s.teste; } catch (e) { teste = { certo: false, mensagem: semServidor(e) }; }
    desenhar();
  });
  const doApp = s.origem === 'app';
  const tirar = botao('Tirar', () => acoes.replaceChildren(
    el('p', { textContent: 'Tirar a chave? Para usar a IA de novo, será preciso colar outra vez.' }),
    botao('Tirar a chave', async () => {
      try { s = await api('/api/ia', { metodo: 'DELETE' }); teste = null; } catch (e) { teste = { certo: false, mensagem: semServidor(e) }; }
      desenhar();
    }, 'perigo'),
    botao('Cancelar', desenhar)), 'texto');
  const acoes = el('div', { className: 'botoes' }, testar, botao(doApp ? 'Trocar' : 'Cadastrar outra', () => { trocando = true; teste = null; desenhar(); $('corpo').querySelector('input').focus(); }), doApp && tirar);
  return el('div', { className: 'grupo' },
    el('p', { className: 'chave-atual' }, icone('sim'), doApp ? 'Chave cadastrada, final ' : 'Usando a chave do arquivo .env', doApp && el('strong', { textContent: s.fim })),
    el('div', { role: 'status' }, resultado()), acoes);
}

function modelos() {
  const aviso = el('p', { className: 'urgente', role: 'alert' });
  return el('fieldset', { className: 'grupo modelos' }, el('legend', { textContent: 'Modelo' }),
    s.modelos.map(({ id, exemplo }) => {
      const [nome, sobre] = MODELOS[id];
      const opcao = el('input', { type: 'radio', name: 'modelo', checked: id === s.modelo, onchange: async () => {
        aviso.textContent = '';
        try { s = await api('/api/ia', { metodo: 'PATCH', corpo: { modelo: id } }); } catch (e) {
          aviso.textContent = semServidor(e);
          $('corpo').querySelectorAll('[name=modelo]').forEach((x, i) => { x.checked = s.modelos[i].id === s.modelo; });
        }
      } });
      return el('label', {}, opcao, el('span', {}, el('strong', { textContent: nome }), el('small', { textContent: sobre })), el('span', { className: 'preco', textContent: dolar(exemplo) }));
    }),
    aviso, el('p', { className: 'suave', textContent: 'Preço aproximado de ler um edital com anexos (100 mil tokens). O valor de cada análise aparece antes de você confirmar.' }));
}

const telaChave = () => el('div', { className: 'grupo' },
  s.origem && !trocando ? cadastrada() : formulario(),
  modelos(),
  el('p', { className: 'suave', textContent: 'A chave fica protegida neste computador e vale para todas as contas do app. O uso é cobrado pela Anthropic, direto na sua conta.' }));

const passo = (titulo, ...filhos) => el('li', {}, el('h3', { textContent: titulo }), ...filhos);
const p = (...filhos) => el('p', {}, ...filhos);
const b = (textContent) => el('strong', { textContent, lang: 'en' });
const telaComo = () => el('div', { className: 'grupo como' },
  p('A chave liga o app à sua conta na Anthropic, a empresa do Claude. O site deles é em inglês; os nomes dos botões estão em negrito.'),
  el('ol', { className: 'passos' },
    passo('Crie a conta', p('Entre no site da API e cadastre-se. É uma conta separada da que você usa para conversar com o Claude.'), linkFora('Abrir platform.claude.com', 'https://platform.claude.com/')),
    passo('Coloque créditos', p('Em ', b('Billing'), ', clique em ', b('Buy credits'), '. O crédito vale por um ano e não tem reembolso: comece com pouco.'),
      p('Assina o Claude Max, Ultra ou Team? O plano inclui créditos da API. Ative em claude.ai, em ', b('Settings > Billing'), '; no Team, quem ativa é o dono da organização.'), linkFora('Abrir Billing', 'https://platform.claude.com/settings/billing')),
    passo('Limite o gasto do mês', p('Em ', b('Monthly spend limit'), ', clique em ', b('Set limit'), ' ou ', b('Adjust limit'), ' e escolha o máximo. Ao chegar nele, a IA para até o mês seguinte.'), linkFora('Abrir limite de gasto', 'https://platform.claude.com/spending/spend-limits')),
    passo('Crie a chave', p('Clique em ', b('Create key'), '. Se o site oferecer outras formas de conectar, escolha ', b('Continue with an API key'), '.'),
      p('Dê um nome, como "Licitações", e escolha a validade em ', b('Expires'), '. Copie na hora: a chave aparece uma vez só.'), linkFora('Abrir API keys', 'https://platform.claude.com/keys/api-keys')),
    passo('Cole aqui no app', p('O app testa a chave antes de salvar.'), botao('Colar a chave', () => abrir('chave'), 'principal'))),
  el('section', {}, el('h3', { textContent: 'Cuidados' }), el('ul', { className: 'topicos' },
    el('li', { textContent: 'Quem tem a chave gasta o seu crédito. Não mande por e-mail ou WhatsApp.' }),
    el('li', { textContent: 'Se ela vazar, apague no site, em API keys, e crie outra.' }),
    el('li', { textContent: 'Trocou de computador? Cadastre a chave de novo.' }))),
  el('section', {}, el('h3', { textContent: 'O que é enviado à Anthropic' }),
    p('Na leitura do edital: os documentos públicos, os dados do portal e o texto de "Sobre a empresa". Na pesquisa de lojas: a descrição e a unidade do item. Nada vai sem você clicar.'),
    p('Pelas regras da Anthropic para a API, esses dados não treinam o modelo por padrão e são apagados em até 30 dias, com exceções previstas. '), linkFora('Ler as regras', 'https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data')));

function abrir(aba) {
  const corpo = $('corpo');
  $('abas').replaceChildren(barraDeAbas([['chave', 'Minha chave', telaChave], ['como', 'Como conseguir a chave', telaComo]], aba, corpo, (id) => history.replaceState(null, '', id === 'como' ? '#como' : '/ia')));
  document.querySelector('.ajustes').scrollTop = 0; scrollTo(0, 0);
  if (aba === 'chave') corpo.querySelector('form input')?.focus();
}
const desenhar = () => $('corpo').replaceChildren(telaChave());

async function carregar() {
  try { s = await api('/api/ia'); } catch (e) {
    $('corpo').replaceChildren(el('p', { className: 'aviso', textContent: semServidor(e) }), botao('Tentar de novo', carregar));
    return;
  }
  abrir(location.hash === '#como' ? 'como' : 'chave');
}
addEventListener('hashchange', () => { if (s && location.hash === '#como') abrir('como'); });
carregar();
