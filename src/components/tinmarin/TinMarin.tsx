import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Check, CloudCheck, FolderOpen, Gift, Maximize, Minimize, Moon, Palette, Pencil, RotateCw,
  Share2, Sun, Undo2, Volume2, VolumeX,
} from "lucide-react";
import {
  type Data, type Wheel, type Preset, type DrawRecord, type Participant, STORE, finishDraw, readData, replaceEntries,
  restart, starterData, withoutWinner, isExample, absentWinner, switchWheel, type HistoryScope,
} from "@/lib/tinmarin/estado";
import { bandColors, layout } from "@/lib/tinmarin/rueda";
import { listHash } from "@/lib/tinmarin/sorteo";
import { readLink, type Shared } from "@/lib/tinmarin/archivos";
import { paletteFor, themes } from "./feria";
import { buzz, play } from "./sonido";
import { Marca } from "./Ilustraciones";
import Panel, { type PanelAction } from "./Panel";
import Rueda, { type Outcome, type RuedaHandle } from "./Rueda";
import Resultado from "./Resultado";
import Acciones, { type Action } from "./Acciones";
import Comprobador from "./Comprobador";

type Props = { children?: ReactNode; preset?: Preset; heading?: string; completa?: boolean };
export default function TinMarin({ children, preset: selected, heading = "Ruleta de nombres", completa = true }: Props) {
  const [data, setData] = useState<Data>(() => starterData(selected));
  const live = useRef(data);
  const [ready, setReady] = useState(false);
  const [dark, setDark] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [tab, setTab] = useState<"names" | "results">("names");
  const [scope, setScope] = useState<HistoryScope>("round");
  const [action, setAction] = useState<Action | null>(null);
  const [incoming, setIncoming] = useState<Shared | null>(null);
  const [result, setResult] = useState<{ record: DrawRecord; fresh: boolean; outcome?: Outcome } | null>(null);
  const [notice, setNotice] = useState("");
  const [unsaved, setUnsaved] = useState("");
  const [revision, setRevision] = useState(0);
  const stored = useRef<string | null>(null);
  const [undo, setUndo] = useState<Wheel | null>(null);
  const timer = useRef(0);
  const wheelRef = useRef<RuedaHandle>(null);
  const app = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  const hash = useRef<Promise<string> | null>(null);
  const { wheel: w } = data;
  const palette = paletteFor(w);
  const slices = useMemo(() => bandColors(layout(w.entries, palette.length), palette.length), [w.entries, palette]);
  const active = useMemo(() => w.entries.filter(e => !e.removed), [w.entries]);
  const colors = useMemo(() => new Map(slices.map(s => [s.id, palette[s.color]])), [slices, palette]);
  const prize = w.prizes[w.awarded];
  const done = !!w.prizes.length && !prize;
  const empty = !w.entries.length;
  const canSpin = !!slices.length && !done;
  const closed = !result && !action;
  const tell = (message: string, previous?: Wheel) => {
    clearTimeout(timer.current);
    setNotice(message);
    setUndo(previous ?? null);
    timer.current = window.setTimeout(() => { setNotice(""); setUndo(null); }, previous ? 7000 : 4200);
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE);
      live.current = readData(raw, selected);
      stored.current = raw;
      setData(live.current);
    } catch { setUnsaved("No se pudo abrir el almacenamiento del navegador. Los cambios solo están en esta pestaña."); }
    setReady(true);
    setDark(document.documentElement.hasAttribute("data-noche"));
    const change = () => { if (!document.fullscreenElement) setPresenting(false); };
    const fragment = () => {
      if (location.hash === "#sorteos") setTab("results");
      if (location.hash.startsWith("#lista=")) {
        try {
          setIncoming(readLink(location.hash.slice(7), themes.length));
          setAction("incoming");
        } catch { tell("No pude leer el enlace. Pide que te compartan la ruleta completa."); }
        history.replaceState(history.state, "", location.pathname);
      }
    };
    const activate = (e: MouseEvent) => {
      if ((e.target as Element)?.closest?.('a[href="#sorteos"]')) setTab("results");
    };
    fragment();
    document.addEventListener("click", activate);
    window.addEventListener("hashchange", fragment);
    document.addEventListener("fullscreenchange", change);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener("click", activate);
      window.removeEventListener("hashchange", fragment);
      document.removeEventListener("fullscreenchange", change);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    delete root.dataset.titulo;
    delete root.dataset.premio;
    for (const key of ["--tm-titulo", "--tm-premio", "--tm-turno"]) root.style.removeProperty(key);
  }, [ready]);

  useEffect(() => {
    if (!ready || unsaved || presenting || spinning || !closed) return;
    const refresh = () => {
      if (document.activeElement?.matches("input, textarea, select") ||
        (document.getElementById("tm-add") as HTMLInputElement | null)?.value) return;
      try {
        const raw = localStorage.getItem(STORE);
        if (stored.current === raw) return;
        const previous = stored.current ? readData(stored.current) : null;
        const existed = previous && [previous.wheel, ...previous.saved].some(w => w.id === live.current.wheel.id);
        const next = readData(raw);
        const same = existed && [next.wheel, ...next.saved].find(w => w.id === live.current.wheel.id);
        live.current = same ? switchWheel(next, same) : readData(raw, selected);
        stored.current = raw;
        setData(live.current);
        setRevision(n => n + 1);
        tell("Ruletas actualizadas desde otra pestaña.");
      } catch { /* Al guardar se informará si la otra copia no se puede abrir. */ }
    };
    const changed = (e: StorageEvent) => { if (e.key === STORE || e.key === null) refresh(); };
    const restored = (e: PageTransitionEvent) => { if (e.persisted) refresh(); };
    window.addEventListener("storage", changed);
    window.addEventListener("pageshow", restored);
    refresh();
    return () => {
      window.removeEventListener("storage", changed);
      window.removeEventListener("pageshow", restored);
    };
  }, [ready, presenting, spinning, closed, unsaved]);

  function commit(next: Data) {
    if (next.wheel.id !== live.current.wheel.id || next.wheel.roundStart !== live.current.wheel.roundStart) {
      setScope("round");
      setTab("names");
    }
    live.current = next;
    setData(next);
    setUndo(null);
    setNotice("");
    try {
      // Un sorteo o una edición abiertos en otra pestaña nunca deben pisar una versión más reciente.
      if (localStorage.getItem(STORE) !== stored.current) {
        return setUnsaved("Otra pestaña guardó cambios. Descarga esta copia y sus resultados antes de recargar.");
      }
      const raw = JSON.stringify(next);
      localStorage.setItem(STORE, raw);
      stored.current = raw;
      setUnsaved("");
    } catch { setUnsaved("Sin guardar. Revisa el espacio disponible en el navegador."); }
  }
  function update(value: Partial<Wheel>, message?: string) {
    const d = live.current;
    commit({ ...d, wheel: { ...d.wheel, ...value } });
    if (message) tell(message, d.wheel);
  }
  function insert(people: Participant[], append: boolean) {
    try {
      const d = live.current;
      commit(replaceEntries(d, people, append));
      if (!append && d.wheel.entries.length) tell("Lista actualizada.", d.wheel);
      setTab("names");
      return true;
    } catch (error) {
      tell((error as Error).message);
      return false;
    }
  }
  const reset = () => update(restart(live.current.wheel, live.current.nextId), "Nueva ronda con todos los participantes.");
  const exit = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    setPresenting(false);
  };
  const present = () => {
    if (presenting) return exit();
    setUndo(null);
    setNotice("");
    setPresenting(true);
    // El modo de proyección también funciona en iPhone y dentro de un iframe sin permiso de pantalla completa.
    void app.current?.requestFullscreen?.().catch(() => {});
  };
  const toggleDark = () => {
    document.documentElement.toggleAttribute("data-noche", !dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#fffbf1" : "#1e1c25");
    setDark(!dark);
    try { localStorage.setItem("tm-night", dark ? "0" : "1"); } catch { /* El modo sigue activo en esta pestaña. */ }
  };
  useEffect(() => {
    if (!presenting || !app.current) return;
    // En navegadores sin Fullscreen API el foco se queda dentro de la proyección.
    const surrounding = Array.from(document.querySelectorAll<HTMLElement>("body > *, .tm-app ~ *"))
      .filter(el => !el.contains(app.current) && !el.inert);
    surrounding.forEach(el => { el.inert = true; });
    start.current?.focus({ preventScroll: true });
    return () => surrounding.forEach(el => { el.inert = false; });
  }, [presenting]);
  const focusList = () => {
    if (presenting) exit();
    setTab("names");
    requestAnimationFrame(() => document.getElementById("tm-add")?.focus());
  };
  const spinOrReset = () => {
    if (empty) return focusList();
    if (!canSpin) return reset();
    wheelRef.current?.spin();
  };
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.defaultPrevented || !closed || e.ctrlKey || e.altKey || e.metaKey) return;
      if (presenting && e.key === "Escape") return exit();
      if ((e.target as HTMLElement)?.closest("input, textarea, button, select, a, summary, [contenteditable], dialog")) return;
      if (e.code === "Space" && canSpin && (presenting || (start.current?.getBoundingClientRect().bottom ?? 0) > 0)) {
        // Deshabilitar el botón durante el giro devuelve el foco al documento.
        // Un segundo toque de Espacio no debe desplazar la rueda fuera de la vista.
        e.preventDefault();
        if (!spinning && !e.repeat) wheelRef.current?.spin();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [presenting, spinning, closed, canSpin]);

  function onStart(outcome: Outcome) {
    setSpinning(true);
    setNotice("");
    setUndo(null);
    hash.current = listHash(outcome.slices).catch(() => "");
  }
  async function onResult(outcome: Outcome) {
    const fingerprint = await hash.current;
    const d = live.current;
    const next = finishDraw(d, outcome.slices, outcome.index, outcome.seed, fingerprint || "", palette[outcome.slices[outcome.index].color]);
    commit(next);
    if (d.sound) { play("gano"); buzz([0, 30, 60, 40]); }
    setResult({ record: next.history[0], fresh: true, outcome });
    setSpinning(false);
  }
  const anotherWinner = result?.fresh && result.record.prize && active.some(e => e.id !== result.record.winnerId)
    ? absentWinner(data, result.record) : data;
  const closeResult = () => {
    setResult(null);
    if (result?.fresh) requestAnimationFrame(() => start.current?.focus({ preventScroll: true }));
  };
  const name = w.name;
  const title = (
    <div className="tm-encabezado" data-long={name.length > 20 || undefined}>
      <h1>{name === heading ? <span>{heading}</span> : <><span className="tm-sr">{heading}. </span>{name}</>}</h1>
      <button className="tm-icono" type="button" title="Cambiar título" aria-label="Cambiar título de la ruleta" onClick={() => setAction("title")} disabled={spinning}><Pencil/></button>
    </div>
  );
  return (
    <>
      <div ref={app} className={`tm-app${presenting ? " tm-presentando" : ""}${spinning ? " tm-girando" : ""}`}>
        <header className="tm-barra">
          <div className="marco">
            <Marca/>
            <nav aria-label="Principal">
              <button type="button" onClick={() => setAction("saved")} disabled={spinning} aria-label="Mis ruletas" title="Mis ruletas"><FolderOpen/><span>Mis ruletas</span></button>
              <button type="button" onClick={() => setAction("settings")} disabled={spinning} aria-label="Personalizar" title="Personalizar"><Palette/><span>Personalizar</span></button>
              <button type="button" className="tm-share" onClick={() => setAction("share")} disabled={spinning} aria-label="Compartir" title="Compartir"><Share2/><span>Compartir</span></button>
              <button type="button" className="tm-night" onClick={toggleDark} aria-label={dark ? "Tema claro" : "Tema oscuro"} title={dark ? "Tema claro" : "Tema oscuro"}>{dark ? <Sun/> : <Moon/>}</button>
            </nav>
          </div>
        </header>

        <main className="tm-mesa marco" id="ruleta" tabIndex={-1} data-inicio={!ready || undefined}>
          {title}
          <div className="tm-juego">
            {presenting && <p className="tm-proyector">{name}</p>}
            {(prize || !ready) && <div className="tm-premio" hidden={!prize}><Gift/><strong>{prize}</strong><span>{prize && `${w.awarded + 1} / ${w.prizes.length}`}</span></div>}
            <Rueda ref={wheelRef} slices={result?.outcome?.slices ?? slices} palette={palette}
              seconds={data.seconds} sound={data.sound} logo={w.logo}
              enabled={ready && canSpin && closed && !spinning} onStart={onStart} onResult={onResult}/>
            <div className="tm-controles">
              <button type="button" className="tm-circulo" aria-label="Sonido" title={data.sound ? "Silenciar" : "Activar sonido"} aria-pressed={data.sound}
                onClick={() => commit({ ...live.current, sound: !live.current.sound })}>{data.sound ? <Volume2/> : <VolumeX/>}</button>
              <button type="button" className="tm-girar" ref={start} onClick={spinOrReset} disabled={!ready || spinning}
                aria-keyshortcuts="Space">
                <RotateCw/>
                {empty ? "Agregar nombres" : done || !slices.length ? "Nueva ronda" : (
                  <span className="tm-etiqueta" data-ancho="Girar ruleta"><span>{spinning ? "Girando…" : "Girar ruleta"}</span></span>
                )}
              </button>
              <button type="button" className="tm-circulo" onClick={present} aria-label={presenting ? "Salir de pantalla completa" : "Pantalla completa"} title={presenting ? "Salir de pantalla completa" : "Pantalla completa"}>
                {presenting ? <Minimize/> : <Maximize/>}
              </button>
            </div>
            <div className="tm-pista">
              {done ? "Ya se entregaron todos los premios" : !slices.length && !empty ? "Ya salieron todos" : canSpin && <>o presiona <kbd>Espacio</kbd></>}
            </div>
          </div>
          <div className="tm-lado">
            <Panel key={revision} data={data} scope={scope} changeScope={setScope} locked={spinning || !ready} colors={colors} update={update} insert={insert}
              open={(key: PanelAction) => setAction(key)} tab={tab} select={setTab} result={record => setResult({ record, fresh: false })}
              say={tell} restart={reset} preset={w.preset}/>
            <p className={`tm-guardado${unsaved ? " tm-error" : ""}`} role="status">{unsaved || <><CloudCheck/>Guardado en este navegador</>}</p>
          </div>
        </main>
        {action && <Acciones key={action} action={action} data={data} scope={scope} incoming={incoming}
          close={() => setAction(null)} update={update} save={commit} insert={insert} say={tell}
          focusList={focusList} />}
        {result && <Resultado record={result.record} history={data.history} fresh={result.fresh} outcome={result.outcome} wheel={w.id === result.record.wheelId ? w : data.saved.find(x => x.id === result.record.wheelId)} confettiOn={data.confetti} palette={palette}
          onClose={closeResult}
          onAgain={canSpin ? () => { setResult(null); requestAnimationFrame(() => wheelRef.current?.spin()); } : undefined}
          onRemove={result.fresh && !w.removeWinner ? () => {
            commit({ ...data, wheel: withoutWinner(w, result.record.winnerLabel, result.record.id),
              history: data.history.map(r => r.id === result.record.id ? { ...r, withdrawn: true } : r) });
            tell("El ganador salió de la ruleta.", w);
            closeResult();
          } : undefined}
          onAbsent={anotherWinner !== data ? () => {
            commit(anotherWinner);
            closeResult();
            tell("Ausencia registrada. El premio vuelve a estar en juego.");
          } : undefined}
          onDelete={() => { commit({ ...data, history: data.history.filter(r => r.id !== result.record.id) }); closeResult(); }}
          onOwnNames={isExample(w) && result.fresh ? () => { setResult(null); if (presenting) exit(); setAction("paste"); } : undefined}
        />}
        {notice && <div className="tm-toast" role="status">{!undo && <Check/>}<span>{notice}</span>
          {undo && <button type="button" onClick={() => update(undo)}><Undo2/>Deshacer</button>}
        </div>}
      </div>
      <noscript><p className="marco">Activa JavaScript para editar los nombres y girar la ruleta en tu navegador.</p></noscript>
      {children}
      {completa && <Comprobador entries={active} wheelName={name}/>}
    </>
  );
}
