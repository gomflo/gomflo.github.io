// Lo que se escribió en el campo de la portada viaja a la herramienta que se abre. Va en la memoria de la
// pestaña (sessionStorage), nunca en la URL, y se borra al leerlo.
const CLAVE = "entrada";

export const guardarEntrada = (ruta: string, texto: string) => {
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify({ ruta, texto }));
  } catch {
    // Sin almacenamiento (o texto enorme): la herramienta abre vacía.
  }
};

/** Llama a `aplicar` con el texto que venía para esta página. Espera a que la página se abra si solo está preparada. */
export const recibirEntrada = (aplicar: (texto: string) => void) => {
  const leer = () => {
    try {
      const { ruta, texto } = JSON.parse(sessionStorage.getItem(CLAVE) ?? "{}");
      if (ruta !== location.pathname || typeof texto !== "string") return;
      sessionStorage.removeItem(CLAVE);
      aplicar(texto);
    } catch {
      // Nada que recibir.
    }
  };
  if ((document as Document & { prerendering?: boolean }).prerendering) {
    document.addEventListener("prerenderingchange", leer, { once: true });
  } else leer();
};
