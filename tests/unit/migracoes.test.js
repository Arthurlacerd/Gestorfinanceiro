// Migrações: numeradas, coerentes com js/versao.js, não destrutivas, idempotentes e com conversão de backup.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { MIGRACOES, versaoNativa, versaoLogica } from "../../js/data/migracoes.js";
import { CATEGORIAS_PADRAO, CONFIG_PADRAO, CONFIG_V1, CONFIG_JORNADA } from "../../js/data/padroes.js";
import { LOJAS } from "../../js/data/database.js";

const versao = (() => { const g = {}; vm.runInNewContext(readFileSync(new URL("../../js/versao.js", import.meta.url), "utf8"), { globalThis: g }); return g.FINANCEIRO_VERSAO; })();

test("numeradas 1..N, sem buracos; banco/schema de versao.js conferem", () => {
  assert.deepEqual(MIGRACOES.map((m) => m.versao), MIGRACOES.map((_, i) => i + 1));
  assert.equal(versao.banco, versaoNativa());
  assert.equal(versao.schema, versaoLogica());
  for (const m of MIGRACOES) {
    assert.equal(typeof m.descricao, "string");
    assert.equal(typeof m.backup, "function", `migração ${m.versao} precisa saber converter backups antigos`);
  }
});

/** Banco falso que registra lojas e índices criados (e qualquer tentativa de apagar). */
function bancoFalso() {
  const criadas = {}, opcoes = {}, apagadas = [];
  const loja = (nome) => ({ createIndex: (i, k, o) => { criadas[nome].push([i, JSON.stringify(k), !!(o && o.unique)]); }, deleteIndex: (i) => apagadas.push(`${nome}.${i}`) });
  const db = { createObjectStore: (n, o) => { criadas[n] = []; opcoes[n] = o; return loja(n); }, deleteObjectStore: (n) => apagadas.push(n) };
  return { db, tx: { objectStore: loja }, criadas, opcoes, apagadas };
}

test("as migrações, em ordem, criam todas as lojas do app — e nada é apagado", () => {
  const f = bancoFalso();
  for (const mg of MIGRACOES) if (mg.estrutura) mg.estrutura(f.db, f.tx);
  assert.deepEqual(Object.keys(f.criadas).sort(), [...LOJAS].sort());
  assert.deepEqual(f.apagadas, []);
});

test("migração 1 cria as lojas da versão 1.0.0 e seus índices (e nada é apagado)", () => {
  const { db, tx, criadas, apagadas } = bancoFalso();
  MIGRACOES[0].estrutura(db, tx);
  assert.deepEqual(Object.keys(criadas).sort(), ["categorias", "configuracoes", "copias", "despesas", "historico", "metas", "movimentosMeta", "orcamentos", "receitas"]);
  assert.deepEqual(apagadas, []);
  assert.deepEqual(criadas.orcamentos.find((i) => i[0] === "mesCategoria"), ["mesCategoria", '["ano","mes","categoriaId"]', true], "um limite por categoria por mês");
  for (const l of ["receitas", "despesas"]) assert.ok(criadas[l].some((i) => i[0] === "data") && criadas[l].some((i) => i[0] === "categoriaId"));
});

test("dados da migração 1 são idempotentes: rodar duas vezes não duplica categorias nem muda configurações", async () => {
  const tabelas = { categorias: new Map(), configuracoes: new Map() };
  let seq = 0;
  const t = {
    categorias: { contar: async () => tabelas.categorias.size, adicionar: async (v) => { const id = ++seq; tabelas.categorias.set(id, { ...v, id }); return id; } },
    configuracoes: { obter: async (k) => tabelas.configuracoes.get(k), salvar: async (v) => { tabelas.configuracoes.set(v.chave, v); } },
  };
  await MIGRACOES[0].dados(t, { agora: "2026-11-29T12:00:00.000Z" });
  tabelas.configuracoes.set("moeda", { chave: "moeda", valor: "EUR" }); // o usuário mudou depois
  await MIGRACOES[0].dados(t, { agora: "2026-11-30T12:00:00.000Z" });
  assert.equal(tabelas.categorias.size, CATEGORIAS_PADRAO.length);
  assert.equal(tabelas.configuracoes.get("moeda").valor, "EUR", "não sobrescreve o que já existe");
  assert.deepEqual([...tabelas.configuracoes.keys()].sort(), Object.keys(CONFIG_V1).sort(), "a migração 1 (publicada) grava só as configurações da 1.0.0");
  const tipos = [...tabelas.categorias.values()].reduce((a, c) => ({ ...a, [c.tipo]: (a[c.tipo] || 0) + 1 }), {});
  assert.deepEqual(tipos, { despesa: 11, receita: 5 });
});

test("migração 2 (Jornada): só acrescenta as lojas temporadas e eventosProgressao, com chave única por concessão", () => {
  const { db, tx, criadas, opcoes, apagadas } = bancoFalso();
  MIGRACOES[1].estrutura(db, tx);
  assert.deepEqual(Object.keys(criadas).sort(), ["eventosProgressao", "temporadas"]);
  assert.deepEqual(opcoes.temporadas, { keyPath: "ano" });
  assert.deepEqual(opcoes.eventosProgressao, { keyPath: "id", autoIncrement: true });
  assert.deepEqual(criadas.eventosProgressao.find((i) => i[0] === "chave"), ["chave", '"chave"', true], "a mesma concessão não pode ser gravada duas vezes");
  assert.ok(criadas.eventosProgressao.some((i) => i[0] === "temporada") && criadas.eventosProgressao.some((i) => i[0] === "quando"));
  assert.deepEqual(apagadas, []);
});

test("dados da migração 2: grava só as preferências da Jornada que faltam, sem tocar no resto (idempotente)", async () => {
  const cfg = new Map(Object.entries({ ...CONFIG_V1, moeda: "USD", diaInicioMes: 5 }).map(([chave, valor]) => [chave, { chave, valor }]));
  cfg.set("jornadaSons", { chave: "jornadaSons", valor: true }); // já escolhido (ex.: backup restaurado de outro aparelho)
  const lojasTocadas = new Set();
  const t = new Proxy({}, { get: (_, loja) => { lojasTocadas.add(loja); return { obter: async (k) => cfg.get(k), salvar: async (v) => { cfg.set(v.chave, v); } }; } });
  const resumo1 = await MIGRACOES[1].dados(t, { agora: "2026-11-29T12:00:00.000Z" });
  const depois1 = JSON.stringify([...cfg.entries()]);
  await MIGRACOES[1].dados(t, { agora: "2026-11-30T12:00:00.000Z" });
  assert.equal(JSON.stringify([...cfg.entries()]), depois1, "rodar de novo não muda nada");
  assert.deepEqual([...lojasTocadas], ["configuracoes"], "nenhuma loja financeira é lida ou gravada");
  assert.equal(cfg.get("moeda").valor, "USD"); assert.equal(cfg.get("diaInicioMes").valor, 5);
  assert.equal(cfg.get("jornadaSons").valor, true, "não sobrescreve escolha existente");
  for (const [k, v] of Object.entries(CONFIG_JORNADA)) if (k !== "jornadaSons") assert.equal(cfg.get(k).valor, v);
  assert.equal(cfg.get("jornadaSons").valor, true);
  assert.deepEqual([...cfg.keys()].sort(), Object.keys(CONFIG_PADRAO).sort());
  assert.match(resumo1, /4 preferências novas/);
});

test("backup do schema 1 levado ao schema 2: dados financeiros idênticos e Jornada vazia (recalculada depois)", () => {
  const antigo = { categorias: [{ id: 1 }], receitas: [{ id: 2, valor: 100 }], despesas: [], orcamentos: [], metas: [], movimentosMeta: [], historico: [], configuracoes: [{ chave: "moeda", valor: "BRL" }] };
  const novo = MIGRACOES[1].backup(JSON.parse(JSON.stringify(antigo)));
  assert.deepEqual(novo, { ...antigo, temporadas: [], eventosProgressao: [] });
});

test("o código de migrações não contém operações destrutivas", () => {
  const fonte = readFileSync(new URL("../../js/data/migracoes.js", import.meta.url), "utf8").replace(/\/\/[^\n]*/g, "");
  assert.ok(!/deleteObjectStore|deleteIndex|deleteDatabase|\.clear\(|limpar\(|remover\(/.test(fonte));
  const banco = readFileSync(new URL("../../js/data/database.js", import.meta.url), "utf8").replace(/\/\/[^\n]*/g, "");
  assert.ok(!/deleteDatabase\(/.test(banco), "o app nunca apaga o banco");
});
