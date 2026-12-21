import { useEffect, useRef, useState, type FormEvent } from "react";
import { Download, Trophy } from "lucide-react";
import { availableWinners, drawSeveral, plural, type Data, type DrawRecord } from "@/lib/tinmarin/estado";
import { download, historyCSV } from "@/lib/tinmarin/archivos";
import { paletteFor } from "./feria";

type Props = { data: Data; save: (next: Data) => void; close: () => void };

export default function Varios({ data, save, close }: Props) {
  const { wheel } = data;
  const limit = availableWinners(wheel);
  const [count, setCount] = useState(String(wheel.prizes.length ? limit : Math.min(3, limit)));
  const [results, setResults] = useState<DrawRecord[]>([]);
  const [done, setDone] = useState<number | null>(null);
  const [error, setError] = useState("");
  const series = useRef<AbortController | null>(null);
  useEffect(() => () => series.current?.abort(), []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (series.current) return;
    const controller = new AbortController();
    series.current = controller;
    setError("");
    setDone(0);
    try {
      const n = Number(count);
      const next = await drawSeveral(data, n, paletteFor(wheel), controller.signal, setDone);
      if (controller.signal.aborted) return;
      setResults(next.history.slice(0,n));
      save(next);
    } catch (e) {
      if (!controller.signal.aborted) setError((e as Error).message);
    } finally { series.current = null; setDone(null); }
  }

  if (results.length) return <>
    <p role="status">{results.length === 1 ? "Se guardó" : "Se guardaron"} {plural(results.length, "acta", "actas")} en «Resultados».</p>
    <ol className="tm-grupos">{[...results].reverse().map(r => <li key={r.id}>
      <strong>{r.place}.º · {r.winnerLabel}</strong>{r.prize}
    </li>)}</ol>
    <button className="tm-boton" onClick={() => download("tinmarin-ganadores.csv",historyCSV(results))}><Download/>Descargar ganadores</button>
    <button className="tm-link" onClick={close}>Volver a la ruleta</button>
  </>;
  if (!limit) return <p>Ya no quedan participantes o premios disponibles. Agrega nombres, revisa los premios o empieza otra ronda.</p>;
  return <form onSubmit={submit}>
    <p>Elige hasta {plural(limit, "persona", "personas")} de una vez, sin animación. Cada boleto cuenta. Se activará «Sin repetir» y saldrán todas las filas de cada nombre ganador.</p>
    {wheel.prizes.length > 0 && <p className="tm-ayuda">Se entregan en orden. El siguiente premio es «{wheel.prizes[wheel.awarded]}».</p>}
    <label className="tm-campo">Número de ganadores
      <input className="tm-entrada" data-inicial="" type="number" min="1" max={limit} inputMode="numeric" disabled={done !== null}
        value={count} onChange={e => setCount(e.target.value)} required/>
    </label>
    <button className="tm-boton" disabled={done !== null}><Trophy/>{done !== null ? `Sorteando ${done} de ${count}` : "Sortear ahora"}</button>
    {error && <p className="tm-error" role="alert">{error}</p>}
  </form>;
}
