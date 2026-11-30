// Responsividade: nenhuma tela (nem os formulários) cria rolagem horizontal, do celular pequeno ao monitor largo.
// Capturas ficam em tests/e2e/saida/ (fora do git) para revisão visual.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import * as A from "./_ambiente.js";

const T = (nome, fn) => test(nome, { skip: A.semNavegador }, fn);
const LARGURAS = [320, 360, 390, 430, 768, 1024, 1280, 1440];
const TELAS = [["#/inicio", "inicio"], ["#/receitas", "receitas"], ["#/despesas", "despesas"], ["#/orcamento", "orcamento"], ["#/metas", "metas"], ["#/relatorios", "relatorios"], ["#/historico", "historico"], ["#/historico?aba=alteracoes", "historico"], ["#/configuracoes", "configuracoes"], ["#/configuracoes/categorias", "configuracoes/categorias"], ["#/configuracoes/backup", "configuracoes/backup"], ["#/configuracoes/diagnostico", "configuracoes/diagnostico"], ["#/configuracoes/sobre", "configuracoes/sobre"],
  ["#/jornada", "jornada"], ["#/jornada?aba=conquistas", "jornada"], ["#/jornada?aba=diario", "jornada"], ["#/jornada?aba=perfil", "jornada"], ["#/jornada?aba=hall", "jornada"]];
let dir, srv, nav, ctx, page;
before(async () => { if (A.semNavegador) return; dir = A.copiaDoApp(); srv = await A.servidor({ app: dir }); nav = await A.navegador(); ctx = await nav.newContext(); page = await ctx.newPage(); await A.abrirApp(page, srv.url); await A.semearDemo(page); });
after(async () => { if (A.semNavegador) return; await nav.close(); await srv.fechar(); A.limpar(dir); });
const sobra = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

T(`${TELAS.length} telas sem rolagem horizontal em ${LARGURAS.join(", ")} px`, async () => {
  const problemas = [];
  for (const w of LARGURAS) {
    await page.setViewportSize({ width: w, height: 800 });
    for (const [h, t] of TELAS) {
      await A.irPara(page, h, t);
      const s = await sobra();
      if (s > 0) problemas.push(`${t} em ${w}px: ${s}px a mais`);
      if ((w === 390 || w === 1280) && (t === "inicio" || t === "relatorios" || t === "orcamento" || h === "#/jornada")) A.gravarSaida(`${w}-${t}.png`, await page.screenshot({ fullPage: true }));
    }
  }
  assert.deepEqual(problemas, []);
});

T("formulários (despesa, meta) e a navegação inferior cabem em 320 px", async () => {
  await page.setViewportSize({ width: 320, height: 640 });
  await A.irPara(page, "#/despesas", "despesas");
  await page.click('.tela-cabecalho [data-acao="nova-despesa"]');
  await page.waitForSelector('form[name="despesa"]');
  assert.equal(await sobra(), 0);
  const caixa = await page.locator("dialog.modal").boundingBox();
  assert.ok(caixa.width <= 320 && caixa.x >= 0, `modal dentro da tela: ${JSON.stringify(caixa)}`);
  A.gravarSaida("320-form-despesa.png", await page.screenshot());
  await page.keyboard.press("Escape");
  const visiveis = () => page.$$eval(".nav-item", (els) => els.filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.rota, r.left, r.right]; }));
  const itens = await visiveis();
  assert.equal(itens.length, 7, "7 itens na barra inferior (a Jornada fica no topo e no Início, para não apertar a barra)");
  assert.ok(itens.every(([, l, r]) => l >= 0 && r <= 320), `itens dentro da largura: ${JSON.stringify(itens)}`);
  const chip = await page.locator("#chip-jornada").boundingBox();
  assert.ok(chip && chip.x >= 0 && chip.x + chip.width <= 320, `chip da Jornada visível no topo: ${JSON.stringify(chip)}`);
  await page.setViewportSize({ width: 1280, height: 800 });
  const lateral = await visiveis();
  assert.deepEqual(lateral.map((x) => x[0]), ["inicio", "receitas", "despesas", "orcamento", "metas", "relatorios", "jornada", "configuracoes"], "no PC a barra lateral mostra a Jornada");
});
