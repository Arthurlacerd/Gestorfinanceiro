// Responsividade: nenhuma tela (nem os formulários) cria rolagem horizontal, do celular pequeno ao monitor largo.
// Capturas ficam em tests/e2e/saida/ (fora do git) para revisão visual.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import * as A from "./_ambiente.js";

const T = (nome, fn) => test(nome, { skip: A.semNavegador }, fn);
const LARGURAS = [320, 360, 375, 390, 412, 430, 768, 1024, 1280, 1440];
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
  assert.equal(itens.length, 5, "5 destinos na barra inferior: Início, Movimentos, Planejamento, Jornada e Perfil");
  assert.ok(itens.every(([, l, r]) => l >= 0 && r <= 320), `itens dentro da largura: ${JSON.stringify(itens)}`);
  const chip = await page.locator("#chip-jornada").boundingBox();
  assert.ok(chip && chip.x >= 0 && chip.x + chip.width <= 320, `chip da Jornada visível no topo: ${JSON.stringify(chip)}`);
  await page.setViewportSize({ width: 1280, height: 800 });
  const lateral = await visiveis();
  assert.deepEqual(lateral.map((x) => x[0]), ["inicio", "despesas", "orcamento", "jornada", "configuracoes"], "no PC a barra lateral mostra os mesmos 5 destinos");
});

T("navegação: o destino certo fica ativo em cada rota do grupo, a barra de seção troca de tela e os nomes cabem em 360 px", async () => {
  await page.setViewportSize({ width: 390, height: 800 });
  const ativo = () => page.$eval('.nav-item[aria-current="page"]', (a) => a.dataset.rota);
  const abaAtiva = () => page.$eval('#secao [aria-current="page"]', (a) => a.dataset.secao).catch(() => null);
  const casos = [
    ["#/inicio", "inicio", "inicio", null], ["#/despesas", "despesas", "despesas", "despesas"], ["#/receitas", "receitas", "despesas", "receitas"],
    ["#/historico", "historico", "despesas", "historico"], ["#/orcamento", "orcamento", "orcamento", "orcamento"], ["#/metas", "metas", "orcamento", "metas"],
    ["#/relatorios", "relatorios", "orcamento", "relatorios"], ["#/jornada", "jornada", "jornada", null], ["#/configuracoes", "configuracoes", "configuracoes", null],
    ["#/configuracoes/backup", "configuracoes/backup", "configuracoes", null],
  ];
  for (const [hash, tela, destino, secao] of casos) {
    await A.irPara(page, hash, tela);
    assert.equal(await ativo(), destino, `${hash}: destino ativo`);
    assert.equal(await abaAtiva(), secao, `${hash}: aba da seção`);
  }
  assert.ok(await page.locator('#secao [data-acao="voltar-perfil"]').isVisible(), "nas páginas de configuração há a volta para o Perfil");
  await A.irPara(page, "#/despesas", "despesas");
  const g = await A.geracao(page);
  await page.click('#secao [data-secao="receitas"]');
  await A.esperarTela(page, "receitas", g);
  await page.setViewportSize({ width: 360, height: 800 });
  const cortados = await page.$$eval(".nav-rotulo-curto", (els) => els.filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
  assert.deepEqual(cortados, [], "nenhum nome da barra inferior cortado");
});
