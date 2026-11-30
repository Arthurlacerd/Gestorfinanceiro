// Construtor de dados financeiros SINTÉTICOS (formato gravado no banco) para os testes da Jornada.
import { avaliarTemporada } from "../../js/progressao/motor.js";
import { anoDe } from "../../js/progressao/temporadas.js";

export const CFG = { diaInicioMes: 1, percentualAlerta: 80 };
export const CAT = { salario: 1, mercado: 2, gasolina: 3, lazer: 4, contas: 5, outras: 6 };
const p2 = (n) => String(n).padStart(2, "0");
const inst = (data, h = 12) => `${data}T${p2(h)}:00:00.000Z`;

export function novosDados() {
  const cat = (id, nome, tipo) => ({ id, nome, tipo, ativo: true, icone: "🏷️", ordem: id, criadoEm: inst("2026-01-01"), atualizadoEm: inst("2026-01-01") });
  return {
    categorias: [cat(1, "Salário", "receita"), cat(2, "Mercado", "despesa"), cat(3, "Gasolina", "despesa"), cat(4, "Lazer", "despesa"), cat(5, "Contas", "despesa"), cat(6, "Outras", "despesa")],
    receitas: [], despesas: [], orcamentos: [], metas: [], movimentosMeta: [], historico: [],
    _seq: 1,
  };
}
const id = (d) => d._seq++;
export function receita(d, data, valor, tipo = "recebida") {
  d.receitas.push({ id: id(d), descricao: "Salário", valor, categoriaId: CAT.salario, data, tipo, recorrente: true, observacao: "", criadoEm: inst(data), atualizadoEm: inst(data) });
}
export function despesa(d, data, valor, categoriaId = CAT.mercado, criadoEm = inst(data)) {
  const x = { id: id(d), descricao: "Compra", valor, categoriaId, data, tipo: "variavel", recorrente: false, observacao: "", orcamentoRelacionado: null, criadoEm, atualizadoEm: criadoEm };
  d.despesas.push(x);
  return x;
}
export function orcamento(d, ano, mes, categoriaId, limite, criadoEm = inst(`${ano}-${p2(mes)}-01`, 15)) {
  const o = { id: id(d), ano, mes, categoriaId, limite, observacao: "", criadoEm, atualizadoEm: criadoEm };
  d.orcamentos.push(o);
  return o;
}
export function meta(d, { nome = "Reserva", objetivo, inicial = 0, criadoEm, categoria = "reserva" }) {
  const m = { id: id(d), nome, valorObjetivo: objetivo, valorAtual: inicial, dataInicio: criadoEm.slice(0, 10), dataObjetivo: null, categoria, status: "ativa", observacao: "", criadoEm, atualizadoEm: criadoEm };
  d.metas.push(m);
  if (inicial > 0) d.movimentosMeta.push({ id: id(d), metaId: m.id, tipo: "aporte", valor: inicial, data: m.dataInicio, observacao: "Valor já guardado ao criar a meta", criadoEm });
  return m;
}
export function aporte(d, m, valor, criadoEm, tipo = "aporte") {
  d.movimentosMeta.push({ id: id(d), metaId: m.id, tipo, valor, data: criadoEm.slice(0, 10), observacao: "", criadoEm });
  m.valorAtual += tipo === "aporte" ? valor : -valor;
}

/**
 * Um mês "de verdade": salário, orçamento de 3 categorias (R$ 1.200) e 6 despesas espalhadas em 4 semanas.
 * dentro=false estoura a Gasolina; fora>0 acrescenta gasto sem orçamento; gastoMercado ajusta a economia do mês.
 */
export function mesCompleto(d, ano, mes, { dentro = true, salario = 300000, fora = 0, gastoMercado = 40000, orcadoEm = null } = {}) {
  const dia = (n) => `${ano}-${p2(mes)}-${p2(n)}`;
  receita(d, dia(5), salario);
  const quando = orcadoEm || undefined; // undefined usa a data padrão (dia 1 do mês)
  orcamento(d, ano, mes, CAT.mercado, 60000, quando);
  orcamento(d, ano, mes, CAT.gasolina, 30000, quando);
  orcamento(d, ano, mes, CAT.lazer, 30000, quando);
  const g = Math.floor(gastoMercado / 2);
  despesa(d, dia(2), g, CAT.mercado); despesa(d, dia(9), gastoMercado - g, CAT.mercado);
  despesa(d, dia(10), 12000, CAT.gasolina); despesa(d, dia(17), dentro ? 12000 : 25000, CAT.gasolina);
  despesa(d, dia(18), 8000, CAT.lazer); despesa(d, dia(24), 9000, CAT.lazer);
  if (fora) despesa(d, dia(25), fora, CAT.outras);
}

/** Roda o motor como o app faz e acumula o diário. */
export function avaliar(d, hoje, livro = [], opcoes = {}) {
  const r = avaliarTemporada({ ano: opcoes.ano || anoDe(hoje), dados: d, cfg: { ...CFG, ...(opcoes.cfg || {}) }, hoje, agora: inst(hoje, 13), livro, confirmar: opcoes.confirmar || null });
  return { ...r, livro: [...livro, ...r.novos.map((x, i) => ({ id: livro.length + i + 1, ...x }))] };
}
export const chaves = (novos) => novos.map((r) => r.chave);
export const pontos = (novos) => novos.reduce((s, r) => s + r.pontos, 0);
