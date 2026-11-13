// Gera assets/og.png (1200x630, prévia do link no WhatsApp) e, com --preview, prints do dist/index.html.
// Uso: node og.mjs [pessoa] [--preview [pasta]]   (pessoa: elivelton, o padrão, ou mariana)
// Depois rode python3 build.py <pessoa> de novo para o og.png entrar no plugin.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const PESSOAS = {
  elivelton: { nome: "Elivelton Viveiro", cargo: "Especialista em Consultoria Empresarial e Tecnologia", dir: "" },
  mariana: { nome: "Mariana Junqueira Munhoz", cargo: "Especialista em Planejamento Empresarial", dir: "mariana" },
};
const key = process.argv.slice(2).find((x) => PESSOAS[x]) || "elivelton";
const P = PESSOAS[key];
const a = (n) => path.join(here, "assets", P.dir, n);
const brand = (n) => path.join(here, "assets", n);
const b64 = (n, mime, f = a) => `data:${mime};base64,${fs.readFileSync(f(n)).toString("base64")}`;
const fotoFile = ["foto.jpg", "foto.jpeg", "foto.png"].find((n) => fs.existsSync(a(n)));
const foto = fotoFile ? b64(fotoFile, fotoFile.endsWith("png") ? "image/png" : "image/jpeg") : "";
const bubble = "M24 6H76A18 18 0 0 1 94 24V64A18 18 0 0 1 76 82H40L16 98L24 82A18 18 0 0 1 6 64V24A18 18 0 0 1 24 6Z";

const html = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&family=Figtree:wght@500;700&display=swap">
<style>
body{margin:0;width:1200px;height:630px;background:#0B2A33;color:#FBF8F4;font-family:Figtree,sans-serif;display:grid;grid-template-columns:330px 1fr;gap:64px;align-items:center;padding:0 90px;box-sizing:border-box;position:relative;overflow:hidden}
.ph{width:330px;height:330px}
.logo{height:46px;display:block;margin-bottom:40px}
h1{font-family:"Bricolage Grotesque",sans-serif;font-weight:800;font-size:${P.nome.length > 20 ? 68 : 84}px;letter-spacing:-.025em;line-height:1.02;margin:0 0 18px}
.role{font-weight:700;font-size:30px;color:#FF9F2E;line-height:1.25;margin:0 0 26px}
.frase{font-size:28px;line-height:1.35;color:rgba(251,248,244,.82);margin:0}
.bar{position:absolute;left:0;right:0;bottom:0;height:14px;background:#FF9F2E}
</style></head><body>
<svg class="ph" viewBox="0 0 100 100"><defs><clipPath id="c"><path d="${bubble}"/></clipPath></defs>
<g clip-path="url(#c)"><rect width="100" height="100" fill="#123B47"/>
${foto ? `<image x="6" y="4" width="88" height="94" preserveAspectRatio="xMidYMid slice" href="${foto}"/>`
       : `<text x="50" y="58" text-anchor="middle" font-family="Bricolage Grotesque" font-weight="800" font-size="40" fill="#FBF8F4">${P.nome[0]}</text>`}</g>
<path d="${bubble}" fill="none" stroke="#FF9F2E" stroke-width="3" stroke-linejoin="round"/></svg>
<div><img class="logo" src="${b64("logo-horizontal_fundo-escuro.svg", "image/svg+xml", brand)}">
<h1>${P.nome}</h1><p class="role">${P.cargo}</p>
<p class="frase">Gestão de atendimento para estabelecimentos comerciais</p></div>
<div class="bar"></div></body></html>`;

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome" });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: a("og.png") });
console.log("og.png pronto");

if (process.argv.includes("--preview")) {
  const nxt = process.argv[process.argv.indexOf("--preview") + 1];
  const out = nxt && !PESSOAS[nxt] && !nxt.startsWith("--") ? nxt : here;
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await p.goto("file://" + path.join(here, "dist", key, "index.html"), { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(out, "preview-fechado.png"), fullPage: true });
  await p.click("summary");
  await p.screenshot({ path: path.join(out, "preview-aberto.png"), fullPage: true });
  console.log("scrollWidth", await p.evaluate(() => document.documentElement.scrollWidth));
}
await browser.close();
