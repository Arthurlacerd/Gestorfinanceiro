// Níveis: a camada de progressão FREQUENTE. Derivados só dos PF da temporada (nenhum dado próprio).
//
// PF acumulados para chegar ao nível n:  50·(n−1) + 25·(n−1)(n−2)/2
//   nível 2 = 50 PF · nível 3 = 125 · nível 5 = 350 · nível 10 = 1.350 · nível 18 = 4.250 · nível 30 = 11.600
// Cada nível custa 25 PF a mais que o anterior: os primeiros chegam em poucos dias; os altos pedem meses.

/** PF acumulados necessários para o nível n (n ≥ 1). */
export function pfDoNivel(n) {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`Nível inválido: ${String(n)}`);
  return 50 * (n - 1) + (25 * (n - 1) * (n - 2)) / 2;
}

/** Nível correspondente a uma quantidade de PF, com o progresso até o próximo. */
export function nivelDe(pf) {
  if (!Number.isSafeInteger(pf) || pf < 0) throw new RangeError(`PF inválido: ${String(pf)}`);
  let n = 1;
  while (pfDoNivel(n + 1) <= pf) n++;
  const inicio = pfDoNivel(n), proximo = pfDoNivel(n + 1);
  return { nivel: n, inicio, proximo, noNivel: pf - inicio, faltam: proximo - pf, progresso: Math.floor(((pf - inicio) * 1000) / (proximo - inicio)) / 10 };
}
