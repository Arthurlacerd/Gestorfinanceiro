// Títulos: reconhecimentos permanentes, desbloqueados por conquistas ou patentes de qualquer temporada.
// O usuário escolhe qual exibir (configuração jornadaTitulo). Nenhum título dá pontos.

export const TITULOS = [
  { id: "organizado", nome: "Organizado", origem: { conquista: "organizador" }, descricao: "Definiu o primeiro orçamento." },
  { id: "disciplinado", nome: "Disciplinado", origem: { conquista: "disciplina" }, descricao: "3 meses seguidos dentro do orçamento." },
  { id: "planejador", nome: "Planejador", origem: { conquista: "previdente" }, descricao: "Planejou meses antes de eles começarem." },
  { id: "economista", nome: "Economista", origem: { conquista: "economista", nivel: 3 }, descricao: "Economizou R$ 1.000 numa temporada." },
  { id: "construtor", nome: "Construtor", origem: { conquista: "construtor" }, descricao: "Concluiu uma meta financeira." },
  { id: "guardiao", nome: "Guardião do Orçamento", origem: { conquista: "guardiao_orcamento" }, descricao: "Nada escapou do planejamento por 3 meses." },
  { id: "estrategista", nome: "Estrategista", origem: { patente: "V" }, descricao: "Alcançou a patente V numa temporada." },
  { id: "mestre_reservas", nome: "Mestre das Reservas", origem: { conquista: "grande_reserva" }, descricao: "Concluiu uma grande reserva de emergência." },
  { id: "arquiteto", nome: "Arquiteto Financeiro", origem: { conquista: "mestre_planejamento" }, descricao: "12 meses seguidos com orçamento acompanhado." },
  { id: "visionario", nome: "Visionário", origem: { patente: "VIII" }, descricao: "Alcançou a patente máxima." },
];

export const ehTitulo = (id) => TITULOS.some((t) => t.id === id);
export const tituloPorId = (id) => TITULOS.find((t) => t.id === id) || null;

/** Títulos desbloqueados a partir do diário (registros de qualquer temporada). */
export function titulosDesbloqueados(livro) {
  const tem = (pred) => livro.some(pred);
  return TITULOS.filter((t) => {
    if (t.origem.patente) return tem((r) => r.tipo === "patente" && r.itemId === t.origem.patente);
    return tem((r) => r.tipo === "conquista" && r.itemId === t.origem.conquista && (t.origem.nivel == null || (r.nivel || 0) >= t.origem.nivel));
  }).map((t) => t.id);
}
