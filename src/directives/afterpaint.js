// client:afterpaint: hidrata la isla cuando ya se pintó el primer cuadro (first-contentful-paint) y la isla
// está a la vista, como client:visible. Con client:load o client:visible el JavaScript de React se pide
// mientras se pinta el título y le compite en una red lenta. Lo que la isla pinta en el servidor ya se ve
// igual; solo se retrasa lo que hace falta para tocar.

// Lo que se tocó antes de que React despertara. React hidrata sin mirar el valor del campo, así que hay que contárselo.
const tocados = (el) =>
  [...el.querySelectorAll("input:not([type=file]), textarea")].filter((c) =>
    /^(checkbox|radio)$/.test(c.type) ? c.checked !== c.defaultChecked && (c.checked || c.type === "checkbox") : c.value !== c.defaultValue,
  );
const contar = (campos) => {
  // El primer evento obliga a React a terminar de hidratar; desde ahí recuerda el valor de cada campo.
  campos[0]?.dispatchEvent(new Event("input", { bubbles: true }));
  for (const c of campos) {
    if (/^(checkbox|radio)$/.test(c.type)) {
      c.checked = !c.checked;
      c.click();
      continue;
    }
    // Vaciarlo pasa por React; devolverle el texto con el setter nativo, no: así ve que cambió.
    const texto = c.value;
    c.value = "";
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(c), "value").set.call(c, texto);
    c.dispatchEvent(new Event("input", { bubbles: true }));
  }
};

export default (load, _options, el) => {
  let listo = false;
  const hidratar = async () => {
    if (listo) return;
    listo = true;
    const hydrate = await load();
    const campos = tocados(el);
    await hydrate();
    contar(campos);
  };
  // Una página que se prepara en segundo plano no pinta ni compite: que quede lista antes del clic.
  if (document.prerendering) {
    hidratar();
    return;
  }
  let mirando = false;
  const mirar = () => {
    if (mirando) return;
    mirando = true;
    const io = new IntersectionObserver((entradas) => {
      if (!entradas.some((e) => e.isIntersecting)) return;
      io.disconnect();
      hidratar();
    });
    for (const hijo of el.children) io.observe(hijo);
  };
  try {
    new PerformanceObserver((_lista, observador) => {
      observador.disconnect();
      setTimeout(mirar);
    }).observe({ type: "paint", buffered: true });
  } catch {
    // Sin Paint Timing: el respaldo de abajo.
  }
  // Por si el navegador no avisa del primer cuadro: requestAnimationFrame corre hasta que hay cuadros que pintar
  // (en una pestaña oculta, hasta que se ve). Un reloj fijo tras load podía ganarle a un primer cuadro tardío y
  // pedir React antes de él.
  const respaldo = () => requestAnimationFrame(() => setTimeout(mirar));
  if (document.readyState === "complete") respaldo();
  else addEventListener("load", respaldo, { once: true });
};
