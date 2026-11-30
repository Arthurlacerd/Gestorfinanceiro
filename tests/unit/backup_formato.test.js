// Formato do backup: checksum canônico, validação completa antes de gravar, adulteração, versões e migração.
import { test } from "node:test";
import assert from "node:assert/strict";
import { montarBackup, serializar, validarTextoBackup, validarBackup, canonico, sha256Hex, migrarDadosBackup, FORMATO, LIMITE_BYTES } from "../../js/nucleo/backup_formato.js";
import { MIGRACOES, versaoLogica } from "../../js/data/migracoes.js";
import { dadosValidos } from "./_dados.js";

const CTX = { schemaAtual: versaoLogica(), migracoes: MIGRACOES };
const META = { versaoApp: "1.0.0", schema: 1, banco: 1, criadoEm: "2026-11-29T12:00:00.000Z" };
const texto = async (dados = dadosValidos(), meta = META) => serializar(await montarBackup(dados, meta));
const reassinar = async (obj) => { obj.integridade.checksum = await sha256Hex(canonico(obj.dados)); return obj; };

test("backup válido: cabeçalho completo e ida-e-volta idêntica", async () => {
  const obj = await montarBackup(dadosValidos(), META);
  assert.equal(obj.formato, FORMATO); assert.equal(obj.versaoFormato, 1); assert.equal(obj.versaoApp, "1.0.0"); assert.equal(obj.schema, 1);
  assert.equal(obj.unidadeValores, "centavos"); assert.equal(obj.criadoEm, META.criadoEm); assert.match(obj.integridade.checksum, /^[0-9a-f]{64}$/);
  assert.deepEqual(obj.contagem, { categorias: 3, receitas: 1, despesas: 2, orcamentos: 1, metas: 1, movimentosMeta: 2, historico: 1, configuracoes: 5 });
  const r = await validarTextoBackup(serializar(obj), CTX);
  assert.equal(r.ok, true, r.erros.join("\n")); assert.deepEqual(r.erros, []);
  assert.deepEqual(r.dados, { ...dadosValidos(), temporadas: [], eventosProgressao: [] }, "os dados que serão gravados são exatamente os do arquivo (backup 1.0.0: a Jornada começa vazia)");
  assert.equal(r.resumo.versaoApp, "1.0.0"); assert.equal(r.resumo.contagem.despesas, 2);
});

test("checksum canônico: a ordem das chaves não importa; o conteúdo, sim", async () => {
  const a = dadosValidos(), b = dadosValidos();
  b.receitas[0] = Object.fromEntries(Object.entries(b.receitas[0]).reverse());
  assert.equal(await sha256Hex(canonico(a)), await sha256Hex(canonico(b)));
  b.receitas[0].valor += 1;
  assert.notEqual(await sha256Hex(canonico(a)), await sha256Hex(canonico(b)));
  assert.equal(canonico({ b: 1, a: [1, { d: null, c: "x" }] }), '{"a":[1,{"c":"x","d":null}],"b":1}');
});

test("adulteração: mudar R$ 300,00 para R$ 3,00 no arquivo é detectado e nada é aceito", async () => {
  const t = (await texto()).replace('"valor": 30000', '"valor": 300');
  const r = await validarTextoBackup(t, CTX);
  assert.equal(r.ok, false); assert.match(r.erros[0], /checksum não confere/); assert.equal(r.dados, null);
});

test("arquivos que não são backup, vazios, grandes demais ou de versão mais nova são recusados com mensagem clara", async () => {
  const casos = [
    ["", /vazio/], ["não é json", /JSON/], ["[]", /não é um backup/], ['{"formato":"outro.app"}', /não é um backup/],
    [JSON.stringify({ formato: FORMATO, versaoFormato: 2 }), /formato mais novo/],
    [JSON.stringify({ formato: FORMATO, versaoFormato: 1, schema: 99 }), /versão mais nova/],
    [JSON.stringify({ formato: FORMATO, versaoFormato: 1, schema: 1, unidadeValores: "reais" }), /unidade/],
  ];
  for (const [t, re] of casos) { const r = await validarTextoBackup(t, CTX); assert.equal(r.ok, false); assert.match(r.erros[0], re, t.slice(0, 40)); }
  const r = await validarTextoBackup("x".repeat(LIMITE_BYTES + 1), CTX); // 1 byte acima do limite
  assert.match(r.erros[0], /50 MB/);
});

test("cada registro é validado: valores, datas, tipos, ids, referências e campos (com checksum refeito)", async () => {
  const quebrar = [
    ["valor com ponto flutuante", (d) => { d.despesas[0].valor = 300.5; }, /valor inválido/],
    ["valor negativo", (d) => { d.receitas[0].valor = -100; }, /valor inválido/],
    ["valor zero", (d) => { d.despesas[0].valor = 0; }, /maior que zero/],
    ["valor em texto", (d) => { d.despesas[0].valor = "300"; }, /valor inválido/],
    ["data impossível", (d) => { d.despesas[0].data = "2026-02-31"; }, /data inválida/],
    ["tipo fora da lista", (d) => { d.receitas[0].tipo = "talvez"; }, /fora da lista/],
    ["id repetido", (d) => { d.despesas[1].id = 1; }, /id repetido/],
    ["id inválido", (d) => { d.despesas[1].id = 0; }, /id: precisa/],
    ["categoria inexistente", (d) => { d.despesas[0].categoriaId = 99; }, /não existe/],
    ["categoria do tipo errado", (d) => { d.despesas[0].categoriaId = 3; }, /não é de despesa/],
    ["orçamento duplicado", (d) => { d.orcamentos.push({ ...d.orcamentos[0], id: 2 }); }, /mais de um limite/],
    ["meta sem movimentações que expliquem o valor", (d) => { d.metas[0].valorAtual = 999; }, /não confere/],
    ["movimento de meta inexistente", (d) => { d.movimentosMeta[0].metaId = 7; }, /não existe/],
    ["campo desconhecido", (d) => { d.receitas[0].senha = "x"; }, /campo desconhecido/],
    ["descrição vazia", (d) => { d.despesas[0].descricao = ""; }, /obrigatório/],
    ["texto com caractere de controle", (d) => { d.despesas[0].descricao = "a\u0000b"; }, /não permitidos/],
    ["configuração desconhecida", (d) => { d.configuracoes.push({ chave: "servidor", valor: "http://x" }); }, /chave desconhecida/],
    ["configuração inválida", (d) => { d.configuracoes[2].valor = 150; }, /percentualAlerta/],
    ["nome de categoria repetido", (d) => { d.categorias[1].nome = "gasolina"; }, /nome repetido/],
    ["histórico sem data", (d) => { d.historico[0].quando = "ontem"; }, /quando/],
  ];
  for (const [nome, fn, re] of quebrar) {
    const obj = await montarBackup(dadosValidos(), META);
    fn(obj.dados); await reassinar(obj); obj.contagem = undefined;
    const r = await validarBackup(obj, CTX);
    assert.equal(r.ok, false, `${nome}: deveria ser recusado`);
    assert.ok(r.erros.some((e) => re.test(e)), `${nome}: ${r.erros.join(" | ")}`);
    assert.equal(r.dados, null);
  }
});

test("mensagens de erro não expõem o conteúdo dos registros (descrições, valores)", async () => {
  const obj = await montarBackup(dadosValidos(), META);
  obj.dados.despesas[0].descricao = "Segredo Pessoal" + "\u0007"; obj.dados.despesas[0].valor = 123.45; await reassinar(obj);
  const r = await validarBackup(obj, CTX);
  const tudo = r.erros.join(" ");
  assert.ok(!tudo.includes("Segredo") && !tudo.includes("123.45"), tudo);
});

test("tabela faltando ou desconhecida", async () => {
  const obj = await montarBackup(dadosValidos(), META);
  delete obj.dados.metas; await reassinar(obj);
  assert.match((await validarBackup(obj, CTX)).erros[0], /falta a tabela metas/);
  const obj2 = await montarBackup(dadosValidos(), META);
  obj2.dados.usuarios = []; await reassinar(obj2);
  assert.match((await validarBackup(obj2, CTX)).erros[0], /tabela desconhecida/);
});

test("migração de backup: um backup do schema 1 passa pelas migrações seguintes sem alterar o objeto original", async () => {
  const sinteticas = [
    ...MIGRACOES,
    { versao: 3, backup: (d) => ({ ...d, despesas: d.despesas.map((x) => ({ ...x, observacao: x.observacao || "(migrado)" })) }) },
  ];
  const original = dadosValidos();
  const migrado = migrarDadosBackup(original, 1, 3, sinteticas);
  assert.equal(migrado.despesas[0].observacao, "(migrado)");
  assert.deepEqual(migrado.temporadas, [], "a migração 2 real também passou");
  assert.equal(original.despesas[0].observacao, "", "o original não muda");
  assert.deepEqual(migrarDadosBackup(original, 3, 3, sinteticas), original, "nada a migrar");
  const r = await validarBackup(await montarBackup(original, META), { schemaAtual: 3, migracoes: sinteticas });
  assert.equal(r.ok, true, r.erros.join(" | ")); assert.equal(r.dados.despesas[0].observacao, "(migrado)");
});

// ---------- Jornada (schema 2) ----------
const META2 = { versaoApp: "1.1.0", schema: 2, banco: 2, criadoEm: "2026-11-29T12:00:00.000Z" };
function dadosJornada() {
  const d = dadosValidos();
  d.temporadas = [{ ano: 2026, dataInicio: "2026-01-01", dataFim: "2026-12-31", status: "ativa", criadoEm: "2026-03-01T12:00:00.000Z", encerradaEm: null, final: null }];
  const reg = (id, chave, extra) => ({ id, chave, temporada: 2026, tipo: "conquista", evento: "RECEITA_REGISTRADA", origem: "lancamentos", itemId: "primeiro_passo", nivel: null, ref: null, pontos: 25, titulo: "Primeiro Passo", descricao: "", dados: null, quando: "2026-03-01T12:00:00.000Z", ...extra });
  d.eventosProgressao = [
    reg(1, "temporada_iniciada@2026", { tipo: "temporada", evento: "TEMPORADA_INICIADA", origem: "temporada", itemId: null, pontos: 0, titulo: "Temporada 2026 iniciada" }),
    reg(2, "primeiro_passo@2026"),
    reg(3, "fechamento@2026-03", { tipo: "fechamento", evento: "MES_FECHADO", origem: "fechamento_mensal", itemId: null, ref: "2026-03", pontos: 0, titulo: "Março/2026 fechado", dados: { ref: "2026-03", acompanhado: true } }),
  ];
  return d;
}

test("backup do schema 2 traz a Jornada (temporadas e diário) e volta idêntico", async () => {
  const obj = await montarBackup(dadosJornada(), META2);
  assert.equal(obj.contagem.temporadas, 1); assert.equal(obj.contagem.eventosProgressao, 3);
  const r = await validarTextoBackup(serializar(obj), CTX);
  assert.equal(r.ok, true, r.erros.join("\n"));
  assert.deepEqual(r.dados, dadosJornada());
});

test("backup do schema 1 com tabela da Jornada é recusado (tabela que não existia naquela versão)", async () => {
  const obj = await montarBackup(dadosValidos(), META);
  obj.dados.temporadas = []; await reassinar(obj);
  assert.match((await validarBackup(obj, CTX)).erros[0], /tabela desconhecida/);
});

test("registros da Jornada são validados: pontos duplicados, temporada inexistente, valores e campos (com checksum refeito)", async () => {
  const quebrar = [
    ["mesma concessão duas vezes", (d) => { d.eventosProgressao.push({ ...d.eventosProgressao[1], id: 9 }); }, /chave repetida/],
    ["concessão de temporada que não existe", (d) => { d.eventosProgressao[1].temporada = 2025; }, /temporada 2025 não existe/],
    ["duas temporadas ativas", (d) => { d.temporadas.push({ ...d.temporadas[0], ano: 2027, dataInicio: "2027-01-01", dataFim: "2027-12-31" }); }, /mais de uma temporada ativa/],
    ["temporada repetida", (d) => { d.temporadas.push({ ...d.temporadas[0], status: "concluida" }); }, /ano repetido/],
    ["pontos negativos", (d) => { d.eventosProgressao[1].pontos = -50; }, /pontos/],
    ["pontos fracionados", (d) => { d.eventosProgressao[1].pontos = 2.5; }, /pontos/],
    ["evento desconhecido", (d) => { d.eventosProgressao[1].evento = "GASTOU_MUITO"; }, /evento: valor fora da lista/],
    ["campo desconhecido no diário", (d) => { d.eventosProgressao[1].bonus = 1000; }, /campo desconhecido/],
    ["temporada fora de 1º/jan–31/dez", (d) => { d.temporadas[0].dataFim = "2026-06-30"; }, /dataFim/],
    ["temporada concluída sem resultado", (d) => { d.temporadas[0].status = "concluida"; d.temporadas[0].encerradaEm = "2027-01-06T12:00:00.000Z"; }, /final/],
    ["título com controle", (d) => { d.eventosProgressao[1].titulo = "x\u0000"; }, /não permitidos/],
    ["título exibido inexistente", (d) => { d.configuracoes.push({ chave: "jornadaTitulo", valor: "imperador" }); }, /jornadaTitulo/],
  ];
  for (const [nome, fn, re] of quebrar) {
    const obj = await montarBackup(dadosJornada(), META2);
    fn(obj.dados); await reassinar(obj); obj.contagem = undefined;
    const r = await validarBackup(obj, CTX);
    assert.equal(r.ok, false, `${nome}: deveria ser recusado`);
    assert.ok(r.erros.some((e) => re.test(e)), `${nome}: ${r.erros.join(" | ")}`);
  }
});
