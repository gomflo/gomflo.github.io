import { useEffect, useState } from "react";
import { CircleCheck, Download } from "lucide-react";

const scope = "/tinmarin/";
const worker = scope + "sw.js";
const isOurCache = (name: string) => name.startsWith("tinmarin-web-");

async function registration() {
  const current = await navigator.serviceWorker.getRegistration(scope);
  if (current?.scope === location.origin + scope && current.active?.scriptURL === location.origin + worker) return current;
}

async function prepare() {
  // Si el navegador descartó los archivos por falta de espacio, reinstalar
  // solo al pedir otra copia. Consultar «Mis ruletas» nunca borra datos.
  await (await registration())?.unregister();
  const current = await navigator.serviceWorker.register(worker, { scope });
  const installing = current.installing ?? current.waiting ?? current.active;
  if (!installing) throw new Error();
  await new Promise<void>((resolve, reject) => {
    const check = () => {
      if (installing.state !== "activated" && installing.state !== "redundant") return;
      installing.removeEventListener("statechange", check);
      if (installing.state === "activated") resolve();
      else reject(new Error());
    };
    installing.addEventListener("statechange", check);
    check();
  });
}

export default function SinConexion() {
  const [ready, setReady] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("caches" in window)) return;
    registration().then(async current => {
      const keys = current ? (await caches.keys()).filter(isOurCache) : [];
      const copies = await Promise.all(keys.map(cacheName => caches.match(scope, { cacheName })));
      setReady(copies.some(Boolean));
    }).catch(() => {});
  }, []);

  if (ready === null) return null;
  async function toggle() {
    setBusy(true);
    setError("");
    try {
      if (ready) {
        await (await registration())?.unregister();
        for (const key of await caches.keys()) if (isOurCache(key)) await caches.delete(key);
      } else await prepare();
      setReady(!ready);
    } catch {
      setError(ready ? "No se pudo quitar la copia. Inténtalo de nuevo." : "No se pudo descargar. Revisa la conexión y el espacio libre e inténtalo de nuevo.");
    } finally { setBusy(false); }
  }
  return (
    <div className="tm-sin-red">
      <button className="tm-link" onClick={toggle} disabled={busy}>
        {ready ? <CircleCheck/> : <Download/>}
        {busy ? (ready ? "Quitando copia…" : "Preparando…") : ready ? "Quitar copia sin conexión" : "Preparar para usar sin internet"}
      </button>
      <p role="status" className={error ? "tm-error" : "tm-ayuda"}>
        {error || (ready
          ? "Ya puedes abrir Tin Marín sin internet en este navegador. Quitar la copia conserva tus listas y resultados."
          : "Guarda la herramienta y sus plantillas en este navegador para el día de la rifa.")}
      </p>
    </div>
  );
}
