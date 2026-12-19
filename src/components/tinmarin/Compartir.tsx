import { useEffect, useState } from "react";
import { Check, Copy, Download, Share2 } from "lucide-react";
import { download, pack, shareLink } from "@/lib/tinmarin/archivos";
import { type Wheel } from "@/lib/tinmarin/estado";

export default function Compartir({ wheel }: { wheel: Wheel }) {
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState("");
  const [manual, setManual] = useState(false);
  const link = shareLink(wheel, location.origin);
  const available = wheel.entries.some(e => !e.removed);

  useEffect(() => {
    if (!link || !available || link.length > 1550) return;
    import("lean-qr").then(({ generate }) => setQr(generate(link).toDataURL({ scale: 5, pad: 4 }))).catch(() => {});
  }, [link, available]);

  if (!available) return <p>Agrega nombres o reinicia la ronda antes de compartir la ruleta.</p>;
  async function copy() {
    try {
      await navigator.clipboard.writeText(link!);
      setCopied(true);
    } catch { setManual(true); }
  }
  return (
    <>
      <p>Quien reciba la copia podrá ver los nombres, boletos y premios pendientes de <strong>{wheel.name}</strong>. El historial y el logo se quedan aquí.</p>
      {link ? (
        <>
          {qr && <img width="192" height="192" className="tm-qr" src={qr} alt="Código QR para abrir una copia de esta ruleta"/>}
          <label className="tm-campo">Enlace con la lista
            <input className="tm-entrada" readOnly value={link} onFocus={e => e.target.select()}/>
          </label>
          {manual && <p role="status">Selecciona y copia el enlace de arriba.</p>}
          <div className="tm-acciones">
            <button className="tm-boton" onClick={copy}>{copied ? <Check/> : <Copy/>}{copied ? "Enlace copiado" : "Copiar enlace"}</button>
            {typeof navigator.share === "function" && <button className="tm-boton tm-suave" onClick={() => navigator.share({ title: wheel.name, url: link }).catch(() => {})}><Share2/>Enviar</button>}
          </div>
        </>
      ) : <p>La lista es demasiado larga para un enlace. Descárgala y ábrela con «Mis ruletas» en el otro dispositivo.</p>}
      <button className="tm-link" onClick={() => download("tinmarin.json", pack(wheel), "application/json")}><Download/>Descargar archivo de la ruleta</button>
    </>
  );
}
