// Conta local: criar, entrar e recuperar a senha. Tudo fica no banco deste computador.
import { botao, el, icone } from './dom.js';

export async function api(rota, { metodo = 'GET', corpo, keepalive = false } = {}) {
  const r = await fetch(rota, { method: metodo, keepalive, headers: { 'x-app': 'licitacoes-sc', ...(corpo && { 'content-type': 'application/json' }) }, body: corpo && JSON.stringify(corpo) });
  const d = await r.json();
  if (!r.ok) throw Object.assign(new Error(d.erro), { status: r.status });
  return d;
}

const MODOS = {
  criar: { titulo: 'Criar conta', enviar: 'Criar conta', senha: 'Senha', outro: ['entrar', 'Já tenho conta'] },
  entrar: { titulo: 'Entrar', enviar: 'Entrar', senha: 'Senha', outro: ['criar', 'Criar conta'] },
  recuperar: { titulo: 'Trocar a senha', enviar: 'Trocar a senha', senha: 'Senha nova', outro: ['entrar', 'Voltar'] },
};

/** Abre a janela e devolve o nome do usuário, ou null se a pessoa desistir. */
export async function pedirConta(motivo = '', modoInicial) {
  let modo = modoInicial ?? ((await api('/api/conta')).temContas ? 'entrar' : 'criar'), usuario = null;
  const janela = el('dialog', { className: 'conta-janela' });
  janela.setAttribute('aria-labelledby', 'conta-titulo');
  const fechar = () => el('button', { type: 'button', className: 'so-icone', ariaLabel: 'Fechar', onclick: () => janela.close() }, icone('fechar'));
  const cabeca = (titulo) => el('div', { className: 'cabeca' }, el('h2', { id: 'conta-titulo', textContent: titulo }), fechar());

  function desenhar(nome = '') {
    const m = MODOS[modo], nova = modo !== 'entrar';
    const campoNome = el('input', { name: 'usuario', required: true, minLength: 3, maxLength: 80, autocomplete: 'username', value: nome });
    const senha = el('input', { name: 'senha', type: 'password', required: true, maxLength: 200, autocomplete: nova ? 'new-password' : 'current-password' });
    if (nova) senha.minLength = 8;
    const codigo = el('input', { name: 'codigo', required: true, autocomplete: 'off', spellcheck: false, placeholder: 'XXXX-XXXX-XXXX-XXXX' });
    const ver = el('input', { type: 'checkbox', onchange: () => { senha.type = ver.checked ? 'text' : 'password'; } });
    const aviso = el('p', { className: 'urgente', role: 'alert' }), enviar = el('button', { type: 'submit', className: 'principal', textContent: m.enviar });
    const form = el('form', {}, cabeca(m.titulo),
      el('div', { className: 'campos' },
        modo !== 'recuperar' && motivo && el('p', { textContent: motivo }),
        modo === 'recuperar' && el('p', { textContent: 'Use o código que apareceu quando você criou a conta.' }),
        el('label', {}, 'Usuário', campoNome),
        modo === 'recuperar' && el('label', {}, 'Código de recuperação', codigo),
        el('div', {}, el('label', {}, m.senha, nova && el('small', { textContent: '8 letras ou mais.' }), senha), el('label', { className: 'marcar' }, ver, 'Mostrar a senha')),
        aviso,
        el('div', { className: 'botoes' }, botao(m.outro[1], () => { modo = m.outro[0]; desenhar(campoNome.value); }, 'texto'),
          modo === 'entrar' && botao('Esqueci a senha', () => { modo = 'recuperar'; desenhar(campoNome.value); }, 'texto'))),
      el('div', { className: 'rodape' }, enviar));
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      enviar.disabled = true; aviso.textContent = '';
      try {
        const r = await api(`/api/conta/${modo}`, { metodo: 'POST', corpo: { usuario: campoNome.value, senha: senha.value, ...(modo === 'recuperar' && { codigo: codigo.value }) } });
        usuario = r.usuario;
        if (r.codigo) mostrarCodigo(r.codigo); else janela.close();
      } catch (e) {
        aviso.textContent = e.status ? e.message : 'O servidor do app não respondeu. Veja se ele está rodando.';
        enviar.disabled = false;
      }
    };
    janela.replaceChildren(form);
    (nome ? (modo === 'recuperar' ? codigo : senha) : campoNome).focus();
  }

  function mostrarCodigo(codigo) {
    const copiar = botao('Copiar código', async () => {
      try { await navigator.clipboard.writeText(codigo); copiar.textContent = 'Código copiado'; } catch { getSelection().selectAllChildren(janela.querySelector('.codigo')); }
    });
    const pronto = botao('Já guardei', () => janela.close(), 'principal');
    janela.replaceChildren(el('form', {}, cabeca('Guarde este código'),
      el('div', { className: 'campos' }, el('p', { textContent: 'Se esquecer a senha, só este código recupera a conta. Ele não aparece de novo.' }), el('p', { className: 'codigo', textContent: codigo }), el('div', {}, copiar)),
      el('div', { className: 'rodape' }, pronto)));
    pronto.focus();
  }

  document.body.append(janela);
  janela.showModal();
  desenhar();
  await new Promise((ok) => { janela.onclose = ok; });
  janela.remove();
  return usuario;
}
