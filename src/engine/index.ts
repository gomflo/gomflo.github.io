// Motor de la página de apps para Android (src/motion/android.ts): arranque, reloj de scroll y banderas.
// El resto del sitio se mueve con CSS y no lo carga.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { initScroll } from "./scroll";
import { prefersReducedMotion } from "./env";

export { onScroll } from "./scroll";
export { ease, isTouch, prefersReducedMotion } from "./env";

export type PageFn = (page: { intro: gsap.core.Timeline }) => void;
const pageFns = new Set<PageFn>();

/** Corre fn al arrancar. */
export const onPage = (fn: PageFn) => void pageFns.add(fn);

/** Una vez. `setup` registra lo suyo con onPage antes de que corra. */
export function boot(setup: () => void) {
  const h = document.documentElement.classList;
  h.add("js", "is-booted");
  h.toggle("motion", !prefersReducedMotion());
  initScroll();
  setup();
  const intro = gsap.timeline({ paused: true });
  pageFns.forEach((fn) => fn({ intro }));
  requestAnimationFrame(() => ScrollTrigger.refresh());
  intro.play();
}
