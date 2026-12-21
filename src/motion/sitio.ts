// Lo único que corre en todas las páginas de Layout.astro: tema, atajo de búsqueda y precarga
// donde el navegador no tiene speculation rules. El campo de la portada se carga solo ahí.
const html = document.documentElement;

const rotular = () => {
  const noche = html.classList.contains("dark");
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = noche ? "#0f1013" : "#ffffff";
  document.querySelector("[data-tema]")!.setAttribute("aria-label", noche ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
};
document.querySelector("[data-tema]")!.addEventListener("click", () => {
  const theme = html.classList.toggle("dark") ? "dark" : "light";
  localStorage.setItem("theme", theme);
  rotular();
  // El toaster de las herramientas escucha este evento.
  dispatchEvent(new CustomEvent("themechange", { detail: { theme } }));
});
rotular();
// Al volver, la página sale de la memoria del navegador con el tema que tenía.
addEventListener("pageshow", (e) => {
  const tema = localStorage.getItem("theme");
  if (!e.persisted || !tema) return;
  html.classList.toggle("dark", tema === "dark");
  rotular();
});

// "/" lleva al campo desde cualquier página, si no se está escribiendo.
addEventListener("keydown", (e) => {
  if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable]")) return;
  e.preventDefault();
  const campo = document.getElementById("campo");
  if (campo) campo.focus();
  else location.href = "/#campo";
});

// Safari y Firefox: el documento se pide al apuntar o tocar, y el clic lo encuentra en la caché.
if (!HTMLScriptElement.supports?.("speculationrules")) {
  const pedidas = new Set<string>();
  const pedir = (e: Event) => {
    const a = (e.target as Element).closest?.<HTMLAnchorElement>("a[href^='/']");
    if (!a || a.pathname === location.pathname || pedidas.has(a.pathname)) return;
    pedidas.add(a.pathname);
    fetch(a.pathname, { priority: "low" }).catch(() => {});
  };
  document.addEventListener("pointerover", pedir, { passive: true });
  document.addEventListener("touchstart", pedir, { passive: true });
}
