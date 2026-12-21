import { useEffect, useRef, useState } from "react";
import { FileUp, ShieldCheck } from "lucide-react";
import { MAX_NAMES } from "@/lib/tinmarin/lista";
import { listHash, parseSeedCode, pick, seedCode } from "@/lib/tinmarin/sorteo";
import { type Participant, total } from "@/lib/tinmarin/estado";
import { fromText, importFile } from "@/lib/tinmarin/archivos";
import { entre } from "./tarjeta";

type Check = { label: string; hash: string; count: number; tickets: number; match: boolean | null };

export default function Comprobador({ entries, wheelName }: { entries: Participant[]; wheelName: string }) {
  const [code, setCode] = useState("");
  const [local, setLocal] = useState(false);
  const [text, setText] = useState("");
  const [expected, setExpected] = useState("");
  const [result, setResult] = useState<Check | null>(null);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const revision = useRef(0);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const seed = parseSeedCode(params.get("codigo") ?? "");
    if (seed !== null) setCode(seedCode(seed));
    const value = params.get("huella") ?? "";
    if (/^[0-9a-f]{12}$/i.test(value)) setExpected(value.toUpperCase());
  }, []);

  useEffect(() => {
    revision.current++;
    setResult(null);
    setError("");
  }, [code, local, text, expected, entries]);

  async function upload(file?: File) {
    if (!file) return;
    setReading(true);
    setResult(null);
    setError("");
    try {
      const list = await importFile(file);
      if (!list.length || list.length > MAX_NAMES) throw new Error("El archivo debe tener entre 1 y 10,000 participantes.");
      setText(["Nombre\tBoletos", ...list.map(e => e.label + "\t" + e.weight)].join("\n"));
    } catch (e) { setError((e as Error).message); }
    finally { setReading(false); }
  }

  async function run(e: React.FormEvent) {
    e.preventDefault();
    const turn = ++revision.current;
    setResult(null);
    const seed = parseSeedCode(code);
    if (seed === null) return setError("El código tiene 16 letras y números, como D8BD-1DDF-39A4-3B72.");
    const clean = expected.replace(/[\s-]/g, "").toUpperCase();
    if (clean && !/^[0-9A-F]{12}$/.test(clean)) return setError("Revisa la huella. Son 12 letras y números.");
    let list: Participant[];
    try { list = local ? entries : fromText(text); }
    catch (error) { return setError((error as Error).message); }
    if (list.length === 0) return setError(local ? "Tu ruleta está vacía." : "Pega los nombres en el mismo orden del sorteo.");
    if (list.length > MAX_NAMES) return setError("Caben hasta 10,000 nombres por ruleta.");
    setError("");
    const hash = await listHash(list).catch(() => "");
    if (turn !== revision.current) return;
    if (!hash) return setError("Este navegador no pudo calcular la huella. Abre Tin Marín con HTTPS y vuelve a intentarlo.");
    const winner = list[pick(seed, list.map(x => x.weight)).index];
    setResult({ label: winner.label, hash, count: list.length, tickets: total(list), match: clean ? clean === hash : null });
  }

  return (
    <section className="tm-comprobar marco" id="comprobar" aria-labelledby="tm-comprobar-titulo">
      <div className="tm-comprobar__texto">
        <ShieldCheck aria-hidden="true"/>
        <h2 id="tm-comprobar-titulo">Comprueba un sorteo</h2>
        <p>¿Te mandaron un resultado de Tin Marín? Pega su código y la lista que participó en ese giro, en el mismo orden y con los mismos boletos. Funciona también con sorteos de la app para Android.</p>
        <p>La huella permite detectar cambios en la lista. El código reproduce la elección, pero no demuestra cuántos intentos hubo antes. Para una rifa en vivo, muestren la lista al grupo antes de girar.</p>
      </div>
      <form className="tm-comprobar__forma" onSubmit={run} noValidate>
        <label className="tm-campo">Código del sorteo
          <input className="tm-entrada tm-mono" value={code} onChange={e => setCode(e.target.value)}
            placeholder="D8BD-1DDF-39A4-3B72" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} maxLength={32}
            aria-invalid={!!error && parseSeedCode(code) === null}/>
        </label>
        <div className="tm-segmentos" role="group" aria-label="De dónde sale la lista">
          <button type="button" aria-pressed={!local} onClick={() => setLocal(false)}>Pegar la lista</button>
          <button type="button" aria-pressed={local} onClick={() => setLocal(true)}>La de mi ruleta</button>
        </div>
        {!local ? (
          <>
          <label className="tm-campo">Lista del sorteo, en el mismo orden
            <textarea className="tm-entrada" disabled={reading} aria-label="Lista del sorteo, en el mismo orden" aria-describedby="tm-ayuda-lista" value={text} onChange={e => setText(e.target.value)} spellCheck={false} />
            <span className="tm-campo__ayuda" id="tm-ayuda-lista">Para indicar boletos, pega dos columnas de Excel. Si solo pegas nombres, cada uno vale un boleto.</span>
          </label>
          <label className="tm-file tm-link"><FileUp/>{reading ? "Leyendo…" : "Cargar la lista del sorteo"}
            <input type="file" accept=".xlsx,.csv,.txt" disabled={reading} onChange={e => { void upload(e.target.files?.[0]); e.target.value = ""; }}/>
          </label>
          </>
        ) : (
          <p className="tm-campo__ayuda">Se usan los participantes activos de «{wheelName}» con sus boletos. En este momento hay {entries.length.toLocaleString("es-MX")}.</p>
        )}
        <label className="tm-campo">Huella del acta (opcional)
          <input className="tm-entrada tm-mono" value={expected} onChange={e => setExpected(e.target.value)}
            placeholder="968D1EA8A00F" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} maxLength={24}/>
        </label>
        <button type="submit" className="tm-boton" disabled={reading}>Comprobar</button>
        {!result && <p className="tm-error" role="alert">{error}</p>}
        {result && (
          <div className="tm-veredicto" role="status">
            {result.match === false ? <>
              <strong>La lista no coincide con el acta</strong>
              <p>Esta lista tiene la huella <code>{result.hash}</code>. Revisa los nombres, el orden y los boletos de ese giro.</p>
            </> : <>
              <strong>{result.match ? "Comprobado. " : ""}Gana {result.label}</strong>
              <p>Se eligió {entre(result.count, result.tickets)}. {result.match ? "La huella coincide con la del acta." : `Compara la huella ${result.hash} con la del acta.`}</p>
            </>}
          </div>
        )}
      </form>
    </section>
  );
}
