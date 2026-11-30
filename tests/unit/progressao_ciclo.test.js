// Ciclo da Jornada (progressao/ciclo.js): primeira temporada, encerramento, temporadas em sequência, "Fechar mês",
// idempotência e — o mais importante — nenhum dado financeiro é alterado. Também confere que TUDO o que o motor
// gera passa pelos mesmos validadores usados na gravação e na restauração de backup.
import { test } from "node:test";
import assert from "node:assert/strict";
import { avaliarJornada, conferirMesParaFechar } from "../../js/progressao/ciclo.js";
import { somaPontos } from "../../js/progressao/motor.js";
import { validarEventoProgressao, validarTemporada, validarRelacoes, ErroValidacao } from "../../js/nucleo/validacao.js";
import { novosDados, mesCompleto, meta, aporte, CFG } from "./_jornada.js";
import { disciplinado } from "./_perfis.js";

const p2 = (n) => String(n).padStart(2, "0");
const agoraDe = (hoje) => `${hoje}T13:00:00.000Z`;
/** Roda o ciclo como a camada de dados faz: aplica o que deve ser gravado e devolve o novo estado. */
function ciclo(d, hoje, estado = { livro: [], temporadas: [] }, confirmar = null) {
  const r = avaliarJornada({ dados: d, cfg: CFG, hoje, agora: agoraDe(hoje), livro: estado.livro, temporadas: estado.temporadas, confirmar });
  const livro = [...estado.livro, ...r.novos.map((x, i) => ({ id: estado.livro.length + i + 1, ...x }))];
  const temporadas = [...new Map([...estado.temporadas, ...r.temporadas].map((t) => [t.ano, t])).values()];
  return { r, livro, temporadas };
}
function anoDisciplinado(ano = 2027) {
  const d = novosDados(), est = {};
  // mesmo perfil do balanceamento, que simula 2027
  for (let m = 1; m <= 12; m++) disciplinado(est)(d, m);
  assert.equal(ano, 2027);
  return d;
}

test("primeira abertura: abre a temporada do ano atual (registro TEMPORADA_INICIADA) e avalia o que já existe", () => {
  const d = novosDados();
  for (let m = 1; m <= 3; m++) mesCompleto(d, 2027, m);
  const { r, livro, temporadas } = ciclo(d, "2027-04-10");
  assert.equal(r.ativa.ano, 2027);
  assert.deepEqual(temporadas.map((t) => [t.ano, t.status]), [[2027, "ativa"]]);
  assert.equal(livro[0].chave, "temporada_iniciada@2027");
  assert.equal(livro[0].pontos, 0);
  assert.ok(livro.some((x) => x.chave === "mes_no_orcamento@2027-03"), "meses de antes da atualização contam (dados reais já registrados)");
  assert.ok(somaPontos(livro, 2027) > 0);
});

test("idempotência: rodar o ciclo de novo, no mesmo dia ou depois, não gera nada repetido", () => {
  const d = novosDados();
  for (let m = 1; m <= 5; m++) mesCompleto(d, 2027, m);
  let e = ciclo(d, "2027-06-10");
  for (const hoje of ["2027-06-10", "2027-06-10", "2027-06-11"]) {
    const n = ciclo(d, hoje, e);
    assert.deepEqual(n.r.novos, [], hoje);
    assert.deepEqual(n.r.temporadas, [], hoje);
    e = n;
  }
});

test("encerramento: só depois de 31/12 com dezembro fechado; resultado congelado; a próxima começa com 0 PF", () => {
  const d = anoDisciplinado();
  let e = ciclo(d, "2027-12-20");
  const pfAntes = somaPontos(e.livro, 2027);
  // 3 de janeiro: dezembro ainda no prazo de lançamentos atrasados → a temporada 2027 continua ativa
  e = ciclo(d, "2028-01-03", e);
  assert.equal(e.r.ativa.ano, 2027);
  assert.ok(!e.temporadas.some((t) => t.ano === 2028));
  // 7 de janeiro: dezembro fecha sozinho → 2027 encerrada, 2028 aberta
  e = ciclo(d, "2028-01-07", e);
  const t27 = e.temporadas.find((t) => t.ano === 2027), t28 = e.temporadas.find((t) => t.ano === 2028);
  assert.equal(t27.status, "concluida"); assert.equal(t28.status, "ativa"); assert.equal(e.r.ativa.ano, 2028);
  assert.equal(t27.final.pontos, somaPontos(e.livro, 2027), "o retrato congelado confere com o diário");
  assert.ok(t27.final.pontos >= pfAntes);
  assert.equal(t27.final.patente, "VIII");
  assert.equal(somaPontos(e.livro, 2028), 0, "nova temporada começa do zero");
  const fim = e.livro.find((x) => x.chave === "temporada_concluida@2027");
  assert.deepEqual(fim.dados, t27.final);
  assert.ok(e.livro.some((x) => x.chave === "temporada_iniciada@2028"));
  // depois de encerrada, nada mais entra em 2027
  const n = ciclo(d, "2028-02-10", e);
  assert.ok(n.r.novos.every((x) => x.temporada === 2028));
});

test("'Fechar mês' em dezembro (antes do prazo) encerra a temporada na hora", () => {
  const d = novosDados();
  for (let m = 1; m <= 12; m++) mesCompleto(d, 2027, m);
  let e = ciclo(d, "2027-12-20"); // a Jornada já estava em uso em 2027
  e = ciclo(d, "2028-01-02", e);
  assert.equal(e.r.ativa.ano, 2027, "2 de janeiro: dezembro ainda no prazo");
  e = ciclo(d, "2028-01-02", e, "2027-12");
  assert.equal(e.temporadas.find((t) => t.ano === 2027).status, "concluida");
  assert.equal(e.r.ativa.ano, 2028);
  assert.equal(e.livro.find((x) => x.chave === "fechamento@2027-12").dados.confirmado, true);
});

test("app fechado por mais de um ano: as temporadas que faltam são encerradas em sequência", () => {
  const d = novosDados();
  for (let m = 1; m <= 12; m++) mesCompleto(d, 2027, m);
  mesCompleto(d, 2028, 2);
  let e = ciclo(d, "2027-03-01");
  e = ciclo(d, "2029-03-01", e);
  assert.deepEqual(e.temporadas.map((t) => [t.ano, t.status]).sort(), [[2027, "concluida"], [2028, "concluida"], [2029, "ativa"]]);
  const t27 = e.temporadas.find((t) => t.ano === 2027), t28 = e.temporadas.find((t) => t.ano === 2028);
  assert.ok(t27.final.pontos > t28.final.pontos && t28.final.pontos > 0, "cada temporada fica com o seu resultado");
  assert.ok(e.livro.some((x) => x.chave === "mes_acompanhado@2028-02" && x.temporada === 2028));
});

test("relógio do aparelho voltou no tempo: nada é concedido nem encerrado, nada quebra", () => {
  const d = novosDados();
  for (let m = 1; m <= 3; m++) mesCompleto(d, 2027, m);
  const e = ciclo(d, "2027-04-10");
  const n = ciclo(d, "2026-06-01", e);
  assert.deepEqual(n.r.novos, []); assert.deepEqual(n.r.temporadas, []);
  assert.equal(n.r.ativa.ano, 2027);
});

test("o ciclo nunca altera os dados financeiros (nem o diário recebido)", () => {
  const d = anoDisciplinado();
  const congelar = (o) => { if (o && typeof o === "object") { Object.freeze(o); for (const v of Object.values(o)) congelar(v); } return o; };
  const copia = JSON.parse(JSON.stringify(d));
  congelar(d);
  let e = ciclo(d, "2027-07-10"); congelar(e.livro); congelar(e.temporadas);
  e = ciclo(d, "2028-01-07", e);
  assert.deepEqual(JSON.parse(JSON.stringify(d)), copia);
});

test("tudo o que o ciclo gera passa pelos validadores da gravação e do backup (registros e relações)", () => {
  const d = anoDisciplinado();
  let e = { livro: [], temporadas: [] };
  for (let m = 1; m <= 12; m++) e = ciclo(d, `2027-${p2(m)}-28`, e);
  e = ciclo(d, "2028-01-07", e);
  e = ciclo(d, "2028-03-10", e);
  assert.ok(e.livro.length > 60, `diário com ${e.livro.length} registros`);
  for (const r of e.livro) assert.deepEqual(validarEventoProgressao(r), [], r.chave);
  for (const t of e.temporadas) assert.deepEqual(validarTemporada(t), [], String(t.ano));
  assert.deepEqual(validarRelacoes({ temporadas: e.temporadas, eventosProgressao: e.livro }), []);
  const tipos = new Set(e.livro.map((r) => r.tipo));
  for (const t of ["conquista", "recompensa", "fechamento", "patente", "temporada"]) assert.ok(tipos.has(t), `tipo ${t} coberto`);
});

test("'Fechar mês' só aceita mês terminado, da temporada ativa e ainda aberto", () => {
  const d = novosDados();
  mesCompleto(d, 2027, 1); mesCompleto(d, 2027, 2);
  const e = ciclo(d, "2027-02-03"); // janeiro terminou, mas está no prazo (fecha em 07/02)
  assert.ok(!e.livro.some((x) => x.chave === "fechamento@2027-01"));
  const casos = [["2027-02", /ainda não terminou/], ["2026-12", /temporada ativa/], ["2027-13", /Mês inválido/], ["março", /Mês inválido/]];
  for (const [ref, re] of casos) assert.throws(() => conferirMesParaFechar(ref, 2027, "2027-02-03", CFG, e.livro), (err) => err instanceof ErroValidacao && re.test(err.message), ref);
  const f = ciclo(d, "2027-02-03", e, "2027-01");
  assert.ok(f.livro.some((x) => x.chave === "fechamento@2027-01"));
  assert.throws(() => ciclo(d, "2027-02-03", f, "2027-01"), /já foi fechado/);
});

test("meta concluída depois de encerrada a temporada conta na temporada em que foi concluída", () => {
  const d = novosDados();
  const m = meta(d, { objetivo: 50000, criadoEm: "2027-11-01T12:00:00.000Z" });
  let e = ciclo(d, "2027-11-02");
  aporte(d, m, 50000, "2028-01-03T12:00:00.000Z");
  e = ciclo(d, "2028-01-03", e); // 2027 ainda ativa (dezembro no prazo), mas a meta foi concluída em 2028
  assert.equal(e.r.ativa.ano, 2027);
  assert.ok(!e.livro.some((x) => x.chave === "meta_alcancada@meta-" + m.id), "não entra em 2027");
  e = ciclo(d, "2028-01-07", e);
  const reg = e.livro.find((x) => x.chave === "meta_alcancada@meta-" + m.id);
  assert.ok(reg, "concedida quando 2028 abre"); assert.equal(reg.temporada, 2028);
});
