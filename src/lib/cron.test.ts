import { test } from "node:test";
import assert from "node:assert/strict";
import { CRON_PRESETS, explainCron } from "./cron";

test("explica cada expresión en español", () => {
  const casos: Record<string, string> = {
    "* * * * *": "Cada minuto.",
    "*/5 * * * *": "Cada 5 minutos.",
    "0 * * * *": "Cada hora, en el minuto 0.",
    "0,30 * * * *": "Cada hora, en los minutos 0 y 30.",
    "0 */6 * * *": "Cada 6 horas, en el minuto 0.",
    "0 9 * * *": "A las 09:00, todos los días.",
    "30 9,18 * * 1-5": "A las 09:30 y 18:30, de lunes a viernes.",
    "*/15 9-17 * * 1-5": "Cada 15 minutos, de las 09:00 a las 17:59, de lunes a viernes.",
    "0 9-17 * * *": "Cada hora, de las 09:00 a las 17:00.",
    "0 0 10 * *": "A las 00:00, el día 10 de cada mes.",
    "0 0 1,15 * *": "A las 00:00, los días 1 y 15 de cada mes.",
    "0 0 1 1 *": "A las 00:00, el día 1, en enero.",
    "0 8 * * 0,6": "A las 08:00, los domingos y sábados.",
    "0 8 1 * 1": "A las 08:00, el día 1 de cada mes o los lunes.",
    "0 8 * 1-3 *": "A las 08:00, todos los días, de enero a marzo.",
  };
  for (const [expr, frase] of Object.entries(casos)) assert.equal(explainCron(expr), frase, expr);
  for (const { expr } of CRON_PRESETS) assert.doesNotMatch(explainCron(expr), /undefined|NaN|\*|inválida/, expr);
  assert.match(explainCron("61 * * * *"), /inválida/);
});
