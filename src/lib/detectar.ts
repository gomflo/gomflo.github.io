// El campo de la portada: reconoce qué se pegó y responde con lo que haría cada herramienta.
// Va de lo más específico (una CLABE, un JWT) a lo que sirve para cualquier texto.
import { formatearClabe, analizarClabe, limpiarClabe } from "./clabe";
import { calcularIva, leerMonto } from "./iva";
import { parseColor, toHexString, toHslString, toOklchString } from "./color";
import { analizarTexto } from "./contar";
import { parseCron, cronToHuman } from "./cron";
import { contarDias, leerFecha } from "./dias-habiles";
import { aMorse, deMorse, pareceMorse } from "./morse";
import { MAX_ENTERO, aLetrasMoneda, leerNumero } from "./numeros-letras";
import { decodificar } from "./binario";
import { MAX_ROMANO, aRomano, deRomano } from "./romanos";
import type { ToolSlug } from "./tools";

export interface Respuesta {
  slug: ToolSlug;
  /** Lo que se lee en la portada. */
  valor: string;
  /** Lo que se copia, si no es lo mismo que se lee. */
  copia?: string;
  /** Muestra de color. */
  color?: string;
}

type Detector = (t: string, hoy: Date) => Respuesta | null;

const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
const plural = (n: number, uno: string, varios: string) => `${n.toLocaleString("es-MX")} ${n === 1 ? uno : varios}`;
const legible = (t: string) => t.length > 0 && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f�]/.test(t);

const deBase64 = (t: string) => {
  const crudo = t.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(crudo.padEnd(Math.ceil(crudo.length / 4) * 4, "="));
  return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

const DETECTORES: Detector[] = [
  (t) => {
    if (!/^[\d\s\-.]+$/.test(t) || !/^\d{17,18}$/.test(limpiarClabe(t))) return null;
    const c = analizarClabe(t);
    const valor = !c.completa
      ? `Le falta el dígito de control: es ${c.controlEsperado}`
      : Number(c.control) !== c.controlEsperado
        ? `No es válida: el último dígito debería ser ${c.controlEsperado}`
        : c.banco
          ? `Es válida y es de ${c.banco}`
          : `El dígito cuadra, pero el banco ${c.codigoBanco} no existe`;
    return { slug: "validar-clabe", valor, copia: formatearClabe(c.digitos) };
  },
  (t) => {
    const partes = t.split(".");
    if (partes.length !== 3 || !/^[\w-]+\.[\w-]+\.[\w-]*$/.test(t)) return null;
    const datos = JSON.parse(deBase64(partes[1]));
    JSON.parse(deBase64(partes[0]));
    return { slug: "decodificar-jwt", valor: JSON.stringify(datos), copia: JSON.stringify(datos, null, 2) };
  },
  (t) => {
    if (!/^[[{]/.test(t)) return null;
    try {
      const datos = JSON.parse(t);
      const que = Array.isArray(datos)
        ? `Lista con ${plural(datos.length, "elemento", "elementos")}`
        : `Objeto con ${plural(Object.keys(datos).length, "clave", "claves")}`;
      return { slug: "formatear-json", valor: `${que}, bien escrito`, copia: JSON.stringify(datos, null, 2) };
    } catch {
      return { slug: "formatear-json", valor: "Tiene un error de sintaxis", copia: "" };
    }
  },
  (t) => {
    if (!/^(#|rgba?\(|hsla?\(|oklch\()/i.test(t)) return null;
    const c = parseColor(t);
    if (!c) return null;
    const hex = toHexString(c);
    const valor = t.startsWith("#") ? `${toOklchString(c)}  ${toHslString(c)}` : `${hex}  ${toOklchString(c)}`;
    return { slug: "conversor-colores", valor, copia: t.startsWith("#") ? toOklchString(c) : hex, color: hex };
  },
  (t) => {
    const campos = parseCron(t);
    return campos && { slug: "conversor-cron", valor: cronToHuman(campos) };
  },
  (t) => {
    if (/^https?:\/\/\S+$/i.test(t)) {
      const url = new URL(t);
      const n = [...url.searchParams].length;
      return { slug: "codificar-url", valor: `${url.hostname}, ${n ? plural(n, "parámetro", "parámetros") : "sin parámetros"}`, copia: encodeURIComponent(t) };
    }
    if (!/%[0-9a-f]{2}/i.test(t)) return null;
    const limpio = decodeURIComponent(t);
    return limpio === t ? null : { slug: "codificar-url", valor: limpio };
  },
  (t) => {
    if (!/^(1\d{9}|1\d{12})$/.test(t)) return null;
    const fecha = new Date(t.length === 10 ? Number(t) * 1000 : Number(t));
    return { slug: "timestamp-unix", valor: fecha.toLocaleString("es-MX", { dateStyle: "long", timeStyle: "medium" }), copia: fecha.toISOString() };
  },
  (t, hoy) => {
    const fecha = leerFecha(t);
    if (!fecha) return null;
    const inicio = new Date(Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()));
    const { habiles, naturales } = contarDias(inicio, fecha, { bancario: false, incluirInicio: false });
    if (!naturales) return { slug: "dias-habiles", valor: "Es hoy" };
    const cuanto = plural(Math.abs(habiles), "día hábil", "días hábiles");
    return { slug: "dias-habiles", valor: naturales > 0 ? `Faltan ${cuanto}` : `Pasaron ${cuanto}` };
  },
  (t) => {
    if (!/^[01\s]+$/.test(t) || t.replace(/\s/g, "").length < 8) return null;
    const texto = decodificar(t, "bin");
    return legible(texto) ? { slug: "texto-a-binario", valor: texto } : null;
  },
  (t) => {
    if (!pareceMorse(t) || !/[.\-·•—–]{1,6}(\s|$)/.test(t) || /^[—–-]+$/.test(t)) return null;
    const { salida, omitidos } = deMorse(t);
    return salida && !omitidos.length ? { slug: "codigo-morse", valor: salida } : null;
  },
  (t) => {
    if (!/^[ivxlcdm]{2,}$/i.test(t) || !(t === t.toUpperCase())) return null;
    return { slug: "numeros-romanos", valor: String(deRomano(t)) };
  },
  (t) => {
    const monto = monetario(t);
    if (monto === null) return null;
    const { total } = calcularIva(monto, { modo: "agregar", tasa: "16", retenerIva: false, retencionIsr: "ninguna" });
    return { slug: "calculadora-iva", valor: `${pesos(total)} con IVA`, copia: total.toFixed(2) };
  },
  (t) => {
    if (monetario(t) === null) return null;
    const n = leerNumero(t);
    if (!n || n.entero > MAX_ENTERO) return null;
    return { slug: "numeros-a-letras", valor: aLetrasMoneda(n, "MXN").toLocaleUpperCase("es-MX") };
  },
  (t) => {
    const n = Number(t);
    return /^\d{1,4}$/.test(t) && n >= 1 && n <= MAX_ROMANO ? { slug: "numeros-romanos", valor: aRomano(n) } : null;
  },
  (t) => {
    if (t.length < 12 || !/^[\w+/-]+={0,2}$/.test(t) || !/[A-Z]/.test(t) || !/[a-z]/.test(t)) return null;
    const texto = deBase64(t);
    return legible(texto) ? { slug: "base64-texto", valor: texto } : null;
  },
  (t) => {
    const lineas = t.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lineas.length < 3) return null;
    lineas.sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base", numeric: true }));
    return { slug: "ordenar-lista", valor: lineas.join(", "), copia: lineas.join("\n") };
  },
];

/** Una cantidad de dinero: hasta doce enteros, para no confundirla con una cuenta. */
const monetario = (t: string) => (/^\$?\s?\d[\d,]{0,15}(\.\d{1,2})?$/.test(t) ? leerMonto(t) : null);

/** Lo que se puede hacer con cualquier texto. */
const generales = (t: string): Respuesta[] => {
  const { caracteres, palabras } = analizarTexto(t);
  const sinAcentos = t.normalize("NFD").replace(/[̀-ͯ]/g, "").normalize("NFC");
  const morse = t.length <= 60 ? aMorse(t).salida : "";
  return [
    { slug: "contar-caracteres", valor: `${plural(caracteres, "carácter", "caracteres")}, ${plural(palabras, "palabra", "palabras")}`, copia: String(caracteres) },
    { slug: "convertir-mayusculas-minusculas", valor: t.toLocaleUpperCase("es") },
    ...(sinAcentos !== t ? [{ slug: "remover-acentos" as const, valor: sinAcentos }] : []),
    ...(morse ? [{ slug: "codigo-morse" as const, valor: morse }] : []),
  ];
};

/** Respuestas para lo que se pegó, de la más probable a la más general. `exacta`: se reconoció el formato. */
export const detectar = (entrada: string, hoy = new Date()): { exacta: boolean; respuestas: Respuesta[] } => {
  const t = entrada.trim();
  if (!t) return { exacta: false, respuestas: [] };
  const halladas: Respuesta[] = [];
  for (const detector of DETECTORES) {
    try {
      const r = detector(t, hoy);
      if (r) halladas.push(r);
    } catch {
      // Se parecía, pero no era: sigue el siguiente detector.
    }
  }
  const vistas = new Set(halladas.map((r) => r.slug));
  return {
    exacta: halladas.length > 0,
    respuestas: [...halladas, ...generales(t).filter((r) => !vistas.has(r.slug))].slice(0, 5),
  };
};
