// Perfis simulados da Jornada (um ano inteiro, mês a mês), usados pelo balanceamento e pelos testes do ciclo.
import { patenteDe } from "../../js/progressao/patentes.js";
import { nivelDe } from "../../js/progressao/niveis.js";
import { somaPontos } from "../../js/progressao/motor.js";
import { novosDados, receita, despesa, orcamento, meta, aporte, mesCompleto, avaliar, CAT } from "./_jornada.js";

export const p2 = (n) => String(n).padStart(2, "0");
const fechamento = (m) => (m === 12 ? "2028-01-06" : `2027-${p2(m + 1)}-06`);

/** Simula a temporada 2027; `mes(d, m)` registra o que o perfil faz no mês m. Devolve a trajetória. */
export function simular(mes) {
  const d = novosDados();
  let livro = [];
  const trajetoria = [];
  for (let m = 1; m <= 12; m++) {
    mes(d, m);
    livro = avaliar(d, fechamento(m), livro, { ano: 2027 }).livro;
    const pf = somaPontos(livro, 2027);
    trajetoria.push({ mes: m, pf, patente: patenteDe(pf).atual, nivel: nivelDe(pf).nivel });
  }
  return trajetoria;
}

export function iniciante(d, m) { // registra só parte do mês; um orçamento em março; uma meta em abril
  receita(d, `2027-${p2(m)}-05`, 250000);
  for (const dia of [3, 4, 8, 9]) despesa(d, `2027-${p2(m)}-${p2(dia)}`, 9000);
  if (m === 3) { orcamento(d, 2027, 3, CAT.mercado, 60000); orcamento(d, 2027, 3, CAT.gasolina, 30000); orcamento(d, 2027, 3, CAT.lazer, 30000); }
  if (m === 4) meta(d, { objetivo: 300000, criadoEm: "2027-04-10T12:00:00.000Z" });
}

export function regular(estado) { // acompanha todo mês; estoura o orçamento em 5 meses; guarda um pouco
  return (d, m) => {
    mesCompleto(d, 2027, m, { dentro: ![3, 6, 8, 10, 12].includes(m), salario: 81000 + 39000 });
    if (m === 2) estado.meta = meta(d, { objetivo: 60000, criadoEm: "2027-02-03T12:00:00.000Z" });
    if (estado.meta && m >= 2) aporte(d, estado.meta, 10000, `2027-${p2(m)}-20T12:00:00.000Z`);
    if (m === 6 || m === 12) d.historico.push({ id: 900 + m, quando: `2027-${p2(m)}-15T12:00:00.000Z`, entidade: "backup", entidadeId: null, acao: "exportar", resumo: "Backup exportado", antes: null, depois: null });
  };
}

export function disciplinado(estado) { // tudo certo, todo mês: planeja antes, registra toda semana, guarda bem
  return (d, m) => {
    const antes = m === 1 ? "2026-12-28T12:00:00.000Z" : `2027-${p2(m - 1)}-27T12:00:00.000Z`;
    mesCompleto(d, 2027, m, { salario: 81000 + 120000, orcadoEm: antes });
    for (const dia of [27, 28, 30]) if (dia <= 28 || m !== 2) despesa(d, `2027-${p2(m)}-${p2(dia)}`, 1000, CAT.mercado); // semanas do fim do mês também
    if (m === 1) {
      estado.reserva = meta(d, { nome: "Reserva de emergência", objetivo: 300000, inicial: 50000, criadoEm: "2027-01-08T12:00:00.000Z" });
      estado.viagem = meta(d, { nome: "Viagem", objetivo: 150000, criadoEm: "2027-01-08T12:00:00.000Z", categoria: "viagem" });
    }
    if (m === 7) estado.carro = meta(d, { nome: "Revisão do carro", objetivo: 80000, criadoEm: "2027-07-02T12:00:00.000Z", categoria: "compra" });
    if (m === 8) estado.curso = meta(d, { nome: "Curso", objetivo: 60000, criadoEm: "2027-08-02T12:00:00.000Z", categoria: "educacao" });
    if (estado.reserva.valorAtual < 300000) aporte(d, estado.reserva, 50000, `2027-${p2(m)}-12T12:00:00.000Z`);
    else if (estado.viagem.valorAtual < 150000) aporte(d, estado.viagem, 30000, `2027-${p2(m)}-12T12:00:00.000Z`);
    if (estado.carro && estado.carro.valorAtual < 80000) aporte(d, estado.carro, 40000, `2027-${p2(m)}-14T12:00:00.000Z`);
    if (estado.curso && estado.curso.valorAtual < 60000) aporte(d, estado.curso, 30000, `2027-${p2(m)}-15T12:00:00.000Z`);
    if (m % 3 === 0) d.historico.push({ id: 900 + m, quando: `2027-${p2(m)}-15T12:00:00.000Z`, entidade: "backup", entidadeId: null, acao: "exportar", resumo: "Backup exportado", antes: null, depois: null });
  };
}

export const resumo = (t) => t.map((x) => `${x.mes}:${x.pf}/${x.patente.sigla}`).join(" ");
