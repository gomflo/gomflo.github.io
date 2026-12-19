// Tarjeta vertical para mensajería. El QR solo lleva el código y la huella.
// Las ilustraciones se toman de los SVG de la interfaz, incluso al abrir un acta anterior.
import { generate } from "lean-qr";
import type { DrawRecord } from "@/lib/tinmarin/estado";
import { seedCode } from "@/lib/tinmarin/sorteo";
import { DISPLAY, TEXTO, feria, sobre } from "./feria";
import { entre, fechaHora, verificationLink } from "./tarjeta";

export async function svgImage(selector: string, width: number, height: number, color = feria.tinta, css = "") {
  const source = document.querySelector<SVGSVGElement>(selector);
  if (!source) throw new Error("No hay ilustración");
  const svg = source.cloneNode(true) as SVGSVGElement;
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.style.color = color;
  if (css) {
    const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
    style.textContent = css;
    svg.prepend(style);
  }
  const image = new Image();
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await image.decode();
  return image;
}

export function textBlock(ctx: CanvasRenderingContext2D, text: string, y: number, maxSize: number, height: number, width = 854) {
  // Cortar de ser necesario incluso si el nombre es un alias largo sin espacios.
  const wrap = () => {
    const lines = [];
    let line = "";
    for (const word of text.split(/\s+/)) {
      if (line && ctx.measureText(line + " " + word).width > width) { lines.push(line); line = ""; }
      if (line) line += " ";
      for (const c of word) {
        if (line && ctx.measureText(line + c).width > width) { lines.push(line); line = ""; }
        line += c;
      }
    }
    lines.push(line);
    return lines;
  };
  let size = maxSize;
  let lines: string[];
  do {
    ctx.font = `800 ${size}px ${DISPLAY}`;
    lines = wrap();
    if (lines.length * size <= height || size <= 18) break;
    size -= Math.max(1, Math.floor(size / 18));
  } while (true);
  lines.forEach((line,i) => ctx.fillText(line, ctx.canvas.width / 2, y + (i - (lines.length - 1) / 2) * size, width));
}

export async function card(r: DrawRecord) {
  const code = seedCode(BigInt("0x" + r.seed));
  const color = sobre(r.color);
  const [cup, sun] = await Promise.all([svgImage(".tm-copa", 364, 168, color), svgImage(".tm-marca svg", 88, 88), document.fonts.ready]);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d")!;
  const ink = feria.tinta;
  ctx.fillStyle = "#fffbf1";
  ctx.fillRect(0,0,1080,1350);
  ctx.lineWidth = 7;
  ctx.strokeStyle = ctx.fillStyle = ink;
  const ticket = new Path2D();
  ticket.moveTo(101,52);
  ticket.arcTo(1026,52,1026,105,50);
  ticket.arc(1026,840,29,-Math.PI / 2,Math.PI / 2,true);
  ticket.arcTo(1026,1286,974,1286,50);
  ticket.arcTo(54,1286,54,1234,50);
  ticket.arc(54,840,29,Math.PI / 2,-Math.PI / 2,true);
  ticket.arcTo(54,52,106,52,50);
  ticket.closePath();
  ctx.save();
  ctx.translate(6,13);
  ctx.fill(ticket);
  ctx.restore();
  ctx.save();
  ctx.clip(ticket);
  ctx.fillStyle = r.color;
  ctx.fillRect(0,0,1080,840);
  ctx.fillStyle = color;
  ctx.globalAlpha = .075;
  for (let x=55; x<1030; x+=28) {
    for (let y=56; y<838; y+=28) {
      ctx.beginPath(); ctx.arc(x,y,2.35,0,Math.PI*2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#fffefa";
  ctx.fillRect(0,840,1080,510);
  ctx.restore();
  ctx.stroke(ticket);
  ctx.save();
  ctx.setLineDash([16,13]);
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(105,840); ctx.lineTo(975,840); ctx.stroke();
  ctx.restore();

  ctx.drawImage(cup,358,88);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  textBlock(ctx, r.wheelName, 302, 54, 86);
  const subtitle = [r.absent ? "Ausente" : "", r.series ? r.place + ".º lugar" : "", r.prize].filter(Boolean).join("  ·  ");
  if (subtitle) textBlock(ctx, subtitle, 393, 45, 76);
  textBlock(ctx, r.winnerLabel, subtitle ? 590 : 543, 226, subtitle ? 284 : 357);
  ctx.font = `650 38px ${TEXTO}`;
  ctx.fillText(entre(r.participants, r.tickets),540,768,850);

  ctx.textAlign = "left";
  ctx.fillStyle = ink;
  ctx.font = `700 31px ${TEXTO}`;
  ctx.fillText("Código del sorteo",116,916);
  ctx.font = '600 44px Menlo, Consolas, monospace';
  ctx.fillText(code,115,976,575);
  ctx.font = `500 31px ${TEXTO}`;
  ctx.fillText("Huella de la lista   " + (r.hash || "No disponible"),116,1050,585);
  ctx.fillText(fechaHora(r.timestamp,true),116,1106,582);
  const qr = document.createElement("canvas");
  generate(verificationLink(code,r.hash)).toCanvas(qr,{pad:4});
  const size = Math.floor(253 / qr.width) * qr.width;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, 850-size/2, 1007-size/2, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(115,1160); ctx.lineTo(965,1160); ctx.stroke();
  ctx.drawImage(sun,107,1183,76,76);
  ctx.font = `800 51px ${DISPLAY}`;
  ctx.fillText("Tin Marín",192,1227);
  ctx.textAlign = "right";
  ctx.font = `650 34px ${TEXTO}`;
  ctx.fillText("gomflo.dev/tinmarin",966,1226);
  return canvas;
}

export function saveFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url),10000);
}

export async function shareCard(record: DrawRecord) {
  const canvas = await card(record);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(), "image/png"));
  const file = new File([blob], "tinmarin-" + record.seed + ".png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Ganó " + record.winnerLabel });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "canceled";
    }
  }
  saveFile(file);
  return "downloaded";
}
