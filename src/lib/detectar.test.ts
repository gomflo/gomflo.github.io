import { test } from "node:test";
import assert from "node:assert/strict";
import { detectar } from "./detectar";

const primera = (t: string, hoy?: Date) => detectar(t, hoy).respuestas[0];

test("reconoce cada formato y lo pone primero", () => {
  const casos: [string, string, RegExp][] = [
    ["002010077777777771", "validar-clabe", /válida y es de/],
    ["002 010 07777777777 2", "validar-clabe", /debería ser 1/],
    ["eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.x", "decodificar-jwt", /"sub":"123"/],
    ['{"a":1,"b":[2]}', "formatear-json", /2 claves/],
    ['{"a":1,', "formatear-json", /error de sintaxis/],
    ["#e5007d", "conversor-colores", /oklch/],
    ["rgb(229 0 125)", "conversor-colores", /#e5007d/i],
    ["*/5 * * * *", "conversor-cron", /5 minutos/],
    ["https://gomflo.dev/?a=1&b=2", "codificar-url", /2 parámetros/],
    ["hola%20mundo", "codificar-url", /^hola mundo$/],
    ["1766345000", "timestamp-unix", /2025/],
    ["01001000 01101111", "texto-a-binario", /^Ho$/],
    ["... --- ...", "codigo-morse", /^SOS$/],
    ["MMXXVI", "numeros-romanos", /^2026$/],
    ["$15,000", "calculadora-iva", /17,400\.00 con IVA/],
    ["SG9sYSwgTcOpeGljbw==", "base64-texto", /^Hola, México$/],
    ["pera\nmanzana\nuva", "ordenar-lista", /^manzana, pera, uva$/],
    ["¡Hola, México!", "contar-caracteres", /14 caracteres, 2 palabras/],
  ];
  for (const [entrada, slug, valor] of casos) {
    const r = primera(entrada);
    assert.equal(r.slug, slug, entrada);
    assert.match(r.valor, valor, entrada);
  }
});

test("cuenta días hábiles desde hoy, en los dos sentidos", () => {
  const hoy = new Date(2026, 11, 21); // lunes
  assert.equal(primera("24/12/2026", hoy).valor, "Faltan 3 días hábiles");
  assert.equal(primera("2026-12-18", hoy).valor, "Pasaron 1 día hábil");
  assert.equal(primera("21/12/2026", hoy).valor, "Es hoy");
  assert.notEqual(primera("31/02/2027", hoy).slug, "dias-habiles");
});

test("una cantidad da también letra y romano; un texto común no se confunde", () => {
  assert.deepEqual(detectar("2026").respuestas.slice(0, 3).map((r) => r.slug), ["calculadora-iva", "numeros-a-letras", "numeros-romanos"]);
  assert.equal(detectar("¿qué hago hoy?").exacta, false);
  assert.equal(detectar("contraseña").exacta, false);
  assert.equal(detectar("   ").respuestas.length, 0);
});
