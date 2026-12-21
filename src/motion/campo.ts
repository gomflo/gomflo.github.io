// El campo de la portada: busca una herramienta por nombre o responde lo que se pegó.
// Las flechas recorren las respuestas, Entrar abre la primera y Esc limpia.
import { detectar, type Respuesta } from "../lib/detectar";
import { guardarEntrada } from "../lib/entrada";

const $ = <T extends Element>(s: string, en: ParentNode = document) => en.querySelector<T>(s)!;
const plano = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

const campo = $<HTMLTextAreaElement>("#campo");
const forma = $<HTMLFormElement>("[data-forma]");
const panel = $<HTMLElement>("[data-respuestas]");
const lista = $<HTMLUListElement>("[data-lista]");
const aviso = $<HTMLElement>("[data-aviso]");
const plantilla = $<HTMLTemplateElement>("[data-fila]");
const pegar = $<HTMLButtonElement>("[data-pegar]");
const vias = document.querySelectorAll<SVGElement>("[data-via]");

const herramientas = [...document.querySelectorAll<HTMLAnchorElement>("#herramientas .estacion")].map((el) => ({
  el,
  slug: el.dataset.slug!,
  titulo: el.textContent!.trim(),
  texto: plano(el.dataset.busca!),
}));
const porSlug = new Map(herramientas.map((h) => [h.slug, h]));

const buscar = (consulta: string) => {
  const palabras = plano(consulta).split(/\s+/).filter(Boolean);
  if (!palabras.length || consulta.length > 40) return [];
  const inicia = (h: (typeof herramientas)[number]) => (plano(h.titulo).split(" ").some((p) => p.startsWith(palabras[0])) ? 0 : 1);
  return herramientas
    .filter((h) => palabras.every((p) => ` ${h.texto}`.includes(` ${p}`)))
    .sort((a, b) => inicia(a) - inicia(b))
    .slice(0, 5);
};

const fila = (slug: string, valor: string, r?: Respuesta) => {
  const h = porSlug.get(slug)!;
  const li = plantilla.content.firstElementChild!.cloneNode(true) as HTMLLIElement;
  const a = $<HTMLAnchorElement>("a", li);
  a.href = h.el.getAttribute("href")!;
  li.dataset.cat = h.el.dataset.cat;
  a.prepend($(".picto", h.el).cloneNode(true));
  $("[data-nombre]", li).textContent = h.titulo;
  const dato = $<HTMLElement>("[data-valor]", li);
  // Una línea basta: lo demás no se ve y un texto enorme haría lento el campo.
  dato.textContent = valor.slice(0, 240);
  if (r) {
    dato.classList.add("es-dato");
    if (r.color) li.style.setProperty("--muestra", r.color);
    li.classList.toggle("con-color", !!r.color);
    a.addEventListener("click", () => guardarEntrada(a.pathname, campo.value));
  }
  const copia = r?.copia ?? (r ? r.valor : "");
  const boton = $<HTMLButtonElement>("button", li);
  if (!copia) boton.remove();
  else {
    boton.setAttribute("aria-label", `Copiar resultado de ${h.titulo}`);
    boton.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(copia);
        boton.dataset.copiado = "";
        aviso.textContent = "Copiado";
        setTimeout(() => delete boton.dataset.copiado, 1400);
      } catch {
        aviso.textContent = "No se pudo copiar";
      }
    });
  }
  return li;
};

let ultima = "";
const responder = () => {
  const texto = campo.value;
  if (texto === ultima) return;
  ultima = texto;
  const hay = texto.trim() !== "";
  const { exacta, respuestas } = detectar(texto);
  const halladas = exacta ? [] : buscar(texto.trim());
  const filas = [
    ...halladas.map((h) => fila(h.slug, h.el.dataset.desc!)),
    ...respuestas.filter((r) => !halladas.some((h) => h.slug === r.slug)).slice(0, halladas.length ? 2 : 5).map((r) => fila(r.slug, r.valor, r)),
  ];
  lista.replaceChildren(...filas);
  panel.toggleAttribute("data-abierto", hay);
  forma.toggleAttribute("data-lleno", hay);
  // La vía de la primera respuesta se queda encendida; las demás bajan.
  const cat = exacta || halladas.length ? filas[0]?.dataset.cat : undefined;
  vias.forEach((v) => v.classList.toggle("apagada", !!cat && v.dataset.via !== cat));
  if (cat) forma.dataset.cat = cat;
  else delete forma.dataset.cat;
  aviso.textContent = hay ? `${filas.length} ${filas.length === 1 ? "resultado" : "resultados"}. Primero: ${filas[0].textContent!.trim().replace(/\s+/g, " ").slice(0, 160)}` : "";
};

const poner = (texto: string) => {
  campo.value = texto;
  responder();
};

campo.addEventListener("input", responder);
forma.addEventListener("submit", (e) => {
  e.preventDefault();
  $<HTMLAnchorElement>("a", lista)?.click();
});

const enlaces = () => [...lista.querySelectorAll<HTMLAnchorElement>("a")];
document.addEventListener("keydown", (e) => {
  const dentro = forma.contains(e.target as Node) || panel.contains(e.target as Node);
  if (!dentro) return;
  if (e.key === "Escape") {
    poner("");
    campo.focus();
  } else if (e.key === "Enter" && e.target === campo && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    forma.requestSubmit();
  } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    const todos = enlaces();
    const i = todos.indexOf(document.activeElement as HTMLAnchorElement);
    // Dentro de un texto de varias líneas las flechas mueven el cursor.
    if (!todos.length || (e.target === campo && (campo.value.includes("\n") || e.key === "ArrowUp"))) return;
    e.preventDefault();
    (e.key === "ArrowDown" ? todos[Math.min(i + 1, todos.length - 1)] : (todos[i - 1] ?? campo)).focus();
  }
});

$("[data-limpiar]").addEventListener("click", () => {
  poner("");
  campo.focus();
});
document.querySelectorAll<HTMLButtonElement>("[data-ejemplo]").forEach((b) =>
  b.addEventListener("click", () => {
    poner(b.dataset.ejemplo!);
    campo.focus({ preventScroll: true });
  }),
);
if (!navigator.clipboard?.readText) pegar.remove();
else
  pegar.addEventListener("click", async () => {
    try {
      poner(await navigator.clipboard.readText());
    } catch {
      // Sin permiso para leer: el campo queda listo para pegar a mano.
    }
    campo.focus();
  });

// Se puede pegar sin haber tocado el campo.
addEventListener("paste", (e) => {
  if ((e.target as HTMLElement).closest?.("input, textarea")) return;
  const texto = e.clipboardData?.getData("text");
  if (!texto) return;
  poner(texto);
  scrollTo({ top: 0, behavior: "smooth" });
  campo.focus({ preventScroll: true });
});

const llegar = () => {
  if (location.hash === "#campo") campo.focus();
};
addEventListener("hashchange", llegar);
llegar();
// Al volver con «Atrás», o si se tecleó antes de que cargara el script, el campo ya trae texto.
responder();
addEventListener("pageshow", responder);
