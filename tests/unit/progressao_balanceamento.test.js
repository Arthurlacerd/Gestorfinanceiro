// Balanceamento da temporada: três perfis simulados mês a mês durante um ano inteiro.
// Objetivos: primeiros níveis rápidos, meio da tabela moderado, patentes altas difíceis, a máxima só para uma
// temporada quase perfeita e só no fim do ano. Nenhum perfil evolui gastando mais.
import { test } from "node:test";
import assert from "node:assert/strict";
import { despesa, CAT } from "./_jornada.js";
import { simular, iniciante, regular, disciplinado, resumo, p2 } from "./_perfis.js";

test("iniciante: evolui rápido no começo, mas sem acompanhar o mês não passa de Organizador (III)", () => {
  const t = simular(iniciante);
  assert.ok(t[0].pf > 0, "já pontua no primeiro mês");
  const fim = t[11].patente.ordem;
  assert.ok(fim >= 2 && fim <= 3, resumo(t));
});

test("regular: acompanha o ano, falha às vezes — termina entre Controlador (IV) e Arquiteto (VI)", () => {
  const t = simular(regular({}));
  const fim = t[11].patente.ordem;
  assert.ok(fim >= 4 && fim <= 6, resumo(t));
  assert.ok(t[2].patente.ordem >= 2, "nos primeiros meses já subiu de patente");
});

test("disciplinado: chega ao topo, mas a patente máxima só vem com o fechamento do ano", () => {
  const t = simular(disciplinado({}));
  assert.ok(t[0].nivel >= 5, `primeiros níveis rápidos (nível ${t[0].nivel} após janeiro)`);
  assert.ok(t[5].patente.ordem <= 6, `no meio do ano ainda não é Mestre: ${resumo(t)}`);
  assert.ok(t[10].patente.ordem <= 7, `Visionário (VIII) não antes do fim da temporada: ${resumo(t)}`);
  assert.equal(t[11].patente.sigla, "VIII", resumo(t));
});

test("nenhum perfil sobe por gastar mais: o mesmo ano com o dobro de gastos fora do orçamento não rende mais PF", () => {
  const base = simular(regular({}))[11].pf;
  const gastador = simular((d, m) => { regular({})(d, m); despesa(d, `2027-${p2(m)}-26`, 80000, CAT.outras); })[11].pf;
  assert.ok(gastador <= base, `${gastador} > ${base}`);
});
