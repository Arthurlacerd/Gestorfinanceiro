// 🏆 Jornada Financeira num Chromium real:
//  * migração REAL 1.0.0 → versão atual: o app 1.0.0 (do histórico do git) com dados, atualizado pelo botão
//    "Atualizar agora" — dados financeiros intactos, temporada ativa, PF calculados dos dados que já existiam;
//  * pontos pela interface, sem duplicar (editar, excluir e recriar não repete nem retira pontos);
//  * "Fechar mês" e mês congelado; virada de temporada (relógio do navegador controlado); offline e preferências;
//  * backup com a Jornada (ida e volta sem duplicar) e backup 1.0.0 restaurado (Jornada recalculada).
// Cada teste usa um perfil de navegador novo e descartável.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import * as A from "./_ambiente.js";

const COMMIT_100 = "630fcb3"; // FINANCEIRO.GESTÃO 1.0.0 (antes da Jornada)
const T = (nome, fn, opcoes = {}) => test(nome, { skip: A.semNavegador, ...opcoes }, fn);
const sp = (s) => s.replace(/[  ]/g, " ").replace(/\s+/g, " ").trim();
let nav, srv, dirAtual;

function app100() {
  try { execFileSync("git", ["-C", A.RAIZ_APP, "cat-file", "-e", `${COMMIT_100}^{commit}`], { stdio: "ignore" }); } catch (_) { return null; }
  const d = mkdtempSync(path.join(tmpdir(), "financeiro-100-"));
  const tar = execFileSync("git", ["-C", A.RAIZ_APP, "archive", "--format=tar", COMMIT_100], { maxBuffer: 64 * 1024 * 1024 });
  execFileSync("tar", ["-x", "-C", d], { input: tar });
  return d;
}
const dir100 = A.semNavegador ? null : app100();

before(async () => {
  if (A.semNavegador) return;
  dirAtual = A.copiaDoApp();
  srv = await A.servidor({ app: dirAtual });
  nav = await A.navegador();
});
after(async () => { if (A.semNavegador) return; await nav.close(); await srv.fechar(); A.limpar(dirAtual, dir100); });

/** Página num perfil novo; `quando` fixa o relógio do navegador (Date) sem parar os temporizadores. */
async function novaPagina({ quando = null, largura = 390 } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: 844 } });
  const page = await ctx.newPage();
  if (quando) await page.clock.setFixedTime(new Date(quando));
  return { ctx, page };
}
/** Lê o banco direto pelo IndexedDB (sem os módulos do app: serve para qualquer versão). */
const lerBanco = (page) => page.evaluate(async () => {
  const db = await new Promise((ok, erro) => { const r = indexedDB.open("financeiro_gestao"); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
  const lojas = [...db.objectStoreNames].filter((l) => l !== "copias");
  const tx = db.transaction(lojas, "readonly"), dados = {};
  await Promise.all(lojas.map((l) => new Promise((ok) => { const q = tx.objectStore(l).getAll(); q.onsuccess = () => { dados[l] = q.result; ok(); }; })));
  const versao = db.version; db.close();
  return { versao, lojas, dados };
});
const FINANCEIRAS = ["categorias", "receitas", "despesas", "orcamentos", "metas", "movimentosMeta"];
const financeiro = (b) => Object.fromEntries(FINANCEIRAS.map((l) => [l, b.dados[l]]));
const jornada = (page) => page.evaluate(async () => {
  const r = await (await import("./js/data/jornada.js")).avaliar();
  return { pf: r.estado.pontos, ano: r.estado.temporada.ano, patente: r.estado.patente.atual.sigla, temporadas: r.temporadas, livro: r.livro, pendentes: r.estado.pendentes.map((p) => p.ref) };
});
const semDuplicados = (livro) => assert.equal(new Set(livro.map((r) => r.chave)).size, livro.length, "nenhuma concessão repetida");

/** Lançamentos de um mês inteiro (salário, 3 limites, 6 despesas em semanas diferentes), pelas funções do app. */
const mesCompleto = (page, ano, mes, { estourar = false } = {}) => page.evaluate(async ({ ano, mes, estourar }) => {
  const Cat = await import("./js/data/categorias.js"), Rec = await import("./js/data/receitas.js"), Desp = await import("./js/data/despesas.js"), Orc = await import("./js/data/orcamentos.js");
  const cats = await Cat.listar(), id = (n) => cats.find((c) => c.nome === n).id, dia = (d) => `${ano}-${String(mes).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  await Rec.criar({ descricao: "Salário", valor: 400000, categoriaId: id("Salário"), data: dia(5), tipo: "recebida", recorrente: true, observacao: "" });
  for (const [n, v] of [["Mercado", 90000], ["Gasolina", 30000], ["Lazer", 30000]]) await Orc.definir({ ano, mes, categoriaId: id(n), limite: v });
  const ids = [];
  for (const [n, v, d] of [["Mercado", 30000, 2], ["Mercado", 25000, 9], ["Gasolina", 12000, 10], ["Gasolina", estourar ? 25000 : 12000, 17], ["Lazer", 8000, 18], ["Lazer", 9000, 24]]) {
    ids.push(await Desp.criar({ descricao: n, valor: v, categoriaId: id(n), data: dia(d), tipo: "variavel", recorrente: false, observacao: "" }));
  }
  return ids;
}, { ano, mes, estourar });

T("migração real 1.0.0 → atual: dados financeiros intactos, temporada ativa e PF calculados do que já existia", async () => {
  const { ctx, page } = await novaPagina();
  try {
    srv.publicar(dir100);
    await A.abrirApp(page, srv.url);
    assert.equal(await page.evaluate(() => globalThis.FINANCEIRO_VERSAO.versao), "1.0.0");
    assert.deepEqual(await A.bancos(page), ["financeiro_gestao@1"]);
    await A.semearDemoBruto(page);
    const antes = await lerBanco(page);
    assert.ok(!antes.lojas.includes("temporadas"), "a 1.0.0 não tem Jornada");

    srv.publicar(dirAtual);
    await page.evaluate(async () => (await import("./js/data/atualizacao.js")).verificarAtualizacao());
    const bt = page.locator('#faixa-atualizacao [data-acao="atualizar-app"]');
    await bt.waitFor({ timeout: 30000 });
    await Promise.all([page.waitForEvent("load", { timeout: 30000 }), bt.click()]);
    await page.waitForFunction((v) => globalThis.FINANCEIRO_VERSAO && globalThis.FINANCEIRO_VERSAO.versao === v && document.documentElement.dataset.pronto === "1", A.VERSAO, { timeout: 30000 });
    await A.esperarTela(page, "inicio");

    // boas-vindas: a Jornada nasce com os dados que o usuário já tinha
    const boasVindas = page.locator("dialog.modal-celebracao[open]");
    await boasVindas.waitFor({ timeout: 15000 });
    assert.match(sp(await boasVindas.textContent()), /Bem-vindo à Jornada Financeira.*PF.*Nenhum dado financeiro foi alterado/);
    await A.jornadaEstavel(page);

    const depois = await lerBanco(page);
    assert.equal(depois.versao, 2);
    assert.deepEqual(await A.bancos(page), ["financeiro_gestao@2"]);
    assert.deepEqual(financeiro(depois), financeiro(antes), "categorias, receitas, despesas, orçamentos, metas e movimentações idênticos");
    for (const h of antes.dados.historico) assert.deepEqual(depois.dados.historico.find((x) => x.id === h.id), h, "o histórico antigo continua igual");
    const cfg = (b) => Object.fromEntries(b.dados.configuracoes.map((c) => [c.chave, c.valor]));
    for (const k of ["moeda", "diaInicioMes", "percentualAlerta", "saldoInicial", "lembreteBackupDias"]) assert.deepEqual(cfg(depois)[k], cfg(antes)[k], `configuração ${k} preservada`);
    assert.equal(cfg(depois).schemaVersao, 2);
    assert.equal(cfg(depois).jornadaSons, false, "sons desligados por padrão");
    assert.equal(cfg(depois).jornadaAnimacoes, true);
    assert.ok(depois.dados.historico.some((h) => h.acao === "migrar" && /^Migração 2: /.test(h.resumo)), "migração registrada no histórico");
    const copias = await page.evaluate(async () => (await (await import("./js/data/backup.js")).listarCopias()).map((c) => [c.motivo, c.versaoApp]));
    assert.ok(copias.some(([m, v]) => m === "antes_atualizacao" && v === "1.0.0"), JSON.stringify(copias));
    assert.ok(copias.some(([m]) => m === "antes_migracao"), "cópia antes de mudar a estrutura");

    const j = await jornada(page);
    assert.deepEqual(j.temporadas.map((t) => [t.ano, t.status]), [[j.ano, "ativa"]]);
    assert.ok(j.pf > 0, `PF calculados dos dados existentes: ${j.pf}`);
    semDuplicados(j.livro);
    assert.ok(j.livro.some((r) => r.chave === `temporada_iniciada@${j.ano}`));
    assert.ok(j.livro.some((r) => r.chave.startsWith("mes_acompanhado@")), "meses já encerrados foram avaliados");

    await A.irPara(page, "#/configuracoes/diagnostico", "configuracoes/diagnostico");
    for (const d of ["banco", "integridade", "jornada"]) assert.equal(await page.locator(`[data-diag="${d}"]`).getAttribute("data-estado"), "ok", `${d}: ${await A.textoDe(page, `[data-diag="${d}"]`)}`);
  } finally { await ctx.close(); }
}, { skip: A.semNavegador || (!dir100 && `commit ${COMMIT_100} (1.0.0) indisponível neste clone (clone raso)`) });

T("pontos pela interface, sem duplicar: editar, excluir e recriar não repete nem retira pontos", async () => {
  const { ctx, page } = await novaPagina({ quando: "2026-11-18T10:00:00" });
  try {
    await A.abrirApp(page, srv.url);
    await A.jornadaEstavel(page);
    assert.equal((await jornada(page)).pf, 0, "começa com 0 PF (meses vazios não pontuam)");
    // receita pela tela
    await page.click('[data-acao="nova-receita"]');
    const f = page.locator('form[name="receita"]');
    await f.locator('[name="descricao"]').fill("Salário");
    await f.locator('[name="valor"]').fill("3.000,00");
    await f.locator('[name="categoriaId"]').selectOption({ label: "💼 Salário" }).catch(async () => f.locator('[name="categoriaId"]').selectOption({ index: 1 }));
    const g = await A.geracao(page);
    await f.locator('[data-acao="salvar"]').click();
    await A.esperarTela(page, "inicio", g);
    const aviso = page.locator(".toast-jornada");
    await aviso.waitFor({ timeout: 10000 });
    assert.match(sp(await aviso.textContent()), /\+35 PF.*Conquista: Primeiro Passo/);
    await A.jornadaEstavel(page);
    await page.waitForFunction(() => /35 PF/.test(document.getElementById("chip-jornada").textContent));
    let j = await jornada(page);
    assert.equal(j.pf, 35, "Primeiro Passo (+25) e semana acompanhada (+10)");
    // editar, excluir e criar de novo
    await page.evaluate(async () => {
      const R = await import("./js/data/receitas.js");
      const [r] = await R.listarTodos();
      await R.atualizar(r.id, { ...r, valor: 310000 });
      await R.remover(r.id);
      await R.criar({ ...r, id: undefined, valor: 300000 });
      await R.criar({ ...r, id: undefined, descricao: "Outra receita", valor: 1000 });
    });
    await A.jornadaEstavel(page);
    j = await jornada(page);
    assert.equal(j.pf, 35, "a mesma conquista e a mesma semana não pontuam de novo");
    semDuplicados(j.livro);
    // auditoria no diário
    await A.irPara(page, "#/jornada?aba=diario", "jornada");
    const item = page.locator('.diario-item[data-chave="primeiro_passo@2026"]');
    assert.match(sp(await item.textContent()), /Primeiro Passo.*Receita registrada · origem: Lançamentos · temporada 2026 · 18\/11\/2026.*\+25 PF/);
    // o índice único do banco recusa uma concessão repetida mesmo gravada à força
    const recusada = await page.evaluate(async () => {
      const Db = await import("./js/data/database.js");
      const [r] = await Db.transacao(["eventosProgressao"], "readonly", (t) => t.eventosProgressao.todos());
      const { id, ...copia } = r; // eslint-disable-line no-unused-vars
      try { await Db.transacao(["eventosProgressao"], "readwrite", (t) => t.eventosProgressao.adicionar(copia)); return false; } catch (e) { return e.name; }
    });
    assert.equal(recusada, "ConstraintError");
  } finally { await ctx.close(); }
});

T("'Fechar mês': o mês terminado é avaliado na hora e fica congelado (editar depois não muda os pontos)", async () => {
  const { ctx, page } = await novaPagina({ quando: "2026-11-03T10:00:00" });
  try {
    await A.abrirApp(page, srv.url);
    const [primeira] = await mesCompleto(page, 2026, 10);
    await A.jornadaEstavel(page);
    let j = await jornada(page);
    assert.deepEqual(j.pendentes, ["2026-10"], "outubro terminou, mas ainda está no prazo de lançamentos atrasados");
    assert.ok(!j.livro.some((r) => r.chave === "fechamento@2026-10"));
    const pfAntes = j.pf;

    await A.irPara(page, "#/jornada", "jornada");
    const linha = page.locator('.lista-pendentes li[data-mes="2026-10"]');
    assert.match(sp(await linha.textContent()), /Outubro\/2026.*Fecha sozinho em 06\/11\/2026/);
    await linha.locator('[data-acao="fechar-mes"]').click();
    const g = await A.geracao(page);
    await page.click('dialog[open] [data-acao="confirmar"]');
    await A.esperarTela(page, "jornada", g);
    const fechadas = await A.jornadaEstavel(page);
    assert.ok(fechadas >= 1, "conquistas raras do mês (Mês Organizado, No Controle) são celebradas");
    j = await jornada(page);
    const reg = (k) => j.livro.find((r) => r.chave === k);
    assert.equal(reg("fechamento@2026-10").dados.confirmado, true);
    assert.equal(reg("mes_acompanhado@2026-10").pontos, 60);
    assert.equal(reg("mes_no_orcamento@2026-10").pontos, 120);
    assert.ok(reg("mes_organizado@2026") && reg("no_controle@2026"));
    assert.deepEqual(j.pendentes, []);
    const pfFechado = j.pf;
    assert.ok(pfFechado >= pfAntes + 180);

    // depois de fechado: estourar o orçamento de outubro não muda nada na Jornada
    await page.evaluate(async (id) => { const D = await import("./js/data/despesas.js"); const d = await D.obter(id); await D.atualizar(id, { ...d, valor: 150000 }); }, primeira);
    await A.jornadaEstavel(page);
    j = await jornada(page);
    assert.equal(j.pf, pfFechado);
    assert.ok(!j.livro.some((r) => r.chave === "ultrapassado@2026-10"), "o resultado do mês ficou congelado");
    semDuplicados(j.livro);
  } finally { await ctx.close(); }
});

T("virada de temporada: 2026 é congelada no Hall, 2027 começa com 0 PF e nenhum dado financeiro muda", async () => {
  const { ctx, page } = await novaPagina({ quando: "2026-12-20T10:00:00" });
  try {
    await A.abrirApp(page, srv.url);
    await mesCompleto(page, 2026, 12);
    await A.jornadaEstavel(page);
    const antes = await lerBanco(page);
    const pf2026 = (await jornada(page)).pf;
    assert.ok(pf2026 > 0);

    await page.clock.setFixedTime(new Date("2027-01-07T09:00:00"));
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.pronto === "1");
    const m = page.locator("dialog.modal-celebracao[open]");
    await m.waitFor({ timeout: 15000 });
    assert.match(sp(await m.textContent()), /Temporada 2026 concluída.*A temporada 2027 começou com 0 PF/);
    await A.jornadaEstavel(page);

    const j = await jornada(page);
    assert.equal(j.ano, 2027); assert.equal(j.pf, 0); assert.equal(j.patente, "I");
    const t26 = j.temporadas.find((t) => t.ano === 2026);
    assert.equal(t26.status, "concluida");
    assert.ok(t26.final.pontos >= pf2026, "dezembro fechou e entrou no resultado");
    assert.equal(t26.final.pontos, j.livro.filter((r) => r.temporada === 2026).reduce((s, r) => s + r.pontos, 0), "retrato congelado confere com o diário");
    assert.ok(j.livro.some((r) => r.chave === "temporada_concluida@2026") && j.livro.some((r) => r.chave === "temporada_iniciada@2027"));
    semDuplicados(j.livro);
    assert.deepEqual(financeiro(await lerBanco(page)), financeiro(antes), "encerrar a temporada não toca nos dados financeiros");

    await A.irPara(page, "#/jornada?aba=hall", "jornada");
    assert.match(sp(await A.textoDe(page, '.hall-item[data-temporada="2026"]')), new RegExp(`Temporada 2026\\s*${A.escRe(t26.final.pontos.toLocaleString("pt-BR"))} PF`));
    assert.match(sp(await A.textoDe(page, ".lista-ranking")), /1º\s*Temporada 2026/);
    await A.irPara(page, "#/jornada", "jornada");
    assert.equal(sp(await A.textoDe(page, '[data-campo="pf"]')), "0");
  } finally { await ctx.close(); }
});

T("offline: a Jornada abre sem internet; preferências (animações, sons) ficam salvas e no histórico", async () => {
  const { ctx, page } = await novaPagina();
  try {
    await A.abrirApp(page, srv.url);
    await A.semearDemo(page);
    await ctx.setOffline(true);
    await page.reload();
    await A.esperarTela(page, "inicio");
    await A.irPara(page, "#/jornada?aba=conquistas", "jornada");
    assert.match(sp(await A.textoDe(page, '[data-campo="conquistas"]')), /^\d+\/35$/);
    await A.irPara(page, "#/configuracoes", "configuracoes");
    await page.uncheck('input[name="jornadaAnimacoes"]');
    await page.waitForFunction(() => document.documentElement.dataset.jornadaAnimacoes === "nao");
    await page.check('input[name="jornadaSons"]');
    await page.locator(".toast", { hasText: "Sons ligados." }).waitFor();
    await page.reload();
    await A.esperarTela(page, "configuracoes");
    assert.equal(await page.isChecked('input[name="jornadaAnimacoes"]'), false);
    assert.equal(await page.isChecked('input[name="jornadaSons"]'), true);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.jornadaAnimacoes), "nao");
    const hist = await page.evaluate(async () => (await (await import("./js/data/historico.js")).listar({ entidade: "configuracao" })).map((h) => h.resumo));
    assert.ok(hist.includes("Jornada: animações alterado") && hist.includes("Jornada: sons alterado"), JSON.stringify(hist));
  } finally { await ctx.setOffline(false); await ctx.close(); }
});

T("backup: a Jornada vai no arquivo e volta sem duplicar; um backup 1.0.0 restaurado recalcula a Jornada", async () => {
  const { ctx, page } = await novaPagina();
  try {
    await A.abrirApp(page, srv.url);
    await A.semearDemo(page);
    const antes = await jornada(page);
    const r = await page.evaluate(async () => {
      const B = await import("./js/data/backup.js");
      const b = await B.gerarBackup();
      await B.restaurar(b.texto);
      return { temporadas: b.backup.contagem.temporadas, eventos: b.backup.contagem.eventosProgressao, schema: b.backup.schema };
    });
    assert.equal(r.schema, 2); assert.equal(r.temporadas, 1); assert.equal(r.eventos, antes.livro.length);
    await A.jornadaEstavel(page);
    const depois = await jornada(page);
    assert.deepEqual(depois.livro.map((x) => x.chave).sort(), antes.livro.map((x) => x.chave).sort(), "mesmo diário, nada repetido");
    assert.equal(depois.pf, antes.pf);

    // backup no formato 1.0.0 (schema 1, sem as tabelas da Jornada)
    const r1 = await page.evaluate(async () => {
      const B = await import("./js/data/backup.js"), F = await import("./js/nucleo/backup_formato.js");
      const { backup } = await B.gerarBackup();
      const d = { ...backup.dados };
      delete d.temporadas; delete d.eventosProgressao;
      d.configuracoes = d.configuracoes.filter((c) => !c.chave.startsWith("jornada"));
      const antigo = await F.montarBackup(d, { versaoApp: "1.0.0", schema: 1, banco: 1 });
      await B.restaurar(F.serializar(antigo));
      return { despesas: d.despesas.length };
    });
    await A.jornadaEstavel(page);
    const rec = await jornada(page);
    assert.deepEqual(rec.temporadas.map((t) => t.status), ["ativa"], "a Jornada recomeça a partir dos dados restaurados");
    semDuplicados(rec.livro);
    // recalculada do zero: o mesmo resultado que o motor dá para esses dados (meses já encerrados entram com o que
    // foi restaurado, como numa atualização da 1.0.0)
    const doZero = await page.evaluate(async () => {
      const Db = await import("./js/data/database.js"), C = await import("./js/progressao/ciclo.js"), Cfg = await import("./js/data/configuracoes.js"), N = await import("./js/nucleo/datas.js");
      const lojas = ["categorias", "receitas", "despesas", "orcamentos", "metas", "movimentosMeta", "historico"];
      const dados = await Db.transacao(lojas, "readonly", async (t) => { const r = {}; for (const l of lojas) r[l] = await t[l].todos(); return r; });
      const c = C.avaliarJornada({ dados, cfg: await Cfg.ler(), hoje: N.hojeISO(), agora: new Date().toISOString(), livro: [], temporadas: [] });
      return c.novos.reduce((s, x) => s + x.pontos, 0);
    });
    assert.equal(rec.pf, doZero);
    assert.ok(rec.pf >= antes.pf);
    assert.equal((await lerBanco(page)).dados.despesas.length, r1.despesas);
  } finally { await ctx.close(); }
});
