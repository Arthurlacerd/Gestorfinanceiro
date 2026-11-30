// Temporadas anuais (1º de janeiro a 31 de dezembro) e fechamento dos meses.
//
// Um mês só é avaliado depois de FECHADO: ele termina, há um prazo para lançamentos atrasados (PRAZO_FECHAMENTO_DIAS)
// e então o resultado é congelado no diário da Jornada. O usuário pode fechar um mês já terminado antes do prazo
// ("Fechar mês"). Editar um mês depois de fechado não muda mais a pontuação dele (comportamento definido).
//
// A temporada do ano A termina em 31/12/A e é encerrada quando dezembro/A também estiver fechado. Encerrar
// congela os resultados e abre a temporada seguinte com 0 PF. Nenhum dado financeiro é tocado.
import { intervaloMes, chaveMes, montarData } from "../nucleo/datas.js";

export const PRAZO_FECHAMENTO_DIAS = 5;
const p2 = (n) => String(n).padStart(2, "0");

export const janela = (ano) => ({ inicio: montarData(ano, 1, 1), fim: montarData(ano, 12, 31) });
export const anoDe = (data) => Number(String(data).slice(0, 4));
export const mesesDaTemporada = (ano) => Array.from({ length: 12 }, (_, i) => ({ ano, mes: i + 1 }));

/** Soma dias a uma data AAAA-MM-DD (conta em UTC: não depende do fuso). */
export function somarDias(data, n) {
  const [a, m, d] = data.split("-").map(Number);
  const t = new Date(Date.UTC(a, m - 1, d + n));
  return `${t.getUTCFullYear()}-${p2(t.getUTCMonth() + 1)}-${p2(t.getUTCDate())}`;
}
/** Dias inteiros de `de` até `ate` (AAAA-MM-DD). */
export function diasEntre(de, ate) {
  const n = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
  return Math.round(n(ate) - n(de));
}

/**
 * Situação de um mês financeiro hoje.
 * encerrado: o mês já terminou · final: pode (e deve) ser avaliado e congelado · fechaEm: quando fecha sozinho.
 */
export function situacaoMes(mes, hoje, diaInicio = 1, confirmado = false) {
  const intervalo = intervaloMes(mes, diaInicio);
  const encerrado = hoje > intervalo.fim;
  const fechaEm = somarDias(intervalo.fim, PRAZO_FECHAMENTO_DIAS + 1);
  return { ref: chaveMes(mes), intervalo, encerrado, final: encerrado && (confirmado || hoje >= fechaEm), fechaEm };
}

/** A temporada `ano` já pode ser encerrada? (passou de 31/12 e dezembro está fechado) */
export function podeEncerrar(ano, hoje, diaInicio = 1, dezembroConfirmado = false) {
  return hoje > janela(ano).fim && situacaoMes({ ano, mes: 12 }, hoje, diaInicio, dezembroConfirmado).final;
}

/** Data em que a temporada será encerrada automaticamente (fechamento de dezembro). */
export const encerramentoPrevisto = (ano, diaInicio = 1) => situacaoMes({ ano, mes: 12 }, `${ano}-01-01`, diaInicio).fechaEm;
