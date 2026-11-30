// Identidade visual (1.2): todas as cores vêm dos tokens de css/style.css (:root) e todo token usado existe.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const css = (f) => readFileSync(new URL(`../../css/${f}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const ARQUIVOS = readdirSync(new URL("../../css/", import.meta.url)).filter((f) => f.endsWith(".css"));
const COR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/;
const BLOCO_ROOT = /:root\s*\{[\s\S]*?\n\}/; // o primeiro bloco :root de style.css (os tokens)

test("cores literais (hex, rgb, hsl) só existem nos tokens de style.css", () => {
  const problemas = [];
  for (const f of ARQUIVOS) {
    let texto = css(f);
    if (f === "style.css") texto = texto.replace(BLOCO_ROOT, "");
    texto.split("\n").forEach((linha, i) => { if (COR.test(linha)) problemas.push(`${f}:${i + 1}: ${linha.trim().slice(0, 90)}`); });
  }
  assert.deepEqual(problemas, []);
});

test("todo var(--token) usado no CSS e no JS existe (tokens de style.css, propriedades locais ou definidas pelo JS)", () => {
  const definidos = new Set();
  for (const f of ARQUIVOS) for (const m of css(f).matchAll(/(--[a-z0-9-]+)\s*:/g)) definidos.add(m[1]);
  const js = readdirSync(new URL("../../js/ui/", import.meta.url)).filter((f) => f.endsWith(".js")).map((f) => readFileSync(new URL(`../../js/ui/${f}`, import.meta.url), "utf8")).join("\n");
  for (const m of js.matchAll(/setProperty\(\s*"(--[a-z0-9-]+)"/g)) definidos.add(m[1]);
  const faltando = new Set();
  for (const f of ARQUIVOS) for (const m of css(f).matchAll(/var\((--[a-z0-9-]+)/g)) if (!definidos.has(m[1])) faltando.add(`${f}: ${m[1]}`);
  assert.deepEqual([...faltando], []);
});

test("identidade escura: color-scheme dark e paleta mínima pedida existem", () => {
  const raiz = css("style.css").match(BLOCO_ROOT)[0];
  for (const t of ["--bg-primary", "--bg-secondary", "--surface", "--surface-elevated", "--text-primary", "--text-secondary", "--text-muted", "--accent", "--accent-hover", "--success", "--warning", "--danger", "--info", "--border", "--journey"]) {
    assert.match(raiz, new RegExp(`${t}\\s*:`), t);
  }
  assert.match(raiz, /color-scheme:\s*dark/);
});
