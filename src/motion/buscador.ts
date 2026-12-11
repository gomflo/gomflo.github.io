import { onPage, prefersReducedMotion } from "../engine";

const plano = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/-/g, " ");

export function startBuscador() {
  // Solo en memoria. Una vuelta con «Atrás» recupera la selección sin llevar texto a la URL.
  let anterior: { categoria: string; consulta: string; lista: boolean; muestra: string } | undefined;
  let volver = false;
  document.addEventListener("astro:before-preparation", (e) => {
    volver = e.navigationType === "traverse";
  });

  onPage(() => {
    const input = document.querySelector<HTMLInputElement>("[data-buscador]");
    const piezas = document.querySelector<HTMLElement>("[data-piezas]");
    const mesa = document.querySelector<HTMLElement>("[data-mesa]");
    const muestra = document.querySelector<HTMLTextAreaElement>("[data-muestra]");
    if (!input || !piezas || !mesa || !muestra) return;
    const filas = [...piezas.querySelectorAll<HTMLElement>("[data-pieza]")].map((el) => ({
      el, texto: plano(el.dataset.pieza ?? ""),
    }));
    const filtros = document.querySelectorAll<HTMLButtonElement>("[data-filtro]");
    const selector = document.querySelector<HTMLSelectElement>("[data-categoria]")!;
    const vistas = document.querySelectorAll<HTMLButtonElement>("[data-vista]");
    const vacio = document.querySelector<HTMLElement>("[data-sin-resultados]")!;
    const cuenta = document.querySelector<HTMLElement>("[data-cuenta]")!;
    const abort = new AbortController();
    const { signal } = abort;
    const estado = volver ? anterior : undefined;
    let categoria = estado?.categoria ?? "";
    if (estado) {
      input.value = estado.consulta;
      muestra.value = estado.muestra;
    }

    const filtrar = () => {
      const palabras = plano(input.value.trim()).split(/\s+/);
      let visibles = 0;
      for (const { el, texto } of filas) {
        el.hidden = (!!categoria && el.dataset.cat !== categoria) || !palabras.every((p) => texto.includes(p));
        if (!el.hidden) visibles++;
      }
      for (const boton of filtros) boton.setAttribute("aria-pressed", String(boton.dataset.filtro === categoria));
      selector.value = categoria;
      vacio.hidden = visibles > 0;
      cuenta.textContent = visibles === 1 ? "1 herramienta" : `${visibles} herramientas`;
    };

    const vista = (lista: boolean) => {
      mesa.hidden = !lista;
      piezas.toggleAttribute("data-lista", lista);
      for (const boton of vistas) boton.setAttribute("aria-pressed", String((boton.dataset.vista === "lista") === lista));
    };
    const prueba = () => {
      vista(true);
      document.querySelector("#herramientas")?.scrollIntoView();
      muestra.focus({ preventScroll: true });
      muestra.select();
    };
    for (const boton of vistas) {
      boton.addEventListener("click", () => {
        const lista = boton.dataset.vista === "lista";
        vista(lista);
        if (!lista && location.hash === "#prueba") history.replaceState(history.state, "", "#herramientas");
      }, { signal });
    }
    selector.addEventListener("change", () => {
      categoria = selector.value;
      filtrar();
    }, { signal });
    for (const boton of filtros) {
      boton.addEventListener("click", () => {
        categoria = categoria === boton.dataset.filtro ? "" : boton.dataset.filtro ?? "";
        filtrar();
        if (boton.hasAttribute("data-tecla") && piezas.getBoundingClientRect().top > window.innerHeight - 130) {
          document.querySelector("#herramientas")?.scrollIntoView({ behavior: prefersReducedMotion() ? "instant" : "smooth" });
        }
      }, { signal });
    }
    const limpiar = () => {
      input.value = "";
      filtrar();
      input.focus();
    };
    document.querySelector("[data-limpiar]")?.addEventListener("click", limpiar, { signal });
    document.querySelector("[data-restablecer]")?.addEventListener("click", () => {
      categoria = "";
      limpiar();
    }, { signal });
    input.addEventListener("input", filtrar, { signal });
    document.addEventListener("keydown", (e) => {
      if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "/" && !(e.target as Element).closest("input, textarea, [contenteditable]")) {
        e.preventDefault();
        input.focus();
        input.select();
      } else if (e.target === input && e.key === "Enter" && input.value.trim()) {
        piezas.querySelector<HTMLAnchorElement>("[data-pieza]:not([hidden]) a")?.click();
      } else if (e.target === input && e.key === "Escape") {
        limpiar();
      }
    }, { signal });
    // ClientRouter cambia el fragmento con pushState, sin emitir hashchange.
    document.querySelector<HTMLAnchorElement>('a[href="/#prueba"]')?.addEventListener("click", (e) => {
      if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) requestAnimationFrame(prueba);
    }, { signal });
    window.addEventListener("hashchange", () => {
      if (location.hash === "#prueba") prueba();
    }, { signal });
    filtrar();
    vista(estado?.lista ?? false);
    if (!estado && location.hash === "#prueba") prueba();

    return () => {
      anterior = { categoria, consulta: input.value, lista: !mesa.hidden, muestra: muestra.value };
      abort.abort();
    };
  });
}
