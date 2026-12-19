/**
 * npm run build && npm run og:tinmarin
 *
 * Usa el disco SVG, logo y fuentes de cada página compilada, sin levantar un
 * servidor ni acceder a Internet. El contexto limpio conserva la lista de ejemplo.
 */
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");
const out = join(root, "public/img");
const mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
if (!existsSync(join(dist, "tinmarin/index.html"))) throw new Error("Ejecuta npm run build antes de generar las imágenes.");
const guides = (await readdir(join(root, "src/pages/tinmarin"))).filter(name => name.endsWith(".astro") && name !== "index.astro");
const urls = ["tinmarin", ...guides.map(file => "tinmarin/" + file.slice(0, -6))];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || (existsSync(mac) ? mac : undefined) });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce", locale: "es-MX" });
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.host !== "gomflo.dev" || ["script", "image"].includes(route.request().resourceType())) return route.abort();
    return route.fulfill({ path: join(dist, url.pathname, url.pathname.endsWith("/") ? "index.html" : "") });
  });
  await mkdir(join(out, "tinmarin"), { recursive: true });
  const icon = await readFile(join(root, "public/tinmarin/icono.svg"), "utf8");
  await page.setContent('<style>body{margin:0;background:#fffbf1;display:grid;place-items:center;height:100vh}svg{width:76%}</style>' + icon);
  for (const width of [192, 512]) {
    await page.setViewportSize({ width, height: width });
    await page.screenshot({ path: join(root, "public/tinmarin/icono-" + width + ".png") });
  }
  await page.setViewportSize({ width: 1200, height: 630 });
  for (const slug of urls) {
    await page.goto(`https://gomflo.dev/${slug}/`);
    await page.evaluate(main => {
      const title = document.querySelector("h1");
      const logo = document.querySelector(".tm-marca");
      const wheel = document.querySelector(".tm-escenario");
      const label = document.createElement("p");
      label.textContent = "gomflo.dev/tinmarin";
      const info = document.createElement("div");
      info.className = "og";
      if (main) title.textContent = "Ruleta de nombres para rifas y sorteos";
      info.append(logo, title, label);
      document.body.replaceChildren(info, wheel);
    }, slug === "tinmarin");
    await page.addStyleTag({ content: `
      body { display:flex; align-items:center; height:630px; overflow:hidden; gap:66px; padding:0 64px; }
      .og { flex:none; display:flex; flex-direction:column; align-items:flex-start; width:510px; height:494px; }
      .tm-marca { font-size:42px; gap:13px; }
      .tm-marca svg { width:60px; }
      h1 { margin:auto 0; font-size:74px; line-height:.98; letter-spacing:-.048em; text-wrap:balance; }
      .og p { font: 800 30px var(--display); letter-spacing:-.03em; background:var(--sol);
        padding:10px 28px; border:3px solid var(--tinta); border-radius:999px; box-shadow:0 5px var(--tinta); }
      .tm-escenario { width:455px; margin:0; }
    ` });
    await page.evaluate(async () => {
      await document.fonts.ready;
      const title = document.querySelector("h1");
      for (let size = 74; size > 45 && (title.scrollHeight > 300 || title.scrollWidth > 510); size -= 2) title.style.fontSize = (size - 2) + "px";
    });
    await page.screenshot({ path: join(out, slug + ".jpeg"), quality: 87 });
    console.log("✓", slug + ".jpeg");
  }
} finally { await browser.close(); }
