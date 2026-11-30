// Fatos da Jornada: o que os dados financeiros JÁ EXISTENTES dizem sobre o comportamento do usuário.
// Não há sistema financeiro paralelo: tudo é derivado de receitas, despesas, orçamentos, metas, movimentações das
// metas e histórico, usando as MESMAS regras de orçamento do app (nucleo/orcamento.js).
//
// Confiabilidade (pontos = dados financeiros + eventos confirmados):
//  * um mês só conta como ACOMPANHADO com sinais reais de registro: receita recebida e despesas espalhadas pelo mês.
//    Um mês com R$ 0 de despesas porque nada foi registrado NÃO é um "mês dentro do orçamento";
//  * metas só contam como alcançadas com objetivo mínimo, prazo mínimo e parte relevante guardada depois de criá-las;
//  * uma semana só conta como acompanhada com um lançamento dela registrado NA PRÓPRIA SEMANA ou até 7 dias depois
//    (data de sistema): lançar meses atrasados ou adiantados de uma vez não cria semanas acompanhadas;
//  * datas de sistema (criadoEm), que o usuário não edita, são usadas onde a data digitada poderia ser manipulada.
import { intervaloMes, chaveMes, dentroDoIntervalo, hojeISO } from "../nucleo/datas.js";
import { resumoOrcamento } from "../nucleo/orcamento.js";
import { somar } from "../nucleo/dinheiro.js";
import { janela, mesesDaTemporada, somarDias } from "./temporadas.js";
import { semanaDe, sequenciaSemanal, maiorSequencia, segundaDaSemana } from "./streaks.js";

export const CRITERIOS = {
  receitasMinimas: 1, // receitas recebidas no mês
  despesasMinimas: 6, // despesas registradas no mês
  semanasMinimas: 3, // semanas diferentes do mês com despesas
  limitesMinimos: 3, // categorias com limite (> 0) para o mês contar como "com orçamento"
  metaObjetivoMinimo: 10000, // R$ 100 para "Objetivo Definido"
  metaAlcanceMinimo: 20000, // R$ 200 para uma meta alcançada contar
  metaDiasMinimos: 14, // entre criar a meta e alcançá-la
  metaParcelaDepois: 50, // % do objetivo guardado DEPOIS de criar a meta
  taxaMesAzul: 20, // % das receitas que sobraram no mês
  reservaGrande: 100000, // R$ 1.000 para "Grande Reserva"
  semanaPrazoDias: 7, // um lançamento conta para a semana dele se registrado nela ou até N dias depois que ela terminou
};
const C = CRITERIOS;

/** Instante ISO → data local (AAAA-MM-DD). */
export const dataLocal = (iso) => hojeISO(new Date(iso));
const ms = (iso) => new Date(iso).getTime();

/** O orçamento do mês foi definido ANTES de o mês começar (pelo menos `limitesMinimos` limites, pela data de sistema)? */
function planejadoAntes(mes, orcamentos, diaInicio) {
  const inicio = new Date(mes.ano, mes.mes - 1, diaInicio).getTime();
  return orcamentos.filter((o) => o.ano === mes.ano && o.mes === mes.mes && o.limite > 0 && ms(o.criadoEm) < inicio).length >= C.limitesMinimos;
}

/** Fatos de um mês financeiro (congelados no diário quando o mês fecha). */
export function fatosDoMes(mes, dados, cfg) {
  const diaInicio = cfg.diaInicioMes || 1;
  const intervalo = intervaloMes(mes, diaInicio);
  const noMes = (x) => dentroDoIntervalo(x.data, intervalo);
  const receitas = dados.receitas.filter((r) => r.tipo === "recebida" && noMes(r));
  const despesas = dados.despesas.filter(noMes);
  const orcamentos = dados.orcamentos.filter((o) => o.ano === mes.ano && o.mes === mes.mes);
  const t = resumoOrcamento({ categorias: dados.categorias.filter((c) => c.tipo === "despesa"), orcamentos, despesas, percentualAlerta: cfg.percentualAlerta || 80 }).totais;
  const totalReceitas = somar(receitas.map((r) => r.valor)), totalDespesas = somar(despesas.map((d) => d.valor));
  const semanas = new Set(despesas.map((d) => semanaDe(d.data))).size;
  const limites = orcamentos.filter((o) => o.limite > 0).length;
  const acompanhado = receitas.length >= C.receitasMinimas && despesas.length >= C.despesasMinimas && semanas >= C.semanasMinimas;
  const comOrcamento = limites >= C.limitesMinimos;
  return {
    ref: chaveMes(mes), receitas: receitas.length, totalReceitas, despesas: despesas.length, totalDespesas, semanas, limites,
    planejado: t.planejado, realizado: t.realizado, excedidas: t.categoriasExcedidas, foraDoOrcamento: t.foraDoOrcamento,
    saldo: totalReceitas - totalDespesas,
    acompanhado,
    comOrcamento,
    dentro: acompanhado && comOrcamento && t.categoriasExcedidas === 0 && t.realizado <= t.planejado,
    estourou: comOrcamento && t.categoriasExcedidas > 0,
    semFora: t.foraDoOrcamento === 0,
    planejadoAntes: planejadoAntes(mes, dados.orcamentos, diaInicio),
  };
}

/**
 * Metas alcançadas que CONTAM: objetivo ≥ R$ 200, alcançadas ao menos 14 dias depois de criadas e com pelo menos
 * 50% do objetivo guardado depois da criação (o "valor já guardado" no momento da criação não conta).
 * A ordem e o momento vêm da data de sistema das movimentações.
 */
export function metasAlcancadas(metas, movimentos) {
  const porMeta = new Map();
  for (const mv of movimentos) { if (!porMeta.has(mv.metaId)) porMeta.set(mv.metaId, []); porMeta.get(mv.metaId).push(mv); }
  const saida = [];
  for (const meta of metas) {
    if (meta.valorObjetivo < C.metaAlcanceMinimo) continue;
    const criada = ms(meta.criadoEm);
    const movs = (porMeta.get(meta.id) || []).slice().sort((a, b) => ms(a.criadoEm) - ms(b.criadoEm) || a.id - b.id);
    let soma = 0, depois = 0;
    for (const mv of movs) {
      soma += mv.tipo === "aporte" ? mv.valor : -mv.valor;
      if (mv.tipo === "aporte" && ms(mv.criadoEm) > criada) depois += mv.valor;
      if (soma >= meta.valorObjetivo && ms(mv.criadoEm) - criada >= C.metaDiasMinimos * 864e5 && depois * 100 >= meta.valorObjetivo * C.metaParcelaDepois) {
        saida.push({ meta, quando: dataLocal(mv.criadoEm), instante: mv.criadoEm });
        break;
      }
    }
  }
  return saida;
}

/**
 * Fatos de uma temporada. `congelados`: Map ref → fatos do mês já fechados (de todas as temporadas).
 * Meses que ainda não fecharam não entram nas contas mensais (só depois de congelados).
 */
export function fatosDaTemporada({ ano, dados, cfg, hoje, congelados }) {
  const j = janela(ano), ate = hoje < j.fim ? hoje : j.fim;
  const naJanela = (d) => d >= j.inicio && d <= j.fim;
  const metasPorId = new Map(dados.metas.map((m) => [m.id, m]));
  const inicial = (mv) => { const m = metasPorId.get(mv.metaId); return !!m && ms(mv.criadoEm) <= ms(m.criadoEm); }; // "valor já guardado" ao criar
  const meses = mesesDaTemporada(ano).map((m) => ({ mes: m, f: congelados.get(chaveMes(m)) || null }));
  const finais = meses.filter((x) => x.f).map((x) => x.f);
  const serie = (fn) => meses.map((x) => !!(x.f && fn(x.f)));
  const alcancadas = metasAlcancadas(dados.metas, dados.movimentosMeta);
  const movsTemporada = dados.movimentosMeta.filter((mv) => !inicial(mv) && naJanela(dataLocal(mv.criadoEm)));
  const totalReservado = somar(dados.metas.map((m) => m.valorAtual));
  const ultimos = [...congelados.values()].filter((f) => f.acompanhado).sort((a, b) => a.ref.localeCompare(b.ref)).slice(-3);
  // semanas acompanhadas: pela data do lançamento, desde que registrado (criadoEm) na própria semana ou até o prazo
  const registradoNaSemana = (x) => { const seg = segundaDaSemana(x.data), criado = dataLocal(x.criadoEm); return criado >= seg && criado <= somarDias(seg, 6 + C.semanaPrazoDias); };
  const datasLanc = [...dados.receitas, ...dados.despesas].filter(registradoNaSemana).map((x) => x.data);
  let voltaPorCima = 0;
  for (let i = 1; i < meses.length; i++) if (meses[i - 1].f && meses[i - 1].f.estourou && meses[i].f && meses[i].f.dentro) voltaPorCima++;
  return {
    ano,
    janela: j,
    receitas: dados.receitas.filter((r) => naJanela(r.data)).length,
    despesas: dados.despesas.filter((d) => naJanela(d.data)).length,
    mesesComOrcamento: mesesDaTemporada(ano).filter((m) => dados.orcamentos.filter((o) => o.ano === m.ano && o.mes === m.mes && o.limite > 0).length >= C.limitesMinimos).length,
    metasCriadas: dados.metas.filter((m) => naJanela(dataLocal(m.criadoEm)) && m.valorObjetivo >= C.metaObjetivoMinimo).length,
    depositos: movsTemporada.filter((mv) => mv.tipo === "aporte").length,
    backups: dados.historico.filter((h) => h.entidade === "backup" && h.acao === "exportar" && naJanela(dataLocal(h.quando))).length,
    mesesFinais: finais.length,
    mesesAcompanhados: finais.filter((f) => f.acompanhado).length,
    mesesDentro: finais.filter((f) => f.dentro).length,
    seqDentro: maiorSequencia(serie((f) => f.dentro)),
    seqPlanejado: maiorSequencia(serie((f) => f.planejadoAntes && f.acompanhado)),
    seqGuardiao: maiorSequencia(serie((f) => f.dentro && f.semFora)),
    voltaPorCima,
    natal: meses[11].f && meses[11].f.dentro ? 1 : 0,
    mesesAzuis: finais.filter((f) => f.acompanhado && f.totalReceitas > 0 && f.saldo * 100 >= f.totalReceitas * C.taxaMesAzul).length,
    previdente: mesesDaTemporada(ano).filter((m) => planejadoAntes(m, dados.orcamentos, cfg.diaInicioMes || 1)).length,
    economia: somar(finais.filter((f) => f.acompanhado).map((f) => Math.max(0, f.saldo))),
    reservas: Math.max(0, somar(movsTemporada.map((mv) => (mv.tipo === "aporte" ? mv.valor : -mv.valor)))),
    metasAlcancadas: alcancadas.filter((a) => naJanela(a.quando)),
    totalReservado,
    grandesReservas: alcancadas.filter((a) => a.meta.categoria === "reserva" && a.meta.valorObjetivo >= C.reservaGrande).length,
    colchao: { atual: totalReservado, alvo: ultimos.length === 3 ? 3 * Math.ceil(somar(ultimos.map((f) => f.totalDespesas)) / 3) : null },
    semanas: sequenciaSemanal(datasLanc, { inicio: j.inicio, hoje: ate }),
    // semanas com lançamento (pela segunda-feira), dentro da temporada e até hoje: 1 recompensa por semana
    semanasAtivas: [...new Set(datasLanc.filter((x) => x >= j.inicio && x <= ate).map(segundaDaSemana))].sort(),
  };
}
