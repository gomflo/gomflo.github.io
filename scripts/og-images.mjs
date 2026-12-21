/**
 * Genera las imágenes para compartir (Open Graph, 1200×630) de cada herramienta, del inicio y de
 * las apps sin gráfico propio (Guardadito y Garabato).
 *
 *   npm run build && npm run og
 *
 * Lee el HTML de ./dist (título, texto, categoría y pictograma), arma una tarjeta con la misma
 * composición de la página y la captura con Chrome sin interfaz. Escribe public/img/<slug>.jpeg
 * (el inicio es inicio.jpeg). Vuelve a correrlo al agregar herramientas o al cambiar de año (días feriados).
 * Con slugs, solo esas: `npm run og -- garantia` (el inicio solo si se pide `inicio`).
 *
 * Chrome: usa CHROME_PATH o la ruta estándar de macOS.
 */
import { execFile } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const ROOT = new URL("..", import.meta.url).pathname;
const DIST = join(ROOT, "dist");
const OUT = join(ROOT, "public/img");
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
if (!existsSync(DIST)) throw new Error("No existe ./dist: corre npm run build primero.");
if (!existsSync(CHROME)) throw new Error(`No encontré Chrome en ${CHROME}. Define CHROME_PATH.`);

const match = (html, re) => html.match(re)?.[1];
const MARCA = await readFile(join(ROOT, "public/favicon.svg"), "utf8");
// Los colores salen de base.css: --linea-texto, --linea-codigo…
const LINEAS = Object.fromEntries(
  [...(await readFile(join(ROOT, "src/styles/base.css"), "utf8")).matchAll(/--linea-(texto|codigo|generadores|mexico|conversores): (#\w{6})/g)].map((m) => [m[1], m[2]]),
);

const base = `
  @font-face { font-family: Gabarito; src: url("file://${ROOT}public/fonts/gabarito-400_900.woff2"); font-weight: 400 900; font-display: block; }
  * { box-sizing: border-box; margin: 0; }
  body { position: relative; width: 1200px; height: 630px; overflow: hidden; background: #fff; color: #16171a; font-family: Gabarito, system-ui, sans-serif; }
  h1 { font-weight: 850; letter-spacing: -0.03em; line-height: 0.96; text-wrap: balance; }
  .marca { display: flex; align-items: center; gap: 16px; font-size: 40px; font-weight: 800; letter-spacing: -0.02em; }
  .marca svg { width: 60px; }`;
const marca = `<div class="marca">${MARCA}gomflo.dev</div>`;

/** La cabeza de la herramienta: la vía entra por la orilla, llega al pictograma y baja. */
const tarjeta = ({ titulo, texto, picto, cat, color = LINEAS[cat] }) => {
  const largo = titulo.length;
  const cuerpo = largo <= 18 ? 122 : largo <= 30 ? 104 : largo <= 48 ? 84 : 72;
  return `<!doctype html><html lang="es-MX"><meta charset="utf-8"><style>${base}
  body { --pieza: ${color}; --sobre: ${cat === "conversores" ? "#16171a" : "#fff"}; padding: 64px 64px 56px 72px; }
  .via { position: absolute; background: var(--pieza); }
  .picto { position: absolute; left: 72px; top: 64px; width: 224px; height: 224px; border-radius: 23%; background: var(--pieza); color: var(--sobre); }
  .picto .h { fill: var(--pieza); }
  main { height: 100%; padding-left: 280px; display: flex; flex-direction: column; }
  h1 { font-size: ${cuerpo}px; }
  p { margin-top: 26px; font-size: 34px; line-height: 1.3; text-wrap: pretty; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: ${largo > 48 ? 2 : 3}; overflow: hidden; }
  .marca { margin-top: auto; }
</style>
<i class="via" style="left:0;top:156px;width:120px;height:40px"></i><i class="via" style="left:164px;top:200px;width:40px;height:430px"></i>
${picto}<main><h1>${titulo}</h1><p>${texto}</p>${marca}</main></html>`;
};

/** La portada: el haz de cinco vías y la cápsula. */
const portada = (html) => `<!doctype html><html lang="es-MX"><meta charset="utf-8"><style>${base}
  body { ${Object.entries(LINEAS).map(([k, v]) => `--linea-${k}:${v}`).join(";")}; }
  .arte { position: absolute; right: 64px; top: -8px; width: 560px; overflow: visible; stroke-width: 24; }
  main { position: absolute; left: 64px; top: 60px; }
  h1 { margin-top: 50px; font-size: 128px; line-height: 0.92; }
  .capsula { position: absolute; left: 64px; right: 64px; bottom: 64px; height: 138px; padding: 0 48px; display: flex; align-items: center; justify-content: space-between;
    border: 10px solid #16171a; border-radius: 69px; background: #fff; color: #5b5e66; font-size: 46px; font-weight: 500; }
  .capsula b { padding: 14px 34px; margin-right: -22px; border-radius: 99px; background: #16171a; color: #fff; font-size: 36px; }
  .tapa { position: absolute; inset: auto 0 0; height: 130px; background: #fff; }
</style>${match(html, /(<svg class="arte"[\s\S]*?<\/svg>)/)}<div class="tapa"></div>
<main>${marca}<h1>Pega algo<br>y listo.</h1></main><div class="capsula">Una CLABE, un JSON, una fecha…<b>Pegar</b></div></html>`;

// Herramientas en la raíz (/calculadora-iva/) y un nivel abajo (/guardadito/calculadora-aguinaldo/).
// La imagen se llama como la última parte de la ruta, que es el slug que busca ToolLayout.
const rutas = [];
for (const entry of await readdir(DIST, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  rutas.push(entry.name);
  for (const sub of await readdir(join(DIST, entry.name), { withFileTypes: true })) if (sub.isDirectory()) rutas.push(`${entry.name}/${sub.name}`);
}

const SIN_GRAFICO = ["guardadito", "garabato"];
const pages = [];
for (const ruta of rutas) {
  const file = join(DIST, ruta, "index.html");
  if (!existsSync(file)) continue;
  const html = await readFile(file, "utf8");
  const cat = match(html, /<main[^>]*class="herramienta[^>]*data-cat="([^"]+)"/);
  // Las apps que no tienen gráfico propio de su ficha usan la misma tarjeta con su icono.
  const app = SIN_GRAFICO.includes(ruta) && ruta;
  if (!cat && !app) continue; // redirecciones y páginas que no son de herramienta
  pages.push({
    slug: ruta.split("/").pop(),
    html: tarjeta({
      cat,
      titulo: match(html, /<h1[^>]*>([\s\S]*?)<\/h1>/).trim(),
      texto: match(html, /<p class="cabeza__entrada"[^>]*>([\s\S]*?)<\/p>/).trim(),
      color: app ? match(html, /<main[^>]*--pieza:(#\w{6})/) : undefined,
      picto: app ? `<img class="picto" src="file://${OUT}/android/${app}/icono.png">` : match(html, /<header class="cabeza"[\s\S]*?(<svg class="picto"[\s\S]*?<\/svg>)/),
    }),
  });
}
pages.push({ slug: "inicio", html: portada(await readFile(join(DIST, "index.html"), "utf8")) });

const solo = process.argv.slice(2);
const pedidas = solo.length ? pages.filter((p) => solo.includes(p.slug)) : pages;
if (solo.length && pedidas.length !== solo.length) throw new Error(`No encontré: ${solo.filter((s) => !pages.some((p) => p.slug === s)).join(", ")}`);

const work = await mkdtemp(join(tmpdir(), "og-"));
const render = async ({ slug, html }) => {
  const htmlPath = join(work, `${slug}.html`);
  const pngPath = join(work, `${slug}.png`);
  await writeFile(htmlPath, html);
  await run(CHROME, [
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
    "--window-size=1200,630", "--virtual-time-budget=6000", `--screenshot=${pngPath}`, `file://${htmlPath}`,
  ]);
  await run("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "88", pngPath, "--out", join(OUT, `${slug}.jpeg`)]);
  console.log(`✓ ${slug}`);
};

// De cuatro en cuatro para no saturar la máquina.
for (let i = 0; i < pedidas.length; i += 4) await Promise.all(pedidas.slice(i, i + 4).map(render));
await rm(work, { recursive: true, force: true });
console.log(`${pedidas.length} imágenes en public/img`);
