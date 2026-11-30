# Histórico de versões — FINANCEIRO.GESTÃO

Versionamento semântico (MAJOR.MINOR.PATCH). A versão vive em `js/versao.js` (fonte única).

## 1.2.0 — 2026-11-30

🎨 **Novo visual** (MINOR: experiência e navegação novas, compatíveis com os dados). Banco nativo v2 · schema v2 ·
formato de backup v1 — **sem migração**: nenhuma loja, registro, regra financeira ou regra da Jornada mudou.

**Interface**

- Identidade escura própria (índigo profundo, superfícies quase pretas e acento violeta), mobile-first. Todas as cores
  são tokens em `css/style.css` (`--bg-primary`, `--surface`, `--surface-elevated`, `--text-primary`, `--accent`,
  `--success`, `--warning`, `--danger`, `--info`, `--journey`…); um teste reprova cor literal fora deles.
- Navegação em 5 destinos — Início, Movimentos (despesas, receitas, histórico), Planejamento (orçamento, metas,
  relatórios), Jornada e Perfil (ajustes e suas páginas) — na barra inferior do celular e na lateral do PC, com abas
  de seção dentro de cada grupo e volta para o Perfil. Nenhuma rota foi removida.
- Início: saudação e mês em foco, **Disponível para gastar** como número principal (com o saldo atual e o que está
  reservado/comprometido), indicadores do mês, anel do orçamento utilizado, Jornada, metas com anéis, movimentações
  recentes e "Para onde foi o dinheiro" (barra segmentada fina + lista).
- Jornada: perfil de progresso com o emblema da patente dentro de um anel (caminho até a próxima patente), PF e nível
  em destaque; conquistas em ladrilhos compactos com estados (desbloqueada, em progresso, bloqueada, oculta,
  lendária) e detalhes ao tocar; Hall com anéis; cartão de identidade no Perfil.
- Formulários em folha inferior com alça, campos escuros com foco evidente, abas em pílula, listas de movimentação
  com seta de entrada/saída (além do sinal e da cor), metas com anel e orçamento com percentual ao lado da barra.
- Microinterações leves (entrada das telas, toque que encolhe, anéis que se preenchem); tudo respeita
  "reduzir movimento" e a opção de animações da Jornada.

**Decisões registradas**

- Gráficos: proporção contra um limite = medidor (em anel, com o número sempre escrito no centro); distribuição =
  barra segmentada fina com lista de valores (não rosca). Séries na paleta categórica validada para daltonismo contra
  a superfície nova (azul, laranja, aqua, amarelo, magenta; "Outras" em cinza).
- Contraste conferido: texto ≥ 4,5:1 nas superfícies (texto suave 4,57:1 no pior caso), botão principal 5,1:1, borda
  de campo ≥ 3:1; o violeta de ação não é usado como cor de texto (há um tom claro próprio para isso).
- A identidade é escura em qualquer aparelho; a impressão continua clara. O `manifest.webmanifest` não foi alterado
  (fora do escopo desta versão), então a tela de abertura do app instalado ainda usa as cores antigas.

## 1.1.0 — 2026-11-30

🏆 **Jornada Financeira** (sistema de progressão). Banco nativo v2 · schema v2 · formato de backup v1 (inalterado).

**Funcionalidades**

- Pontos Financeiros (PF) por hábitos saudáveis: registrar, planejar, respeitar o orçamento, economizar, guardar em
  metas e manter constância. **Nenhuma regra dá pontos por gastar**; a Jornada nunca tira pontos (orçamento
  ultrapassado fica registrado no diário com 0 PF e abre a chance de "Volta por Cima").
- Temporadas anuais (1º/jan–31/dez): ao encerrar, o resultado é congelado no **Hall da Jornada** e a temporada
  seguinte começa com 0 PF. Nenhum dado financeiro é alterado.
- Níveis (progressão frequente) e **8 patentes** próprias: I Iniciante, II Aprendiz, III Organizador, IV Controlador,
  V Estrategista, VI Arquiteto, VII Mestre e VIII Visionário.
- **35 conquistas** (contando cada nível das progressivas): comuns, raras, épicas, lendárias, progressivas (Economista,
  Construtor de Reservas, Ritmo, Realizador) e 6 ocultas; limite 1× por temporada, 1× na vida ou por nível.
- Recompensas recorrentes: mês acompanhado (+60), orçamento mantido (+120), semana acompanhada (+10), meta alcançada
  (+200). Sequência **semanal**, nunca diária: a semana conta com um lançamento dela registrado na própria semana ou
  até 7 dias depois.
- Fechamento de mês: cada mês é avaliado uma vez, 5 dias depois de terminar (prazo para lançamentos atrasados) ou na
  hora, com "Fechar mês". Depois disso o resultado fica congelado.
- Títulos escolhíveis, maestrias por área, perfil, ranking pessoal e **diário** (auditoria de cada concessão: evento,
  data, pontos, origem e temporada).
- Tela 🏆 Jornada (Visão geral, Conquistas, Diário, Perfil, Hall), cartão no Início, chip no topo (celular) e item na
  barra lateral (PC). Avisos discretos e celebração para conquistas raras ou maiores, patentes e temporadas.
- Configurações › Jornada Financeira: animações, efeitos e notificações ligados; **sons desligados** por padrão.
- Diagnóstico: item "Jornada Financeira" (uma temporada ativa, resultados congelados batem com o diário, sem pontos
  repetidos).

**Dados e migração**

- Migração 2 (não destrutiva): lojas `temporadas` (chave `ano`) e `eventosProgressao` (diário, com índice **único**
  `chave`: a mesma concessão nunca é gravada duas vezes); preferências da Jornada. Nenhuma loja financeira é tocada.
- Na primeira abertura depois da atualização, a temporada do ano atual é criada e avaliada com os dados que **já
  existiam**: meses encerrados contam, e as conquistas correspondentes são concedidas uma vez.
- Backup: os arquivos do schema 2 trazem `temporadas` e `eventosProgressao`. Backups da 1.0.0 continuam restauráveis e,
  neles, a Jornada é recalculada a partir dos dados restaurados.

**Decisões registradas**

- A Jornada só **observa** os dados financeiros: lê e deriva; nunca grava em receitas, despesas, orçamentos ou metas.
- Concessões são definitivas e idempotentes. Editar ou excluir um lançamento depois não retira nem repete pontos; um
  mês fechado não muda mais. Isso evita "farmar" (criar, apagar, criar de novo) e torna o diário auditável.
- Um mês só conta como "acompanhado" com sinais reais de registro (≥ 1 receita recebida, ≥ 6 despesas em ≥ 3
  semanas). Um mês com R$ 0 de despesas porque nada foi registrado **não** é "dentro do orçamento".
- Metas só contam como alcançadas com objetivo ≥ R$ 200, ≥ 14 dias entre criar e concluir e ≥ 50% guardado depois de
  criar. Datas de sistema (`criadoEm`), que o usuário não edita, valem onde a data digitada poderia ser manipulada,
  inclusive nas semanas acompanhadas: lançar meses atrasados ou adiantados de uma vez não cria semanas nem sequência.
- Conquistas comuns aparecem só como aviso discreto; a janela de celebração fica para conquistas raras ou maiores,
  patentes e temporadas, e nunca abre por cima de outra janela.
- Nomes, patentes e textos são originais do FINANCEIRO.GESTÃO.

## 1.0.0 — 2026-11-29

Primeira versão (V1). Banco nativo v1 · schema v1 · formato de backup v1.

**Funcionalidades**

- Receitas (recebidas/previstas, recorrente), despesas (variável/fixa, recorrente), categorias com ícone
  (criar, renomear, desativar; excluir só sem uso) e 16 categorias iniciais.
- Orçamento mensal por categoria com planejado × realizado. Situação dentro 🟢, próximo do limite 🟡 (alerta
  configurável, padrão 80%), ultrapassado 🔴 com excedente, e sem orçamento ⚠️. Prévia do impacto enquanto a despesa é
  digitada. Aviso de **despesa não planejada** com "Registrar mesmo assim". Nenhum gasto é bloqueado.
- Cópia dos limites do mês anterior, que nunca sobrescreve limites já definidos.
- Início: saldo atual, reservado em metas, comprometido com o orçamento e **disponível**; resumo do mês; categorias.
- Metas e reservas: objetivo, valor guardado (por movimentações guardar/retirar), progresso, prazo e quanto guardar
  por mês.
- Relatórios: fechamento mensal (acima, dentro e sem planejamento), receitas × despesas em 6 meses, evolução do saldo
  e despesas por categoria, cada um com tabela equivalente.
- Histórico de lançamentos com filtros (período, tipo, categoria, valor, situação) e de alterações, com antes e depois.
- Backup `.financeirobackup` com checksum SHA-256 canônico, validação completa, restauração com confirmação, cópia de
  segurança automática e desfazer.
- Diagnóstico: banco, IndexedDB, integridade dos dados, service worker, cache, atualização, armazenamento e backup, com
  relatório sem dados pessoais.
- Configurações: moeda, início do mês financeiro, alerta, saldo inicial e lembrete de backup.
- PWA offline com cache por versão conferido por SHA-256 e atualização só a pedido, com cópia antes. Convive com o
  Salão.gestão na mesma origem.

**Decisões registradas**

- Valores em centavos inteiros; datas como texto `AAAA-MM-DD`; nenhum `innerHTML`; CSP estrita; sem dependências.
- `categoriaId` em vez de `categoria` nos registros: é o id da categoria, então renomear não altera lançamentos.
- "Saldo inicial" nas configurações, porque sem ele o "saldo atual" não bate com o banco de quem já tinha dinheiro antes
  do primeiro lançamento.
- Guardar numa meta não é despesa: o valor fica no saldo como "reservado".
