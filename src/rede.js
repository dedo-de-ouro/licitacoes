export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export async function buscar(url, { tentativas = 4, tempo = 90_000 } = {}) {
  let erro;
  for (let i = 0; i < tentativas; i++) {
    if (i) await esperar(2000 * 2 ** i);
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(tempo), headers: { 'user-agent': 'licitacoes-sc/0.1' } });
      if (r.ok || r.status === 204) return r;
      erro = new Error(`HTTP ${r.status} em ${new URL(url).pathname}`);
      if (r.status < 500 && r.status !== 429) { erro.definitivo = true; throw erro; }
    } catch (e) {
      erro = e;
      if (e.definitivo) break;
    }
  }
  throw erro;
}
