// Jornada Financeira — regras puras: pontuação, duplicidade, nível, patente, conquistas, fechamento de mês,
// sequências, metas, ocultas e temporada. Dados sintéticos (tests/unit/_jornada.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { pfDoNivel, nivelDe } from "../../js/progressao/niveis.js";
import { patenteDe, PATENTES } from "../../js/progressao/patentes.js";
import { situacaoMes, podeEncerrar, PRAZO_FECHAMENTO_DIAS } from "../../js/progressao/temporadas.js";
import { sequenciaSemanal, semanaDe } from "../../js/progressao/streaks.js";
import { CONQUISTAS, itensDoCatalogo } from "../../js/progressao/conquistas.js";
import { resumoTemporada, contagemConquistas, estadoJornada, somaPontos } from "../../js/progressao/motor.js";
import { titulosDesbloqueados } from "../../js/progressao/titulos.js";
import { novosDados, receita, despesa, orcamento, meta, aporte, mesCompleto, avaliar, chaves, pontos, CAT, CFG } from "./_jornada.js";

test("níveis: curva crescente, primeiros rápidos (50, 125, 225…), nível 18 a partir de 4.250 PF", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 10, 17, 18].map(pfDoNivel), [0, 50, 125, 225, 350, 1350, 3800, 4250]);
  for (let n = 2; n < 60; n++) assert.ok(pfDoNivel(n + 1) - pfDoNivel(n) > pfDoNivel(n) - pfDoNivel(n - 1), "cada nível custa mais que o anterior");
  assert.equal(nivelDe(0).nivel, 1); assert.equal(nivelDe(49).nivel, 1); assert.equal(nivelDe(50).nivel, 2);
  assert.equal(nivelDe(4250).nivel, 18);
  const n = nivelDe(4850);
  assert.equal(n.nivel, 19); assert.equal(n.faltam, pfDoNivel(20) - 4850);
  assert.throws(() => nivelDe(-1)); assert.throws(() => nivelDe(1.5));
});

test("patentes: 8 patentes crescentes; próxima e quanto falta", () => {
  assert.equal(PATENTES.length, 8);
  for (let i = 1; i < PATENTES.length; i++) assert.ok(PATENTES[i].minimo > PATENTES[i - 1].minimo);
  assert.equal(patenteDe(0).atual.sigla, "I");
  const p = patenteDe(4750);
  assert.equal(p.atual.nome, "Estrategista"); assert.equal(p.proxima.nome, "Arquiteto"); assert.equal(p.faltam, 7000 - 4750);
  assert.equal(patenteDe(999999).proxima, null);
  for (const x of PATENTES) assert.ok(x.nome && x.sigla && x.descricao && Number.isInteger(x.minimo));
});

test("pontuação: primeiras ações da temporada concedem a quantidade certa", () => {
  const d = novosDados();
  receita(d, "2027-01-05", 300000);
  despesa(d, "2027-01-06", 5000);
  orcamento(d, 2027, 1, CAT.mercado, 60000); orcamento(d, 2027, 1, CAT.gasolina, 30000); orcamento(d, 2027, 1, CAT.lazer, 30000);
  meta(d, { objetivo: 600000, criadoEm: "2027-01-07T10:00:00.000Z" });
  const r = avaliar(d, "2027-01-08");
  const ganhos = Object.fromEntries(r.novos.filter((x) => x.tipo === "conquista").map((x) => [x.itemId, x.pontos]));
  assert.deepEqual(ganhos, { primeiro_passo: 25, primeiro_controle: 25, organizador: 50, objetivo_definido: 50 });
  assert.deepEqual(r.novos.filter((x) => x.tipo === "recompensa").map((x) => [x.itemId, x.ref, x.pontos]), [["semana_acompanhada", "2027-01-04", 10]], "1 recompensa por semana com lançamento");
  assert.equal(pontos(r.novos), 160);
  assert.equal(r.novos[0].origem, "lancamentos"); assert.equal(r.novos[0].temporada, 2027); assert.match(r.novos[0].quando, /^2027-01-08T/);
});

test("duplicidade: avaliar de novo, repetir ações e apagar/criar orçamento não geram PF duplicados", () => {
  const d = novosDados();
  receita(d, "2027-01-05", 300000);
  const os = [orcamento(d, 2027, 1, CAT.mercado, 60000), orcamento(d, 2027, 1, CAT.gasolina, 30000), orcamento(d, 2027, 1, CAT.lazer, 30000)];
  let r = avaliar(d, "2027-01-08");
  const antes = pontos(r.novos);
  r = avaliar(d, "2027-01-08", r.livro);
  assert.deepEqual(r.novos, [], "segunda avaliação não concede nada");
  d.orcamentos = d.orcamentos.filter((o) => !os.includes(o)); // apaga o orçamento…
  r = avaliar(d, "2027-01-09", r.livro);
  orcamento(d, 2027, 1, CAT.mercado, 60000); orcamento(d, 2027, 1, CAT.gasolina, 30000); orcamento(d, 2027, 1, CAT.lazer, 30000); // …e cria de novo
  receita(d, "2027-01-10", 1000); // mais uma receita
  r = avaliar(d, "2027-01-10", r.livro);
  assert.deepEqual(r.novos, []);
  assert.equal(somaPontos(r.livro, 2027), antes);
  assert.equal(new Set(r.livro.map((x) => x.chave)).size, r.livro.length, "chaves únicas no diário");
});

test("mês só é avaliado depois de fechado (prazo de 5 dias ou 'Fechar mês'); o resultado fica congelado", () => {
  const d = novosDados();
  mesCompleto(d, 2027, 3);
  assert.equal(PRAZO_FECHAMENTO_DIAS, 5);
  let r = avaliar(d, "2027-04-03");
  assert.ok(!chaves(r.novos).includes("fechamento@2027-03"), "mês terminou, mas ainda está no prazo de lançamentos atrasados");
  const s = situacaoMes({ ano: 2027, mes: 3 }, "2027-04-03");
  assert.equal(s.encerrado, true); assert.equal(s.final, false); assert.equal(s.fechaEm, "2027-04-06");
  r = avaliar(d, "2027-04-03", r.livro, { confirmar: "2027-03" }); // o usuário fechou o mês
  assert.ok(chaves(r.novos).includes("fechamento@2027-03"));
  assert.deepEqual(r.novos.filter((x) => x.tipo === "recompensa").map((x) => [x.itemId, x.pontos]), [["mes_acompanhado", 60], ["mes_no_orcamento", 120]]);
  assert.ok(chaves(r.novos).includes("mes_organizado@2027") && chaves(r.novos).includes("no_controle@2027"));
  // editar o mês depois de fechado não muda nada (nem tira, nem dá pontos de novo)
  despesa(d, "2027-03-28", 90000, CAT.gasolina); // agora a gasolina passaria do limite
  r = avaliar(d, "2027-04-20", r.livro);
  assert.ok(!r.novos.some((x) => x.ref === "2027-03"), "mês congelado");
  assert.equal(r.livro.find((x) => x.chave === "fechamento@2027-03").dados.dentro, true);
});

test("prompt: orçamento de R$ 500 e R$ 0 de despesas porque nada foi registrado NÃO rende 'dentro do orçamento'", () => {
  const d = novosDados();
  receita(d, "2027-05-05", 300000);
  orcamento(d, 2027, 5, CAT.mercado, 50000); orcamento(d, 2027, 5, CAT.gasolina, 30000); orcamento(d, 2027, 5, CAT.lazer, 30000);
  const r = avaliar(d, "2027-06-10");
  const f = r.livro.find((x) => x.chave === "fechamento@2027-05");
  assert.equal(f.dados.acompanhado, false); assert.equal(f.dados.dentro, false);
  assert.ok(!r.novos.some((x) => ["mes_acompanhado", "mes_no_orcamento", "no_controle", "mes_organizado"].includes(x.itemId)));
  assert.match(f.descricao, /acompanhamento incompleto/);
});

test("mês com orçamento ultrapassado: registrado no diário, sem perder pontos; volta por cima no mês seguinte", () => {
  const d = novosDados();
  mesCompleto(d, 2027, 3, { dentro: false });
  mesCompleto(d, 2027, 4, { dentro: true });
  const r = avaliar(d, "2027-05-20");
  assert.ok(chaves(r.novos).includes("ultrapassado@2027-03"));
  assert.equal(r.novos.find((x) => x.chave === "ultrapassado@2027-03").pontos, 0);
  assert.ok(!chaves(r.novos).includes("mes_no_orcamento@2027-03"));
  assert.ok(chaves(r.novos).includes("mes_no_orcamento@2027-04"));
  assert.ok(chaves(r.novos).includes("volta_por_cima@2027"), "conquista oculta");
});

test("sequências: 3 meses seguidos → Disciplina (+500); 6 → Consistência (+1.000); sem gastos fora → Guardião (oculta)", () => {
  const d = novosDados();
  for (let m = 1; m <= 6; m++) mesCompleto(d, 2027, m);
  let r = avaliar(d, "2027-04-10");
  assert.equal(r.novos.find((x) => x.itemId === "disciplina").pontos, 500);
  assert.ok(chaves(r.novos).includes("guardiao_orcamento@2027"));
  assert.ok(!chaves(r.novos).includes("consistencia@2027"));
  r = avaliar(d, "2027-07-10", r.livro);
  assert.equal(r.novos.find((x) => x.itemId === "consistencia").pontos, 1000);
  // um mês fora da sequência quebra a contagem
  const d2 = novosDados();
  mesCompleto(d2, 2027, 1); mesCompleto(d2, 2027, 2, { dentro: false }); mesCompleto(d2, 2027, 3); mesCompleto(d2, 2027, 4);
  assert.ok(!chaves(avaliar(d2, "2027-05-10").novos).includes("disciplina@2027"));
});

test("Mestre do Planejamento exige o orçamento definido ANTES de cada mês começar", () => {
  const d = novosDados();
  for (let m = 1; m <= 12; m++) mesCompleto(d, 2027, m); // orçamento criado no próprio dia 1 de cada mês
  const r = avaliar(d, "2028-01-06", [], { ano: 2027 });
  assert.ok(chaves(r.novos).includes("ano_sob_controle@2027"), "12 meses acompanhados");
  assert.ok(!chaves(r.novos).includes("mestre_planejamento@2027"), "orçamento feito no mês não é planejamento antecipado");
});

test("progressivas: Economista sobe de nível conforme a sobra dos meses acompanhados", () => {
  const d = novosDados();
  mesCompleto(d, 2027, 1, { salario: 81000 + 30000 }); // gasto do mês = R$ 810 → sobra R$ 300
  const r = avaliar(d, "2027-02-10");
  assert.deepEqual(r.novos.filter((x) => x.itemId === "economista").map((x) => [x.nivel, x.pontos]), [[1, 50]]);
  assert.equal(r.fatos.economia, 30000);
  mesCompleto(d, 2027, 2, { salario: 81000 + 120000 }); // sobra R$ 1.200 → total R$ 1.500
  const r2 = avaliar(d, "2027-03-10", r.livro);
  assert.deepEqual(r2.novos.filter((x) => x.itemId === "economista").map((x) => x.nivel), [2]);
});

test("metas: só conta meta real (≥ R$ 200, 14 dias, metade guardada depois de criar); uma vez por meta", () => {
  const d = novosDados();
  const boa = meta(d, { objetivo: 100000, inicial: 20000, criadoEm: "2027-02-01T10:00:00.000Z" });
  aporte(d, boa, 40000, "2027-02-10T10:00:00.000Z");
  aporte(d, boa, 40000, "2027-02-20T10:00:00.000Z"); // alcançada no dia 19, com 80% guardado depois
  const rapida = meta(d, { nome: "Rápida", objetivo: 50000, criadoEm: "2027-02-01T10:00:00.000Z" });
  aporte(d, rapida, 50000, "2027-02-02T10:00:00.000Z"); // em 1 dia: não conta
  meta(d, { nome: "De mentira", objetivo: 30000, inicial: 30000, criadoEm: "2027-02-01T10:00:00.000Z" }); // já nasce completa
  const minuscula = meta(d, { nome: "Minúscula", objetivo: 100, criadoEm: "2027-01-01T10:00:00.000Z" });
  aporte(d, minuscula, 100, "2027-02-20T10:00:00.000Z");
  const r = avaliar(d, "2027-02-21");
  assert.deepEqual(r.novos.filter((x) => x.itemId === "meta_alcancada").map((x) => x.ref), [`meta-${boa.id}`]);
  assert.ok(chaves(r.novos).includes("construtor@2027"));
  assert.ok(chaves(r.novos).includes("grande_reserva@vida"), "reserva de emergência de R$ 1.000 concluída");
  aporte(d, boa, 1000, "2027-03-01T10:00:00.000Z", "retirada"); aporte(d, boa, 1000, "2027-03-20T10:00:00.000Z");
  assert.deepEqual(avaliar(d, "2027-03-21", r.livro).novos.filter((x) => x.itemId === "meta_alcancada"), [], "sair e voltar ao objetivo não paga de novo");
});

test("conquistas 'na vida' só uma vez em todas as temporadas; 'por temporada' de novo na seguinte", () => {
  const d = novosDados();
  receita(d, "2027-01-05", 1000);
  const m = meta(d, { objetivo: 200000, inicial: 100000, criadoEm: "2027-01-02T10:00:00.000Z" });
  let r = avaliar(d, "2027-01-10");
  assert.ok(chaves(r.novos).includes("reserva_criada@vida") && chaves(r.novos).includes("primeiro_passo@2027"));
  receita(d, "2028-01-05", 1000);
  aporte(d, m, 10000, "2028-01-06T10:00:00.000Z");
  r = avaliar(d, "2028-01-10", r.livro);
  assert.ok(chaves(r.novos).includes("primeiro_passo@2028"));
  assert.ok(!r.novos.some((x) => x.itemId === "reserva_criada"));
});

test("patentes registradas ao cruzar os limites (sem PF), também quando cruza mais de uma de uma vez", () => {
  const d = novosDados();
  for (let m = 1; m <= 6; m++) mesCompleto(d, 2027, m);
  const r = avaliar(d, "2027-07-10");
  const pf = pontos(r.novos);
  const pats = r.novos.filter((x) => x.tipo === "patente").map((x) => x.itemId);
  assert.deepEqual(pats, PATENTES.filter((p) => p.minimo > 0 && p.minimo <= pf).map((p) => p.sigla));
  assert.ok(r.novos.filter((x) => x.tipo === "patente").every((x) => x.pontos === 0));
  assert.ok(pats.length >= 2, `pf=${pf}`);
});

test("ocultas: Previdente (orçamento antes do mês), Mês Azul (20% guardado) e Fim de Ano (dezembro no controle)", () => {
  const d = novosDados();
  for (const m of [9, 10, 11]) mesCompleto(d, 2027, m, { orcadoEm: `2027-${String(m - 1).padStart(2, "0")}-25T12:00:00.000Z` });
  mesCompleto(d, 2027, 12);
  const r = avaliar(d, "2028-01-10", [], { ano: 2027 });
  assert.ok(chaves(r.novos).includes("previdente@2027"));
  assert.ok(chaves(r.novos).includes("mes_azul@2027"));
  assert.ok(chaves(r.novos).includes("fim_de_ano@2027"));
});

test("ritmo: sequência SEMANAL (não diária); a semana atual só quebra quando termina", () => {
  assert.equal(semanaDe("2027-01-04") - semanaDe("2027-01-03"), 1, "a semana começa na segunda-feira");
  const datas = ["2027-01-04", "2027-01-12", "2027-01-20", "2027-01-27"];
  assert.deepEqual(sequenciaSemanal(datas, { inicio: "2027-01-01", hoje: "2027-01-28" }), { atual: 4, maior: 4, semanasAtivas: 4 });
  assert.equal(sequenciaSemanal(datas, { inicio: "2027-01-01", hoje: "2027-02-02" }).atual, 4, "semana atual ainda sem lançamento: não quebrou");
  assert.equal(sequenciaSemanal(datas, { inicio: "2027-01-01", hoje: "2027-02-09" }).atual, 0, "uma semana inteira sem lançamentos quebra");
  const d = novosDados();
  for (let s = 0; s < 4; s++) despesa(d, `2027-01-${String(4 + s * 7).padStart(2, "0")}`, 1000);
  assert.deepEqual(avaliar(d, "2027-01-30").novos.filter((x) => x.itemId === "ritmo").map((x) => [x.nivel, x.pontos]), [[1, 50]]);
});

test("semana acompanhada exige registro na própria semana (ou até 7 dias depois): lançar o ano de uma vez não cria semanas", () => {
  const d = novosDados();
  const deUmaVez = "2027-11-10T12:00:00.000Z"; // num só dia: despesas datadas de janeiro a outubro e de dezembro
  for (let m = 1; m <= 10; m++) for (const dia of [3, 10, 17, 24]) despesa(d, `2027-${String(m).padStart(2, "0")}-${String(dia).padStart(2, "0")}`, 1000, CAT.mercado, deUmaVez);
  despesa(d, "2027-12-15", 1000, CAT.mercado, deUmaVez);
  despesa(d, "2027-11-09", 1000); // lançada no dia: semana de 08/11
  despesa(d, "2027-11-07", 1000, CAT.mercado, "2027-11-09T12:00:00.000Z"); // domingo, registrada na terça seguinte: dentro do prazo
  const r1 = avaliar(d, "2027-11-10", [], { ano: 2027 });
  assert.deepEqual(chaves(r1.novos).filter((k) => k.startsWith("semana@")), ["semana@2027-11-01", "semana@2027-11-08"]);
  assert.equal(r1.fatos.semanas.maior, 2);
  assert.ok(!chaves(r1.novos).some((k) => k.startsWith("ritmo#")), "sem Ritmo por lançamentos retroativos");
  // a despesa adiantada (dezembro) também não cria semana quando dezembro chega
  const r2 = avaliar(d, "2027-12-20", r1.livro, { ano: 2027 });
  assert.ok(!chaves(r2.novos).includes("semana@2027-12-13"));
});

test("temporada: encerra após 31/12 com dezembro fechado; retrato congelado; a próxima começa do zero", () => {
  assert.equal(podeEncerrar(2027, "2027-12-31"), false);
  assert.equal(podeEncerrar(2027, "2028-01-03"), false, "dezembro ainda no prazo de fechamento");
  assert.equal(podeEncerrar(2027, "2028-01-03", 1, true), true, "dezembro fechado pelo usuário");
  assert.equal(podeEncerrar(2027, "2028-01-06"), true);
  const d = novosDados();
  for (let m = 1; m <= 12; m++) mesCompleto(d, 2027, m, { orcadoEm: m === 1 ? "2026-12-20T12:00:00.000Z" : `2027-${String(m - 1).padStart(2, "0")}-20T12:00:00.000Z` });
  const r = avaliar(d, "2028-01-06", [], { ano: 2027 });
  const final = resumoTemporada({ ano: 2027, livro: r.livro, fatos: r.fatos });
  assert.equal(final.pontos, somaPontos(r.livro, 2027));
  assert.ok(chaves(r.novos).includes("ano_sob_controle@2027") && chaves(r.novos).includes("mestre_planejamento@2027"));
  assert.equal(final.estatisticas.mesesAcompanhados, 12);
  assert.equal(final.melhorSequencia.meses, 12);
  assert.ok(final.conquistas > 0 && final.totalConquistas === itensDoCatalogo().length);
  const r2028 = avaliar(d, "2028-01-10", r.livro, { ano: 2028 });
  assert.equal(somaPontos(r2028.livro, 2028), 0, "nova temporada começa com 0 PF");
  assert.equal(somaPontos(r2028.livro, 2027), final.pontos, "histórico da temporada anterior preservado");
});

test("estado para a tela: contagem, maestrias, títulos, ranking e meses pendentes de fechamento", () => {
  const d = novosDados();
  for (let m = 1; m <= 3; m++) mesCompleto(d, 2027, m);
  const r = avaliar(d, "2027-04-02");
  const e = estadoJornada({ temporada: { ano: 2027, criadoEm: "2027-01-01T00:00:00.000Z" }, temporadas: [], livro: r.livro, fatos: r.fatos, hoje: "2027-04-02", cfg: { ...CFG, jornadaTitulo: "disciplinado" } });
  assert.equal(e.pontos, somaPontos(r.livro, 2027));
  assert.deepEqual(e.pendentes.map((p) => p.ref), ["2027-03"], "março terminou e aguarda fechamento");
  assert.equal(e.contagem.total, itensDoCatalogo().length);
  assert.equal(e.maestrias.length, 6);
  assert.ok(e.maestrias.every((m) => m.percentual >= 0 && m.percentual <= 100));
  assert.ok(e.conquistas.filter((x) => x.oculta).every((x) => x.c.oculta && !x.registro), "ocultas não reveladas antes de acontecer");
  assert.equal(e.titulos.ativo, null, "título escolhido mas ainda não desbloqueado não aparece");
  assert.equal(e.ranking.length, 1);
  assert.ok(e.proximos.length > 0 && e.proximos.length <= 3);
  assert.deepEqual(titulosDesbloqueados(r.livro), ["organizado", "economista"], "Economista III: R$ 2.190 de sobra por mês");
  assert.equal(contagemConquistas(r.livro, 2027).feitas, e.contagem.feitas);
  assert.equal(CONQUISTAS.filter((c) => c.oculta).length, 6);
});
