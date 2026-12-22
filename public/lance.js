// Conta do lance. Em centavos, para não errar no arredondamento.
const c = (v) => (v == null ? null : Math.round(v * 100));

/** Menor preço que cobre custo, frete, imposto e a margem desejada. Percentuais sobre o preço de venda. */
export function precoMinimo({ custo, frete = 0, imposto = 0, margem = 0 }) {
  const resto = 100 - (imposto ?? 0) - (margem ?? 0);
  if (custo == null || resto <= 0) return null;
  return Math.ceil(((c(custo) + c(frete ?? 0)) * 100) / resto - 1e-6) / 100;
}

/**
 * O que fazer agora na disputa por menor preço.
 * melhor: melhor lance da sala; meu: seu último lance; faixa de empate da ME/EPP: 5% no pregão, 10% nas outras.
 */
export function avaliarLance({ melhor, meu, minimo, intervalo, estimado, obra = false, me = false, pregao = true }) {
  const m = c(melhor), eu = c(meu), piso = c(minimo), alvo = c(estimado);
  if (!m) return null;
  const avisos = [], frente = eu !== null && eu <= m;
  const proximo = Math.min(m, eu ?? Infinity) - Math.max(c(intervalo) ?? 0, 1);
  const cabe = proximo > 0 && (piso === null || proximo >= piso);
  const situacao = frente ? 'frente' : proximo <= 0 ? 'parar' : piso === null ? 'sem-minimo' : cabe ? 'cobrir' : 'parar';
  if (!frente && me && eu !== null && eu > m && eu <= m * (pregao ? 1.05 : 1.1)) avisos.push('empate');
  // Olha o valor que está valendo: o seu, se você está na frente; senão, o próximo.
  const valor = frente ? eu : proximo;
  if (alvo && valor > 0 && valor < alvo * (obra ? 0.75 : 0.5)) avisos.push(obra ? 'inexequivel-obra' : 'inexequivel');
  if (alvo && valor > alvo) avisos.push('acima');
  return { situacao, proximo: proximo > 0 ? proximo / 100 : null, folga: piso === null || proximo <= 0 ? null : (proximo - piso) / 100, desconto: alvo && valor > 0 ? 1 - valor / alvo : null, avisos };
}
