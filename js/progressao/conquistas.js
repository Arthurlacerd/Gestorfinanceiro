// Catálogo da Jornada: recompensas recorrentes e conquistas (comuns, raras, épicas, lendárias, progressivas e ocultas).
//
// Cada conquista diz COMO é medida (medir(fatos) → valor atual) e o LIMITE de execução:
//   escopo "temporada"  → no máximo 1 vez por temporada (chave: id@ano)
//   escopo "vida"       → no máximo 1 vez na vida (chave: id@vida)
//   progressiva         → cada nível no máximo 1 vez por temporada (chave: id#nivel@ano)
// Recompensas recorrentes: 1 vez por mês fechado (chave: id@AAAA-MM) ou por meta (chave: meta_alcancada@meta-ID).
// A chave é única no banco: repetir uma ação (criar, apagar, criar de novo) nunca gera PF duplicado.
//
// Nada aqui premia gastar. Premiamos organização, planejamento, disciplina, economia, construção de reservas e
// consistência — sempre com base em dados registrados (ver progressao/fatos.js).

export const RARIDADES = {
  comum: { nome: "Comum", emoji: "🟢", ordem: 1 },
  rara: { nome: "Rara", emoji: "🔵", ordem: 2 },
  epica: { nome: "Épica", emoji: "🟣", ordem: 3 },
  lendaria: { nome: "Lendária", emoji: "🟡", ordem: 4 },
};

export const MAESTRIAS = {
  organizacao: { nome: "Organização", icone: "🧠", descricao: "Registrar, organizar e proteger os dados" },
  planejamento: { nome: "Planejamento", icone: "🎯", descricao: "Definir objetivos e decidir antes de gastar" },
  disciplina: { nome: "Disciplina", icone: "🛡️", descricao: "Respeitar os limites definidos" },
  economia: { nome: "Economia", icone: "💰", descricao: "Fazer sobrar dinheiro no fim do mês" },
  construcao: { nome: "Construção", icone: "🏦", descricao: "Formar reservas e patrimônio" },
  consistencia: { nome: "Consistência", icone: "🔥", descricao: "Manter os bons hábitos mês após mês" },
};

export const ESCOPOS = { temporada: "1× por temporada", vida: "1× na vida", progressiva: "Progressiva · por temporada" };

/** Recompensas recorrentes (não são conquistas: acontecem a cada mês fechado ou a cada meta concluída). */
export const RECOMPENSAS = {
  mes_acompanhado: { id: "mes_acompanhado", nome: "Mês acompanhado", icone: "📅", pontos: 60, maestria: "consistencia", evento: "MES_FECHADO", origem: "fechamento_mensal",
    descricao: "Cada mês fechado com receitas e despesas registradas ao longo do mês." },
  mes_no_orcamento: { id: "mes_no_orcamento", nome: "Orçamento mantido", icone: "🛡️", pontos: 120, maestria: "disciplina", evento: "MES_DENTRO_ORCAMENTO", origem: "fechamento_mensal",
    descricao: "Cada mês fechado sem nenhuma categoria acima do limite e com o gasto total dentro do planejado." },
  semana_acompanhada: { id: "semana_acompanhada", nome: "Semana acompanhada", icone: "🗓️", pontos: 10, maestria: "consistencia", evento: "SEMANA_ACOMPANHADA", origem: "lancamentos",
    descricao: "Cada semana com pelo menos um lançamento registrado nela ou até 7 dias depois (uma vez por semana: não é preciso abrir o app todo dia)." },
  meta_alcancada: { id: "meta_alcancada", nome: "Meta alcançada", icone: "🏁", pontos: 200, maestria: "planejamento", evento: "META_ALCANCADA", origem: "metas",
    descricao: "Cada meta concluída de verdade (uma vez por meta)." },
};

const simples = (o) => ({ alvo: 1, formato: "numero", oculta: false, ...o, tipo: "simples" });
const progressiva = (o) => ({ formato: "numero", oculta: false, escopo: "temporada", ...o, tipo: "progressiva" });

export const CONQUISTAS = [
  // 🟢 COMUNS — pequenas ações que abrem a temporada
  simples({ id: "primeiro_passo", nome: "Primeiro Passo", icone: "👣", raridade: "comum", maestria: "organizacao", escopo: "temporada", evento: "RECEITA_REGISTRADA", origem: "lancamentos", pontos: 25,
    descricao: "Registrar a primeira receita da temporada.", frase: "Todo controle começa sabendo quanto entra.", medir: (f) => f.receitas }),
  simples({ id: "primeiro_controle", nome: "Primeiro Controle", icone: "🧾", raridade: "comum", maestria: "organizacao", escopo: "temporada", evento: "DESPESA_REGISTRADA", origem: "lancamentos", pontos: 25,
    descricao: "Registrar a primeira despesa da temporada.", frase: "Cada despesa registrada é uma decisão consciente.", medir: (f) => f.despesas }),
  simples({ id: "organizador", nome: "Organizador", icone: "📊", raridade: "comum", maestria: "organizacao", escopo: "temporada", evento: "ORCAMENTO_CRIADO", origem: "orcamentos", pontos: 50,
    descricao: "Definir o limite de pelo menos 3 categorias em um mês.", frase: "Seu mês ganhou forma.", medir: (f) => f.mesesComOrcamento }),
  simples({ id: "objetivo_definido", nome: "Objetivo Definido", icone: "🎯", raridade: "comum", maestria: "planejamento", escopo: "temporada", evento: "META_CRIADA", origem: "metas", pontos: 50,
    descricao: "Criar uma meta de pelo menos R$ 100.", frase: "Um objetivo claro é meio caminho andado.", medir: (f) => f.metasCriadas }),
  simples({ id: "primeiro_deposito", nome: "Primeiro Depósito", icone: "🪙", raridade: "comum", maestria: "construcao", escopo: "temporada", evento: "RESERVA_AUMENTADA", origem: "reservas", pontos: 50,
    descricao: "Guardar dinheiro numa meta depois de criá-la.", frase: "Guardar é pagar primeiro a você mesmo.", medir: (f) => f.depositos }),
  simples({ id: "cofre_em_dia", nome: "Cofre em Dia", icone: "💾", raridade: "comum", maestria: "organizacao", escopo: "temporada", evento: "BACKUP_EXPORTADO", origem: "backup", pontos: 50,
    descricao: "Exportar um backup dos seus dados.", frase: "Dados protegidos, jornada protegida.", medir: (f) => f.backups }),

  // 🔵 RARAS — exigem acompanhar o mês inteiro
  simples({ id: "mes_organizado", nome: "Mês Organizado", icone: "📅", raridade: "rara", maestria: "consistencia", escopo: "temporada", evento: "MES_FECHADO", origem: "fechamento_mensal", pontos: 150,
    descricao: "Fechar um mês acompanhado: receitas e despesas registradas ao longo do mês.", frase: "Você manteve o controle este mês.", medir: (f) => f.mesesAcompanhados }),
  simples({ id: "no_controle", nome: "No Controle", icone: "🛡️", raridade: "rara", maestria: "disciplina", escopo: "temporada", evento: "MES_DENTRO_ORCAMENTO", origem: "fechamento_mensal", pontos: 250,
    descricao: "Fechar um mês acompanhado sem ultrapassar nenhum orçamento.", frase: "O plano saiu do papel e chegou ao fim do mês.", medir: (f) => f.mesesDentro }),
  simples({ id: "disciplina", nome: "Disciplina", icone: "🎖️", raridade: "rara", maestria: "disciplina", escopo: "temporada", evento: "SEQUENCIA_COMPLETADA", origem: "sequencia", pontos: 500, alvo: 3, formato: "meses",
    descricao: "Ficar dentro do orçamento por 3 meses seguidos.", frase: "Três meses de palavra cumprida consigo mesmo.", medir: (f) => f.seqDentro }),

  // 🟣 ÉPICAS — evolução significativa
  simples({ id: "construtor", nome: "Construtor", icone: "🏗️", raridade: "epica", maestria: "planejamento", escopo: "temporada", evento: "META_ALCANCADA", origem: "metas", pontos: 750,
    descricao: "Concluir uma meta de pelo menos R$ 200, construída ao longo de 14 dias ou mais.", frase: "Você transformou um objetivo em realidade.", medir: (f) => f.metasAlcancadas.length }),
  simples({ id: "reserva_criada", nome: "Reserva Criada", icone: "🏦", raridade: "epica", maestria: "construcao", escopo: "vida", evento: "RESERVA_AUMENTADA", origem: "reservas", pontos: 400, alvo: 100000, formato: "moeda",
    descricao: "Ter R$ 1.000 guardados em metas.", frase: "Seu primeiro mil está protegido.", medir: (f) => f.totalReservado }),
  simples({ id: "consistencia", nome: "Consistência", icone: "🔥", raridade: "epica", maestria: "consistencia", escopo: "temporada", evento: "SEQUENCIA_COMPLETADA", origem: "sequencia", pontos: 1000, alvo: 6, formato: "meses",
    descricao: "Ficar dentro do orçamento por 6 meses seguidos.", frase: "Meio ano de disciplina. Isso já é quem você é.", medir: (f) => f.seqDentro }),

  // 🟡 LENDÁRIAS — grandes marcos (as de temporada só fecham perto do fim do ano)
  simples({ id: "ano_sob_controle", nome: "Ano Sob Controle", icone: "🏛️", raridade: "lendaria", maestria: "consistencia", escopo: "temporada", evento: "MES_FECHADO", origem: "fechamento_mensal", pontos: 2000, alvo: 12, formato: "meses",
    descricao: "Acompanhar todos os 12 meses da temporada.", frase: "Um ano inteiro com o dinheiro à vista.", medir: (f) => f.mesesAcompanhados }),
  simples({ id: "grande_reserva", nome: "Grande Reserva", icone: "💎", raridade: "lendaria", maestria: "construcao", escopo: "vida", evento: "META_ALCANCADA", origem: "reservas", pontos: 1200,
    descricao: "Concluir uma meta de reserva de emergência de pelo menos R$ 1.000.", frase: "Você construiu sua rede de segurança.", medir: (f) => f.grandesReservas }),
  simples({ id: "mestre_planejamento", nome: "Mestre do Planejamento", icone: "🧭", raridade: "lendaria", maestria: "planejamento", escopo: "temporada", evento: "SEQUENCIA_COMPLETADA", origem: "sequencia", pontos: 2500, alvo: 12, formato: "meses",
    descricao: "12 meses seguidos com o orçamento definido ANTES de o mês começar, e acompanhado.", frase: "Planejar virou parte de quem você é.", medir: (f) => f.seqPlanejado }),

  // PROGRESSIVAS — evoluem em níveis durante a temporada
  progressiva({ id: "economista", nome: "Economista", icone: "💰", maestria: "economia", evento: "ECONOMIA_ACUMULADA", origem: "fechamento_mensal", formato: "moeda",
    niveis: [{ alvo: 30000, pontos: 50, raridade: "comum" }, { alvo: 150000, pontos: 150, raridade: "rara" }, { alvo: 400000, pontos: 350, raridade: "epica" }, { alvo: 1000000, pontos: 750, raridade: "lendaria" }],
    descricao: "Somar o que sobrou nos meses acompanhados da temporada (receitas − despesas).", frase: "Cada real que sobra é um real que trabalha para você.", medir: (f) => f.economia }),
  progressiva({ id: "construtor_reservas", nome: "Construtor de Reservas", icone: "🧱", maestria: "construcao", evento: "RESERVA_AUMENTADA", origem: "reservas", formato: "moeda",
    niveis: [{ alvo: 25000, pontos: 50, raridade: "comum" }, { alvo: 100000, pontos: 200, raridade: "rara" }, { alvo: 300000, pontos: 500, raridade: "epica" }, { alvo: 600000, pontos: 900, raridade: "lendaria" }],
    descricao: "Guardar dinheiro nas metas durante a temporada (guardado − retirado).", frase: "Tijolo por tijolo, sua reserva cresce.", medir: (f) => f.reservas }),
  progressiva({ id: "ritmo", nome: "Ritmo", icone: "📆", maestria: "consistencia", evento: "SEQUENCIA_COMPLETADA", origem: "sequencia", formato: "semanas",
    niveis: [{ alvo: 4, pontos: 50, raridade: "comum" }, { alvo: 12, pontos: 150, raridade: "rara" }, { alvo: 26, pontos: 400, raridade: "epica" }, { alvo: 52, pontos: 800, raridade: "lendaria" }],
    descricao: "Semanas seguidas com lançamentos registrados (uma vez por semana já basta).", frase: "Constância vale mais que intensidade.", medir: (f) => f.semanas.maior }),
  progressiva({ id: "realizador", nome: "Realizador", icone: "🏁", maestria: "planejamento", evento: "META_ALCANCADA", origem: "metas", formato: "metas",
    niveis: [{ alvo: 2, pontos: 250, raridade: "rara" }, { alvo: 4, pontos: 500, raridade: "epica" }],
    descricao: "Concluir metas durante a temporada.", frase: "Um objetivo depois do outro.", medir: (f) => f.metasAlcancadas.length }),

  // 🔒 OCULTAS — só aparecem quando acontecem
  simples({ id: "guardiao_orcamento", nome: "Guardião do Orçamento", icone: "⚔️", raridade: "epica", maestria: "disciplina", escopo: "temporada", evento: "SEQUENCIA_COMPLETADA", origem: "sequencia", pontos: 500, alvo: 3, formato: "meses", oculta: true,
    descricao: "3 meses seguidos dentro do orçamento sem nenhum gasto fora do planejamento.", frase: "Nada escapou do seu plano.", medir: (f) => f.seqGuardiao }),
  simples({ id: "volta_por_cima", nome: "Volta por Cima", icone: "↩️", raridade: "rara", maestria: "disciplina", escopo: "temporada", evento: "ORCAMENTO_ULTRAPASSADO", origem: "fechamento_mensal", pontos: 300, oculta: true,
    descricao: "Depois de um mês com orçamento ultrapassado, fechar o mês seguinte dentro do orçamento.", frase: "Errar faz parte. Corrigir a rota é o que conta.", medir: (f) => f.voltaPorCima }),
  simples({ id: "previdente", nome: "Previdente", icone: "🔭", raridade: "rara", maestria: "planejamento", escopo: "temporada", evento: "ORCAMENTO_CRIADO", origem: "orcamentos", pontos: 300, alvo: 3, formato: "meses", oculta: true,
    descricao: "Definir o orçamento de 3 meses antes de eles começarem.", frase: "Você decidiu antes de gastar.", medir: (f) => f.previdente }),
  simples({ id: "colchao", nome: "Colchão de Segurança", icone: "🛟", raridade: "epica", maestria: "construcao", escopo: "vida", evento: "RESERVA_AUMENTADA", origem: "reservas", pontos: 800, formato: "moeda", oculta: true,
    descricao: "Ter guardado em metas o equivalente a 3 meses de despesas.", frase: "Três meses de tranquilidade guardados.", medir: (f) => f.colchao }),
  simples({ id: "mes_azul", nome: "Mês Azul", icone: "💙", raridade: "rara", maestria: "economia", escopo: "temporada", evento: "MES_FECHADO", origem: "fechamento_mensal", pontos: 200, oculta: true,
    descricao: "Fechar um mês acompanhado guardando pelo menos 20% das receitas.", frase: "Um quinto do que entrou ficou com você.", medir: (f) => f.mesesAzuis }),
  simples({ id: "fim_de_ano", nome: "Fim de Ano no Controle", icone: "🎄", raridade: "rara", maestria: "disciplina", escopo: "temporada", evento: "MES_DENTRO_ORCAMENTO", origem: "fechamento_mensal", pontos: 400, oculta: true,
    descricao: "Fechar dezembro dentro do orçamento.", frase: "As festas passaram; o plano ficou.", medir: (f) => f.natal }),
];

export const conquistaPorId = (id) => CONQUISTAS.find((c) => c.id === id) || null;

/** Todos os itens desbloqueáveis (cada nível de uma progressiva conta como um item). */
export function itensDoCatalogo() {
  const itens = [];
  for (const c of CONQUISTAS) {
    if (c.tipo === "progressiva") c.niveis.forEach((n, i) => itens.push({ conquista: c, nivel: i + 1, chaveBase: `${c.id}#${i + 1}`, pontos: n.pontos, raridade: n.raridade, escopo: c.escopo }));
    else itens.push({ conquista: c, nivel: null, chaveBase: c.id, pontos: c.pontos, raridade: c.raridade, escopo: c.escopo });
  }
  return itens;
}

/** Medida de uma conquista: { atual, alvo } (alvo null = ainda não mensurável). */
export function medir(conquista, fatos) {
  const m = conquista.medir(fatos);
  if (m && typeof m === "object") return { atual: m.atual, alvo: m.alvo };
  return { atual: m, alvo: conquista.tipo === "simples" ? conquista.alvo : null };
}

/** PF máximos por maestria numa temporada (para as barras de Maestria). */
export function potencialPorMaestria(mesesNaTemporada = 12, metasReferencia = 3) {
  const p = Object.fromEntries(Object.keys(MAESTRIAS).map((k) => [k, 0]));
  for (const it of itensDoCatalogo()) if (it.escopo !== "vida") p[it.conquista.maestria] += it.pontos;
  p.consistencia += RECOMPENSAS.mes_acompanhado.pontos * mesesNaTemporada;
  p.disciplina += RECOMPENSAS.mes_no_orcamento.pontos * mesesNaTemporada;
  p.planejamento += RECOMPENSAS.meta_alcancada.pontos * metasReferencia;
  p.consistencia += RECOMPENSAS.semana_acompanhada.pontos * 52;
  return p;
}
