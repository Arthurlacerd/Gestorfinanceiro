// Patentes: os GRANDES marcos da temporada. Hierarquia própria do FINANCEIRO.GESTÃO (sigla em algarismos romanos),
// contando a história de uma temporada: começo → aprendizado → disciplina → consistência → domínio.
//
// Balanceamento (temporada completa, ver tests/unit/progressao_balanceamento.test.js):
//   I–II chegam nas primeiras semanas; III–IV pedem alguns meses de acompanhamento; V–VI pedem consistência;
//   VII exige um ano muito bom; VIII depende das conquistas lendárias, que só fecham no fim da temporada.

export const PATENTES = [
  { ordem: 1, sigla: "I", nome: "Iniciante", minimo: 0, fase: "Começo",
    descricao: "Você abriu o mapa do seu dinheiro. Toda jornada começa no primeiro registro." },
  { ordem: 2, sigla: "II", nome: "Aprendiz", minimo: 300, fase: "Aprendizado",
    descricao: "Você está descobrindo de onde vem e para onde vai cada real." },
  { ordem: 3, sigla: "III", nome: "Organizador", minimo: 1000, fase: "Aprendizado",
    descricao: "Receitas, despesas e orçamento conversam entre si. A casa está em ordem." },
  { ordem: 4, sigla: "IV", nome: "Controlador", minimo: 2500, fase: "Disciplina",
    descricao: "Os limites que você define são respeitados. O controle deixou de ser esforço e virou rotina." },
  { ordem: 5, sigla: "V", nome: "Estrategista", minimo: 4500, fase: "Consistência",
    descricao: "Você já não apenas controla seu dinheiro: começa a antecipar seus movimentos." },
  { ordem: 6, sigla: "VI", nome: "Arquiteto", minimo: 7000, fase: "Consistência",
    descricao: "Reservas e metas crescem com método. Cada mês constrói o próximo." },
  { ordem: 7, sigla: "VII", nome: "Mestre", minimo: 10500, fase: "Domínio",
    descricao: "Planejamento, disciplina e consistência viraram parte de quem você é." },
  { ordem: 8, sigla: "VIII", nome: "Visionário", minimo: 14500, fase: "Domínio",
    descricao: "Uma temporada inteira de domínio. Seu dinheiro segue o plano, e o plano enxerga longe." },
];

export const patentePorSigla = (sigla) => PATENTES.find((p) => p.sigla === sigla) || null;

/** Patente atual para os PF da temporada, a próxima e quanto falta. */
export function patenteDe(pf) {
  if (!Number.isSafeInteger(pf) || pf < 0) throw new RangeError(`PF inválido: ${String(pf)}`);
  let i = 0;
  while (i + 1 < PATENTES.length && PATENTES[i + 1].minimo <= pf) i++;
  const atual = PATENTES[i], proxima = PATENTES[i + 1] || null;
  return {
    atual,
    proxima,
    faltam: proxima ? proxima.minimo - pf : 0,
    progresso: proxima ? Math.floor(((pf - atual.minimo) * 1000) / (proxima.minimo - atual.minimo)) / 10 : 100,
  };
}

/** Patentes cruzadas ao passar de `antes` para `depois` PF (em ordem). */
export function patentesCruzadas(antes, depois) {
  return PATENTES.filter((p) => p.minimo > antes && p.minimo <= depois);
}
