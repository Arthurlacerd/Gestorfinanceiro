# FINANCEIRO.GESTÃO

Gestor financeiro **pessoal e local**. É um PWA *offline-first*: os dados ficam somente no aparelho (IndexedDB), o app
funciona sem internet e não depende de servidor, conta, API externa ou serviço de terceiros.

> **O diferencial:** não basta registrar quanto foi gasto. O app compara o que você **planejou** com o que você
> **realizou** e mostra a situação de cada categoria, sem julgar e sem bloquear nenhum gasto.
>
> Orçamento de Gasolina: R$ 290,00 · Gasto: R$ 300,00 · Excedente: R$ 10,00 → **🔴 ORÇAMENTO ULTRAPASSADO**

- **Versão atual:** veja `js/versao.js` (fonte única da versão) e `docs/CHANGELOG.md`.
- **🏆 Jornada Financeira (1.1.0):** pontos, níveis, patentes, conquistas e temporadas por hábitos financeiros
  saudáveis — nunca por gastar. Veja a seção 13.
- **🎨 Identidade visual (1.2.0):** escura, mobile-first, com navegação em 5 destinos. Veja a seção 14.
- **Neste repositório:** só o FINANCEIRO.GESTÃO, na raiz. Publicado no GitHub Pages do mesmo usuário, ele divide a
  origem com o Salão.gestão; os dados e caches continuam isolados (veja *Convivência com o Salão.gestão*).

---

## 1. Objetivo e regras do produto

O app controla receitas, despesas, orçamento mensal por categoria, metas e reservas, saldo, fechamento mensal,
histórico, relatórios, backup e restauração.

**Princípio fundamental:** o usuário define o planejamento, e o sistema só compara e informa. Por isso:

- nunca impede uma compra nem o registro de uma despesa: uma despesa acima do limite é gravada normalmente e o
  excesso é mostrado;
- uma despesa em categoria sem orçamento abre o aviso **⚠️ DESPESA NÃO PLANEJADA** com o botão **Registrar mesmo assim**;
- nunca apaga despesas excedentes e nunca altera o orçamento para esconder um excesso;
- nenhuma regra recalcula ou reescreve registros antigos: as situações (dentro/excedido) são calculadas na hora,
  a partir dos registros;
- toda gravação vai para o **histórico de alterações**, com o antes e o depois. Isso inclui orçamento de mês passado,
  que pede confirmação.

### Situação de uma categoria no mês

| Indicador | Quando | Exemplo |
|---|---|---|
| 🟢 Dentro do orçamento | gasto abaixo do percentual de alerta | R$ 250 de R$ 400: R$ 150 disponíveis |
| 🟡 Próximo do limite | gasto ≥ alerta (padrão **80%**, configurável) e ≤ limite | R$ 120 de R$ 150: R$ 30 disponíveis |
| 🔴 Orçamento ultrapassado | gasto **>** limite | R$ 300 de R$ 290: +R$ 10 acima do limite |
| ⚠️ Sem orçamento | categoria com gasto e sem limite no mês | despesa não planejada |

O 🟡 é uma situação **dentro do orçamento** com aviso de proximidade. Exemplo: R$ 250 de R$ 290 dá situação
"dentro", R$ 40 disponíveis e indicador 🟡, porque 86% já passou do alerta de 80%. Um limite de **R$ 0** significa
"não pretendo gastar nesta categoria", e qualquer gasto nela é excesso.

### Saldo e dinheiro livre

| Conceito | Conta |
|---|---|
| Saldo do mês | receitas recebidas no mês − despesas do mês |
| Saldo atual | saldo inicial + receitas recebidas até hoje − despesas até hoje |
| Reservado | soma do valor guardado nas metas: o dinheiro continua no saldo, mas não é livre |
| Comprometido | o que falta gastar do orçamento do mês atual + despesas já lançadas com data futura |
| **Disponível** | saldo atual − reservado − comprometido (pode ficar negativo, e o app mostra) |

Receitas **previstas** não entram no saldo; aparecem como "a receber". Guardar dinheiro numa meta **não** é despesa.

---

## 2. Estrutura

```
(raiz do repositório)
├── index.html              moldura mínima (CSP estrita) — a interface é montada pelo JavaScript
├── manifest.webmanifest    PWA (sem "id": a identidade é a pasta do app)
├── sw.js                   service worker: cache por versão, offline, atualização segura
├── css/                    style.css (TOKENS: única fonte de cores · base · moldura · navegação) → componentes.css
│                           → dashboard.css (telas e gráficos) → jornada.css
├── js/
│   ├── versao.js           FONTE ÚNICA da versão + lista de cache e SHA-256 (gerados pelo build)
│   ├── app.js              ponto de entrada (garante versao.js e carrega a inicialização)
│   ├── inicializacao.js    banco → migrações → configurações → service worker → telas
│   ├── router.js · telas.js     rotas por hash (#/despesas?mes=2026-11)
│   ├── progressao/         JORNADA: lógica pura (eventos, níveis, patentes, temporadas, sequências, fatos,
│   │                       conquistas, títulos, motor, ciclo) — sem DOM e sem banco; testada no Node
│   ├── nucleo/             LÓGICA pura (sem DOM, sem banco; testada no Node)
│   │   ├── dinheiro.js     centavos inteiros, leitura e formatação de valores
│   │   ├── datas.js        datas AAAA-MM-DD, mês financeiro, troca de mês
│   │   ├── orcamento.js    planejado × realizado, situação por categoria
│   │   ├── saldo.js        saldo, comprometido, disponível
│   │   ├── metas.js · fechamento.js · validacao.js · backup_formato.js
│   ├── data/               DADOS (IndexedDB) e CONFIGURAÇÃO
│   │   ├── database.js     abertura, transações, cópias de segurança
│   │   ├── migracoes.js    migrações numeradas e não destrutivas
│   │   ├── padroes.js      categorias e configurações iniciais
│   │   ├── receitas.js · despesas.js · lancamentos.js · categorias.js · orcamentos.js · metas.js
│   │   ├── historico.js · configuracoes.js · consultas.js
│   │   ├── backup.js       exportar, validar, restaurar, cópias
│   │   ├── atualizacao.js  service worker e atualização do código
│   │   ├── jornada.js      Jornada: lê os dados, roda o motor e grava o diário (uma transação, sem duplicar)
│   │   └── diagnostico.js
│   └── ui/                 INTERFACE (DOM seguro, sem innerHTML)
│       ├── dom.js · componentes.js · icones.js · shell.js · graficos.js
│       └── dashboard.js · receitas.js · despesas.js · orcamento.js · metas.js · relatorios.js
│           historico.js · configuracoes.js · categorias.js · backup.js · diagnostico.js
│           jornada.js (tela 🏆) · celebracao.js (avisos e celebração) · som.js (sons opcionais)
├── assets/icons/           ícones (SVG fonte + PNG gerados)
├── tools/                  construir.mjs (build/validação) · servir.mjs (servidor local) · gerar_icones.mjs
├── tests/                  unit/ (node:test, sem navegador) · e2e/ (Chromium via Playwright)
└── docs/CHANGELOG.md
```

Separação: **lógica** (`js/nucleo`), **dados** (`js/data`), **interface** (`js/ui`), **configuração**
(`js/data/padroes.js`, `js/data/configuracoes.js`) e **backup** (`js/nucleo/backup_formato.js`, `js/data/backup.js`).

---

## 3. Instalação e execução local

Requisito: **Node 20+** (só a biblioteca padrão; nenhum `npm install`). Os testes de navegador também precisam do
Playwright com Chromium.

```bash
cd financeiro.gestao
node tools/servir.mjs            # abre em http://localhost:8080/
```

`localhost` conta como contexto seguro: o service worker (offline) e o IndexedDB funcionam. O servidor escuta só em
`127.0.0.1` e serve só os arquivos do app. Os dados ficam no navegador, não no servidor. Qualquer servidor estático
também serve, por exemplo `python3 -m http.server 8080` dentro da pasta.

**Instalar como aplicativo:** no Chrome ou Edge, use "Instalar aplicativo". No Android, "Adicionar à tela inicial".
No celular, o app precisa estar publicado em **HTTPS**, por exemplo no GitHub Pages. Por `http://IP-do-computador` o
navegador desliga o modo offline.

**Dados:** cada navegador e cada aparelho têm o próprio banco. Para levar os dados a outro aparelho, use
**Exportar backup** num e **Importar backup** no outro.

---

## 4. Arquitetura

- **HTML5 + CSS3 + JavaScript moderno (módulos ES)**, sem framework, sem empacotador e sem dependência externa. Os
  arquivos do repositório são exatamente os publicados.
- **Interface 100% montada por DOM seguro** (`js/ui/dom.js`). Todo texto entra como nó de texto, então uma descrição
  como `<img onerror=…>` aparece escrita e não executa. O código não usa `innerHTML`, `eval` nem `new Function`, e um
  teste estático confere.
- **CSP estrita** no `index.html`: só scripts e estilos do próprio app; nenhuma conexão externa (`connect-src 'self'`).
- **Valores em centavos inteiros** (R$ 10,50 = `1050`). Somas e comparações nunca usam ponto flutuante: `0.1 + 0.2` é
  recusado como valor. A interface só converte para reais na hora de exibir.
- **Datas como texto `AAAA-MM-DD`**, com contas de mês feitas sobre números inteiros, então o resultado não depende do
  fuso horário.
- **Mês financeiro configurável:** com início no dia 5, "Novembro" vai de 05/11 a 04/12. Mudar o dia reagrupa os
  relatórios e não altera nenhum registro.
- **Navegação:** barra inferior no celular, em que a aba atual mostra o nome e as outras só o ícone, com nome para leitor
  de tela. No PC, a barra fica na lateral. Tema claro/escuro automático.
- **Gráficos** em HTML/CSS/SVG (`js/ui/graficos.js`), com paleta validada para daltonismo. Cada gráfico tem dica no
  mouse/foco e uma **tabela** equivalente ("Ver tabela").

---

## 5. Banco de dados (IndexedDB `financeiro_gestao`)

| Loja | Campos principais | Índices |
|---|---|---|
| `categorias` | id, nome, tipo (`receita`/`despesa`), ativo, icone, ordem, criadoEm, atualizadoEm | tipo |
| `receitas` | id, descricao, valor, categoriaId, data, tipo (`recebida`/`prevista`), recorrente, observacao, criadoEm, atualizadoEm | data, categoriaId |
| `despesas` | id, descricao, valor, categoriaId, data, tipo (`variavel`/`fixa`), recorrente, observacao, orcamentoRelacionado, criadoEm, atualizadoEm | data, categoriaId |
| `orcamentos` | id, ano, mes, categoriaId, limite, observacao, criadoEm, atualizadoEm | mes, **mesCategoria (único)**, categoriaId |
| `metas` | id, nome, valorObjetivo, valorAtual, dataInicio, dataObjetivo, categoria, status, observacao, criadoEm, atualizadoEm | status |
| `movimentosMeta` | id, metaId, tipo (`aporte`/`retirada`), valor, data, observacao, criadoEm | metaId, data |
| `historico` | id, quando, entidade, entidadeId, acao, resumo, antes, depois | quando, entidade |
| `configuracoes` | chave, valor | — |
| `copias` | id, criadoEm, motivo, versaoApp, schema, contagem, checksum, bytes, conteudo | criadoEm |
| `temporadas` *(v2)* | **ano** (chave), dataInicio, dataFim, status (`ativa`/`concluida`), criadoEm, encerradaEm, final (resultado congelado) | status |
| `eventosProgressao` *(v2)* | id, chave, temporada, tipo, evento, origem, itemId, nivel, ref, pontos, titulo, descricao, dados, quando | **chave (único)**, temporada, quando |

- Todos os valores monetários (`valor`, `limite`, `valorObjetivo`, `valorAtual`, `saldoInicial`) são **centavos inteiros**.
- `categoriaId` guarda o **id** da categoria, o campo "categoria" da especificação. Renomear uma categoria não altera
  nenhum lançamento. Uma categoria em uso não pode ser excluída, só desativada.
- `orcamentoRelacionado` registra o orçamento vigente **quando a despesa foi gravada**, ou `null` se ela não foi
  planejada. É um registro histórico: criar um orçamento depois não reescreve despesas antigas.
- `valorAtual` de uma meta só muda por **movimentação** (guardar ou retirar), e o diagnóstico e a restauração conferem
  que ele bate com a soma das movimentações.
- Configurações do usuário: `moeda`, `diaInicioMes`, `percentualAlerta`, `saldoInicial`, `lembreteBackupDias` e, desde
  a 1.1.0, `jornadaAnimacoes`, `jornadaEfeitos`, `jornadaNotificacoes`, `jornadaSons` e `jornadaTitulo`.
  Chaves internas do aparelho (`schemaVersao`, `historicoMigracoes`, `ultimoBackupEm`, `instaladoEm`, `versoesUsadas`)
  **não** vão no backup.
- **Mesma origem que o Salão.gestão:** o nome do banco, os caches (`financeiro-gestao-*`) e a única chave de
  `sessionStorage` (`financeiro_recarga_shell`) são exclusivos. O app não usa `localStorage`.

### Migrações (`js/data/migracoes.js`)

Cada migração é numerada (1, 2, 3…) e **nunca destrutiva**. Ela pode ter:

- `estrutura(db, tx)`: cria lojas e índices. A versão **nativa** do banco é o maior número com `estrutura`;
- `dados(t, ctx)`: transforma registros numa transação própria (tudo ou nada). A versão **lógica** é o `schema`;
- `backup(dados)`: converte backups antigos para a estrutura nova, para que um backup antigo continue restaurável.

Garantias, conferidas pelo build e pelos testes:

- antes de mudar a **estrutura** de um banco existente, o app grava uma **cópia de segurança** dos dados no formato
  antigo; antes de migrar **dados**, grava outra;
- uma versão antiga do app **não abre** um banco mais novo: mostra "Atualize o aplicativo" e não altera nada;
- migração que apaga loja, índice ou dados é reprovada pelo build;
- cada migração aplicada fica no histórico.

Migrações publicadas: **1** (estrutura inicial, 1.0.0) e **2** (Jornada Financeira: lojas `temporadas` e
`eventosProgressao` + preferências, 1.1.0). Para criar a migração 3: adicione `{ versao: 3, descricao, estrutura?,
dados?, backup }` ao fim da lista, atualize `banco`/`schema` em `js/versao.js`, acrescente as tabelas novas do backup
em `TABELAS_POR_SCHEMA` (`js/nucleo/backup_formato.js`) e rode o build. As migrações publicadas não mudam: a lista de
configurações da migração 1 está congelada em `CONFIG_V1`.

---

## 6. Sistema de backup

**Formato `.financeirobackup`** (JSON legível):

```json
{ "formato": "financeiro.gestao/backup", "versaoFormato": 1, "aplicativo": "FINANCEIRO.GESTÃO",
  "versaoApp": "1.1.0", "schema": 2, "banco": 2, "criadoEm": "2026-11-30T21:30:00.000Z",
  "unidadeValores": "centavos", "contagem": { "despesas": 42, ... },
  "integridade": { "algoritmo": "SHA-256", "checksum": "…" },
  "dados": { "categorias": [], "receitas": [], "despesas": [], "orcamentos": [], "metas": [],
             "movimentosMeta": [], "historico": [], "configuracoes": [],
             "temporadas": [], "eventosProgressao": [] } }      ← as duas últimas a partir do schema 2 (1.1.0)
```

Cada backup traz exatamente as tabelas do schema em que foi gerado (`TABELAS_POR_SCHEMA`). Um backup do schema 1
(1.0.0) é levado ao schema atual pelas migrações: a Jornada chega vazia e é recalculada a partir dos dados restaurados.

O checksum é o SHA-256 do **JSON canônico** de `dados`, com chaves em ordem alfabética. Qualquer alteração no conteúdo
é detectada.

| Ação | Onde | O que acontece |
|---|---|---|
| **Exportar** | Configurações › Backup › Exportar backup | baixa o arquivo; o app lembra a data e avisa depois de N dias sem backup |
| **Validar** | escolher o arquivo | confere cabeçalho, checksum, **cada registro** (centavos, datas reais, tipos, ids) e as relações (categorias, metas, unicidade). **Nada é gravado** |
| **Restaurar** | "Restaurar este backup" | ⚠️ "A restauração substituirá os dados atuais. Criar backup dos dados atuais antes de continuar?" — [Cancelar] [Continuar], com a opção de **baixar** os dados atuais (marcada) |
| **Cópias** | lista no mesmo lugar | criadas automaticamente antes de restaurar, atualizar o app e migrar; podem ser baixadas, restauradas ou excluídas (só a pedido) |
| **Desfazer** | "Desfazer a última restauração" | restaura a cópia feita antes da última restauração; também é desfazível |

A restauração **nunca destrói dados em silêncio**:

1. revalida o arquivo;
2. grava uma cópia dos dados atuais; se a cópia falhar, nada continua;
3. troca tudo numa **única transação**, conferida antes de confirmar. Uma falha no meio desfaz tudo, e há um teste que
   simula essa falha;
4. registra a restauração no histórico.

Arquivos de uma versão **mais nova** do app são recusados com orientação para atualizar; arquivos mais antigos passam
pelas migrações (`backup()`). Limite: 50 MB.

> As cópias guardadas no aparelho **não** substituem o arquivo exportado: limpar os dados do navegador apaga as duas
> coisas. **Guarde o `.financeirobackup` fora do aparelho.**

---

## 7. Versionamento

`js/versao.js` é a **fonte única**. Use versionamento semântico **MAJOR.MINOR.PATCH**:
**PATCH** para correção sem mudar regras nem dados; **MINOR** para funcionalidade nova compatível (pode trazer migração
nova); **MAJOR** para mudança incompatível de formato ou regras.

Edite à mão só `versao`, `data` e `alteracoes`. `banco` e `schema` acompanham as migrações. `arquivos` (lista do cache
offline) e `integridade` (SHA-256 de cada arquivo) são **gerados** pelo build. Registre cada versão em
`docs/CHANGELOG.md`.

---

## 8. Processo de atualização

### Para publicar uma versão nova

1. Crie uma branch, altere o código e atualize `versao`/`data`/`alteracoes` em `js/versao.js` e o `docs/CHANGELOG.md`.
2. Rode `node tools/construir.mjs`, que gera a lista de cache e os hashes e valida tudo (sai com código 0).
3. Rode `npm test` (build em verificação + unitários + navegador), com 0 falhas.
4. Abra um Pull Request. O workflow **Verificar FINANCEIRO.GESTÃO** (`.github/workflows/verificar.yml`) roda o build
   e os testes unitários. Faça **um único merge**.

**Nunca** publique enviando arquivos soltos: um estado intermediário seria recusado pelo service worker, e a versão em
uso continuaria funcionando, mas a nova não instalaria.

### O que acontece no aparelho

1. O navegador baixa a versão nova em segundo plano. O service worker confere o **SHA-256 de cada arquivo**: um único
   arquivo divergente, por exemplo de uma publicação pela metade ou de uma CDN desatualizada, faz a versão inteira ser
   recusada. O motivo aparece em Diagnóstico › Atualização.
2. A versão nova fica **aguardando**. O app mostra "Nova versão X disponível" e **nunca troca sozinho**.
3. Em **Atualizar agora**, o app grava uma **cópia de segurança dos dados**; se ela falhar, a atualização é cancelada.
   Depois ativa a versão nova e recarrega uma vez.
4. Se a versão nova tiver migração, ela roda com outra cópia de segurança antes.
5. Versões anteriores ficam guardadas. Para liberar espaço, use Diagnóstico › Remover versões antigas, que mantém a
   atual e a anterior. Os **dados nunca** dependem da versão do código: atualizar o código não apaga receitas,
   despesas, categorias, orçamentos, metas nem configurações. Há testes de navegador que conferem isso.

---

## 9. Testes

```bash
npm test             # build --verificar + unitários + navegador
npm run test:unit    # node --test "tests/unit/*.test.js"      (sem navegador; roda no CI)
npm run test:e2e     # node --test --test-concurrency=1 "tests/e2e/*.test.js"   (Chromium via Playwright)
npm run verificar    # só o build
```

Sem Playwright, os testes de navegador aparecem como **ignorados**, e não como aprovados.

| Arquivo | Cobre |
|---|---|
| `unit/dinheiro` | R$ 10,50 = 1050; formatos aceitos e recusados; `0.1 + 0.2` recusado; ida e volta exata em 20.000 valores |
| `unit/orcamento` | **R$ 290 × R$ 300 → excedente R$ 10, excedido**; **R$ 290 × R$ 250 → R$ 40 disponíveis, dentro**; **R$ 290 × R$ 0 → R$ 290**; centavos (289,99 / 290,00 / 290,01); várias despesas na mesma categoria; alerta configurável; limite 0; resumo do mês |
| `unit/saldo` | **R$ 2.000 − R$ 300 = R$ 1.700**; previstas fora do saldo; saldo inicial; reservado; comprometido; disponível |
| `unit/datas` | datas válidas; **troca de mês** e de ano; mês financeiro com início no dia 5; fuso (São Paulo × Tóquio) |
| `unit/metas_fechamento` | meta 30% / faltam R$ 4.200; quanto guardar por mês; fechamento do exemplo de novembro |
| `unit/validacao`, `unit/backup_formato` | cada regra de registro; checksum canônico; adulteração; versão mais nova; migração de backup |
| `unit/progressao` | Jornada: níveis, patentes, pontuação, **duplicidade**, mês só depois de fechado e congelado, **R$ 0 sem registros não pontua**, orçamento ultrapassado, sequências, metas reais, vida × temporada, ocultas, ritmo semanal, temporada |
| `unit/progressao_ciclo` | primeira temporada, encerramento só com dezembro fechado, temporadas em sequência, "Fechar mês", relógio voltando, **dados financeiros nunca alterados**, tudo o que o motor gera passa nos validadores |
| `unit/progressao_balanceamento` | três perfis simulados mês a mês num ano: iniciante, regular e disciplinado; patente máxima só no fim do ano; gastar mais nunca rende mais |
| `unit/design` | identidade visual: nenhuma cor literal fora dos tokens de `style.css`; todo `var(--token)` existe; paleta mínima e tema escuro |
| `unit/migracoes`, `unit/sw`, `unit/build`, `unit/seguranca`, `unit/privacidade` | migrações não destrutivas e idempotentes; service worker simulado (tudo-ou-nada, sem apagar caches, escopo); build reprova 14 tipos de problema; sem innerHTML/eval/localStorage/rede externa; nenhum backup no git |
| `e2e/aceitacao` | os **15 critérios de aceitação** pela tela, incluindo fechar e reabrir o navegador, offline, exportar/importar e atualizar para uma versão seguinte |
| `e2e/jornada` | **migração real 1.0.0 → atual** (o app 1.0.0 do histórico do git, com dados, atualizado pelo botão): dados intactos, temporada ativa e PF; pontos pela tela sem duplicar; "Fechar mês" e mês congelado; **virada de temporada** com o relógio do navegador; offline e preferências; backup com a Jornada e backup 1.0.0 |
| `e2e/orcamento_regras` | despesa não planejada (Registrar mesmo assim / Voltar), excesso nunca bloqueia, 🟡, troca de mês, início no dia 5, orçamento passado com confirmação e histórico |
| `e2e/backup_restauracao` | inválido, adulterado e versão nova recusados sem mudar nada; restauração com download antes; desfazer; **falha no meio = nada muda**; cópia local |
| `e2e/atualizacao` | publicação inconsistente recusada; nunca atualiza sozinho; remover versões é manual; migração sintética de estrutura+dados com cópia antes e sem downgrade |
| `e2e/convivencia` | com o **Salão.gestão real** na mesma origem: autocorreção do shell, bancos e caches isolados, os dois offline |
| `e2e/seguranca_diagnostico`, `e2e/responsivo` | XSS e URL adulterada sem execução; CSP; Diagnóstico honesto e sem dados pessoais; 18 telas (inclusive as 5 abas da Jornada) sem rolagem lateral de 320 a 1440 px; navegação em 5 destinos com o destino certo ativo em cada rota, abas de seção e nomes inteiros a 360 px |
| `e2e/fluxos` | guardar/retirar numa meta (valor = soma das movimentações); receita prevista → recebida; filtros do histórico; troca de moeda só muda o símbolo |

---

## 10. Privacidade e segurança

- Sem anúncios, rastreamento, analytics, coleta ou envio de dados. A única rede usada é o download do próprio app.
- **Git = código; IndexedDB = dados pessoais.** `*.financeirobackup` está no `.gitignore`, e um teste confere que
  nenhum backup está versionado. **Este repositório é público.**
- O relatório do Diagnóstico não contém descrições, valores nem nomes.

---

## 11. Convivência com o Salão.gestão (mesma origem)

O FINANCEIRO nasceu dentro do repositório do Salão (em `/salaoproject/financeiro.gestao/`) e agora tem repositório
próprio. Publicados no GitHub Pages do mesmo usuário, os dois continuam na **mesma origem** (`USUARIO.github.io`), por
isso o isolamento abaixo continua valendo. Os testes de convivência rodam quando os arquivos do Salão estão disponíveis
ao lado do app.

- O FINANCEIRO usa banco, caches e chaves próprios e só mexe no que é dele. O service worker do FINANCEIRO só
  responde dentro da própria pasta.
- O service worker do Salão responde **qualquer** navegação dentro de `/salaoproject/` com o `index.html` dele. Num
  aparelho que já tem o Salão, a **primeira** abertura do FINANCEIRO cai nesse arquivo. O FINANCEIRO detecta a
  situação, abre mesmo assim, registra o próprio service worker e recarrega **uma vez**. Dali em diante abre
  normalmente, inclusive offline. Isso é testado com os arquivos reais do Salão (`tests/e2e/convivencia.test.js`).
- Mudar de endereço (por exemplo, de `/salaoproject/financeiro.gestao/` para `/Gestorfinanceiro/`) cria outro app
  instalado, com outro armazenamento: exporte um backup no endereço antigo e importe-o no novo.

---

## 12. Regras que não se quebram

1. Nenhuma funcionalidade nova pode apagar dados, alterar valores sem ação do usuário, recalcular ou modificar
   registros antigos em silêncio, sobrescrever backups ou alterar orçamento passado sem registrar no histórico.
2. Código alterado exige **versão nova** em `js/versao.js` e o **build**.
3. Mudança de estrutura **só** por migração nova, não destrutiva e com `backup()`.
4. O service worker **nunca** acessa o IndexedDB nem apaga caches que não sejam a própria instalação.
5. **Não** adicione `"id"` ao manifest nem mude `start_url`/`scope`: isso mudaria a identidade do app instalado.
6. Nenhuma dependência externa, CDN ou chamada de rede para terceiros.
7. Antes de qualquer mudança: auditar o estado atual, explicar o impacto, implementar, testar e documentar.

---

## 13. 🏆 Jornada Financeira (1.1.0)

Sistema de progressão que transforma **bons hábitos financeiros** em Pontos Financeiros (PF), níveis, patentes e
conquistas. Ele só **observa** os dados que você já registra: nunca grava em receitas, despesas, orçamentos ou metas, e
nenhuma regra dá pontos por gastar.

### Pipeline

```
evento financeiro confirmado (gravação no banco) → motor (js/progressao/motor.js)
  → fecha os meses encerrados → verifica conquistas → concede PF → nível → patente
  → registros novos no diário (eventosProgressao), numa transação única, cada um validado
```

- `js/progressao/`: lógica **pura** (sem DOM e sem banco): `eventos` (vocabulário extensível: RECEITA_REGISTRADA,
  DESPESA_REGISTRADA, ORCAMENTO_CRIADO, META_CRIADA, META_ALCANCADA, RESERVA_AUMENTADA, MES_FECHADO,
  MES_DENTRO_ORCAMENTO, ORCAMENTO_ULTRAPASSADO, ECONOMIA_ACUMULADA, SEQUENCIA_COMPLETADA, SEMANA_ACOMPANHADA,
  BACKUP_EXPORTADO, PATENTE_ALCANCADA, TEMPORADA_INICIADA, TEMPORADA_CONCLUIDA), `fatos` (o que os dados dizem, com as
  mesmas regras de orçamento do app), `conquistas`, `niveis`, `patentes`, `temporadas`, `streaks`, `titulos`, `motor`
  e `ciclo` (abre, avalia e encerra temporadas).
- `js/data/jornada.js`: lê tudo numa transação de leitura, roda o ciclo e grava o resultado. Avaliações acontecem uma
  por vez; depois de cada gravação financeira há uma reavaliação agrupada (350 ms) e outra quando o app volta a ficar
  visível. Uma falha da Jornada nunca impede o uso do app.
- Interface: `js/ui/jornada.js` (tela e cartão do Início), `js/ui/celebracao.js`, `js/ui/som.js`, `css/jornada.css`.

### Pontos

| Origem | PF | Limite |
|---|---|---|
| Mês acompanhado (≥ 1 receita recebida, ≥ 6 despesas em ≥ 3 semanas) | +60 | 1× por mês fechado |
| Orçamento mantido (≥ 3 limites, nenhuma categoria acima, total dentro do planejado) | +120 | 1× por mês fechado |
| Semana acompanhada (≥ 1 lançamento da semana, registrado nela ou até 7 dias depois) | +10 | 1× por semana |
| Meta alcançada (≥ R$ 200, ≥ 14 dias, ≥ 50% guardado depois de criar) | +200 | 1× por meta |
| Conquistas (35 itens) | 25 a 2.500 | 1× por temporada, 1× na vida ou 1× por nível |
| Orçamento ultrapassado | 0 | registrado no diário; nunca tira pontos |

**Níveis:** PF para o nível *n* = 50·(n−1) + 25·(n−1)(n−2)/2 (nível 2 = 50, 5 = 350, 10 = 1.350). **Patentes:**
I Iniciante (0) · II Aprendiz (300) · III Organizador (1.000) · IV Controlador (2.500) · V Estrategista (4.500) ·
VI Arquiteto (7.000) · VII Mestre (10.500) · VIII Visionário (14.500). O balanceamento é testado com perfis simulados:
um ano disciplinado chega à VIII só no fim da temporada; quem gasta mais nunca ganha mais.

### Temporadas e fechamento de mês

- Temporada = ano civil. Um mês é avaliado **uma única vez**: 5 dias depois de terminar (prazo para lançamentos
  atrasados) ou na hora, em "Fechar mês". O resultado fica congelado no diário (`fechamento@AAAA-MM`).
- A temporada termina em 31/12 e é encerrada quando dezembro fecha. O resultado vai para o **Hall da Jornada** e a
  seguinte começa com 0 PF. Se o app ficar fechado por mais de um ano, as temporadas que faltam são encerradas em
  sequência, cada uma com o próprio resultado.

### Integridade (anti-farm e anti-duplicação)

- Toda concessão tem uma **chave única** (`organizador@2026`, `mes_no_orcamento@2026-10`, `ritmo#2@2026`,
  `semana@2026-11-16`, `meta_alcancada@meta-7`), protegida por índice único no banco: repetir uma ação, abrir duas
  abas ou reavaliar nunca duplica pontos.
- **Edição depois de conceder:** concessões são definitivas. Editar ou excluir um lançamento depois não retira nem
  repete pontos; um mês fechado não muda mais; uma temporada encerrada não recebe mais nada.
- Datas de sistema (`criadoEm`) valem onde a data digitada poderia ser manipulada (orçamento definido "antes do mês",
  metas, semanas acompanhadas: lançar o ano inteiro de uma vez, com datas passadas ou futuras, não cria semanas nem
  sequência). Um mês com R$ 0 de despesas porque nada foi registrado não conta como "dentro do orçamento".
- O Diagnóstico confere: uma temporada ativa, resultados congelados iguais à soma do diário e nenhuma chave repetida.

### Limitações conhecidas

- Meses que terminaram **antes** da primeira abertura com a Jornada são avaliados com os dados que existiam naquele
  momento. Lançamentos retroativos feitos depois disso nesses meses não pontuam (é o mesmo congelamento que evita
  "farmar" meses passados).
- Restaurar um backup da 1.0.0 (sem a Jornada) recalcula a Jornada a partir dos dados restaurados; nesse caso, meses
  completados retroativamente passam a contar.
- O "hoje" da Jornada é o relógio do aparelho. Um relógio adiantado de propósito pode fechar meses antes da hora
  (e congelá-los); um relógio atrasado não concede nada.

---

## 14. 🎨 Identidade visual (1.2.0)

Escura, mobile-first e própria do FINANCEIRO.GESTÃO: finanças + evolução + organização. Inspirada na linguagem de
apps móveis modernos (superfícies profundas, cantos generosos, hierarquia forte, acento vibrante), sem copiar a
identidade, os textos ou a estrutura de negócio de nenhum outro aplicativo.

### Camadas de CSS

```
style.css      GLOBAL      tokens (:root — a ÚNICA fonte de cores), base, moldura, navegação, avisos, impressão
componentes.css COMPONENTES cartões, botões, campos, janelas, abas, avisos, selos, barras, listas, movimentações
dashboard.css   TELAS      Início, orçamento, metas, fechamento e gráficos (anel, barras, colunas, linha, segmentos)
jornada.css     JORNADA    emblemas, perfil de progresso, conquistas, diário, Hall, celebração
```

Regras (conferidas por `tests/unit/design.test.js`): cor literal (hex/rgb/hsl) só no bloco `:root` de `style.css`;
todo `var(--token)` usado existe; sem estilo embutido no HTML (a CSP bloqueia); `!important` só em utilitários
(`[hidden]`, `.sr-only`), `prefers-reduced-motion`, na opção de animações da Jornada, `forced-colors` e impressão.

### Tokens principais

| Papel | Token | Valor |
|---|---|---|
| Fundo do app / painéis | `--bg-primary` / `--bg-secondary` | `#12121e` / `#191929` |
| Cartões / blocos elevados | `--surface` / `--surface-elevated` | `#1f1f33` / `#29293f` |
| Texto / secundário / suave | `--text-primary` / `--text-secondary` / `--text-muted` | `#f3f3fa` / `#babad0` / `#9090ad` |
| Ação (botões) / hover | `--accent` / `--accent-hover` | `#6f4ef6` / `#5b3be0` |
| Acento como texto | `--accent-text` | `#b6a5ff` |
| Positivo · atenção · problema · informação | `--success` · `--warning` · `--danger` · `--info` | `#0aac23` · `#fbb315` · `#dc3c3d` · `#338ced` |
| Jornada (progressão) | `--journey` | `#9b87f5` |
| Bordas / campos | `--border` / `--border-field` | `#2c2c44` / `#737398` |

Significado das cores, sempre acompanhado de texto ou ícone: 🟢 positivo/dentro do orçamento · 🟡 atenção/próximo do
limite · 🔴 ultrapassado/problema · 🔵 informação · 🟣 progressão/Jornada. Despesas não usam vermelho (não são um
"problema"): têm sinal "−" e uma seta ↓ no ícone; receitas têm "+", verde e seta ↑.

### Navegação

5 destinos, na barra inferior (celular) e na lateral (PC): **Início** · **Movimentos** (despesas, receitas,
histórico) · **Planejamento** (orçamento, metas, relatórios) · **Jornada** · **Perfil** (ajustes, categorias,
backup, diagnóstico, sobre). Dentro de um grupo, abas de seção trocam de tela; nas páginas do Perfil, "‹ Perfil e
ajustes" volta. Todas as rotas antigas continuam funcionando (`#/receitas`, `#/historico`, `#/configuracoes/backup`…).

### Gráficos

Sem bibliotecas: SVG e HTML montados com DOM seguro (`js/ui/graficos.js`). Proporção contra um limite = medidor em
anel com o número escrito no centro (o anel nunca é a única forma de ler o valor); distribuição = barra segmentada
fina + lista com valor e participação; séries na paleta categórica validada para daltonismo **contra a superfície
escura** (azul, laranja, aqua, amarelo, magenta; "Outras" em cinza); todo gráfico de colunas/linha tem tabela.

### Acessibilidade e movimento

Contraste: texto ≥ 4,5:1 em todas as superfícies, botão principal 5,1:1, borda de campo ≥ 3:1, foco sempre visível
(anel violeta claro). Áreas de toque ≥ 44 px na navegação e nos botões. Animações leves (entrada das telas, toque,
anéis e barras que se preenchem); `prefers-reduced-motion` desliga todas e a opção "Animações" da Jornada também.
