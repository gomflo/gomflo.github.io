// Datos de prueba para Playwright. Solo se escriben en un contexto aislado del navegador.
export function fixture(mode) {
  if (mode === "demo") return null;
  const labels = ["bartholomew.fitzgerald@northwind-industries-holdings.example.com", "J", "Aleksandra Wiśniewska-Kowalczyk", "王秀英", "نور الهدى عبد الرحمن", "Đặng Thị Ngọc Hân", "👩🏽‍💻 Priya", "Jo", "Jo", "Ana & Luis <3"];
  const large = mode === "max";
  const stress = large || mode === "worst";
  const size = large ? 10000 : mode === "empty" ? 0 : mode === "one" ? 1 : labels.length;
  const entries = Array.from({ length: size }, (_, i) => ({
    id: i + 2, label: labels[i] ?? `Folio ${i + 1}`, weight: large || (stress && i === 0) ? 999 : 1,
  }));
  const name = stress ? "Sorteo de fin de año de la cooperativa de San Pedro Garza" : "Mi ruleta";
  const prizes = stress ? Array.from({ length: 100 }, (_, i) => i ? `Premio ${i+1}` : "Certificado de regalo para dos personas en el hotel de la Riviera Maya") : [];
  const history = Array.from({ length: large ? 500 : 0 }, (_, i) => ({
    id: 11000+i, timestamp: Date.UTC(2025,11,31)-i*3600000, seed:"0123456789ABCDEF", hash:"968D1EA8A00F",
    participants:size, tickets:size*999, winnerId:entries[i].id, winnerLabel:entries[i].label, color:"#ffda42",
    place:1, series:false, wheelName:name, wheelId:1,
  }));
  return {wheel:{id:1, name, entries, removeWinner:false, prizes, awarded:0, theme:0}, history, saved:[], nextId:12000, draws:history.length, sound:false, confetti:false, seconds:3};
}

export const cases = { demo: "Demo data", worst: "Worst case", empty: "Vacía", one: "Una", max: "10,000" };

// Se instala antes del primer script de la página, también al recargar con ?data=…
export async function installFixtures(page, interactive) {
  const data = Object.fromEntries(Object.keys(cases).map(mode => [mode, fixture(mode)]));
  await page.addInitScript(({ data, cases, interactive }) => {
    if (location.pathname !== "/tinmarin/") return;
    const mode = new URLSearchParams(location.search).get("data") || "demo";
    if (!Object.hasOwn(data, mode)) return;
    if (data[mode]) localStorage.setItem("tinmarin", JSON.stringify(data[mode]));
    else localStorage.removeItem("tinmarin");
    localStorage.setItem("tm-night", mode === "max" ? "1" : "0");
    if (!interactive) return;
    addEventListener("DOMContentLoaded", () => {
      const bar = document.createElement("nav");
      bar.setAttribute("aria-label", "Datos de prueba");
      bar.style.cssText = "position:fixed;bottom:8px;left:50%;translate:-50%;z-index:20;display:flex;background:#ddd;padding:3px;border-radius:20px";
      for (const [id, label] of Object.entries(cases)) {
        const link = document.createElement("a");
        link.textContent = label;
        link.href = "?data=" + id;
        link.style.cssText = "font:11px system-ui;white-space:nowrap;text-decoration:none;color:#222;padding:7px 5px;border-radius:18px";
        if (id === mode) link.style.background = "white";
        bar.append(link);
      }
      document.body.append(bar);
    });
  }, { data, cases, interactive });
}
