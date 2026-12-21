import { useState, type FormEvent } from "react";
import {
  Check, ClipboardPaste, Copy, Download, FileUp, FolderOpen, Minus, Plus, Trash2,
} from "lucide-react";
import {
  createWheel, examples, isExample, MAX_PRIZES, numberRange, plural, switchWheel, teams, total,
  historyFor, scopes, type HistoryScope, type Data, type Participant, type Preset, type Wheel,
} from "@/lib/tinmarin/estado";
import { MAX_LABEL, MAX_NAMES } from "@/lib/tinmarin/lista";
import { csvText, download, fromText, importFile, unpack, type Shared } from "@/lib/tinmarin/archivos";
import { themes } from "./feria";
import { Dialogo, Switch } from "./Dialogo";
import type { PanelAction } from "./Panel";
import Compartir from "./Compartir";
import Varios from "./Varios";
import Intercambio, { clearDeal } from "./Intercambio";
import SinConexion from "./SinConexion";

export type Action = PanelAction | "saved" | "settings" | "title" | "share" | "incoming";
const titles: Record<Action, string> = {
  saved: "Mis ruletas", settings: "Personalizar", title: "Título de la ruleta", share: "Compartir ruleta",
  paste: "Pegar lista", numbers: "Ruleta de números", prizes: "Premios en orden", teams: "Formar equipos",
  batch: "Varios ganadores", exchange: "Amigo secreto", clear: "¿Vaciar la lista?", "clear-history": "¿Borrar los resultados?", incoming: "Te compartieron una ruleta",
};

type Props = {
  action: Action;
  data: Data;
  scope: HistoryScope;
  incoming: Shared | null;
  close: () => void;
  save: (data: Data) => void;
  update: (value: Partial<Wheel>, undo?: string) => void;
  insert: (people: Participant[], append: boolean) => boolean;
  say: (message: string) => void;
  focusList: () => void;
};

async function readLogo(file: File) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 5e6) throw new Error("Usa una imagen PNG, JPG o WebP de hasta 5 MB.");
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 320;
    const ctx = canvas.getContext("2d")!;
    const scale = 288 / Math.max(image.naturalWidth, image.naturalHeight);
    const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
    ctx.drawImage(image, (320 - w) / 2, (320 - h) / 2, w, h);
    return canvas.toDataURL("image/webp", 0.88);
  } catch {
    throw new Error("No pude abrir la imagen. Prueba con otro archivo PNG, JPG o WebP.");
  } finally { URL.revokeObjectURL(url); }
}

export default function Acciones({ action, data, scope, incoming, close, update, insert, save, say, focusList }: Props) {
  const { wheel: w } = data;
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [append, setAppend] = useState(w.entries.length > 0 && !isExample(w));
  const [text, setText] = useState(action === "title" ? w.name : action === "prizes" ? w.prizes.slice(w.awarded).join("\n") : "");
  const [fileData, setFileData] = useState<Participant[] | null>(null);
  const [from, setFrom] = useState("1");
  const [to, setTo] = useState("100");
  const [step, setStep] = useState("1");
  const [remove, setRemove] = useState(w.removeWinner || !w.prizes.length);
  const [teamCount, setTeamCount] = useState("2");
  const [groups, setGroups] = useState<string[][]>();
  const [deleting, setDeleting] = useState<number | null>(null);
  const [theme, setTheme] = useState(w.theme);
  const [customColors, setColors] = useState(w.customColors);
  const [logo, setLogo] = useState(w.logo);
  const [seconds, setSeconds] = useState(data.seconds);
  const [confetti, setConfetti] = useState(data.confetti);

  const apply = (next: Data) => { save(next); close(); };
  const load = (shared: Shared) => {
    const next = createWheel(data);
    const { entries, ...details } = shared;
    next.wheel = { ...next.wheel, ...details, entries: entries.map((p, i) => ({ ...p, id: next.nextId + i })) };
    apply({ ...next, nextId: next.nextId + entries.length });
    say("Abriste una copia en este navegador.");
  };
  const read = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setPending(true);
    setError("");
    try {
      if (action === "saved") {
        if (file.size > 5e6) throw new Error("El archivo supera 5 MB.");
        const raw = await file.text();
        if (input.isConnected) load(unpack(raw, themes.length));
      } else if (action === "settings") {
        setLogo(await readLogo(file));
      } else {
        const items = await importFile(file);
        if (!items.length) throw new Error("El archivo no tiene participantes.");
        setFileData(items);
        const weighted = items.some(e => e.weight > 1);
        setText(items.map(e => e.label + (weighted ? "\t" + e.weight : "")).join("\n"));
      }
    } catch (e) {
      setError(e instanceof SyntaxError ? "El archivo no es una ruleta de Tin Marín." : (e as Error).message);
    } finally { setPending(false); }
  };
  const fileButton = (label: string, accept: string) => (
    <label className="tm-file tm-boton tm-suave"><FileUp/>{label}
      <input type="file" accept={accept} disabled={pending} onChange={e => void read(e.currentTarget)}/>
    </label>
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      if (action === "title") {
        if (!text.trim()) throw new Error("Escribe un título para la ruleta.");
        update({ name: text.trim() });
      }
      if (action === "prizes") {
        const prizes = text.split(/\r?\n/).map(p => p.trim()).filter(Boolean);
        if (prizes.length + w.awarded > MAX_PRIZES || prizes.some(p => p.length > MAX_LABEL)) {
          throw new Error("Puedes poner hasta 100 premios de 80 caracteres cada uno.");
        }
        update({ prizes: prizes.length ? [...w.prizes.slice(0, w.awarded), ...prizes] : [], awarded: prizes.length ? w.awarded : 0,
          removeWinner: prizes.length ? remove : w.removeWinner }, "Premios actualizados.");
      }
      if (action === "numbers" || action === "paste") {
        const items = action === "numbers" ? numberRange(from, to, step) : fileData ?? fromText(text);
        if (!items.length) throw new Error("Escribe o pega al menos un nombre.");
        const add = action === "paste" && append;
        if (items.length + (add ? w.entries.length : 0) > MAX_NAMES) throw new Error("Caben hasta 10,000 participantes. Acorta la lista o reemplaza la anterior.");
        if (!insert(items, add)) return;
      }
      if (action === "teams") return setGroups(teams(w.entries, Number(teamCount)));
      close();
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <Dialogo title={titles[action]} close={close}>
      {action === "batch" && <Varios data={data} save={save} close={close}/>}
      {action === "exchange" && <Intercambio wheel={w}/>}
      {action === "share" && <Compartir wheel={w}/>}
      {action === "incoming" && incoming && (
        <>
          <p><strong>{incoming.name}</strong> incluye {plural(incoming.entries.length, "participante", "participantes")} y {plural(total(incoming.entries), "boleto", "boletos")}. Tu ruleta se conservará en «Mis ruletas».</p>
          <p className="tm-preview">{incoming.entries.slice(0, 8).map(e => e.label).join(", ")}{incoming.entries.length > 8 && "…"}</p>
          <button className="tm-boton" onClick={() => load(incoming)}>Abrir una copia</button>
        </>
      )}
      {action === "saved" && <>
        <div className="tm-acciones">
          <button className="tm-boton" onClick={() => { apply(createWheel(data)); focusList(); }}><Plus/>Nueva ruleta</button>
          {fileButton("Abrir archivo", ".json")}
        </div>
        <p className="tm-ayuda">Se guardan en este navegador. Para llevarlas a otro dispositivo, usa «Compartir».</p>
        <ul className="tm-coleccion">
          {[w, ...data.saved].map(x => <li key={x.id}>
            <button className="tm-abrir" onClick={() => apply(switchWheel(data, x))}>{x.id === w.id ? <Check/> : <FolderOpen/>}
              <span><strong>{x.name}</strong><small>{plural(x.entries.length, "participante", "participantes")}</small></span>
            </button>
            <button className="tm-icono" title="Duplicar ruleta" aria-label={`Duplicar ${x.name}`} onClick={() => apply(createWheel(data, undefined, x))}><Copy/></button>
            <button className="tm-icono" title="Borrar ruleta" aria-label={`Borrar ${x.name}`} onClick={() => setDeleting(x.id)}><Trash2/></button>
            {deleting === x.id && <div className="tm-confirm">
              <p>¿Borrar esta ruleta y sus papelitos de esta pestaña? Sus resultados seguirán en el historial.</p>
              <button className="tm-link" onClick={() => setDeleting(null)}>Cancelar</button>
              <button className="tm-link tm-error" onClick={() => {
                clearDeal(x);
                const others = [w, ...data.saved].filter(y => y.id !== x.id);
                if (others.length) save({ ...data, wheel: others[0], saved: others.slice(1) });
                else save({ ...createWheel(data), saved: [] });
                setDeleting(null);
              }}>Borrar</button>
            </div>}
          </li>)}
        </ul>
        {import.meta.env.PROD && <SinConexion/>}
        <h3>Empezar con una plantilla</h3>
        <div className="tm-plantillas">
          {(Object.keys(examples) as Preset[]).map(key => <button key={key} type="button" onClick={() => apply(createWheel(data, key))}>{examples[key].title}</button>)}
        </div>
      </>}
      {action === "settings" && <>
        <h3>Colores de la ruleta</h3>
        <div className="tm-temas">
          {themes.map((t, i) => (
            <button type="button" key={t.name} aria-pressed={!customColors && theme === i} onClick={() => { setTheme(i); setColors(undefined); }}>
              <span>{t.colors.map(color => <i key={color} style={{ background: color }}/>)}</span>
              {t.name}{!customColors && theme === i && <Check/>}
            </button>
          ))}
        </div>
        <button className="tm-link" aria-expanded={!!customColors} onClick={() => setColors(customColors ? undefined : themes[theme].colors.slice(0, 4))}>
          {customColors ? "Volver a los colores del tema" : "Usar mis propios colores"}
        </button>
        {customColors && <div className="tm-personal">
          <p className="tm-ayuda">Elige de dos a ocho colores. El texto se ajusta para que puedas leerlo sobre cada tono.</p>
          <div className="tm-muestrario">
            {customColors.map((color, i) => <input key={i} type="color" value={color} aria-label={`Color ${i + 1}`}
              onChange={e => setColors(customColors.map((v,j) => j === i ? e.target.value : v))}/>)}
            <button className="tm-icono" aria-label="Quitar último color" disabled={customColors.length === 2} onClick={() => setColors(customColors.slice(0,-1))}><Minus/></button>
            <button className="tm-icono" aria-label="Agregar color" disabled={customColors.length === 8} onClick={() => setColors([...customColors,themes[0].colors[customColors.length]])}><Plus/></button>
          </div>
        </div>}
        <h3>Centro de la ruleta</h3>
        <div className="tm-acciones">{logo && <img className="tm-muestra" src={logo} alt="Logo de la ruleta"/>}
          {fileButton(logo ? "Cambiar" : "Subir logo", "image/png,image/jpeg,image/webp")}
          {!!logo && <button className="tm-link" onClick={() => setLogo(undefined)}>Quitar</button>}
        </div>
        <label className="tm-tiempo"><span>Duración del giro</span><strong>{seconds} s</strong>
          <input type="range" min="2" max="15" value={seconds} onChange={e => setSeconds(Number(e.target.value))}/>
        </label>
        <Switch value={confetti} label="Confeti al ganar" change={setConfetti}/>
        <button className="tm-boton" disabled={pending} onClick={() => apply({ ...data, seconds, confetti, wheel: { ...w, logo, theme, customColors } })}>Aplicar cambios</button>
      </>}
      {action === "clear" && <>
        <p>Se quitarán los {w.entries.length} nombres y sus boletos. Los premios y los resultados se conservan.</p>
        <div className="tm-acciones">
          <button className="tm-boton tm-suave" onClick={close}>Cancelar</button>
          <button className="tm-boton" onClick={() => { update({ entries: [], awarded: 0, roundStart: data.nextId }, "Lista vacía."); close(); focusList(); }}>Vaciar lista</button>
        </div>
      </>}
      {action === "clear-history" && <>
        <p>Se eliminarán los resultados de «{scopes[scope]}» ({historyFor(data, scope).length}). Las listas se conservan. No se puede deshacer.</p>
        <div className="tm-acciones"><button className="tm-boton tm-suave" onClick={close}>Cancelar</button>
          <button className="tm-boton" onClick={() => {
            const ids = new Set(historyFor(data, scope).map(r => r.id));
            apply({ ...data, history: data.history.filter(r => !ids.has(r.id)) });
          }}>Borrar resultados</button>
        </div>
      </>}
      {action === "title" && <form onSubmit={submit}>
        <label className="tm-campo">Nombre que verá el público<input className="tm-entrada" data-inicial="" maxLength={60} value={text} onFocus={e => e.target.select()} onChange={e => setText(e.target.value)}/></label>
        <button className="tm-boton">Guardar título</button>
      </form>}
      {action === "paste" && <form onSubmit={submit}>
        <p>Un nombre por línea o varios separados por comas. Desde Excel puedes pegar dos columnas, nombre y boletos.</p>
        <textarea className="tm-entrada" data-inicial="" disabled={pending} aria-label="Lista de participantes" placeholder={"1. Andrea\n2. Carlos\n3. María"} rows={7}
          value={text} onChange={e => { setText(e.target.value); setFileData(null); setError(""); }}/>
        {fileData && <p className="tm-ayuda">{plural(fileData.length, "participante", "participantes")} · {plural(total(fileData), "boleto", "boletos")}</p>}
        <div className="tm-acciones">
          <button className="tm-boton tm-suave" disabled={pending} type="button" onClick={async () => {
            try { setText(await navigator.clipboard.readText()); setFileData(null); setError(""); }
            catch { setError("Pega la lista directamente en el cuadro de texto."); }
          }}><ClipboardPaste/>Pegar</button>
          {fileButton("Excel, CSV o TXT", ".xlsx,.csv,.txt")}
        </div>
        <p className="tm-ayuda">Se lee la primera hoja en este dispositivo. Hasta 10,000 filas. Usa los encabezados «Nombre» y «Boletos» si tienes más columnas. <a href="/tinmarin/plantilla-rifa.xlsx" download>Descargar plantilla de Excel</a>.</p>
        {!!w.entries.length && <Switch value={append} label="Conservar la lista actual" change={setAppend}/>}
        <button className="tm-boton" disabled={pending}>{pending ? "Leyendo…" : append ? "Agregar a la lista" : "Usar esta lista"}</button>
      </form>}
      {action === "numbers" && <form onSubmit={submit}>
        <p>Si tus boletos llevan ceros a la izquierda, empieza en 001. Con un salto de 2, por ejemplo, entrarán 001, 003, 005…</p>
        <div className="tm-rango">
          <label className="tm-campo">Del<input inputMode="numeric" className="tm-entrada" value={from} onChange={e => setFrom(e.target.value.trim())}/></label>
          <label className="tm-campo">Al<input inputMode="numeric" className="tm-entrada" value={to} onChange={e => setTo(e.target.value.trim())}/></label>
          <label className="tm-campo">Salto<input inputMode="numeric" className="tm-entrada" value={step} onChange={e => setStep(e.target.value.trim())}/></label>
        </div>
        <p className="tm-ayuda">Reemplazará la lista actual. Hasta 10,000 números.</p>
        <button className="tm-boton">Poner los números</button>
      </form>}
      {action === "prizes" && <form onSubmit={submit}>
        <p>Escribe un premio por línea. Antes de cada giro, la ruleta anunciará qué se sortea.</p>
        {w.awarded > 0 && <p className="tm-ayuda">Ya entregaste {w.awarded}. Puedes cambiar los que faltan.</p>}
        <textarea className="tm-entrada" data-inicial="" aria-label="Premios pendientes" placeholder={"Audífonos\nCafetera\nTarjeta de regalo"} rows={5} value={text} onChange={e => setText(e.target.value)}/>
        <Switch value={remove} label="Un premio por persona" change={setRemove}/>
        <button className="tm-boton">Guardar premios</button>
        {!!w.prizes.length && <button type="button" className="tm-link" onClick={() => { update({ prizes: [], awarded: 0 }, "Premios eliminados."); close(); }}>Quitar premios</button>}
      </form>}
      {action === "teams" && <form onSubmit={submit}>
        <p>Reparte a los participantes activos en grupos del mismo tamaño o con una persona de diferencia. Aquí cada fila cuenta una vez, sin importar los boletos.</p>
        <label className="tm-campo">Número de equipos<input className="tm-entrada" value={teamCount} inputMode="numeric" onChange={e => { setTeamCount(e.target.value); setGroups(undefined); }}/></label>
        <button className="tm-boton">{groups ? "Volver a mezclar" : "Crear equipos"}</button>
        {groups && <>
          <ol className="tm-grupos">{groups.map((group, i) => <li key={i}><strong>Equipo {i + 1}</strong>{group.join(", ")}</li>)}</ol>
          <button className="tm-link" type="button" onClick={() => download("tinmarin-equipos.csv", csvText([["Equipo","Nombre"], ...groups.flatMap((list, i) => list.map(name => [i + 1, name]))]))}><Download/>Descargar equipos</button>
        </>}
      </form>}
      {(error || ["paste", "title", "numbers", "prizes", "teams"].includes(action)) &&
        <p className="tm-error" role={error ? "alert" : undefined}>{error}</p>}
    </Dialogo>
  );
}
