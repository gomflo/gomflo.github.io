import { useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent } from "react";
import {
  ArrowDownAZ, Check, ChevronLeft, ChevronRight, ClipboardPaste, Download, Ellipsis, FileUp, Gift,
  Hash, Mail, Plus, RotateCcw, Search, Shuffle, Ticket, Trash2, Trophy, UserRoundCheck, Users, X,
} from "lucide-react";
import { MAX_LABEL, MAX_WEIGHT, key } from "@/lib/tinmarin/lista";
import {
  type Data, type DrawRecord, type HistoryScope, type Participant, type Person, type Wheel, isExample, plural,
  shuffled, total, uniqueEntries, historyFor, scopes,
} from "@/lib/tinmarin/estado";
import { csvText, download, fromText, historyCSV } from "@/lib/tinmarin/archivos";
import { Switch } from "./Dialogo";
import { fechaHora } from "./tarjeta";

export type PanelAction = "paste" | "numbers" | "prizes" | "clear" | "clear-history" | "teams" | "exchange" | "batch";
type Props = {
  data: Data;
  locked: boolean;
  scope: HistoryScope;
  changeScope: (scope: HistoryScope) => void;
  colors: Map<number, string>;
  update: (value: Partial<Wheel>, undo?: string) => void;
  insert: (people: Participant[], append: boolean) => boolean;
  open: (action: PanelAction) => void;
  tab: "names" | "results";
  select: (tab: "names" | "results") => void;
  result: (record: DrawRecord) => void;
  say: (message: string) => void;
  restart: () => void;
  preset?: string;
};
const PAGE_SIZE = 100;
const collator = new Intl.Collator("es-MX", { numeric: true, sensitivity: "base" });

export default function Panel({ data, scope, changeScope, locked, update, insert, colors, open, tab, select, result, say, restart, preset }: Props) {
  const { wheel: w } = data;
  const history = historyFor(data, scope);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [adding, setAdding] = useState("");
  const [weights, setWeights] = useState(false);
  const [more, setMore] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const names = tab === "names";
  const active = w.entries.filter(e => !e.removed);
  const tickets = total(active);
  const removed = w.entries.length - active.length;
  const weighted = weights || w.entries.some(e => e.weight !== 1);
  const filtered = !query ? w.entries : w.entries.filter(e => key(e.label).includes(key(query)));
  const count = names ? filtered.length : history.length;
  const pages = Math.ceil(count / PAGE_SIZE);
  const current = Math.max(0, Math.min(page, pages - 1));
  const offset = current * PAGE_SIZE;
  useLayoutEffect(() => {
    setPage(0);
    setQuery("");
    setMore(false);
    setAdding("");
  }, [w.id, w.roundStart, tab]);
  useEffect(() => setWeights(false), [w.id]);
  useEffect(() => { if (list.current) list.current.scrollTop = 0; }, [current, query, tab]);
  useEffect(() => {
    if (!more) return;
    const outside = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node)) setMore(false); };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMore(false);
        menu.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [more]);

  const setEntries = (entries: Person[], undo?: string) => update({ entries }, undo);
  const edit = (id: number, change: Partial<Person>) => setEntries(w.entries.map(e => e.id === id ? { ...e, ...change } : e));
  const demo = isExample(w);
  const add = (people: Participant[]) => {
    if (!people.length || !insert(people, !demo)) return;
    setQuery("");
    setAdding("");
    const before = demo ? 0 : w.entries.length;
    setPage(Math.floor(before / PAGE_SIZE));
    input.current?.focus({ preventScroll: true });
    requestAnimationFrame(() => { if (list.current) list.current.scrollTop = Math.min(list.current.scrollHeight, before % PAGE_SIZE * 50); });
  };
  const paste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text");
    if (!/[\r\n\t,;]/.test(text)) return;
    e.preventDefault();
    try { add(fromText(text)); } catch (error) { say((error as Error).message); }
  };
  const mix = () => {
    let entries = shuffled(w.entries);
    if (entries.length > 1 && entries.every((e, i) => e.id === w.entries[i].id)) entries = [...entries.slice(1), entries[0]];
    setEntries(entries, "Lista mezclada.");
  };
  const dedupe = () => {
    const entries = uniqueEntries(w.entries);
    const n = w.entries.length - entries.length;
    if (n === 0) return say("No hay nombres repetidos.");
    setEntries(entries, `Quitamos ${plural(n, "repetido", "repetidos")}.`);
  };
  const actions = [
    { label: "Importar Excel, CSV o TXT", icon: FileUp, run: () => open("paste") },
    { label: "Varios ganadores", icon: Trophy, run: () => open("batch") },
    { label: "Poner números", icon: Hash, run: () => open("numbers") },
    { label: weighted && tickets === active.length ? "Ocultar boletos" : "Lista y boletos", icon: Ticket, run: () => {
      setWeights(!weights);
      if (tickets !== active.length) say(`${plural(tickets, "boleto", "boletos")} en juego. Edita la cantidad junto al nombre.`);
    } },
    { label: "Ordenar A-Z", icon: ArrowDownAZ, run: () => setEntries([...w.entries].sort((a,b) => collator.compare(a.label,b.label)), "Lista ordenada.") },
    { label: "Quitar repetidos", icon: UserRoundCheck, run: dedupe },
    { label: "Formar equipos", icon: Users, run: () => open("teams") },
    { label: "Amigo secreto", icon: Mail, run: () => open("exchange") },
    { label: "Descargar lista", icon: Download, run: () => download("tinmarin-participantes.csv", csvText([["Nombre","Boletos"], ...active.map(e => [e.label,e.weight])])) },
    { label: "Vaciar lista", icon: Trash2, run: () => open("clear") },
  ];

  return (
    <section className="tm-boleto" aria-label="Lista y resultados" id="sorteos">
      <div className="tm-tabs" role="group" aria-label="Contenido del panel">
        <button type="button" aria-pressed={names} onClick={() => select("names")}><Users/>Participantes <span data-grande={active.length >= 1000 || undefined}>{active.length.toLocaleString("es-MX")}</span></button>
        <button type="button" aria-pressed={!names} onClick={() => select("results")}><Trophy/>Resultados<span>{history.length || null}</span></button>
      </div>
      {names ? (
        <>
          <fieldset className="tm-list-editor" disabled={locked}>
            <legend className="tm-sr">Participantes de la ruleta</legend>
            <form className="tm-agregar" onSubmit={e => { e.preventDefault(); add(fromText(adding)); }}>
              <input ref={input} id="tm-add" value={adding} onChange={e => setAdding(e.target.value)} onPaste={paste}
                autoComplete="off" enterKeyHint="done" maxLength={MAX_LABEL} placeholder={demo ? "Escribe tu primer nombre…" : "Agregar nombre…"} aria-label="Agregar nombre" />
              <button type="submit" aria-label="Agregar participante" onClick={() => { if (!adding.trim()) input.current?.focus(); }}><Plus/></button>
            </form>
            {(w.entries.length > 12 || query) && (
              <label className="tm-buscar"><Search/><input type="search" aria-label="Buscar participante" placeholder="Buscar en la lista" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} /></label>
            )}
            {weighted && <div className="tm-pesos"><span>{plural(tickets, "boleto", "boletos")} en juego</span><span>Boletos</span></div>}
            <ul className="tm-filas" ref={list} aria-label="Participantes">
              {filtered.slice(offset, offset + PAGE_SIZE).map(e => (
                <li key={e.id} className={e.removed ? "tm-fuera" : undefined}>
                  <button type="button" className="tm-punto" title="Editar boletos" aria-label={`Editar boletos de ${e.label}`} onClick={() => {
                    setWeights(true);
                    requestAnimationFrame(() => (document.getElementById("tm-weight-" + e.id) as HTMLInputElement | null)?.select());
                  }}>
                    <span style={{ background: colors.get(e.id) }} />
                  </button>
                  <input className="tm-nombre" dir="auto" title={e.label} enterKeyHint="done" defaultValue={e.label} aria-label={`Nombre de ${e.label}`} maxLength={MAX_LABEL} autoComplete="off" spellCheck={false}
                    onFocus={event => event.target.select()} onBlur={event => {
                      const value = event.target.value.trim();
                      event.target.value = value || e.label;
                      if (value && value !== e.label) edit(e.id, { label: value });
                    }} onKeyDown={event => {
                      if (event.key === "Escape") event.currentTarget.value = e.label;
                      if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
                    }}
                    onPaste={paste}
                  />
                  {e.removed ? (
                    <button type="button" className="tm-link" onClick={() => edit(e.id, { removed: false, removedAt: undefined })}>Regresar</button>
                  ) : weighted && (
                    <input type="number" className="tm-weight" id={"tm-weight-" + e.id} min="1" max={MAX_WEIGHT} inputMode="numeric"
                      aria-label={`Boletos de ${e.label}`} defaultValue={e.weight} title={`${(100 * e.weight / tickets).toLocaleString("es-MX", { maximumFractionDigits: 4 })}% de probabilidad`}
                      onBlur={event => {
                        const weight = Number(event.target.value);
                        if (weight < 1 || weight > MAX_WEIGHT || !Number.isInteger(weight)) {
                          event.target.value = String(e.weight);
                          say("Cada participante puede tener de 1 a 999 boletos.");
                        } else if (weight !== e.weight) edit(e.id, { weight });
                      }} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}/>
                  )}
                  <button type="button" className="tm-quitar" aria-label={`Quitar a ${e.label}`} onClick={() => setEntries(w.entries.filter(x => x.id !== e.id), `Quitaste a ${e.label}.`)}><X/></button>
                </li>
              ))}
              {!filtered.length && <li className="tm-empty">{query ? "No encontré ese nombre." : "Agrega un nombre arriba o pega una lista completa."}</li>}
            </ul>
            <div className="tm-tools">
              <button type="button" onClick={() => open("paste")}><ClipboardPaste/>Pegar lista</button>
              {preset === "numeros" ? <button type="button" onClick={() => open("numbers")}><Hash/>Rango</button>
                : preset === "turnos" ? <button type="button" onClick={() => open("batch")}><Trophy/>Varios</button>
                : preset === "equipos" ? <button type="button" onClick={() => open("teams")}><Users/>Equipos</button>
                : preset === "intercambio" || preset === "posada" ? <button type="button" onClick={() => open("exchange")}><Mail/>Papelitos</button>
                : <button type="button" disabled={w.entries.length < 2} onClick={mix}><Shuffle/>Mezclar</button>}
              <div className="tm-mas" ref={menu} onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setMore(false); }}>
                <button type="button" aria-label="Más opciones de la lista" title="Más opciones de la lista" aria-expanded={more} onClick={() => setMore(!more)}><Ellipsis/></button>
                {more && <div className="tm-menu">{actions.map(({ label, icon: Icon, run }) =>
                  <button type="button" key={label} onClick={() => { setMore(false); run(); }}><Icon/>{label}</button>
                )}</div>}
              </div>
            </div>
          </fieldset>
          {removed > 0 && <div className="tm-reintegrar">
            <span><Check/>{removed === 1 ? "1 ya salió" : `${removed.toLocaleString("es-MX")} ya salieron`}</span>
            <button type="button" className="tm-link" disabled={locked} onClick={restart}><RotateCcw/>Regresar a todos</button>
          </div>}
        </>
      ) : (
        <>
          {data.history.length > 0 && <label className="tm-filtro">Mostrar
            <select value={scope} onChange={e => { setPage(0); changeScope(e.target.value as HistoryScope); }}>
              {(Object.keys(scopes) as HistoryScope[]).map(k => <option key={k} value={k}>{scopes[k]} ({historyFor(data, k).length})</option>)}
            </select>
          </label>}
          <ul className="tm-filas tm-log" ref={list} aria-label="Sorteos guardados">
            {!history.length && <li className="tm-empty"><Trophy/><strong>Aquí verás quién ganó</strong><p>{data.history.length ? "Usa el filtro de arriba para ver tus otros sorteos." : "Cada giro guarda la fecha, el premio y un código para comprobar el resultado."}</p></li>}
            {history.slice(offset, offset + PAGE_SIZE).map(r => (
              <li key={r.id}>
                <button type="button" onClick={() => result(r)} disabled={locked}>
                  <span className="tm-punto"><span style={{ background: r.color }}/></span>
                  <span><strong>{r.series && `${r.place}.º · `}{r.winnerLabel}</strong><small>{r.absent && "Ausente · "}{r.prize || r.wheelName} · {fechaHora(r.timestamp)}</small></span>
                  <ChevronRight/>
                </button>
              </li>
            ))}
          </ul>
          <div className="tm-tools">
            <button type="button" onClick={() => download("tinmarin-resultados.csv", historyCSV(history))} disabled={!history.length}><Download/>Descargar CSV</button>
            <button type="button" onClick={() => open("clear-history")} disabled={!history.length || locked}><Trash2/>Borrar</button>
          </div>
        </>
      )}
      {pages > 1 && <div className="tm-pages">
        <button className="tm-icono" aria-label="Anterior" onClick={() => setPage(current - 1)} disabled={!current}><ChevronLeft/></button>
        <span>{(offset + 1).toLocaleString("es-MX")}–{Math.min(count, offset + PAGE_SIZE).toLocaleString("es-MX")} de {count.toLocaleString("es-MX")}</span>
        <button className="tm-icono" aria-label="Siguiente" onClick={() => setPage(current + 1)} disabled={current >= pages - 1}><ChevronRight/></button>
      </div>}
      <div className="tm-talon">
        <Switch label="Sin repetir" value={w.removeWinner} change={removeWinner => update({ removeWinner })} disabled={locked}/>
        <button type="button" disabled={locked} onClick={() => open("prizes")}><Gift/>Premios {w.prizes.length > 0 ? `(${w.prizes.length})` : <Plus/>}</button>
      </div>
    </section>
  );
}
