import { useEffect, useImperativeHandle, useRef, type PointerEvent, type Ref } from "react";
import { Flapper, angleAt, createPlan, indexUnderPointer, normalize, rotationFor, velocityAt, type Slice, type SpinPlan } from "@/lib/tinmarin/rueda";
import { choose, plural } from "@/lib/tinmarin/estado";
import { buzz, play, prepareSounds } from "./sonido";
import { Adornos, Carita, Mano } from "./Ilustraciones";
import Cara from "./Cara";

export type Outcome = {
  seed: bigint;
  index: number;
  slices: Slice[];
  plan: SpinPlan;
};

export type RuedaHandle = { spin: () => void };
type Props = {
  ref?: Ref<RuedaHandle>;
  slices: Slice[];
  palette: string[];
  logo?: string;
  enabled: boolean;
  sound: boolean;
  seconds: number;
  onStart: (outcome: Outcome) => void;
  onResult: (outcome: Outcome) => void;
};
type Drag = { id: number; angle: number; travel: number; at: number; speed: number; x: number; y: number };

// El disco está en el HTML inicial. Durante el giro solo cambian dos transformaciones
// y el texto del puntero. React no vuelve a dibujar la lista en cada cuadro.
export default function Rueda({ ref, slices, palette, logo, enabled, sound, seconds, onStart, onResult }: Props) {
  const disc = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLSpanElement>(null);
  const current = useRef<HTMLOutputElement>(null);
  const initial = slices.length ? -slices[0].sweep * (slices.length === 8 ? .26 : .5) : 0;
  const state = useRef({
    rotation: initial, flapper: new Flapper(), spinning: false, raf: 0, lastSound: 0, lastHaptic: 0, pointer: -1,
  });
  const drag = useRef<Drag | null>(null);
  const liveSound = useRef(sound);
  liveSound.current = sound;

  function draw() {
    const s = state.current;
    if (disc.current) disc.current.style.transform = `rotate(${s.rotation}deg)`;
    if (hand.current) hand.current.style.transform = `rotate(${s.flapper.angle * .62}deg)`;
  }

  // Reorientar solo al frenar conserva el movimiento continuo del disco a alta velocidad.
  function orient() {
    disc.current?.querySelectorAll("text[data-angle]").forEach(el => {
      const angle = Number(el.getAttribute("data-angle")) + state.current.rotation;
      const flip = Math.cos(angle * Math.PI / 180) < -0.001;
      if (flip && !el.hasAttribute("transform")) el.setAttribute("transform", `rotate(180 ${el.getAttribute("x")} 0)`);
      else if (!flip && el.hasAttribute("transform")) el.removeAttribute("transform");
    });
  }

  function tick(speed: number, direction: number, now: number) {
    const s = state.current;
    if (liveSound.current && now - s.lastSound > 32) {
      const fast = Math.min(1, speed / 2600);
      play("tic", 0.86 + 0.5 * fast, 0.5 + 0.36 * fast);
      s.lastSound = now;
    }
    if (liveSound.current && now - s.lastHaptic > 60) {
      s.lastHaptic = now;
      buzz(6);
    }
    s.flapper.kick(speed, direction);
  }

  function spin(fling = 0) {
    const s = state.current;
    if (!enabled || s.spinning || !slices.length) return;
    drag.current = null;
    s.pointer = -1;
    // El indicador ya debe tener nombre al mostrarlo, incluso antes del primer cuadro.
    if (current.current) current.current.textContent = slices[indexUnderPointer(slices, s.rotation)].label;
    if (sound) prepareSounds();
    const { seed, index, fraction } = choose(slices);
    const plan = createPlan(s.rotation, rotationFor(slices, index, fraction), fling, seconds, Math.random());
    const outcome = { seed, index, slices, plan };
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    s.spinning = true;
    onStart(outcome);
    let start = 0, last = 0;
    const frame = (now: number) => {
      if (!start) start = last = now;
      const dt = Math.min(0.035, Math.max(0, (now - last) / 1000));
      last = now;
      const t = calm ? plan.duration + 1 : (now - start) / 1000;
      s.rotation = angleAt(plan, t);
      const at = indexUnderPointer(slices, s.rotation);
      if (s.pointer !== at) {
        s.pointer = at;
        if (current.current) current.current.textContent = slices[at].label;
        if (!calm) tick(Math.abs(velocityAt(plan, t)), Math.sign(plan.distance), now);
        if (t > plan.duration * .6) orient();
      }
      s.flapper.step(dt);
      draw();
      if (t >= plan.duration + 0.36) {
        s.rotation = normalize(s.rotation);
        s.flapper.reset();
        draw();
        orient();
        s.spinning = false;
        onResult(outcome);
      } else s.raf = requestAnimationFrame(frame);
    };
    s.raf = requestAnimationFrame(frame);
  }

  useImperativeHandle(ref, () => ({ spin: () => spin() }));
  useEffect(() => () => cancelAnimationFrame(state.current.raf), []);
  useEffect(() => {
    const s = state.current;
    if (s.spinning) return;
    s.rotation = initial;
    s.flapper.reset();
    s.pointer = -1;
    if (current.current) current.current.textContent = "";
    drag.current = null;
    orient();
    draw();
  }, [slices]);

  function angle(e: PointerEvent<HTMLButtonElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    return Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2) * 180 / Math.PI;
  }
  function down(e: PointerEvent<HTMLButtonElement>) {
    if (!enabled || e.button !== 0 || !e.isPrimary || state.current.spinning) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, angle: angle(e), at: e.timeStamp, speed: 0, travel: 0, x: e.clientX, y: e.clientY };
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    d.travel += Math.hypot(e.clientX - d.x, e.clientY - d.y);
    d.x = e.clientX;
    d.y = e.clientY;
    if (d.travel < 8) return;
    const next = angle(e);
    const delta = normalize(next - d.angle + 180) - 180;
    const dt = Math.max(0.008, (e.timeStamp - d.at) / 1000);
    d.angle = next;
    d.at = e.timeStamp;
    d.speed = 0.65 * delta / dt + 0.35 * d.speed;
    const s = state.current;
    s.rotation += delta;
    const at = indexUnderPointer(slices, s.rotation);
    if (at !== s.pointer) {
      s.pointer = at;
      tick(480, Math.sign(delta), e.timeStamp);
    }
    orient();
    s.flapper.step(Math.min(0.035, dt));
    draw();
  }
  function up(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    state.current.flapper.reset();
    draw();
    if (e.type !== "pointercancel") {
      if (d.travel < 8) spin();
      else if (e.timeStamp - d.at < 120 && Math.abs(d.speed) > 180) spin(d.speed);
    }
  }

  return (
    <div className="tm-escenario">
      <Adornos />
      <button type="button" className="tm-rueda" disabled={!enabled || !slices.length} aria-label={`Girar la ruleta con ${plural(slices.length, "participante", "participantes")}`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onClick={e => { if (e.detail === 0) spin(); }}>
        <span className="tm-marco-disco">
          <span ref={disc} className="tm-rotor" style={{ transform: `rotate(${initial}deg)` }}>
            <Cara rotation={initial} slices={slices} palette={palette}/>
          </span>
        </span>
        {logo ? <img className="tm-logo" src={logo} alt="" draggable={false} /> : <Carita />}
        <span ref={hand} className="tm-mano"><Mano/></span>
      </button>
      <output className="tm-puntero" ref={current} aria-hidden="true" />
    </div>
  );
}
