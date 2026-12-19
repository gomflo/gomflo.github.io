import { type DrawRecord, participants, validWeight, type Participant, type Wheel } from "./estado";
import { MAX_LABEL, MAX_NAMES, parse } from "./lista";
import { seedCode } from "./sorteo";

const MAX_FILE = 5_000_000;
const labelHeading = /^(nombres?|nombre completo|participantes?|name|opci[oó]n|folio|usuario)$/i;
const ticketHeading = /^(boletos?|tickets?|peso|weight|participaciones|cantidad)$/i;
const MAX_LINK = 8000;
const invalid = "La ruleta está incompleta o el formato no es válido.";

export function fromText(text: string): Participant[] {
  // Una columna de Excel se comporta como una lista de texto. Se admite una segunda de boletos.
  if (!text.includes("\t")) {
    const items = parse(text);
    if (items.length > 1 && labelHeading.test(items[0])) items.shift();
    return participants(items);
  }
  const rows = text.split(/\r\n?|\n/).filter(line => line.trim()).map(line => line.split("\t"));
  if (rows.length === 1 && (rows[0].length !== 2 || !/^\d+$/.test(rows[0][1]?.trim()))) return participants(parse(text));
  return fromRows(rows);
}

export function fromRows(rows: unknown[][]): Participant[] {
  // Los espacios interiores forman parte de la huella de un nombre editado en la ruleta.
  const clean = rows.map(row => row.map(value => String(value ?? "").replace(/[\t\n\r]+/g, " ").trim())).filter(row => row.some(Boolean));
  if (!clean.length) return [];
  const named = clean[0].findIndex(cell => /^(nombres?|nombre completo|participantes?|name)$/i.test(cell));
  const label = named !== -1 ? named : clean[0].findIndex(cell => labelHeading.test(cell));
  const tickets = clean[0].findIndex(cell => ticketHeading.test(cell));
  const header = label !== -1 || tickets !== -1;
  if (!header && clean.length === 1 && (clean[0].length > 2 || (clean[0].length === 2 && !/^\d+$/.test(clean[0][1])))) {
    return fromRows(clean[0].map(cell => [cell]));
  }
  if ((!header && clean.some(row => row.length > 2)) || (tickets === 0 && label === -1)) {
    throw new Error("Hay varias columnas. Agrega encabezados «Nombre» y «Boletos» para identificar cuáles usar.");
  }
  const start = header ? 1 : 0;
  const labelCol = Math.max(0, label);
  const ticketsCol = !header && clean.some(row => row.length === 2 && row[1]) ? 1 : tickets;
  return clean.slice(start).map((row, i) => {
    const name = row[labelCol];
    const weight = Number(row[ticketsCol] || "1");
    if (!name || name.length > MAX_LABEL) throw new Error(`Fila ${i + start + 1}. Usa un nombre de hasta ${MAX_LABEL} caracteres.`);
    if (ticketsCol !== -1 && (!validWeight(weight) || (row[ticketsCol] && !/^\d+$/.test(row[ticketsCol])))) {
      throw new Error(`Fila ${i + start + 1}. Los boletos deben ser enteros del 1 al 999. Revisa la segunda columna.`);
    }
    return { label: name, weight };
  });
}

export async function importFile(file: File): Promise<Participant[]> {
  if (file.size > MAX_FILE) throw new Error("El archivo es muy grande. Usa uno de hasta 5 MB.");
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import("read-excel-file/browser");
    const rows = await readSheet(file).catch(() => { throw new Error("No pude leer ese Excel. Guarda la primera hoja como CSV o pega la columna de nombres."); });
    return fromRows(rows);
  }
  if (/\.csv$/i.test(file.name)) {
    const { default: Papa } = await import("papaparse");
    const text = await file.text();
    const csv = Papa.parse<string[]>(text, { skipEmptyLines: "greedy", delimitersToGuess: [",", ";", "\t"], preview: MAX_NAMES + 2 });
    if (csv.errors.some(e => e.type === "Quotes")) throw new Error("Revisa las comillas del CSV.");
    // La columna exportada con protección de fórmulas debe recuperar los @usuarios originales.
    if (csv.data[0]?.join("|") === "Nombre|Boletos") {
      for (const row of csv.data.slice(1)) row[0] = row[0]?.replace(/^'(?=[=+@-])/, "");
    }
    return fromRows(csv.data);
  }
  if (/\.txt$/i.test(file.name)) return fromText(await file.text());
  throw new Error("Elige un archivo de texto (.txt), CSV o Excel (.xlsx).");
}

// Las celdas de texto no deben interpretarse como fórmulas al abrir el archivo en una hoja de cálculo.
export function csvText(rows: (string | number)[][]) {
  const field = (value: string | number) => {
    const cell = String(value);
    const prefix = /^\s*[=+@\-\t\r]/.test(cell) ? "'" : "";
    return '"' + prefix + cell.replaceAll('"', '""') + '"';
  };
  return "\uFEFF" + rows.map(row => row.map(field).join(",")).join("\r\n");
}

export function historyCSV(records: DrawRecord[]) {
  return csvText([
    ["Fecha (UTC)", "Ruleta", "Lugar", "Premio", "Ganador", "Participantes", "Boletos", "Código", "Huella", "Estado"],
    ...records.slice().reverse().map(r => [
      new Date(r.timestamp).toISOString(), r.wheelName, r.series ? r.place : "", r.prize ?? "",
      r.winnerLabel, r.participants, r.tickets, seedCode(BigInt("0x" + r.seed)), r.hash, r.absent ? "Ausente" : "Ganador",
    ]),
  ]);
}

export function download(name: string, text: string, type = "text/csv;charset=utf-8") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export type Shared = Pick<Wheel, "name" | "removeWinner" | "theme" | "customColors" | "prizes"> & { entries: Participant[] };

/** Solo las participaciones y premios pendientes. Nunca se envían logo, actas ni ajustes del dispositivo. */
export function pack(w: Wheel): string {
  return JSON.stringify([1, w.name, w.customColors ?? w.theme, w.removeWinner, w.prizes.slice(w.awarded),
    w.entries.filter(e => !e.removed).map(e => e.weight === 1 ? e.label : [e.label, e.weight])]);
}

export function unpack(text: string, themes: number): Shared {
  if (text.length > MAX_FILE) throw new Error(invalid);
  const data = JSON.parse(text);
  if (!Array.isArray(data) || data.length !== 6 || data[0] !== 1) throw new Error(invalid);
  const [, name, style, removeWinner, prizes, rows] = data;
  const customColors = Array.isArray(style) ? style : undefined;
  const theme = customColors ? 0 : style;
  if (customColors && (customColors.length < 2 || customColors.length > 8 ||
    !customColors.every(c => typeof c === "string" && /^#[a-f0-9]{6}$/i.test(c)))) throw new Error(invalid);
  const validText = (s: unknown) => typeof s === "string" && s.trim() && s.length <= MAX_LABEL && !/[\u0000-\u001f]/.test(s);
  if (!validText(name) || !Number.isInteger(theme) || theme < 0 || theme >= themes || typeof removeWinner !== "boolean" ||
    !Array.isArray(prizes) || prizes.length > 100 || !prizes.every(validText) || !Array.isArray(rows) ||
    !rows.length || rows.length > MAX_NAMES) throw new Error(invalid);
  const entries = rows.map(row => {
    if (Array.isArray(row) && row.length !== 2) throw new Error(invalid);
    const [label, weight] = Array.isArray(row) ? row : [row, 1];
    if (!validText(label) || !validWeight(weight)) throw new Error(invalid);
    return { label, weight };
  });
  return { name, theme, customColors, removeWinner, prizes, entries };
}

export function shareLink(w: Wheel, origin: string): string | null {
  const data = pack(w);
  if (data.length > MAX_LINK) return null;
  const bytes = new TextEncoder().encode(data);
  const fragment = btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  const url = origin + "/tinmarin/#lista=" + fragment;
  return url.length <= MAX_LINK ? url : null;
}

export function readLink(fragment: string, themes: number) {
  if (fragment.length > MAX_LINK) throw new Error(invalid);
  const bytes = Uint8Array.from(atob(fragment.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
  return unpack(new TextDecoder("utf-8", { fatal: true }).decode(bytes), themes);
}
