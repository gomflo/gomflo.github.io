import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, Gift, Mail, MailOpen, Trash2 } from "lucide-react";
import { key } from "@/lib/tinmarin/lista";
import { exchange, newSeed, seedCode } from "@/lib/tinmarin/sorteo";
import { plural, type Wheel } from "@/lib/tinmarin/estado";

type Deal = { names: string[]; seed: string; views: number[] };
type Panel = "list" | "check" | "open" | "delete" | "reveal" | "all";

// Fuera de las ruletas, las actas y los enlaces compartidos. Si el navegador bloquea
// el almacenamiento de sesión, se conserva en memoria hasta recargar la página.
const memory = new Map<string, Deal>();
const storageKey = (wheel: Wheel) => "tinmarin-papelitos-" + wheel.id;
function read(wheel: Wheel): Deal | null {
  const id = storageKey(wheel);
  if (memory.has(id)) return memory.get(id)!;
  try {
    const data = JSON.parse(sessionStorage.getItem(id) || "null");
    if (data && Array.isArray(data.names) && data.names.length >= 2 && data.names.length <= 10000 &&
      data.names.every((name: unknown) => typeof name === "string") && Array.isArray(data.views) &&
      data.names.length === data.views.length && /^[0-9A-F]{16}$/.test(data.seed)) return data;
  } catch { /* Se usa la memoria de la pestaña. */ }
  return null;
}
export function clearDeal(wheel: Wheel) {
  memory.delete(storageKey(wheel));
  try { sessionStorage.removeItem(storageKey(wheel)); } catch { /* No hay almacenamiento de sesión. */ }
}

export default function Intercambio({ wheel }: { wheel: Wheel }) {
  const [deal, setDeal] = useState(() => read(wheel));
  const [index, setIndex] = useState(0);
  const [panel, setPanel] = useState<Panel>("list");
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [temporary, setTemporary] = useState(false);
  const focus = useRef<HTMLHeadingElement>(null);
  const order = useMemo(() => deal ? exchange(BigInt("0x" + deal.seed), deal.names.length) : [], [deal?.seed]);
  const names = deal?.names ?? wheel.entries.filter(e => !e.removed).map(e => e.label);

  function save(next: Deal) {
    setDeal(next);
    memory.set(storageKey(wheel), next);
    try { sessionStorage.setItem(storageKey(wheel), JSON.stringify(next)); }
    catch { setTemporary(true); }
  }
  function start() {
    if (names.length < 2) return setError("Agrega al menos dos nombres a la ruleta.");
    if (new Set(names.map(key)).size !== names.length) return setError("Hay nombres repetidos. Agrega apellidos o folios para distinguirlos antes de repartir.");
    save({ names, views: names.map(() => 0), seed: seedCode(newSeed()).replaceAll("-", "") });
  }
  function hide() {
    setPanel("list");
    setFilter("");
  }

  useEffect(() => { focus.current?.focus(); }, [panel, !!deal]);
  useEffect(() => {
    const away = () => { if (document.hidden) hide(); };
    document.addEventListener("visibilitychange", away);
    return () => document.removeEventListener("visibilitychange", away);
  }, []);

  if (!deal) return <>
    <p>Una persona por papelito. Nadie se saca a sí mismo y todos reciben un regalo. {names.length === 1 ? "Entra" : "Entran"} {plural(names.length, "nombre activo", "nombres activos")}, sin tomar en cuenta los boletos.</p>
    <p className="tm-preview">{names.slice(0, 12).join(", ")}{names.length > 12 && "…"}</p>
    <p className="tm-ayuda">Pasen el teléfono en privado. Cada apertura queda marcada, pero cualquiera con acceso a esta pestaña puede ver los papelitos. Borra el reparto al terminar.</p>
    <button className="tm-boton" onClick={start}><Mail/>Repartir los papelitos</button>
    {error && <p className="tm-error" role="alert">{error}</p>}
  </>;

  if (panel === "delete" || panel === "reveal") {
    const remove = panel === "delete";
    return <>
      <h3 ref={focus} tabIndex={-1}>{remove ? "¿Borrar el reparto?" : "¿Mostrar todos los nombres?"}</h3>
      <p>{remove ? "Se perderán los papelitos de esta pestaña. Tu ruleta y los nombres se conservan." : "Todos podrán ver quién le regala a quién. Hazlo al terminar el intercambio."}</p>
      <div className="tm-acciones">
        <button className="tm-boton tm-suave" onClick={hide}>Cancelar</button>
        <button className="tm-boton" onClick={() => {
          if (!remove) return setPanel("all");
          clearDeal(wheel);
          setDeal(null);
          hide();
        }}>{remove ? "Sí, borrar" : "Revelar reparto"}</button>
      </div>
    </>;
  }
  if (panel === "all") return <>
    <h3 ref={focus} tabIndex={-1}>Reparto completo</h3>
    <ul className="tm-grupos">{names.map((name, i) => <li key={i}>{name} → {names[order[i]]}</li>)}</ul>
    <p className="tm-ayuda">Código del reparto <code>{seedCode(BigInt("0x" + deal.seed))}</code></p>
    <button className="tm-boton" onClick={hide}>Ocultar reparto</button>
  </>;
  if (panel === "check") return <>
    <h3 className="tm-privado" ref={focus} tabIndex={-1}>¿Eres {names[index]}?</h3>
    <p>Procura que nadie más vea tu pantalla. Al abrir este papelito se registrará la visita.</p>
    <button className="tm-boton" onClick={() => {
      save({ ...deal, views: deal.views.map((n, i) => i === index ? n + 1 : n) });
      setPanel("open");
    }}><MailOpen/>Ver mi papelito</button>
    <button className="tm-link" onClick={hide}>Volver sin abrir</button>
  </>;
  if (panel === "open") return <>
    <div className="tm-papelito">
      <Gift/>
      <p>{names[index]}, te toca regalarle a</p>
      <h3 ref={focus} tabIndex={-1}>{names[order[index]]}</h3>
    </div>
    <button className="tm-boton" onClick={hide}>Ocultar y pasar el teléfono</button>
  </>;

  const opened = deal.views.filter(Boolean).length;
  const matching = names.map((name, i) => ({ name, i })).filter(x => !filter || key(x.name).includes(key(filter)));
  return <>
    <h3 ref={focus} tabIndex={-1}>Elige tu nombre · {opened} de {names.length} abiertos</h3>
    {names.length > 10 && <input aria-label="Buscar tu nombre" className="tm-entrada" placeholder="Buscar tu nombre…" autoComplete="off" value={filter} onChange={e => setFilter(e.target.value)}/>}
    <ul className="tm-sobres">{matching.slice(0, 100).map(({ name, i }) =>
      <li key={i}>
        <button onClick={() => { setIndex(i); setPanel("check"); }}>
          {deal.views[i] ? <MailOpen/> : <Mail/>}{name}
          <small>{deal.views[i] ? plural(deal.views[i], "visita", "visitas") : "Sin abrir"}</small>
        </button>
      </li>
    )}</ul>
    {matching.length > 100 && <p className="tm-ayuda">Se ven los primeros 100. Escribe tu nombre para encontrarlo.</p>}
    {!matching.length && <p role="status">No hay coincidencias.</p>}
    <p className="tm-ayuda">{temporary ? "Se perderá al recargar esta página." : "Conserva esta pestaña para volver a los papelitos."} El reparto conserva la lista que había al comenzar. Se guarda separado de los resultados públicos.</p>
    <div className="tm-acciones">
      <button className="tm-link" onClick={() => setPanel("reveal")}><Eye/>Ver reparto</button>
      <button className="tm-link tm-error" onClick={() => setPanel("delete")}><Trash2/>Borrar reparto</button>
    </div>
  </>;
}
