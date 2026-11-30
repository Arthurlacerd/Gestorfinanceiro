// Sequências (streaks). Escolha deliberada: a sequência de acompanhamento é SEMANAL, não diária — motiva sem criar a
// obrigação de abrir o app todo dia. A semana atual só conta como perdida quando termina (segunda-feira tranquila).

/** Número do dia (dias desde 1970-01-01) de uma data AAAA-MM-DD, sem depender do fuso. */
export const diaNumero = (data) => Math.round(Date.UTC(+data.slice(0, 4), +data.slice(5, 7) - 1, +data.slice(8, 10)) / 864e5);
/** Semana (começando na segunda-feira) de uma data. 01/01/1970 foi uma quinta-feira. */
export const semanaDe = (data) => Math.floor((diaNumero(data) + 3) / 7);
/** Segunda-feira da semana de uma data (AAAA-MM-DD) — identifica a semana nas chaves do diário. */
export function segundaDaSemana(data) {
  const dia = semanaDe(data) * 7 - 3, t = new Date(dia * 864e5);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

/**
 * Sequência de semanas com pelo menos um lançamento, dentro de [inicio, hoje].
 * @returns {{atual:number, maior:number, semanasAtivas:number}}
 */
export function sequenciaSemanal(datas, { inicio, hoje }) {
  const ativas = new Set(datas.filter((d) => d >= inicio && d <= hoje).map(semanaDe));
  const w0 = semanaDe(inicio), wHoje = semanaDe(hoje);
  let maior = 0, corrida = 0;
  for (let w = w0; w <= wHoje; w++) {
    if (ativas.has(w)) { corrida++; maior = Math.max(maior, corrida); } else corrida = 0;
  }
  let w = ativas.has(wHoje) ? wHoje : wHoje - 1, atual = 0;
  while (w >= w0 && ativas.has(w)) { atual++; w--; }
  return { atual, maior, semanasAtivas: ativas.size };
}

/** Maior sequência de `true` numa lista (meses em ordem). */
export function maiorSequencia(valores) {
  let maior = 0, corrida = 0;
  for (const v of valores) { if (v) { corrida++; maior = Math.max(maior, corrida); } else corrida = 0; }
  return maior;
}
/** Sequência de `true` no FIM da lista (a sequência em andamento). */
export function sequenciaFinal(valores) {
  let n = 0;
  for (let i = valores.length - 1; i >= 0 && valores[i]; i--) n++;
  return n;
}
