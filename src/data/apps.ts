/** Las apps como estaciones de la línea de tinta (inicio y páginas de las apps). */
import { androidApps } from "./android-apps";

export const mac = [
  { slug: "susurro", nombre: "Susurro", que: "Dictado por voz" },
  { slug: "destello", nombre: "Destello", que: "Capturas de pantalla" },
  { slug: "brinco", nombre: "Brinco", que: "Cambio de escritorio" },
  // Sus páginas se publican desde otros repos (ver astro.config.mjs).
].map((a) => ({ ...a, href: `/${a.slug}/`, icono: `/img/apps/${a.slug}.webp` }));

export const android = androidApps.map((a) => ({
  slug: a.slug,
  nombre: a.name.split(":")[0],
  que: a.tagline,
  href: a.web ?? a.pagina ?? (a.slug === "guardadito" ? "/guardadito/" : "/android/"),
  icono: `/img/android/${a.slug}/icono-160.webp`,
}));
