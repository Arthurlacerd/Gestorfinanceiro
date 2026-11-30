// Vocabulário da Jornada Financeira: tipos de evento, origens e tipos de registro do diário.
// Um evento descreve O QUE aconteceu na vida financeira (fatos dos dados existentes). O motor de progressão avalia
// os eventos e decide se algo é concedido. Nada aqui grava ou lê dados.

export const EVENTOS = {
  RECEITA_REGISTRADA: { icone: "💼", rotulo: "Receita registrada" },
  DESPESA_REGISTRADA: { icone: "🧾", rotulo: "Despesa registrada" },
  ORCAMENTO_CRIADO: { icone: "📊", rotulo: "Orçamento definido" },
  META_CRIADA: { icone: "🎯", rotulo: "Meta criada" },
  META_ALCANCADA: { icone: "🏁", rotulo: "Meta alcançada" },
  RESERVA_AUMENTADA: { icone: "🏦", rotulo: "Reserva aumentada" },
  MES_FECHADO: { icone: "📅", rotulo: "Mês fechado" },
  MES_DENTRO_ORCAMENTO: { icone: "🛡️", rotulo: "Orçamento mantido" },
  ORCAMENTO_ULTRAPASSADO: { icone: "🔴", rotulo: "Orçamento ultrapassado" },
  ECONOMIA_ACUMULADA: { icone: "💰", rotulo: "Economia acumulada" },
  SEQUENCIA_COMPLETADA: { icone: "🔥", rotulo: "Sequência completada" },
  SEMANA_ACOMPANHADA: { icone: "🗓️", rotulo: "Semana acompanhada" },
  BACKUP_EXPORTADO: { icone: "💾", rotulo: "Backup exportado" },
  PATENTE_ALCANCADA: { icone: "⬆️", rotulo: "Nova patente" },
  TEMPORADA_INICIADA: { icone: "🚩", rotulo: "Temporada iniciada" },
  TEMPORADA_CONCLUIDA: { icone: "🏛️", rotulo: "Temporada concluída" },
};

/** De onde vem cada concessão (auditoria: "Origem: fechamento_mensal"). */
export const ORIGENS = {
  lancamentos: "Lançamentos",
  orcamentos: "Orçamento",
  metas: "Metas",
  reservas: "Reservas",
  fechamento_mensal: "Fechamento mensal",
  sequencia: "Sequência",
  backup: "Backup",
  temporada: "Ciclo da temporada",
};

/** Tipos de registro no diário da Jornada (loja eventosProgressao). */
export const TIPOS_REGISTRO = {
  conquista: "Conquista",
  recompensa: "Recompensa",
  fechamento: "Fechamento de mês",
  patente: "Patente",
  temporada: "Temporada",
};
