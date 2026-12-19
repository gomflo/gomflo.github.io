import type { Wheel } from "@/lib/tinmarin/estado";

// Los colores también identifican las filas del editor, el acta y el confeti.
export const themes = [
  { name: "Verbena", colors: ["#ffdb58", "#ff8da8", "#8ac8ff", "#81dfb0", "#ff995e", "#c6adff", "#ff7670", "#65ded6"] },
  { name: "Noche de feria", colors: ["#232456", "#ffd054", "#653e94", "#ff90a4", "#2e488f", "#89d8f6", "#4d2988", "#9cf0cf"] },
  { name: "Limón y sal", colors: ["#d9f059", "#2c6150", "#ffbe5f", "#b6e4c0", "#387993", "#ffefd1"] },
  { name: "Agua fresca", colors: ["#ff869b", "#fcebc3", "#d63248", "#ffa784", "#92253c", "#ffb9cf"] },
  { name: "Mar abierto", colors: ["#173e63", "#6ed9cc", "#4a69b3", "#b4e7ff", "#1b637b", "#f6e7bc"] },
  { name: "Tinta y papel", colors: ["#202028", "#fff9e9", "#42424e", "#e2ded6"] },
];
export const feria = { tinta: "#201e26" };

export const paletteFor = (wheel: Wheel) => wheel.customColors ?? (themes[wheel.theme] ?? themes[0]).colors;

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Incluso con una paleta personalizada, mantener al menos 4.5:1 en texto pequeño.
const inkThreshold = 4.5 * (luminance(feria.tinta) + .05);
export function sobre(color: string) {
  const light = luminance(color) + .05;
  if (light >= inkThreshold) return feria.tinta;
  return light > 1.05 / 4.5 ? "#000000" : "#ffffff";
}
export const DISPLAY = '"Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif';
export const TEXTO = '"DM Sans", ui-sans-serif, system-ui, sans-serif';
