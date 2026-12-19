// Cada guía abre la herramienta adecuada y también sirve como destino para compartir.
import type { Preset } from "../lib/tinmarin/estado";

export type Guia = { slug: string; nombre: string; resumen: string; preset: Preset };
export const guias: Guia[] = [
  {
    slug: "rifas-de-empresa",
    nombre: "Rifas de empresa",
    resumen: "Importa el Excel del equipo, proyecta los premios y llévate la lista de ganadores.",
    preset: "oficina",
  },
  {
    slug: "ruleta-de-numeros",
    nombre: "Ruleta de números",
    resumen: "Sortea boletos del 1 al 100 o elige tu propio rango, con saltos y ceros a la izquierda.",
    preset: "numeros",
  },
  {
    slug: "ruleta-si-o-no",
    nombre: "Ruleta de sí o no",
    resumen: "Dos respuestas y la misma probabilidad para cada una. Gira para decidir.",
    preset: "siono",
  },
  {
    slug: "sortear-sin-repetir",
    nombre: "Sortear sin repetir",
    resumen: "Elige varios ganadores o reparte turnos sin que le toque dos veces a la misma persona.",
    preset: "turnos",
  },
  {
    slug: "equipos-al-azar",
    nombre: "Equipos al azar",
    resumen: "Divide al grupo en equipos de tamaño parecido y descarga el reparto.",
    preset: "equipos",
  },
  {
    slug: "elegir-alumno-al-azar",
    nombre: "Elegir alumno al azar",
    resumen: "Guarda una lista por grupo y elige a quién le toca pasar al pizarrón.",
    preset: "clase",
  },
  {
    slug: "sorteo-whatsapp-instagram",
    nombre: "Sorteo por WhatsApp o Instagram",
    resumen: "Limpia los nombres repetidos, gira en vivo y comparte el resultado en el grupo.",
    preset: "redes",
  },
  {
    slug: "intercambio-navideno",
    nombre: "Intercambio navideño y posada",
    resumen: "Define el orden de los regalos robados o rifa los obsequios de la posada.",
    preset: "posada",
  },
  {
    slug: "amigo-secreto",
    nombre: "Amigo secreto",
    resumen: "Reparte los papelitos en un solo teléfono y decide con la ruleta quién entrega primero.",
    preset: "intercambio",
  },
];
