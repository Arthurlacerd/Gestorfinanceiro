// Motor da Jornada Financeira (lógica pura: recebe os dados e o diário, devolve o que deve ser registrado).
//
//   evento financeiro confirmado → motor (avaliarTemporada) → fecha meses → verifica conquistas → concede PF
//   → atualiza nível → verifica patente → novos registros para o diário (loja eventosProgressao)
//
// Regras de consistência:
//  * cada concessão tem uma CHAVE única (ex.: organizador@2027, mes_no_orcamento@2027-03, ritmo#2@2027): a mesma
//    conquista nunca é concedida duas vezes, por mais que a ação se repita;
//  * concessões são definitivas: editar ou apagar um lançamento depois não retira nem duplica pontos;
//  * um mês é avaliado UMA vez, quando fecha; o resultado fica congelado no diário (edições posteriores não o mudam);
//  * os pontos de uma temporada vêm só dos registros dela; temporadas encerradas não recebem mais nada.
import { CONQUISTAS, RECOMPENSAS, MAESTRIAS, RARIDADES, itensDoCatalogo, medir, potencialPorMaestria, conquistaPorId } from "./conquistas.js";
import { fatosDoMes, fatosDaTemporada, CRITERIOS } from "./fatos.js";
import { mesesDaTemporada, situacaoMes, janela, diasEntre, encerramentoPrevisto } from "./temporadas.js";
import { patenteDe, PATENTES, patentePorSigla } from "./patentes.js";
import { nivelDe } from "./niveis.js";
import { titulosDesbloqueados, TITULOS } from "./titulos.js";
import { rotuloMes, chaveMes, lerChaveMes, somarMeses, mesmoMes } from "../nucleo/datas.js";
import { somar } from "../nucleo/dinheiro.js";

export const romano = (n) => ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][n - 1] || String(n);
export const somaPontos = (livro, ano) => livro.reduce((s, r) => (r.temporada === ano ? s + r.pontos : s), 0);
const sufixo = (escopo, ano) => (escopo === "vida" ? "vida" : String(ano));

/** Fatos dos meses já fechados (congelados no diário), de todas as temporadas. */
export function congeladosDe(livro) {
  const m = new Map();
  for (const r of livro) if (r.tipo === "fechamento" && r.evento === "MES_FECHADO" && r.dados) m.set(r.ref, r.dados);
  return m;
}

function descreverMes(f) {
  const partes = [`${f.despesas} despesa(s) em ${f.semanas} semana(s)`];
  partes.push(f.acompanhado ? "mês acompanhado" : `acompanhamento incompleto (pede ${CRITERIOS.receitasMinimas} receita e ${CRITERIOS.despesasMinimas} despesas em ${CRITERIOS.semanasMinimas} semanas)`);
  if (!f.comOrcamento) partes.push(`sem orçamento de ${CRITERIOS.limitesMinimos}+ categorias`);
  else partes.push(f.dentro ? "dentro do orçamento" : f.estourou ? `${f.excedidas} categoria(s) acima do limite` : "orçamento não confirmado");
  return partes.join(" · ");
}

/**
 * Avalia uma temporada ATIVA e devolve os registros novos (sem id) — nada é gravado aqui.
 * @param {{ano:number, dados:object, cfg:object, hoje:string, agora:string, livro:Array, confirmar?:string|null}} p
 *   confirmar: "AAAA-MM" de um mês já terminado que o usuário pediu para fechar agora.
 */
export function avaliarTemporada({ ano, dados, cfg, hoje, agora, livro, confirmar = null }) {
  const existentes = new Set(livro.map((r) => r.chave));
  const novos = [];
  const add = (r) => {
    if (existentes.has(r.chave)) return false;
    existentes.add(r.chave);
    novos.push({ temporada: ano, itemId: null, nivel: null, ref: null, dados: null, quando: agora, ...r });
    return true;
  };
  const congelados = congeladosDe(livro);

  // 1) meses que fecharam: avaliados uma única vez e congelados
  for (const mes of mesesDaTemporada(ano)) {
    const ref = chaveMes(mes);
    if (congelados.has(ref)) continue;
    const s = situacaoMes(mes, hoje, cfg.diaInicioMes || 1, confirmar === ref);
    if (!s.final) continue;
    const f = fatosDoMes(mes, dados, cfg);
    congelados.set(ref, f);
    const rot = rotuloMes(mes);
    add({ chave: `fechamento@${ref}`, tipo: "fechamento", evento: "MES_FECHADO", origem: "fechamento_mensal", ref, pontos: 0, titulo: `${rot} fechado`, descricao: descreverMes(f), dados: { ...f, confirmado: confirmar === ref } });
    if (f.acompanhado) add({ chave: `mes_acompanhado@${ref}`, tipo: "recompensa", itemId: "mes_acompanhado", evento: "MES_FECHADO", origem: "fechamento_mensal", ref, pontos: RECOMPENSAS.mes_acompanhado.pontos, titulo: `${rot} acompanhado`, descricao: "Receitas e despesas registradas ao longo do mês." });
    if (f.dentro) add({ chave: `mes_no_orcamento@${ref}`, tipo: "recompensa", itemId: "mes_no_orcamento", evento: "MES_DENTRO_ORCAMENTO", origem: "fechamento_mensal", ref, pontos: RECOMPENSAS.mes_no_orcamento.pontos, titulo: `Orçamento mantido em ${rot}`, descricao: "Nenhuma categoria acima do limite e gasto total dentro do planejado." });
    if (f.estourou) add({ chave: `ultrapassado@${ref}`, tipo: "fechamento", evento: "ORCAMENTO_ULTRAPASSADO", origem: "fechamento_mensal", ref, pontos: 0, titulo: `${rot}: orçamento ultrapassado`, descricao: `${f.excedidas} categoria(s) acima do limite. A Jornada não tira pontos: o próximo mês é uma nova chance.` });
  }

  // 2) fatos da temporada (com os meses congelados)
  const fatos = fatosDaTemporada({ ano, dados, cfg, hoje, congelados });

  // 3) conquistas (simples e progressivas)
  for (const c of CONQUISTAS) {
    const m = medir(c, fatos);
    if (c.tipo === "simples") {
      if (m.alvo != null && m.atual >= m.alvo) add({ chave: `${c.id}@${sufixo(c.escopo, ano)}`, tipo: "conquista", itemId: c.id, evento: c.evento, origem: c.origem, pontos: c.pontos, titulo: c.nome, descricao: c.frase });
    } else {
      c.niveis.forEach((n, i) => {
        if (m.atual >= n.alvo) add({ chave: `${c.id}#${i + 1}@${sufixo(c.escopo, ano)}`, tipo: "conquista", itemId: c.id, nivel: i + 1, evento: c.evento, origem: c.origem, pontos: n.pontos, titulo: `${c.nome} ${romano(i + 1)}`, descricao: c.frase });
      });
    }
  }

  // 4) recompensa por meta concluída (uma vez por meta, na temporada em que foi concluída)
  for (const a of fatos.metasAlcancadas) {
    add({ chave: `meta_alcancada@meta-${a.meta.id}`, tipo: "recompensa", itemId: "meta_alcancada", evento: "META_ALCANCADA", origem: "metas", ref: `meta-${a.meta.id}`, pontos: RECOMPENSAS.meta_alcancada.pontos,
      titulo: `Meta alcançada: ${a.meta.nome}`.slice(0, 120).trim(), descricao: "Um objetivo virou realidade." });
  }

  // 5) semanas acompanhadas (uma recompensa por semana com lançamento; a semana é identificada pela segunda-feira)
  for (const seg of fatos.semanasAtivas) {
    add({ chave: `semana@${seg}`, tipo: "recompensa", itemId: "semana_acompanhada", evento: "SEMANA_ACOMPANHADA", origem: "lancamentos", ref: seg, pontos: RECOMPENSAS.semana_acompanhada.pontos, titulo: "Semana acompanhada", descricao: "Pelo menos um lançamento registrado na semana." });
  }

  // 6) patentes alcançadas com os PF da temporada (registro sem PF, para o diário e os títulos)
  const pontos = somaPontos(livro, ano) + novos.reduce((s, r) => s + r.pontos, 0);
  for (const p of PATENTES) {
    if (p.minimo > 0 && p.minimo <= pontos) add({ chave: `patente:${p.sigla}@${ano}`, tipo: "patente", itemId: p.sigla, evento: "PATENTE_ALCANCADA", origem: "temporada", pontos: 0, titulo: `Patente ${p.sigla} · ${p.nome}`, descricao: p.descricao });
  }
  return { novos, fatos, congelados, pontos };
}

/** Itens do catálogo desbloqueados na temporada `ano` (as conquistas "1× na vida" contam em qualquer temporada). */
export function contagemConquistas(livro, ano) {
  const chaves = new Set(livro.map((r) => r.chave));
  const itens = itensDoCatalogo();
  const feitas = itens.filter((it) => chaves.has(`${it.chaveBase}@${sufixo(it.escopo, ano)}`)).length;
  return { feitas, total: itens.length };
}

/** Retrato congelado de uma temporada (gravado ao encerrá-la). */
export function resumoTemporada({ ano, livro, fatos }) {
  const pontos = somaPontos(livro, ano);
  const c = contagemConquistas(livro, ano);
  return {
    pontos,
    patente: patenteDe(pontos).atual.sigla,
    nivel: nivelDe(pontos).nivel,
    conquistas: c.feitas,
    totalConquistas: c.total,
    metasConcluidas: fatos.metasAlcancadas.length,
    melhorSequencia: { meses: fatos.seqDentro, semanas: fatos.semanas.maior },
    estatisticas: { mesesAcompanhados: fatos.mesesAcompanhados, mesesDentro: fatos.mesesDentro, economia: fatos.economia, reservas: fatos.reservas },
  };
}

function maestriaDoRegistro(r) {
  if (r.tipo === "conquista") { const c = conquistaPorId(r.itemId); return c ? c.maestria : null; }
  if (r.tipo === "recompensa" && RECOMPENSAS[r.itemId]) return RECOMPENSAS[r.itemId].maestria;
  return null;
}

/** Maior sequência e sequência atual de meses fechados DENTRO do orçamento (meses consecutivos, todas as temporadas). */
function sequenciasMensais(congelados) {
  const meses = [...congelados.values()].sort((a, b) => a.ref.localeCompare(b.ref));
  let maior = 0, corrida = 0, anterior = null;
  for (const f of meses) {
    const m = lerChaveMes(f.ref);
    const seguido = anterior && mesmoMes(somarMeses(anterior, 1), m);
    corrida = f.dentro ? (seguido ? corrida + 1 : 1) : 0;
    maior = Math.max(maior, corrida);
    anterior = m;
  }
  return { atual: corrida, maior };
}

/** Tudo que a interface mostra (puro: só lê). */
export function estadoJornada({ temporada, temporadas, livro, fatos, hoje, cfg }) {
  const ano = temporada.ano;
  const pontos = somaPontos(livro, ano);
  const patente = patenteDe(pontos), nivel = nivelDe(pontos);
  const porChave = new Map(livro.map((r) => [r.chave, r]));
  const registroDe = (base, escopo) => porChave.get(`${base}@${sufixo(escopo, ano)}`) || null;

  const conquistas = CONQUISTAS.map((c) => {
    const m = medir(c, fatos);
    if (c.tipo === "progressiva") {
      const niveis = c.niveis.map((n, i) => ({ ...n, nivel: i + 1, registro: registroDe(`${c.id}#${i + 1}`, c.escopo) }));
      const proximo = niveis.find((n) => !n.registro) || null;
      return { c, tipo: "progressiva", niveis, feitos: niveis.filter((n) => n.registro).length, atual: m.atual, alvo: proximo ? proximo.alvo : niveis[niveis.length - 1].alvo, proximo, raridade: (proximo || niveis[niveis.length - 1]).raridade };
    }
    const registro = registroDe(c.id, c.escopo);
    return { c, tipo: "simples", registro, atual: m.atual, alvo: m.alvo, oculta: c.oculta && !registro, raridade: c.raridade };
  });

  const potencial = potencialPorMaestria();
  const ganhos = Object.fromEntries(Object.keys(MAESTRIAS).map((k) => [k, 0]));
  for (const r of livro) if (r.temporada === ano && r.pontos > 0) { const mz = maestriaDoRegistro(r); if (mz) ganhos[mz] += r.pontos; }
  const maestrias = Object.entries(MAESTRIAS).map(([id, mz]) => ({ id, ...mz, pontos: ganhos[id], potencial: potencial[id], percentual: Math.min(100, Math.round((ganhos[id] * 100) / Math.max(1, potencial[id]))) }));

  const congelados = congeladosDe(livro);
  const pendentes = mesesDaTemporada(ano).map((m) => ({ m, s: situacaoMes(m, hoje, cfg.diaInicioMes || 1) }))
    .filter((x) => x.s.encerrado && !congelados.has(x.s.ref)).map((x) => ({ ref: x.s.ref, rotulo: rotuloMes(x.m), fechaEm: x.s.fechaEm }));

  const proximos = conquistas
    .filter((x) => x.tipo === "simples" ? !x.registro && !x.c.oculta && x.alvo != null && x.alvo > 0 : !!x.proximo)
    .map((x) => ({ ...x, fracao: Math.min(0.999, (x.atual || 0) / (x.tipo === "simples" ? x.alvo : x.proximo.alvo)) }))
    .sort((a, b) => b.fracao - a.fracao || (a.tipo === "simples" ? a.c.pontos : a.proximo.pontos) - (b.tipo === "simples" ? b.c.pontos : b.proximo.pontos))
    .slice(0, 3);

  const concluidas = temporadas.filter((t) => t.status === "concluida" && t.final).sort((a, b) => b.ano - a.ano);
  const ranking = [...concluidas.map((t) => ({ ano: t.ano, pontos: t.final.pontos, patente: t.final.patente, atual: false })), { ano, pontos, patente: patente.atual.sigla, atual: true }]
    .sort((a, b) => b.pontos - a.pontos || b.ano - a.ano);
  const ordemDe = (sigla) => (patentePorSigla(sigla) || PATENTES[0]).ordem;
  const maiorPatente = [patente.atual.sigla, ...concluidas.map((t) => t.final.patente)].sort((a, b) => ordemDe(b) - ordemDe(a))[0];
  const mesesVida = [...congelados.values()];
  const seqMensal = sequenciasMensais(congelados);
  const itens = itensDoCatalogo(), chaves = new Set(livro.map((r) => r.chave));
  const desbloqueadosVida = itens.filter((it) => livro.some((r) => r.chave.startsWith(`${it.chaveBase}@`))).length;
  const contagem = contagemConquistas(livro, ano);
  const titulos = titulosDesbloqueados(livro);
  const j = janela(ano);

  return {
    temporada: { ano, inicio: j.inicio, fim: j.fim, diasRestantes: Math.max(0, diasEntre(hoje, j.fim)), encerramento: encerramentoPrevisto(ano, cfg.diaInicioMes || 1), inicioJornada: temporada.criadoEm },
    pontos, patente, nivel,
    conquistas, contagem,
    maestrias,
    pendentes,
    proximos,
    streaks: { semanas: fatos.semanas, meses: seqMensal },
    titulos: { lista: TITULOS.map((t) => ({ ...t, desbloqueado: titulos.includes(t.id) })), ativo: cfg.jornadaTitulo && titulos.includes(cfg.jornadaTitulo) ? cfg.jornadaTitulo : null },
    hall: concluidas,
    ranking,
    perfil: {
      temporadasConcluidas: concluidas.length,
      maiorPatente,
      melhorTemporada: ranking[0].ano,
      conquistasVida: { feitas: desbloqueadosVida, total: itens.length },
      mesesControlados: mesesVida.filter((f) => f.dentro).length,
      mesesAcompanhados: mesesVida.filter((f) => f.acompanhado).length,
      metasConcluidas: livro.filter((r) => r.itemId === "meta_alcancada").length,
      totalEconomizado: somar(mesesVida.filter((f) => f.acompanhado).map((f) => Math.max(0, f.saldo))),
      maiorSequencia: seqMensal.maior,
      maiorRitmo: Math.max(fatos.semanas.maior, ...concluidas.map((t) => (t.final.melhorSequencia && t.final.melhorSequencia.semanas) || 0)),
    },
    raridades: RARIDADES,
    usadas: chaves.size,
  };
}
