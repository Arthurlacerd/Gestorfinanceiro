// Configuração inicial do aplicativo: categorias e configurações criadas na primeira abertura (migração 1).
// Mudar esta lista NÃO altera bancos já existentes: dados de quem já usa o app só mudam por migração nova.

export const CATEGORIAS_PADRAO = [
  { nome: "Alimentação", tipo: "despesa", icone: "🍔" },
  { nome: "Mercado", tipo: "despesa", icone: "🛒" },
  { nome: "Gasolina", tipo: "despesa", icone: "⛽" },
  { nome: "Transporte", tipo: "despesa", icone: "🚌" },
  { nome: "Moradia", tipo: "despesa", icone: "🏠" },
  { nome: "Contas", tipo: "despesa", icone: "💡" },
  { nome: "Saúde", tipo: "despesa", icone: "💊" },
  { nome: "Educação", tipo: "despesa", icone: "📚" },
  { nome: "Lazer", tipo: "despesa", icone: "🎮" },
  { nome: "Compras", tipo: "despesa", icone: "🛍️" },
  { nome: "Outras despesas", tipo: "despesa", icone: "📦" },
  { nome: "Salário", tipo: "receita", icone: "💼" },
  { nome: "Renda extra", tipo: "receita", icone: "➕" },
  { nome: "Freelance", tipo: "receita", icone: "💻" },
  { nome: "Transferência recebida", tipo: "receita", icone: "🔁" },
  { nome: "Outras receitas", tipo: "receita", icone: "💰" },
];

/**
 * Configurações criadas pela migração 1 (1.0.0). Lista CONGELADA: a migração 1 já foi publicada e não pode mudar.
 * Configurações novas entram por migração nova (ex.: CONFIG_JORNADA, migração 2).
 */
export const CONFIG_V1 = {
  moeda: "BRL",
  diaInicioMes: 1, // dia em que o mês financeiro começa (1 = mês do calendário)
  percentualAlerta: 80, // a partir de quantos % do limite a categoria fica "próxima do limite" 🟡
  saldoInicial: 0, // centavos: saldo que já existia antes do primeiro lançamento
  lembreteBackupDias: 7, // avisar quando o último backup exportado tiver mais de N dias (0 = não avisar)
};

/** Preferências da Jornada Financeira (1.1): animações e notificações ligadas, sons desligados. */
export const CONFIG_JORNADA = {
  jornadaAnimacoes: true,
  jornadaEfeitos: true, // celebração ao desbloquear conquistas e patentes
  jornadaNotificacoes: true, // avisos discretos (+PF) no canto da tela
  jornadaSons: false,
  jornadaTitulo: null, // título exibido (id de progressao/titulos.js) ou nenhum
};

/** Configurações do usuário (valores iniciais). As regras de cada uma estão em nucleo/validacao.js › REGRAS_CONFIG. */
export const CONFIG_PADRAO = { ...CONFIG_V1, ...CONFIG_JORNADA };

/** Chaves internas (não são configuração do usuário e não vão no backup). */
export const CHAVES_INTERNAS = ["schemaVersao", "historicoMigracoes", "ultimoBackupEm", "instaladoEm", "versoesUsadas"];
