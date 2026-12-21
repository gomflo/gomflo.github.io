/**
 * Utilidades para expresiones Cron (5 campos: minuto hora día-mes mes día-semana).
 * Genera descripciones en lenguaje natural en español.
 */

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
] as const;

const DIAS_SEMANA = [
  "domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"
] as const;

export type CronFields = {
  minute: string;
  hour: string;
  dayOfMonth: string;
  month: string;
  dayOfWeek: string;
};


/**
 * Parsea una expresión cron de 5 campos y devuelve los campos o null si es inválida.
 */
export function parseCron(expr: string): CronFields | null {
  const trimmed = expr.trim().replace(/\s+/g, " ");
  const parts = trimmed.split(" ");
  if (parts.length !== 5) return null;
  const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;
  if (!isValidField(minute, 0, 59) || !isValidField(hour, 0, 23) ||
      !isValidField(dayOfMonth, 1, 31) || !isValidField(month, 1, 12) ||
      !isValidField(dayOfWeek, 0, 7)) return null;
  return { minute, hour, dayOfMonth, month, dayOfWeek };
}

function isValidField(
  value: string,
  min: number,
  max: number
): boolean {
  if (value === "*") return true;
  if (/^\d+$/.test(value)) {
    const n = parseInt(value, 10);
    return n >= min && n <= max;
  }
  if (/^\d+-\d+$/.test(value)) {
    const [a, b] = value.split("-").map((x) => parseInt(x, 10));
    return a >= min && b <= max && a <= b;
  }
  if (/^[\d,-]+$/.test(value)) {
    return value.split(",").every((part) => {
      const n = parseInt(part.trim(), 10);
      return !Number.isNaN(n) && n >= min && n <= max;
    });
  }
  if (/^\*\/\d+$/.test(value)) {
    const step = parseInt(value.slice(2), 10);
    return step > 0 && step <= max - min + 1;
  }
  if (/^\d+-\d+\/\d+$/.test(value)) {
    const [range, stepStr] = value.split("/");
    const [a, b] = range.split("-").map((x) => parseInt(x, 10));
    const step = parseInt(stepStr, 10);
    return a >= min && b <= max && a <= b && step > 0;
  }
  return false;
}

/**
 * Construye la expresión cron a partir de los campos.
 */
export function buildCron(f: CronFields): string {
  return `${f.minute} ${f.hour} ${f.dayOfMonth} ${f.month} ${f.dayOfWeek}`;
}

const lista = (partes: string[]) =>
  partes.length < 2 ? partes.join("") : `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
const paso = (campo: string) => campo.match(/^\*\/(\d+)$/)?.[1];
const numeros = (campo: string) => (/^\d+(,\d+)*$/.test(campo) ? campo.split(",").map(Number) : null);
const dos = (n: number | string) => String(n).padStart(2, "0");
/** "1,3-5" → "1 y 3 a 5", con cada número pasado por `nombre`. */
const enlistar = (campo: string, nombre: (n: number) => string) =>
  lista(campo.split(",").map((parte) => parte.split("-").map((n) => nombre(Number(n))).join(" a ")));

function describirHora(minute: string, hour: string): string {
  const cada = minute === "*" || paso(minute) === "1" ? "cada minuto" : paso(minute) ? `cada ${paso(minute)} minutos` : "";
  const mins = numeros(minute);
  const horas = numeros(hour);
  const rango = hour.match(/^(\d+)-(\d+)$/);
  const pasoHoras = paso(hour) === "1" ? undefined : paso(hour);
  if (cada) {
    if (hour === "*" || paso(hour) === "1") return cada;
    if (horas?.length === 1) return `${cada}, de las ${dos(hour)}:00 a las ${dos(hour)}:59`;
    if (rango) return `${cada}, de las ${dos(rango[1])}:00 a las ${dos(rango[2])}:59`;
    return pasoHoras ? `${cada}, una de cada ${pasoHoras} horas` : `${cada}, en las horas ${enlistar(hour, dos)}`;
  }
  if (mins && horas && mins.length * horas.length <= 6) {
    return `a las ${lista(horas.flatMap((h) => mins.map((m) => `${dos(h)}:${dos(m)}`)))}`;
  }
  if (mins?.length === 1 && rango) return `cada hora, de las ${dos(rango[1])}:${dos(minute)} a las ${dos(rango[2])}:${dos(minute)}`;
  const enMinuto = mins?.length === 1 ? `en el minuto ${mins[0]}` : `en los minutos ${enlistar(minute, String)}`;
  if (hour === "*" || paso(hour) === "1") return `cada hora, ${enMinuto}`;
  return pasoHoras ? `cada ${pasoHoras} horas, ${enMinuto}` : `${enMinuto} de las horas ${enlistar(hour, dos)}`;
}

/**
 * Describe en español cuándo se ejecutará la expresión cron.
 * Con día del mes y día de la semana a la vez, cron corre cuando se cumple cualquiera de los dos.
 */
export function cronToHuman({ minute, hour, dayOfMonth, month, dayOfWeek }: CronFields): string {
  const mes = (n: number) => MESES[n - 1] ?? String(n);
  const dia = (n: number) => DIAS_SEMANA[n % 7] ?? String(n);
  // "lunes" ya termina en s; "sábado" y "domingo" llevan plural.
  const dias = (n: number) => dia(n).replace(/o$/, "os");

  const enMes =
    month === "*" || paso(month) === "1" ? "" : paso(month) ? `cada ${paso(month)} meses` : month.includes("-") && !month.includes(",") ? `de ${enlistar(month, mes)}` : `en ${enlistar(month, mes)}`;

  const partes: string[] = [];
  if (dayOfMonth !== "*") {
    const deMes = enMes ? "" : " de cada mes";
    partes.push(
      paso(dayOfMonth)
        ? paso(dayOfMonth) === "1" ? "todos los días" : `cada ${paso(dayOfMonth)} días`
        : /^\d+$/.test(dayOfMonth) ? `el día ${dayOfMonth}${deMes}`
        : /^\d+-\d+$/.test(dayOfMonth) ? `del ${dayOfMonth.replace("-", " al ")}${deMes}`
        : `los días ${enlistar(dayOfMonth, String)}${deMes}`,
    );
  }
  if (dayOfWeek !== "*") {
    partes.push(
      paso(dayOfWeek)
        ? `cada ${paso(dayOfWeek)} días de la semana`
        : /^\d+-\d+$/.test(dayOfWeek) ? `de ${enlistar(dayOfWeek, dia)}` : `los ${enlistar(dayOfWeek, dias)}`,
    );
  }
  const tiempo = describirHora(minute, hour);
  const cuando = partes.join(" o ") || (/^a las/.test(tiempo) ? "todos los días" : "");
  const frase = [tiempo, cuando, enMes].filter(Boolean).join(", ");
  return `${frase.charAt(0).toUpperCase()}${frase.slice(1)}.`;
}

/**
 * Genera la descripción en español para una expresión cron.
 * Si la expresión es inválida, devuelve un mensaje de error.
 */
export function explainCron(expr: string): string {
  const fields = parseCron(expr);
  if (!fields) return "Expresión cron inválida. Usa 5 campos: minuto hora día-mes mes día-semana (ej. 0 0 * * *).";
  return cronToHuman(fields);
}

/**
 * Presets comunes con su expresión y etiqueta.
 */
export const CRON_PRESETS: { label: string; expr: string }[] = [
  { label: "Cada minuto", expr: "* * * * *" },
  { label: "Cada hora", expr: "0 * * * *" },
  { label: "Todos los días a medianoche", expr: "0 0 * * *" },
  { label: "Todos los días a las 9:00", expr: "0 9 * * *" },
  { label: "Lunes a viernes a las 9:00", expr: "0 9 * * 1-5" },
  { label: "Lunes a viernes a las 8:30", expr: "30 8 * * 1-5" },
  { label: "Domingos a medianoche", expr: "0 0 * * 0" },
  { label: "Primer día del mes a medianoche", expr: "0 0 1 * *" },
  { label: "Cada 15 minutos", expr: "*/15 * * * *" },
  { label: "Cada 5 minutos", expr: "*/5 * * * *" },
];
