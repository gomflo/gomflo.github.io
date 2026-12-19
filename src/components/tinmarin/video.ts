// Reproduce el mismo giro, con su trayectoria original. No graba la pantalla,
// el micrófono, las otras aplicaciones ni los controles de edición.
import { angleAt, indexUnderPointer } from "@/lib/tinmarin/rueda";
import type { DrawRecord } from "@/lib/tinmarin/estado";
import type { Outcome } from "./Rueda";
import { card, saveFile, svgImage, textBlock } from "./boleto";
import { DISPLAY, feria } from "./feria";

async function lettering() {
  const response = await fetch("/fonts/tm/bricolage-grotesque-700_800.woff2");
  if (!response.ok) return "";
  const buffer = new Uint8Array(await response.arrayBuffer());
  const base64 = btoa(Array.from(buffer, n => String.fromCharCode(n)).join(""));
  return `@font-face{font-family:Tin;src:url(data:font/woff2;base64,${base64}) format("woff2");font-weight:700 800}`;
}

export async function replay(record: DrawRecord, outcome: Outcome, signal: AbortSignal, update: (percent: number) => void) {
  const mimeType = ["video/mp4;codecs=avc1.42E01F", "video/webm;codecs=vp8", "video/mp4", "video/webm"]
    .find(type => MediaRecorder.isTypeSupported(type));
  if (!mimeType) throw new Error("Formato de video no disponible");
  const { plan, slices } = outcome;
  const css = await lettering().catch(() => "");
  const custom = document.querySelector<HTMLImageElement>(".tm-rueda .tm-logo");
  const [disc, center, hand, decor, ticket] = await Promise.all([
    svgImage(".tm-disco", 1080, 1080, feria.tinta, css + "text{font-family:Tin,sans-serif;font-weight:800;letter-spacing:-.025em}"),
    custom ?? svgImage(".tm-carita", 240, 240),
    svgImage(".tm-mano svg", 276, 192),
    svgImage(".tm-adornos", 1400, 1120),
    card(record),
  ]);
  if (signal.aborted) return;
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 900;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const transition = plan.duration + .45;
  const duration = transition + 3;

  function paint(time: number) {
    const angle = angleAt(plan,time);
    ctx.fillStyle = "#fffbf1";
    ctx.fillRect(0,0,720,900);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = feria.tinta;
    textBlock(ctx,record.prize || record.wheelName,86,53,103,620);
    ctx.drawImage(decor,10,164,700,560);
    ctx.save();
    ctx.translate(360,444);
    ctx.rotate(Math.PI * angle / 180);
    ctx.drawImage(disc,-268,-268,536,536);
    ctx.restore();
    if (custom) {
      ctx.save();
      ctx.beginPath(); ctx.arc(360,444,55,0,Math.PI*2); ctx.fillStyle = "#fff";
      ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = feria.tinta; ctx.stroke(); ctx.clip();
      ctx.drawImage(center,305,389,110,110); ctx.restore();
    } else ctx.drawImage(center,303,387,114,114);
    ctx.drawImage(hand,576,406,111,77);
    ctx.fillStyle = feria.tinta;
    textBlock(ctx, slices[indexUnderPointer(slices,angle)].label, 779, 49, 79, 632);
    ctx.font = `800 25px ${DISPLAY}`;
    ctx.fillText("Tin Marín   ·   gomflo.dev/tinmarin",360,852);
    if (time > transition) {
      ctx.globalAlpha = Math.min(1,(time-transition)/.2);
      ctx.drawImage(ticket,0,0,720,900);
      ctx.globalAlpha = 1;
    }
  }

  const chunks: Blob[] = [];
  paint(0);
  const stream = canvas.captureStream(30);
  try {
    const recorder = new MediaRecorder(stream,{ mimeType, videoBitsPerSecond: 4_000_000 });
    const stopped = new Promise<void>((resolve, reject) => {
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => resolve();
      recorder.onerror = () => reject(new Error("Falló la grabación"));
    });
    let raf = 0;
    const stop = () => {
      cancelAnimationFrame(raf);
      if (recorder.state !== "inactive") recorder.stop();
    };
    signal.addEventListener("abort", stop, { once: true });
    try {
      recorder.start();
      const start = performance.now();
      let previous = 0;
      const frame = (now: number) => {
        const t = Math.max(0,(now - start) / 1000);
        if (t >= duration) return stop();
        paint(t);
        const percent = Math.floor(t * 100 / duration);
        if (previous !== percent) { previous = percent; update(percent); }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
      await stopped;
    } finally {
      signal.removeEventListener("abort", stop);
      stop();
    }
  } finally { stream.getTracks().forEach(track => track.stop()); }
  if (signal.aborted) return;
  if (!chunks.length) throw new Error("No se recibieron cuadros de video.");
  const type = mimeType.split(";")[0];
  saveFile(new File(chunks, "tinmarin-" + record.seed + "." + type.slice(6), { type }));
}
