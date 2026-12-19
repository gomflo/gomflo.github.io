import { memo } from "react";
import { bandSize, type Slice } from "@/lib/tinmarin/rueda";
import { sobre } from "./feria";

const r = 234;
const point = (angle: number, radius = r) => {
  const a = (angle * Math.PI) / 180;
  return [Math.cos(a) * radius, Math.sin(a) * radius].map(n => +n.toFixed(4));
};

const wedge = (s: Slice) =>
  `M0 0L${point(s.start)}A${r} ${r} 0 ${s.sweep > 180 ? 1 : 0} 1 ${point(s.start + s.sweep)}Z`;

// Estimación estable en servidor y cliente. Para un nombre largo se acorta el texto de
// la casilla, jamás el del anuncio, el acta o el nombre que pasa por el puntero.
function Name({ slice, color, rotation }: { slice: Slice; color: string; rotation: number }) {
  const sin = Math.sin(Math.min(180, slice.sweep) * Math.PI / 360);
  const compact = slice.sweep < 9;
  const size = Math.min(slice.sweep >= 110 ? 60 : 31, Math.floor((compact ? 355 : 213) * sin));
  if (size < 9) return null;
  const limit = compact ? 9 : 17;
  const chars = [...slice.label];
  const text = chars.length > limit ? chars.slice(0, limit - 1).join("") + "…" : slice.label;
  const em = [...text].reduce((n, c) => n + (/[iílI1jt. ]/.test(c) ? 0.32 : /[WmM@]|[^\u0000-\u024F]/.test(c) ? 1 : 0.6), 0);
  const font = Math.min(size, (compact ? 64 : 133) / em);
  const x = compact ? 182 : 145;
  const angle = slice.start + slice.sweep / 2;
  const flip = Math.cos((angle + rotation) * Math.PI / 180) < -0.001;
  return (
    <g transform={`rotate(${angle})`}>
    <text data-angle={angle} transform={flip ? `rotate(180 ${x} 0)` : undefined}
      x={x} y={font * 0.345} textAnchor="middle" fill={sobre(color)} fontSize={font}>{text}</text></g>
  );
}

// Cuando hay más participantes que píxeles legibles agrupamos SOLO la representación
// en franjas. Los límites, el indicador en vivo y el sorteo conservan toda la precisión.
function bands(slices: Slice[]) {
  const width = bandSize(slices.length);
  if (width === 1) return slices;
  const out = [];
  for (let i = 0; i < slices.length; i += width) {
    const start = slices[i].start;
    out.push({ ...slices[i], sweep: (slices[i + width]?.start ?? 360) - start });
  }
  return out;
}

function Cara({ slices, palette, rotation }: { slices: Slice[]; palette: string[]; rotation: number }) {
  const displayed = bands(slices);
  const pegs = displayed.length > 1 && displayed.length <= 32 && displayed.every(s => s.sweep > 4);
  const line = Math.min(2.5, ...displayed.map(s => s.sweep * .25));
  return (
    <svg viewBox="-256 -256 512 512" className="tm-disco" fill="none" aria-hidden="true">
      <circle r="253" fill="#fffdf5" stroke="#201e26" strokeWidth="5"/>
      {displayed.length < 2 ? (
        <circle r={r} fill={displayed.length ? palette[0] : "#eee9df"} />
      ) : displayed.map(s =>
        <path key={s.id} d={wedge(s)} fill={palette[s.color % palette.length]}
          stroke={displayed.length > 100 ? palette[s.color % palette.length] : "#201e26"}
          strokeWidth={displayed.length > 100 ? 0.5 : line} />
      )}
      <circle r="228.5" stroke="#201e26" strokeOpacity=".085" strokeWidth="11" />
      <circle r={r} stroke="#201e26" strokeWidth="3"/>
      {Array.from({ length: 48 }, (_, i) => {
        const [x, y] = point(i * 7.5, 243);
        return <circle key={i} cx={x} cy={y} r="2.95" fill="#201e26"/>;
      })}
      {pegs && displayed.map(s => {
        const [x, y] = point(s.start, 220);
        return <circle key={s.id} cx={x} cy={y} r="5" fill="#fffdf5" stroke="#201e26" strokeWidth="2.6"/>;
      })}
      {bandSize(slices.length) === 1 && slices.map(s => <Name rotation={rotation} key={s.id} slice={s} color={palette[s.color]}/>)}
    </svg>
  );
}

export default memo(Cara);
