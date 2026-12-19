import { useEffect, useRef, useState } from "react";
import { Copy, Download, Image, RotateCw, ShieldCheck, Trash2, UserRoundMinus, Video } from "lucide-react";
import { atDraw, type Wheel, type DrawRecord } from "@/lib/tinmarin/estado";
import { csvText, download } from "@/lib/tinmarin/archivos";
import { listHash, pick, seedCode } from "@/lib/tinmarin/sorteo";
import type { Outcome } from "./Rueda";
import { Copa } from "./Ilustraciones";
import { sobre } from "./feria";
import { Dialogo } from "./Dialogo";
import { confetti } from "./confeti";
import { entre, fechaHora, verificationLink } from "./tarjeta";

type Props = {
  record: DrawRecord;
  history: DrawRecord[];
  fresh: boolean;
  outcome?: Outcome;
  wheel?: Wheel;
  confettiOn: boolean;
  palette: string[];
  onAgain?: () => void;
  onRemove?: () => void;
  onAbsent?: () => void;
  onClose: () => void;
  onDelete: () => void;
  onOwnNames?: () => void;
};

export default function Resultado({ record: r, history, wheel, fresh, outcome, confettiOn, palette, onAgain, onRemove, onAbsent, onClose, onDelete, onOwnNames }: Props) {
  const [note, setNote] = useState("");
  const [verified, setVerified] = useState(false);
  const [absent, setAbsent] = useState(false);
  const [video, setVideo] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const recording = useRef<AbortController | null>(null);
  const canRecord = outcome && typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function";
  const [confirming, setConfirming] = useState(false);
  const feedback = useRef<HTMLDivElement>(null);
  const confettiRef = useRef<HTMLCanvasElement>(null);
  const code = seedCode(BigInt("0x" + r.seed));
  useEffect(() => {
    if (fresh && confettiOn && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return confetti(confettiRef.current!, palette);
    }
  }, [fresh, confettiOn, palette]);

  useEffect(() => {
    if (absent || video || note) feedback.current?.scrollIntoView({ block: "nearest" });
  }, [video, note, absent, verified]);
  useEffect(() => () => recording.current?.abort(), []);

  async function downloadVideo() {
    if (!outcome || recording.current) return;
    const controller = new AbortController();
    recording.current = controller;
    setProgress(0);
    setNote("");
    try {
      const { replay } = await import("./video");
      await replay(r, outcome, controller.signal, setProgress);
      if (!controller.signal.aborted) setNote("Video descargado.");
    } catch { setNote("No se pudo crear el video. Puedes compartir la imagen del resultado."); }
    finally {
      setVideo(false);
      setProgress(null);
      recording.current = null;
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setNote("Código copiado.");
    } catch { setNote("Selecciona el código para copiarlo."); }
  }

  async function copy() {
    const text = [r.wheelName, [r.absent ? "Ausente" : "", r.prize, r.winnerLabel].filter(Boolean).join(" · "), fechaHora(r.timestamp, true),
      "Código " + code, "Huella " + (r.hash || "no disponible"),
      verificationLink(code, r.hash)].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setNote("Resultado y enlace de comprobación copiados.");
    } catch { setNote("Puedes seleccionar el código y la huella para copiarlos."); }
  }

  async function check() {
    if (!r.hash) return setNote("No se pudo guardar la huella de este giro.");
    const entries = wheel ? atDraw(wheel, r, history) : [];
    if (!entries.length || await listHash(entries).catch(() => "") !== r.hash) {
      return setNote("La lista actual no coincide. Usa «Comprueba un sorteo» con la lista original de este giro.");
    }
    const obtained = entries[pick(BigInt("0x" + r.seed), entries.map(e => e.weight)).index];
    setVerified(obtained.label === r.winnerLabel);
    setNote(obtained.label === r.winnerLabel
      ? "Comprobado. Coinciden la huella y el nombre al repetir el cálculo con la lista de ese giro."
      : "La huella coincide, pero el ganador no es el del acta.");
  }

  async function image() {
    try {
      const { shareCard } = await import("./boleto");
      const how = await shareCard(r);
      if (how === "downloaded") setNote("Imagen del resultado descargada.");
    } catch { setNote("No pude crear la imagen. Puedes copiar el resultado."); }
  }

  const decision = wheel?.preset === "siono" || wheel?.preset === "comida";
  return (
    <Dialogo title={fresh ? (decision ? "La ruleta eligió…" : "¡Tenemos ganador!") : "Acta del sorteo"} close={onClose} description="tm-ganador" className={fresh ? "tm-resultado tm-nuevo" : "tm-resultado"}>
      <canvas className="tm-confeti" ref={confettiRef} aria-hidden="true"/>
      <div className="tm-resumen" style={{ backgroundColor: r.color, color: sobre(r.color) }}>
        <Copa/>
        <p>{r.prize || r.wheelName}{r.series && ` · ${r.place}.º lugar`}</p>
        <h3 id="tm-ganador" className={r.winnerLabel.length > 20 ? "tm-largo" : ""}>{r.winnerLabel}</h3>
        <p>{decision ? `entre ${r.participants} opciones` : entre(r.participants, r.tickets)}</p>
      </div>
      {fresh && <div className="tm-acciones">
        {onAgain && <button className="tm-boton" data-inicial="" onClick={onAgain}><RotateCw/>{r.series ? "Sortear el siguiente" : "Girar otra vez"}</button>}
        {onRemove && <button className="tm-boton tm-suave" onClick={onRemove}><UserRoundMinus/>Sacar al ganador</button>}
        {!onAgain && <button className="tm-boton" data-inicial="" onClick={onClose}>Terminar ronda</button>}
      </div>}
      {r.absent && <p className="tm-ayuda">Ganador ausente. El premio volvió a la ruleta.</p>}
      {onAbsent && !absent && <button className="tm-link" onClick={() => setAbsent(true)}>¿No está presente?</button>}
      {onAbsent && absent && <div className="tm-video">
        <p>Se registrará la ausencia de {r.winnerLabel}. Su nombre quedará fuera y «{r.prize}» volverá a estar en juego en el siguiente giro.</p>
        <div className="tm-acciones"><button className="tm-link" onClick={() => setAbsent(false)}>Cancelar</button>
          <button className="tm-boton" onClick={onAbsent}>Devolver premio a la ruleta</button>
        </div>
      </div>}
      {onOwnNames && <button className="tm-link" onClick={onOwnNames}>Poner mis nombres</button>}
      <div className="tm-acta">
        <p>{fechaHora(r.timestamp, true)}</p>
        <p>Código <code>{code}</code> <button className="tm-copiar" title="Copiar código" aria-label="Copiar código" onClick={copyCode}><Copy/></button></p>
        <p>Huella <code>{r.hash || "No disponible"}</code></p>
      </div>
      <div className="tm-acciones">
        <button className="tm-link" onClick={copy}><Copy/>Copiar resultado</button>
        <button className="tm-link" onClick={image}><Image/>Compartir imagen</button>
        {canRecord && <button className="tm-link" aria-expanded={video} disabled={progress !== null} onClick={() => { setNote(""); setVideo(!video); }}><Video/>Video</button>}
        <button className="tm-link" onClick={check}><ShieldCheck/>Comprobar</button>
        {!fresh && <button className="tm-link tm-error" onClick={() => confirming ? onDelete() : setConfirming(true)}><Trash2/>{confirming ? "Confirmar borrado" : "Borrar"}</button>}
      </div>
      {video && <div className="tm-video">
        {progress === null ? <>
          <p>El video muestra la ruleta con los nombres y termina con el acta. Se crea en este dispositivo, sin sonido.</p>
          <button className="tm-boton" onClick={downloadVideo}>Descargar video</button>
        </> : <>
          <p>Mantén la pestaña abierta mientras se prepara el video.</p>
          <progress value={progress} max="100" aria-label="Creando video"/>
          <button className="tm-link" onClick={() => recording.current?.abort()}>Cancelar</button>
        </>}
      </div>}
      {note && <p className="tm-ayuda" role="status">{note}</p>}
      {verified && wheel && <button className="tm-link" onClick={() => {
        const list = atDraw(wheel, r, history);
        download("tinmarin-lista-" + r.seed + ".csv",csvText([["Nombre", "Boletos"], ...list.map(e => [e.label,e.weight])]));
      }}><Download/>Lista de ese giro en CSV</button>}
      {(video || note || absent) && <div ref={feedback} className="tm-fin-aviso" />}
    </Dialogo>
  );
}
