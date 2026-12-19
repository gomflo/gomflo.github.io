// Estado compartido por la ruleta principal y las guías. Los identificadores son locales.
// Una lista recibida por enlace nunca reemplaza la que abrió la persona.
import { key, MAX_NAMES, MAX_WEIGHT } from "./lista";
import { bandColors, layout, type Entry, type Slice } from "./rueda";
import { listHash, newSeed, pick, seedCode } from "./sorteo";

export const STORE = "tinmarin";
export const MAX_HISTORY = 500;
export const MAX_PRIZES = 100;
export const DEFAULT_NAME = "Ruleta de nombres";
export type Preset = "nombres" | "numeros" | "oficina" | "turnos" | "siono" | "comida" | "letras" | "equipos" | "clase" | "redes" | "posada" | "intercambio";
export const examples: Record<Preset, { title: string; labels: string[]; prizes?: string[]; remove?: boolean }> = {
  nombres: { title: DEFAULT_NAME, labels: ["Sofía", "Diego", "Valeria", "Mateo", "Camila", "Leo", "Isabella", "Andrés"] },
  numeros: { title: "Ruleta de números", labels: Array.from({ length: 100 }, (_, i) => String(i + 1)), remove: true },
  oficina: {
    title: "Rifas de empresa", labels: ["Mariana", "Julio", "Mónica", "Pablo", "Renata", "Luis", "Clara", "Adrián"],
    prizes: ["Tarjeta de regalo", "Audífonos", "Cafetera"], remove: true,
  },
  turnos: { title: "Sortear sin repetir", labels: ["Ana", "Fernando", "Irene", "Dani", "Omar", "Luna", "Caro", "Beto"], remove: true },
  clase: { title: "Elegir alumno al azar", labels: ["Emilio", "Renata", "Julia", "Nora", "Samuel", "Luis", "Mar", "Paco"], remove: true },
  redes: { title: "Sorteo por WhatsApp o Instagram", labels: ["@abril", "@luis", "@ana", "@santi", "@nora", "@vale", "@joel", "@mary"], remove: true },
  posada: { title: "Rifa de la posada", labels: ["Tamara", "Leo", "Adrián", "Cata", "Gabriel", "Angie", "Lucía", "Nacho"], remove: true },
  intercambio: { title: "Amigo secreto", labels: ["Bea", "Gabi", "Elsa", "Daniel", "Sonia", "Arturo", "Fabi", "Hugo"], remove: true },
  siono: { title: "Ruleta de sí o no", labels: ["Sí", "No"] },
  comida: { title: "¿Qué comemos?", labels: ["Tacos", "Sushi", "Pizza", "Ensalada", "Hamburguesas", "Pasta", "Tortas", "Pozole"] },
  letras: { title: "Letras para Basta", labels: [..."ABCDEFGHIJKLMNÑOPQRSTUVWXYZ"], remove: true },
  equipos: { title: "Equipos al azar", labels: ["Eva", "Nico", "Lore", "Emi", "Max", "Dalia", "Tania", "Joel"], remove: true },
};

export type Participant = Pick<Entry, "label" | "weight">;
export type Person = Entry & { removedAt?: number };
export type Wheel = {
  id: number;
  name: string;
  entries: Person[];
  removeWinner: boolean;
  theme: number;
  customColors?: string[];
  prizes: string[];
  awarded: number;
  logo?: string;
  preset?: Preset;
  /** El primer id posible de un acta tras reemplazar la lista o reiniciar. */
  roundStart?: number;
};

export type DrawRecord = {
  id: number;
  timestamp: number;
  seed: string;
  hash: string;
  participants: number;
  tickets: number;
  winnerId: number;
  winnerLabel: string;
  color: string;
  place: number;
  series: boolean;
  wheelName: string;
  wheelId: number;
  prize?: string;
  absent?: boolean;
  roundStart?: number;
  withdrawn?: boolean;
};

export type Data = {
  wheel: Wheel;
  saved: Wheel[];
  history: DrawRecord[];
  nextId: number;
  sound: boolean;
  confetti: boolean;
  seconds: number;
  draws: number;
};

export const participants = (labels: string[]): Participant[] => labels.map(label => ({ label, weight: 1 }));
export const total = (members: Participant[]) => members.reduce((n, e) => n + e.weight, 0);
export const plural = (n: number, one: string, many: string) => `${n.toLocaleString("es-MX")} ${n === 1 ? one : many}`;

function template(preset: Preset, id: number): Wheel {
  const { title, labels, prizes, remove } = examples[preset];
  return {
    id, name: title, preset, theme: 0, prizes: prizes ?? [], awarded: 0, removeWinner: !!remove,
    entries: labels.map((label, i) => ({ id: id + i + 1, label, weight: 1 })),
  };
}

export const starterData = (preset: Preset = "nombres"): Data => {
  const wheel = template(preset, 1);
  return { wheel, saved: [], history: [], nextId: wheel.entries.length + 2, sound: true, confetti: true, seconds: 5, draws: 0 };
};

export function isExample(w: Wheel) {
  const preset = w.preset;
  if (!preset || !examples[preset] || ["numeros", "siono", "comida", "letras"].includes(preset)) return false;
  const labels = examples[preset].labels;
  if (w.entries.length !== labels.length) return false;
  const remaining = new Set(labels);
  return w.entries.every(e => e.weight === 1 && remaining.delete(e.label));
}

export function switchWheel(data: Data, wheel: Wheel) {
  if (data.wheel.id === wheel.id) return data;
  return { ...data, wheel, saved: [data.wheel, ...data.saved.filter(x => x.id !== wheel.id)] };
}

export function createWheel(data: Data, preset?: Preset, copy?: Wheel): Data {
  const id = data.nextId;
  const wheel: Wheel = copy
    ? { ...copy, name: copy.name.slice(0, 52) + " (copia)", id, preset: undefined, awarded: 0, roundStart: id,
        entries: copy.entries.map(({ label, weight }, i) => ({ id: id + i + 1, label, weight })) }
    : preset ? template(preset, id) : { id, name: "Mi ruleta", entries: [], removeWinner: false, prizes: [], awarded: 0, theme: 0 };
  return { ...switchWheel(data, wheel), nextId: id + wheel.entries.length + 1 };
}

/** Abre la versión anterior de /tinmarin/ sin perder la lista, los boletos ni las actas. */
export function readData(raw: string | null, preset?: Preset): Data {
  if (!raw) return starterData(preset);
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed?.wheel?.entries) || !Array.isArray(parsed.history)) throw new Error("No se pudo abrir la ruleta guardada.");
  let data: Data = { ...starterData(), ...parsed };
  if (parsed.wheel.id == null) {
    const old = parsed.wheel;
    const example = old.entries.map((e: Entry) => e.label).join("|") === "Ana|Beto|Carla|Dani|Elena|Fer|Gaby|Hugo";
    data.wheel = { ...template("nombres", 0), ...old, preset: undefined };
    if (example && !data.history.length && old.name === "¿A quién le toca?" && old.entries.every((e: Entry) => !e.removed && e.weight === 1)) {
      data.wheel = { ...template("nombres", 0), removeWinner: old.removeWinner };
    }
    data.history = data.history.map(r => ({ ...r, wheelId: 0 }));
  }
  if (!preset || data.wheel.preset === preset) return data;
  const existing = data.saved.find(x => x.preset === preset);
  return existing ? switchWheel(data, existing) : createWheel(data, preset);
}

export function replaceEntries(data: Data, items: Participant[], append: boolean): Data {
  const w = data.wheel;
  const prev = append ? w.entries : [];
  if (items.length + prev.length > MAX_NAMES) throw new Error("Caben hasta 10,000 participantes. Reduce la lista e inténtalo de nuevo.");
  const entries = [...prev, ...items.map(({ label, weight }, i) => ({ id: data.nextId + i, label, weight }))];
  return { ...data, nextId: data.nextId + items.length, wheel: { ...w, entries, awarded: append ? w.awarded : 0, roundStart: append ? w.roundStart : data.nextId } };
}

export function uniqueEntries(entries: Person[]): Person[] {
  const seen = new Set<string>();
  return entries.filter(e => {
    const k = key(e.label);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function shuffled<T>(items: T[]): T[] {
  const out = items.slice();
  const random = new Uint32Array(Math.min(out.length, MAX_NAMES));
  if (random.length) crypto.getRandomValues(random);
  for (let i = out.length - 1; i > 0; i--) {
    const size = i + 1;
    const limit = Math.floor(0x100000000 / size) * size;
    let value = random[i];
    while (value >= limit) value = crypto.getRandomValues(new Uint32Array(1))[0];
    const j = value % size;
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function teams(entries: Person[], count: number) {
  const active = entries.filter(e => !e.removed);
  if (!Number.isInteger(count) || count < 2 || count > Math.min(100, active.length)) throw new Error("Elige entre 2 y 100 equipos, con al menos una persona por equipo.");
  const groups = Array.from({ length: count }, (): string[] => []);
  shuffled(active).forEach((e, i) => groups[i % count].push(e.label));
  return groups;
}

export function numberRange(from: string, to: string, step = "1"): Participant[] {
  const a = Number(from), b = Number(to), n = Number(step);
  if (![from, to, step].every(value => /^\d+$/.test(value) && value.length <= 15 && Number.isSafeInteger(Number(value)))) {
    throw new Error("Escribe números enteros desde 0 y de hasta 15 cifras.");
  }
  if (a > b || n < 1) throw new Error("El último número debe ser igual o mayor al primero y el salto debe ser de al menos 1.");
  const length = Math.floor((b - a) / n) + 1;
  if (length > MAX_NAMES) throw new Error("Caben hasta 10,000 números. Acorta el rango o aumenta el salto.");
  const width = /^0\d/.test(from) ? from.length : 0;
  return participants(Array.from({ length }, (_, i) => String(a + i * n).padStart(width, "0")));
}

export const scopes = {
  round: "Esta ronda",
  wheel: "Esta ruleta",
  all: "Todas las ruletas",
};
export type HistoryScope = keyof typeof scopes;

/** Mostrar, descargar y borrar usan exactamente el mismo conjunto de actas. */
export function historyFor(data: Data, scope: HistoryScope) {
  if (scope === "all") return data.history;
  return data.history.filter(r => r.wheelId === data.wheel.id && (scope === "wheel" || r.id >= (data.wheel.roundStart ?? 0)));
}

export function restart(w: Wheel, nextId: number): Wheel {
  return { ...w, awarded: 0, roundStart: nextId, entries: w.entries.map(({ id, label, weight }) => ({ id, label, weight })) };
}

export function withoutWinner(w: Wheel, label: string, drawId: number): Wheel {
  // Si una persona tenía más de una fila, todas sus participaciones salen juntas.
  const match = key(label);
  return { ...w, entries: w.entries.map(e => !e.removed && key(e.label) === match ? { ...e, removed: true, removedAt: drawId } : e) };
}

/** Reconstruye los activos del giro antes de retirar al ganador. Se coteja siempre con la huella del acta. */
export function atDraw(w: Wheel, r: DrawRecord, history: DrawRecord[] = []) {
  if (r.roundStart != null && (w.roundStart ?? 0) !== r.roundStart && history.length) {
    // Una nueva ronda quita las marcas de las filas. Las actas anteriores permiten
    // restituir los retiros de esa ronda sin duplicar las listas en el almacenamiento.
    const gone = new Set(history.filter(prev => prev.wheelId === w.id && prev.roundStart === r.roundStart &&
      prev.id < r.id && (prev.withdrawn || prev.absent)).map(prev => key(prev.winnerLabel)));
    return w.entries.filter(e => !gone.has(key(e.label)));
  }
  return w.entries.filter(e => !e.removed || (e.removedAt != null && e.removedAt >= r.id));
}

export function choose(slices: Slice[]) {
  const seed = newSeed();
  return { seed, ...pick(seed, slices.map(x => x.weight)) };
}

export function finishDraw(data: Data, slices: Slice[], index: number, seed: bigint, hash: string, color: string, timestamp = Date.now()): Data {
  const w = data.wheel;
  const winner = slices[index];
  const prize = w.prizes[w.awarded];
  const place = prize ? w.awarded + 1 : new Set(w.entries.filter(e => e.removed).map(e => key(e.label))).size + 1;
  const record: DrawRecord = {
    id: data.nextId, timestamp, seed: seedCode(seed).replaceAll("-", ""), hash,
    roundStart: w.roundStart ?? 0, withdrawn: w.removeWinner,
    participants: slices.length, tickets: total(slices), winnerId: winner.id, winnerLabel: winner.label,
    color, place, series: w.removeWinner || !!prize, wheelName: w.name, wheelId: w.id, prize,
  };
  let wheel = w.removeWinner ? withoutWinner(w, winner.label, record.id) : w;
  if (prize) wheel = { ...wheel, awarded: w.awarded + 1 };
  return { ...data, wheel, history: [record, ...data.history].slice(0, MAX_HISTORY), nextId: data.nextId + 1, draws: data.draws + 1 };
}

export function validWeight(weight: number) {
  return Number.isInteger(weight) && weight >= 1 && weight <= MAX_WEIGHT;
}

export function availableWinners(w: Wheel) {
  const unique = new Set(w.entries.filter(e => !e.removed).map(e => key(e.label))).size;
  return Math.min(unique, w.prizes.length ? w.prizes.length - w.awarded : MAX_PRIZES);
}

/** La serie usa la misma elección que el giro animado. Se guarda una sola vez al terminar. */
export async function drawSeveral(data: Data, count: number, palette: string[], signal?: AbortSignal, progress?: (n: number) => void) {
  const max = availableWinners(data.wheel);
  if (!Number.isInteger(count) || count < 1 || count > max) throw new Error(`Puedes elegir hasta ${max} en esta ronda.`);
  let next = { ...data, wheel: { ...data.wheel, removeWinner: true } };
  for (let i = 0; i < count; i++) {
    signal?.throwIfAborted();
    const slices = bandColors(layout(next.wheel.entries, palette.length), palette.length);
    const { seed, index } = choose(slices);
    const hash = await listHash(slices).catch(() => "");
    signal?.throwIfAborted();
    next = finishDraw(next, slices, index, seed, hash, palette[slices[index].color]);
    progress?.(i + 1);
  }
  return next;
}

/** Si el ganador no está presente, se conserva el primer giro en el historial.
 * Solo se puede devolver el último premio, una vez y antes de continuar. */
export function absentWinner(data: Data, record: DrawRecord) {
  const w = data.wheel;
  if (data.history[0]?.id !== record.id || record.wheelId !== w.id || data.history[0].absent ||
      !record.prize || w.awarded !== record.place || w.prizes[w.awarded - 1] !== record.prize) return data;
  const remaining = withoutWinner(w, record.winnerLabel, record.id);
  if (!remaining.entries.some(e => !e.removed)) return data;
  return {
    ...data,
    wheel: { ...remaining, awarded: w.awarded - 1 },
    history: [{ ...record, absent: true }, ...data.history.slice(1)],
  };
}
