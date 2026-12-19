export const fechaHora = (timestamp: number, seconds = false) =>
  new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    ...(seconds ? { second: "2-digit" } : {}),
  })
    .format(timestamp)
    .replace(",", "");

export const entre = (participants: number, tickets: number) =>
  `entre ${participants.toLocaleString("es-MX")} ${participants === 1 ? "participante" : "participantes"}` +
  (tickets !== participants ? ` · ${tickets.toLocaleString("es-MX")} boletos` : "");

export function verificationLink(code: string, hash: string) {
  return location.origin + "/tinmarin/?codigo=" + code + (hash ? "&huella=" + hash : "") + "#comprobar";
}
