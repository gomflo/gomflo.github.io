import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { init, parse } from "es-module-lexer";

// Se ejecuta una vez al terminar Astro. Solo las páginas de la ruleta y sus
// dependencias, incluidos los módulos diferidos de Excel, QR, imagen y video.
async function build({ dir, logger }) {
  const pages = await readdir(new URL("../src/pages/tinmarin/", import.meta.url));
  const files = new Set(pages.filter(p => p.endsWith(".astro")).map(p =>
    p === "index.astro" ? "/tinmarin/" : "/tinmarin/" + p.slice(0, -6) + "/"));
  for (const path of ["plantilla-rifa.xlsx", "ejemplo-rifa.csv", "sonidos/tic.wav", "sonidos/gano.m4a",
    "app.webmanifest", "icono.svg", "icono-192.png", "icono-512.png"]) files.add("/tinmarin/" + path);

  const worker = await readFile(new URL("./tinmarin-sw.js", import.meta.url), "utf8");
  const version = createHash("sha256").update(worker);
  await init;
  let size = 0;
  // El iterador de Set también visita las dependencias que se añaden al recorrerlo.
  for (const path of files) {
    const relative = path.slice(1) + (path.endsWith("/") ? "index.html" : "");
    const content = await readFile(new URL(relative, dir));
    size += content.length;
    version.update(path).update(content);
    if (path.endsWith("/") || path.endsWith(".css")) {
      const assets = /\/(?:_astro|fonts\/tm|img\/android\/tinmarin)\/[\w.-]+\.(?:css|js|woff2|webp|png|svg)\b/g;
      for (const [asset] of content.toString().matchAll(assets)) files.add(asset);
    }
    if (path.endsWith(".js")) {
      const [imports] = parse(content.toString());
      for (const { n } of imports) {
        if (!n?.startsWith("./") && !n?.startsWith("/_astro/")) continue;
        files.add(new URL(n, "https://gomflo.dev" + path).pathname);
      }
    }
  }
  const id = version.digest("hex").slice(0, 16);
  const header = "const VERSION = " + JSON.stringify(id) + ", FILES = " + JSON.stringify([...files]) + ";\n";
  await writeFile(new URL("tinmarin/sw.js", dir), header + worker);
  logger.info("Tin Marín sin conexión · " + files.size + " archivos · " + Math.ceil(size / 1024) + " KiB");
}

export const tinMarinOffline = { name: "tinmarin-offline", hooks: { "astro:build:done": build } };
