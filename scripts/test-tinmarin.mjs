/**
 * Pruebas sobre el HTML de producción, sin solicitudes externas. Solo la prueba
 * sin conexión usa un puerto local temporal para instalar el service worker.
 * npm run build && npm run test:tinmarin
 * npm run test:tinmarin -- chromium firefox webkit
 * npm run test:tinmarin -- --fixtures  (selector manual en un perfil temporal)
 */
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, firefox, webkit } from "playwright";
import axe from "axe-core";
import { cases, installFixtures } from "./tinmarin-fixtures.mjs";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const origin = "https://gomflo.dev";
const canonical = "/tinmarin/";
const filenames = await readdir(resolve(dist, "tinmarin"));
const pages = [canonical, ...filenames.filter(name => name !== "privacidad" && existsSync(resolve(dist, "tinmarin", name, "index.html"))).map(name => canonical + name + "/")];
const sitemap = await readFile(resolve(dist, "sitemap-0.xml"), "utf8");

function pathFor(url) {
  const u = new URL(url, origin);
  const path = resolve(dist, "." + decodeURIComponent(u.pathname), u.pathname.endsWith("/") ? "index.html" : "");
  return u.origin === origin && path.startsWith(resolve(dist) + sep) ? path : null;
}

async function session(browser, options = {}) {
  const context = await browser.newContext({ locale: "es-MX", viewport: { width: 1366, height: 768 }, reducedMotion: "reduce", ...options });
  const errors = [];
  await context.route(/^https?:/, async route => {
    const url = route.request().url();
    const path = pathFor(url);
    if (!path || !existsSync(path)) {
      if (url.startsWith(origin + canonical) || url.includes("/_astro/")) errors.push("Falta " + url);
      return route.abort();
    }
    return route.fulfill({ path });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  page.on("pageerror", e => errors.push(e.message));
  const go = async (url = canonical) => {
    await page.goto(new URL(url, origin).href);
    if (options.javaScriptEnabled !== false) await page.locator(".tm-girar:enabled").waitFor();
    if (options.javaScriptEnabled !== false) await page.evaluate(async () => { await document.fonts.ready; });
  };
  const button = name => page.getByRole("button", { name, exact: typeof name === "string" });
  const click = name => button(name).click();
  const input = name => page.getByLabel(name, { exact: true });
  const data = () => page.evaluate(() => JSON.parse(localStorage.getItem("tinmarin")));
  const end = async () => { await context.close(); assert.deepEqual(errors, []); };
  return { context, page, go, end, button, click, input, data };
}

async function seo(browser) {
  const { page, go, end } = await session(browser, { javaScriptEnabled: false });
  const unique = new Map(["title", "description", "h1", "og"].map(k => [k, new Set()]));
  assert.equal(pages.length, 10);
  assert((await readFile(resolve(dist, "robots.txt"), "utf8")).includes("Sitemap: " + origin + "/sitemap-index.xml"));
  for (const path of pages) {
    await go(path);
    const info = await page.evaluate(() => {
      const meta = q => document.querySelector(q)?.content;
      return {
        lang: document.documentElement.lang,
        title: document.title, description: meta('[name="description"]'),
        robots: meta('[name="robots"]'), og: meta('[property="og:image"]'), alt: meta('[property="og:image:alt"]'),
        twitter: meta('[name="twitter:image"]'), url: meta('[property="og:url"]'),
        canonical: [...document.querySelectorAll('link[rel="canonical"]')].map(e => e.href),
        heads: document.querySelectorAll("h1").length, h1: document.querySelector("h1").textContent.trim(),
        wheel: document.querySelectorAll(".tm-disco path").length,
        graph: JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)["@graph"],
        links: [...document.querySelectorAll("a[href]")].map(a => a.href),
        badAnchors: [...document.querySelectorAll('a[href^="#"]')].map(a => a.hash).filter(id => !document.getElementById(id.slice(1))),
      };
    });
    assert.equal(info.lang, "es-MX", path);
    assert.equal(info.heads, 1, path);
    assert(info.wheel >= 2, path);
    assert.deepEqual(info.canonical, [origin + path]);
    assert.equal(info.url, origin + path);
    assert(sitemap.includes("<loc>" + info.url + "</loc>"));
    assert.match(info.robots, /index,follow/);
    assert(info.alt && info.og === info.twitter);
    assert(info.graph.some(e => e["@type"] === "WebPage" && e.url === info.url));
    assert(info.graph.some(e => e["@type"] === "BreadcrumbList" && e.itemListElement.at(-1).item === info.url));
    if (path === canonical) assert(info.graph.some(e => e["@type"] === "WebApplication" && e.isAccessibleForFree));
    for (const [key, seen] of unique) {
      assert(info[key] && !seen.has(info[key]), path + " · " + key);
      seen.add(info[key]);
    }
    assert.deepEqual(info.badAnchors, []);
    for (const link of info.links) {
      if (link.startsWith(origin + "/")) assert(existsSync(pathFor(link)), path + " → " + link);
    }
    if (path === canonical) assert(pages.every(p => info.links.includes(origin + p)), "Falta un enlace HTML a una guía");
    else assert(info.links.includes(origin + canonical));
    await page.goto(info.og);
    const size = await page.locator("img").evaluate(img => [img.naturalWidth, img.naturalHeight]);
    assert.deepEqual(size, [1200, 630], info.og);
  }
  await end();
}

async function sizing(browser) {
  const { page, go, end, click } = await session(browser);
  await go();
  const sizes = [[320,568],[360,740],[390,844],[768,1024],[861,640],[1024,768],[1280,640],[1366,768],[1440,900],[1920,1080]];
  for (const [width,height] of sizes) {
    await page.setViewportSize({ width, height });
    const bounds = await page.evaluate(() => {
      const box = q => document.querySelector(q).getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        wheel: box(".tm-rueda").width,
        bottom: box(".tm-girar").bottom,
        hand: box(".tm-mano").right,
        inward: innerWidth < 861 || box(".tm-mano").right <= box(".tm-boleto").left,
      };
    });
    assert(bounds.overflow <= 1 && bounds.wheel > 200 && bounds.hand <= width && bounds.inward, JSON.stringify({ width, ...bounds }));
    assert(bounds.bottom <= height + 1, "Botón fuera de pantalla " + JSON.stringify({ width, height, ...bounds }));
  }
  await page.evaluate(() => { Element.prototype.requestFullscreen = undefined; });
  for (const [width,height] of [[844,390],[320,568],[1366,768],[1512,949]]) {
    await page.setViewportSize({width,height});
    await click("Pantalla completa");
    await page.locator(".tm-presentando").waitFor();
    assert.equal(await page.locator(".tm-lado").isVisible(), false);
    const bounds = await page.locator(".tm-controles").boundingBox();
    assert(bounds.y + bounds.height <= height + 1, "Proyección " + JSON.stringify({width,height,...bounds}));
    // A 45° las esquinas transparentes del disco alcanzan su máxima extensión.
    const [straight, diagonal] = await page.locator(".tm-presentando").evaluate(app => {
      const rotor = app.querySelector(".tm-rotor");
      const initial = rotor.style.transform;
      const sizes = [0, 45].map(angle => {
        rotor.style.transform = `rotate(${angle}deg)`;
        const { x, y } = app.querySelector(".tm-rueda").getBoundingClientRect();
        return { x, y, width: app.scrollWidth, height: app.scrollHeight };
      });
      rotor.style.transform = initial;
      return sizes;
    });
    assert.deepEqual(diagonal, straight, `El giro desplaza la proyección en ${width}×${height}`);
    await page.keyboard.press("Escape");
    await page.locator(".tm-presentando").waitFor({ state: "hidden" });
  }
  await end();
}

async function stress(browser) {
  const { page, go, click, end } = await session(browser, { hasTouch: true });
  await installFixtures(page, false);
  for (const mode of Object.keys(cases)) {
    await go(canonical + "?data=" + mode);
    for (const [width, height, scale] of [[320,568,1], [390,844,2], [1440,900,2], [390,844,1]]) {
      await page.setViewportSize({ width, height });
      const issues = await page.evaluate(scale => {
        document.documentElement.style.fontSize = scale * 100 + "%";
        const bad = [...document.querySelectorAll(".tm-barra button, .tm-controles button, .tm-tabs button, .tm-tools button, .tm-filas")].filter(el => {
          const box = el.getBoundingClientRect();
          return box.left < -1 || box.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1;
        }).map(el => el.className || el.textContent);
        if (document.documentElement.scrollWidth > innerWidth + 1) bad.push("documento");
        return bad;
      }, scale);
      assert.deepEqual(issues, [], mode + " " + width + " × " + scale + " " + issues);
    }
    if (mode === "one") assert.match(await page.locator(".tm-rueda").getAttribute("aria-label"), /1 participante$/);
    if (mode === "empty") await click("Agregar nombres");
    if (mode === "max") {
      assert.equal(await page.locator(".tm-nombre").count(), 100);
      await click("Resultados 500");
      assert.equal(await page.locator(".tm-log li").count(), 100);
      assert.equal(await page.locator(".tm-filtro select").evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 16), true);
    }
  }
  await click("Comprobar");
  const submit = page.locator("#comprobar button[type=submit]");
  const top = () => submit.evaluate(el => el.getBoundingClientRect().top + scrollY);
  const withError = await top();
  await page.getByLabel("Código del sorteo").fill("0123456789ABCDEF");
  await page.locator("#comprobar [role=alert]:empty").waitFor({ state: "attached" });
  assert.equal(await top(), withError);
  await end();
}

async function office(browser) {
  const { page, button, click, input, go, data, end } = await session(browser);
  await go(canonical + "rifas-de-empresa/");
  await click("Pegar lista");
  await page.locator("dialog input[type=file]").setInputFiles(resolve(dist, "tinmarin/plantilla-rifa.xlsx"));
  await page.getByText("3 participantes · 6 boletos").waitFor();
  await click("Usar esta lista");
  assert.equal(await page.locator(".tm-nombre").count(), 3);
  assert.deepEqual(await page.locator(".tm-weight").evaluateAll(els => els.map(e => +e.value)), [3, 2, 1]);
  await click("Cambiar título de la ruleta");
  await input("Nombre que verá el público").fill("Rifa del equipo");
  await click("Guardar título");
  await click("Premios (3)");
  await input("Premios pendientes").fill("Cafetera\nAudífonos\nBicicleta");
  await click("Guardar premios");
  await click("Pantalla completa");
  await click("Girar ruleta");
  const seen = new Set();
  for (const prize of ["Cafetera", "Audífonos", "Bicicleta"]) {
    await page.locator("dialog[open] .tm-resumen p").first().filter({hasText:prize}).waitFor();
    const winner = await page.locator("#tm-ganador").textContent();
    assert(!seen.has(winner), winner);
    seen.add(winner);
    await click("Comprobar");
    await page.locator("dialog [role=status]").filter({hasText:"Comprobado."}).waitFor();
    await click(seen.size < 3 ? "Sortear el siguiente" : "Terminar ronda");
  }
  await click("Salir de pantalla completa");
  await click("Resultados 3");
  const [file] = await Promise.all([page.waitForEvent("download"), click("Descargar CSV")]);
  const csv = await readFile(await file.path(), "utf8");
  assert.equal(csv.split("\r\n").length, 4);
  assert(csv.indexOf("Cafetera") < csv.indexOf("Bicicleta"));
  assert(csv.includes("Rifa del equipo"));
  await page.locator(".tm-log li button").last().click();
  await page.getByRole("dialog").getByRole("button", { name: "Comprobar" }).click();
  await page.locator("dialog [role=status]").filter({hasText:"Comprobado."}).waitFor();
  await click("Cerrar");
  await click("Nueva ronda");
  await page.reload();
  await button("Girar ruleta").waitFor();
  assert.equal((await data()).wheel.awarded, 0);
  assert.equal((await data()).wheel.name, "Rifa del equipo");
  await click("Resultados");
  await page.locator(".tm-filtro select").selectOption("wheel");
  assert.equal(await page.locator(".tm-log li button").count(), 3);
  // Tras el reinicio, el acta del último premio sigue requiriendo solo a la persona
  // que aún participaba en ese giro. Otra persona puede comprobarlo con el CSV.
  const last = (await data()).history[0];
  await page.locator(".tm-log li button").first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Comprobar" }).click();
  const [list] = await Promise.all([page.waitForEvent("download"), click("Lista de ese giro en CSV")]);
  const buffer = await readFile(await list.path());
  assert.equal(buffer.toString().split("\r\n").length, 2);
  await go(canonical + "?codigo=" + last.seed + "&huella=" + last.hash + "#comprobar");
  await page.locator("#comprobar input[type=file]").setInputFiles({ name: "lista.csv", mimeType: "text/csv", buffer });
  await click("Comprobar");
  await page.locator(".tm-veredicto").filter({ hasText: "Comprobado. Gana " + last.winnerLabel }).waitFor();
  await end();
}

async function tabs(browser) {
  const { context, page, go, click, input, data, end } = await session(browser);
  await go();
  const other = await context.newPage();
  other.setDefaultTimeout(6500);
  await other.goto(origin + canonical);
  await other.locator(".tm-girar:enabled").waitFor();
  const rename = async title => {
    await click("Cambiar título de la ruleta");
    await input("Nombre que verá el público").fill(title);
    await click("Guardar título");
  };
  await rename("Rifa de diciembre");
  await other.locator("h1").filter({ hasText: "Rifa de diciembre" }).waitFor();
  await other.getByRole("button", { name: "Cambiar título de la ruleta" }).click();
  await other.getByLabel("Nombre que verá el público").fill("Edición en curso");
  await rename("Posada anual");
  await other.getByRole("button", { name: "Guardar título" }).click();
  await other.locator(".tm-guardado.tm-error").filter({ hasText: "Otra pestaña" }).waitFor();
  assert.equal((await data()).wheel.name, "Posada anual");
  assert((await page.locator("h1").innerText()).includes("Posada anual"));
  assert((await other.locator("h1").innerText()).includes("Edición en curso"));
  await end();
}

async function editor(browser) {
  const { page, button, click, input, go, data, end } = await session(browser, { viewport: { width: 390, height: 844 } });
  await go();
  await input("Agregar nombre").fill("Flor");
  await input("Agregar nombre").press("Enter");
  assert.deepEqual((await data()).wheel.entries.map(e => e.label), ["Flor"]);
  await click("Deshacer");
  assert.equal(await page.locator(".tm-nombre").count(), 8);
  await click("Pegar lista");
  await input("Lista de participantes").fill("Victoria\nJuan\nAna\njuan");
  await click("Usar esta lista");
  const more = () => click("Más opciones de la lista");
  await more();
  await click("Quitar repetidos");
  assert.equal(await page.locator(".tm-nombre").count(), 3);
  await more();
  await click("Ordenar A-Z");
  assert.equal(await page.locator(".tm-nombre").first().inputValue(), "Ana");
  await click("Editar boletos de Ana");
  await input("Boletos de Ana").fill("3");
  await input("Boletos de Ana").press("Enter");
  await input("Nombre de Ana").fill("Anita");
  await input("Nombre de Ana").press("Enter");
  assert.equal((await data()).wheel.entries[0].label, "Anita");
  assert.equal((await data()).wheel.entries[0].weight, 3);
  await click("Quitar a Anita");
  await click("Deshacer");
  assert.equal(await input("Boletos de Anita").inputValue(), "3");
  await page.getByRole("switch",{name:"Sin repetir"}).click();
  await click("Girar ruleta");
  await page.locator("dialog[open] #tm-ganador").waitFor();
  const record = (await data()).history[0];
  assert.equal(await page.locator("#tm-ganador").textContent(), record.winnerLabel);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".tm-fuera").count(), 1);
  await click("Regresar a todos");
  await go(canonical + "?codigo=" + record.seed + "&huella=" + record.hash + "#comprobar");
  await input("Lista del sorteo, en el mismo orden").fill("Anita\t3\nJuan\t1\nVictoria\t1");
  await click("Comprobar");
  await page.locator(".tm-veredicto").filter({hasText:"Comprobado."}).waitFor();
  await input("Lista del sorteo, en el mismo orden").fill("Victoria\nAnita\nJuan");
  await click("Comprobar");
  await page.locator(".tm-veredicto").filter({hasText:"no coincide"}).waitFor();
  await more();
  await click("Vaciar lista");
  await page.locator("dialog").getByRole("button",{name:"Vaciar lista"}).click();
  await button("Agregar nombres").waitFor();
  await end();
}

async function share(browser) {
  const { page, click, input, go, data, end } = await session(browser);
  await go();
  await click("Pegar lista");
  await input("Lista de participantes").fill("Zoé 🍊\t3\nJosé\t2\nClara\t1");
  await click("Usar esta lista");
  await click("Personalizar");
  await click("Mar abierto");
  await page.locator("dialog input[type=file]").setInputFiles(resolve(dist, "img/android/tinmarin/icono.png"));
  await page.locator("dialog .tm-muestra,dialog [role=alert]").waitFor();
  assert.deepEqual(await page.locator("dialog [role=alert]").allTextContents(), []);
  await click("Aplicar cambios");
  await page.locator(".tm-rueda .tm-logo").waitFor();
  await page.getByRole("switch",{name:"Sin repetir"}).click();
  await click("Girar ruleta");
  await page.locator("dialog[open] #tm-ganador").waitFor();
  const record = (await data()).history[0];
  await page.evaluate(() => Object.defineProperty(navigator, "canShare", { value: () => false }));
  const [card] = await Promise.all([page.waitForEvent("download"), click("Compartir imagen")]);
  const png = await readFile(await card.path());
  assert.equal(png.toString("ascii",1,4),"PNG");
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080,1350]);
  await click("Cerrar");
  await click("Compartir");
  await page.locator(".tm-qr").waitFor();
  const link = await input("Enlace con la lista").inputValue();
  const [backup] = await Promise.all([page.waitForEvent("download"), click("Descargar archivo de la ruleta")]);
  const inventory = await readFile(await backup.path(),"utf8");
  assert(!inventory.includes(record.winnerLabel));
  assert(!inventory.includes("data:image"));
  assert(link.startsWith(origin + "/tinmarin/#lista="));
  await click("Cerrar");
  await go(link);
  await page.getByRole("button", {name:"Abrir una copia"}).waitFor();
  assert.equal(page.url(), origin + canonical);
  await click("Abrir una copia");
  const copy = await data();
  assert.equal(copy.wheel.entries.length, 2);
  assert.equal(copy.saved[0].entries.length, 3);
  assert.equal(copy.wheel.theme, 4);
  assert(!copy.wheel.logo && copy.saved[0].logo);
  await click("Mis ruletas");
  await page.locator("dialog input[type=file]").setInputFiles({ name: "tinmarin.json", mimeType: "application/json", buffer: Buffer.from(inventory) });
  await page.locator("dialog").waitFor({ state: "hidden" });
  assert.equal((await data()).saved.length, 2);
  await click("Resultados");
  await page.locator(".tm-filtro select").selectOption("all");
  await page.locator(".tm-log li button").first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Comprobar" }).click();
  await page.locator("dialog [role=status]").filter({hasText:"Comprobado."}).waitFor();
  await end();
}

async function numbers(browser) {
  const { page, click, go, data, input, end } = await session(browser, { viewport: {width: 360, height: 740} });
  await go(canonical + "ruleta-de-numeros/");
  await click("Rango");
  await input("Del").fill("00001");
  await input("Al").fill("10001");
  await click("Poner los números");
  await page.locator("dialog [role=alert]").waitFor();
  await input("Al").fill("10000");
  await click("Poner los números");
  assert.equal((await data()).wheel.entries.length, 10000);
  assert.equal(await page.locator(".tm-nombre").count(),100);
  await click("Siguiente");
  assert.equal(await page.locator(".tm-nombre").first().inputValue(), "00101");
  await input("Buscar participante").fill("09999");
  assert.equal(await page.locator(".tm-nombre").count(),1);
  await page.locator(".tm-rueda").click();
  await page.locator("dialog[open] #tm-ganador").waitFor();
  await page.getByRole("dialog").getByRole("button", { name: "Comprobar" }).click();
  await page.locator("dialog [role=status]").filter({hasText:"Comprobado."}).waitFor();
  await click("Cerrar");
  await click("Compartir");
  await page.getByText(/demasiado larga/).waitFor();
  await click("Cerrar");
  await click("Rango");
  await input("Al").fill("13");
  await click("Poner los números");
  await page.getByRole("button", { name: "Quitar a 13", exact: true }).waitFor();
  assert.equal(await page.locator(".tm-nombre").count(), 13);
  await input("Buscar participante").fill("13");
  await click("Quitar a 13");
  await input("Buscar participante").fill("");
  assert.equal(await page.locator(".tm-nombre").count(), 12);
  await go(canonical + "equipos-al-azar/");
  await click("Equipos");
  await input("Número de equipos").fill("3");
  await click("Crear equipos");
  assert.equal(await page.locator(".tm-grupos li").count(),3);
  const [file] = await Promise.all([page.waitForEvent("download"), click("Descargar equipos")]);
  assert.equal((await readFile(await file.path(),"utf8")).split("\r\n").length, 9);
  await click("Cerrar");
  await go(canonical + "amigo-secreto/");
  await click("Papelitos");
  await click("Repartir los papelitos");
  const giver = await page.locator(".tm-nombre").first().inputValue();
  await page.locator(".tm-sobres button").first().click();
  await click("Ver mi papelito");
  assert.notEqual(await page.locator(".tm-papelito h3").textContent(),giver);
  await click("Ocultar y pasar el teléfono");
  assert.equal(await page.locator(".tm-papelito").count(), 0);
  await click("Cerrar");
  await page.reload();
  await page.locator(".tm-girar:enabled").waitFor();
  await click("Papelitos");
  await page.getByText("1 visita", {exact:true}).waitFor();
  await click("Borrar reparto");
  await click("Sí, borrar");
  await page.getByRole("button", {name:"Repartir los papelitos"}).waitFor();
  await end();
}

async function catalog(browser) {
  const { page, end } = await session(browser);
  await page.goto(origin + "/");
  await page.waitForLoadState("load");
  await page.locator("#buscador").fill("tombola");
  const card = page.locator('[data-pieza]:visible a[href="/tinmarin/"]');
  await card.waitFor();
  assert.equal(await page.locator("[data-pieza]:visible").count(), 1);
  await card.click();
  await page.locator(".tm-girar:enabled").waitFor();
  assert.equal(page.url(),origin + canonical);
  await page.goto(origin + "/ordenar-lista/");
  await page.locator('a[href="/tinmarin/"]').first().click();
  await page.locator(".tm-girar:enabled").waitFor();
  await end();
}

async function spin(browser) {
  const { page, go, data, click, end } = await session(browser, { reducedMotion: "no-preference" });
  await go();
  await click("Personalizar");
  await page.locator("input[type=range]").press("Home");
  await click("Aplicar cambios");
  await page.locator(".tm-rueda").focus();
  await page.keyboard.press("Space");
  await page.locator(".tm-girando .tm-puntero").waitFor();
  await page.keyboard.press("Space");
  await page.locator("dialog[open] #tm-ganador").waitFor();
  assert.equal((await data()).history.length, 1);
  const label = await page.locator("#tm-ganador").textContent();
  assert.equal(await page.locator(".tm-puntero").textContent(), label);
  await click("Cerrar");
  const rect = await page.locator(".tm-rueda").boundingBox();
  assert(rect.y >= 0, "El segundo espacio desplazó la página");
  await page.mouse.move(rect.x + rect.width * .22, rect.y + rect.height * .22);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * .8, rect.y + rect.height * .24, { steps: 6 });
  await page.mouse.up();
  await page.locator("dialog[open] #tm-ganador").waitFor();
  assert.equal((await data()).history.length, 2);
  assert.equal(await page.locator(".tm-puntero").textContent(), (await data()).history[0].winnerLabel);
  await end();
}

async function accessibility(browser) {
  const { page, click, go, end } = await session(browser);
  async function audit(where) {
    const errors = await page.evaluate(async () => {
      const { violations } = await window.axe.run(document, { runOnly: {
        type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"],
      }});
      return violations.map(v => ({ name: v.id, count: v.nodes.length, element: v.nodes[0].target, why: v.nodes[0].failureSummary }));
    });
    assert.deepEqual(errors, [], where + " " + JSON.stringify(errors));
  }
  for (const path of pages) {
    await go(path);
    await page.addScriptTag({ content: axe.source });
    await audit(path);
    if (path === canonical) {
      for (const label of ["Mis ruletas", "Personalizar", "Compartir", "Pegar lista", "Premios", "Girar ruleta"]) {
        await click(label);
        await page.locator("dialog[open]").waitFor();
        await audit(label);
        await page.keyboard.press("Escape");
      }
      await click("Resultados 1");
      await audit("Historial");
      await page.setViewportSize({ width: 320, height: 670 });
      await click("Tema oscuro");
      await click("Girar ruleta");
      await page.locator("dialog[open]").waitFor();
      await audit("Resultado oscuro");
      await page.keyboard.press("Escape");
      await click("Tema claro");
    }
  }
  await end();
}

async function multiple(browser) {
  const { go, page, click, input, end, data } = await session(browser);
  await go(canonical + "rifas-de-empresa/");
  await click("Girar ruleta");
  await click("¿No está presente?");
  await click("Devolver premio a la ruleta");
  assert.equal((await data()).history[0].absent, true);
  assert.equal((await data()).wheel.awarded, 0);
  await click("Más opciones de la lista");
  await click("Varios ganadores");
  assert.equal(await input("Número de ganadores").inputValue(), "3");
  await click("Sortear ahora");
  await page.getByText("Se guardaron 3 actas", {exact:false}).waitFor();
  const { history } = await data();
  assert.equal(history.length, 4);
  assert.equal(new Set(history.map(r => r.winnerLabel)).size, 4);
  assert.equal(history[3].prize, history[2].prize);
  const [file] = await Promise.all([page.waitForEvent("download"), click("Descargar ganadores")]);
  assert.equal((await readFile(await file.path(), "utf8")).split("\r\n").length, 4);
  await click("Volver a la ruleta");
  await click("Resultados 4");
  await page.locator(".tm-log li button").last().click();
  await page.getByText(/Ganador ausente/).waitFor();
  await click("Cerrar");
  await click("Nueva ronda");
  await go(canonical + "ruleta-de-numeros/");
  await click("Rango");
  await input("Al").fill("10000");
  await click("Poner los números");
  await click("Más opciones de la lista");
  await click("Varios ganadores");
  await input("Número de ganadores").fill("100");
  await click("Sortear ahora");
  await page.getByText("Se guardaron 100 actas", { exact: false }).waitFor({ timeout: 30000 });
  const winners = (await data()).history.slice(0,100);
  assert.equal(new Set(winners.map(e => e.winnerLabel)).size, 100);
  assert.equal(winners[0].participants,9901);
  assert(winners.every(r => r.hash.length === 12));
  await end();
}

async function video(browser) {
  const { go, page, click, end } = await session(browser);
  await go();
  await click("Personalizar");
  await page.locator("input[type=range]").press("Home");
  await click("Aplicar cambios");
  await click("Girar ruleta");
  await page.locator("dialog[open] #tm-ganador").waitFor();
  if (await page.getByRole("button",{name:"Video",exact:true}).count()) {
    await click("Video");
    const [download] = await Promise.all([page.waitForEvent("download", {timeout: 18000}),click("Descargar video")]);
    const file = await readFile(await download.path());
    assert(file.length > 15000, "El video está vacío");
    assert(file.toString("ascii",4,8) === "ftyp" || file.readUInt32BE() === 0x1a45dfa3, "El archivo no es MP4 ni WebM");
  }
  await end();
}

async function offline(browser) {
  const types = {
    ".html": "text/html;charset=utf-8", ".css": "text/css", ".js": "text/javascript",
    ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml",
    ".webp": "image/webp", ".woff2": "font/woff2", ".wav": "audio/wav", ".m4a": "audio/mp4",
  };
  const host = createServer(async (req, res) => {
    try {
      const path = pathFor(req.url);
      const bytes = await readFile(path);
      res.writeHead(200, { "Content-Type": types[extname(path)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(bytes);
    } catch { res.writeHead(404).end(); }
  });
  const context = await browser.newContext({ locale: "es-MX", reducedMotion: "reduce" });
  context.setDefaultTimeout(8000);
  host.listen(0, "127.0.0.1");
  await once(host, "listening");
  const base = "http://127.0.0.1:" + host.address().port + canonical;
  try {
    const first = await context.newPage();
    await first.goto(base);
    await first.locator(".tm-girar:enabled").waitFor();
    assert(await first.evaluate(() => "serviceWorker" in navigator));
    assert.equal(await first.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
    await first.getByRole("button", { name: "Mis ruletas" }).click();
    await first.getByRole("button", { name: "Preparar para usar sin internet" }).click();
    await first.getByText(/Ya puedes abrir Tin Marín/).waitFor();
    await first.close();
    host.close();
    host.closeAllConnections();
    // El equipo llega al salón sin señal. Nunca había abierto esta guía, Excel ni el generador de QR.
    const page = await context.newPage();
    const click = name => page.getByRole("button", { name, exact: true }).click();
    await page.goto(base + "rifas-de-empresa/");
    await page.locator(".tm-girar:enabled").waitFor();
    await click("Pegar lista");
    await page.locator("dialog input[type=file]").setInputFiles(resolve(dist, "tinmarin/plantilla-rifa.xlsx"));
    await page.getByText("3 participantes · 6 boletos").waitFor();
    await click("Usar esta lista");
    await click("Girar ruleta");
    await page.locator("dialog[open] #tm-ganador").waitFor();
    await click("Cerrar");
    await click("Compartir");
    await page.locator("img.tm-qr").waitFor();
    await click("Cerrar");
    await page.goto(base + "?codigo=0123456789ABCDEF#comprobar");
    await page.locator(".tm-girar:enabled").waitFor();
    const saved = await page.evaluate(async () => {
      const cache = await caches.open((await caches.keys()).find(k => k.startsWith("tinmarin-web-")));
      return (await cache.keys()).map(r => r.url);
    });
    assert(pages.every(p => saved.includes(new URL(p, base).href)));
    assert(!saved.some(s => s.includes("?") || s.includes("#") || s.includes("privacidad")));
    assert.equal(await page.getByLabel("Código del sorteo").inputValue(), "0123-4567-89AB-CDEF");
    await click("Mis ruletas");
    await click("Quitar copia sin conexión");
    await page.getByRole("button", { name: "Preparar para usar sin internet" }).waitFor();
    assert.equal(await page.evaluate(async () => (await caches.keys()).length), 0);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.tinmarin).history.length), 1);
  } finally {
    if (host.listening) host.close();
    await context.close();
  }
}

const jobs = { seo, sizing, stress, office, tabs, editor, share, numbers, catalog, spin, multiple, video, accessibility, offline };
const requested = process.argv.slice(2);
const interactive = requested.includes("--fixtures");
const names = requested.length && !interactive ? requested : ["chromium"];
for (const name of names) {
  const engine = { chromium, firefox, webkit }[name];
  assert(engine, "Navegador desconocido " + name);
  const mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  const local = process.env.CHROME_PATH || (existsSync(mac) ? mac : undefined);
  const browser = await engine.launch({
    headless: !interactive,
    executablePath: name === "chromium" && !process.env.PLAYWRIGHT_BROWSERS_PATH ? local : undefined,
  });
  try {
    if (interactive) {
      const { page, go } = await session(browser, { viewport: null });
      await installFixtures(page, true);
      await go();
      await once(page, "close");
      continue;
    }
    for (const [test, run] of Object.entries(jobs)) {
      if (test === "accessibility" && name !== "chromium") continue;
      if (process.env.TEST && !test.match(process.env.TEST)) continue;
      try { await run(browser); console.log("✓", name, test); }
      catch (e) { console.error("×", name, test, e); process.exitCode = 1; }
    }
  } finally { await browser.close(); }
}
