import { test } from "node:test";
import assert from "node:assert/strict";
import { fromRows, fromText, csvText, historyCSV, importFile, pack, readLink, shareLink, unpack } from "./tinmarin/archivos";
import {
  absentWinner, atDraw, availableWinners, createWheel, drawSeveral, finishDraw, historyFor, isExample, numberRange, participants, readData,
  replaceEntries, restart, shuffled, starterData, switchWheel, teams, total, uniqueEntries, withoutWinner,
  type Data, type Participant,
} from "./tinmarin/estado";
import { angleAt, createPlan, indexUnderPointer, layout, rotationFor } from "./tinmarin/rueda";
import { exchange, listHash, parseSeedCode, pick, seedCode } from "./tinmarin/sorteo";

const sample = ["Luz", "Peña, José", "¡México! ☀️", "R. Pérez", "Gaby"].map((label, i) => ({ label, weight: [1, 4, 2, 7, 1][i] }));
const listed = (entries: Participant[] = sample) => replaceEntries(starterData(), entries, false);
const draw = async (data: Data, seed = 0n) => {
  const slices = layout(data.wheel.entries, 8);
  const { index } = pick(seed, slices.map(e => e.weight));
  return finishDraw(data, slices, index, seed, await listHash(slices), "#ffdb58", 1777777777000);
};

// Valores de referencia calculados con FairDraw.kt de la aplicación Android.
test("el mismo código y los mismos boletos eligen la misma posición que en Android", async () => {
  assert.equal(await listHash(sample), "3CD6C19105D1");
  const vectors: [string, number, number][] = [
    ["0000-0000-0000-0000", 3, 0.45070016384124756],
    ["FFFF-FFFF-FFFF-FFFF", 3, 0.7970699667930603],
    ["0123-4567-89AB-CDEF", 0, 0.7403294444084167],
    ["8000-0000-0000-0000", 3, 0.6924766302108765],
    ["0000-0000-1CD2-50FF", 1, 0.2824605405330658],
  ];
  for (const [code, index, fraction] of vectors) {
    const seed = parseSeedCode(code.toLowerCase().replaceAll("-", " "))!;
    assert.equal(seedCode(seed), code);
    assert.deepEqual(pick(seed, sample.map(e => e.weight)), { index, fraction });
  }
  assert.equal(seedCode(-1n), "FFFF-FFFF-FFFF-FFFF");
  assert.equal(parseSeedCode("XYZ123"), null);
  assert.notEqual(await listHash([...sample].reverse()), await listHash(sample));
  assert.notEqual(await listHash(participants(sample.map(e => e.label))), await listHash(sample));
  assert.throws(() => pick(0n, []));
});

test("10,000 participantes conservan la huella de la app y el puntero correcto con ambos sentidos de giro", async () => {
  const rows = Array.from({ length: 10000 }, (_, i) => ({ id: i, label: "Participante " + (i + 1), weight: i % 13 + 1 }));
  assert.equal(await listHash(rows), "AA5C6D456E6B");
  rows[0].weight = 999;
  const slices = layout(rows, 8);
  const last = slices.at(-1)!;
  assert.equal(last.start + last.sweep, 360);
  for (let i = 0; i < rows.length; i += 17) {
    for (const fling of [-1200, 0, 2500]) {
      const plan = createPlan(201.2, rotationFor(slices, i, .14), fling, 5, .8);
      assert.equal(indexUnderPointer(slices, angleAt(plan, plan.duration)), i);
    }
  }
});

test("nombres pegados desde chat, listas numeradas y columnas de hojas de cálculo", () => {
  assert.deepEqual(fromText("\ufeff1. Ana\r\n2) Beto\n • Zoé\n[x] 3- Camilo"), participants(["Ana", "Beto", "Zoé", "Camilo"]));
  assert.deepEqual(fromText("Nombre\nPeña, José\nLuz"), participants(["Peña, José", "Luz"]));
  assert.deepEqual(fromText("Ana, Beto, Sofía"), participants(["Ana", "Beto", "Sofía"]));
  assert.deepEqual(fromText("Luz\t2\nPeña, José\t3"), [{ label: "Luz", weight: 2 }, { label: "Peña, José", weight: 3 }]);
  assert.deepEqual(fromRows([["Folio", "Boletos", "Nombre", "Otro"], ["001", 999, "Andrés", 9]]), [{ label: "Andrés", weight: 999 }]);
  assert.deepEqual(fromRows([["  001 ", 1], [null, ""], ["002", null]]), participants(["001", "002"]));
  assert.deepEqual(fromRows([["Ana", "Beto", "Celeste"]]), participants(["Ana", "Beto", "Celeste"]));
  for (const weight of [0, -1, 1.5, 1000, "texto", "1e2"]) {
    assert.throws(() => fromRows([["Nombre", "Boletos"], ["A", weight]]), /Fila 2/);
  }
  assert.throws(() => fromRows([["A","B","C"],[1,2,3]]), /encabezados/);
});

test("CSV conserva acentos, comillas, alias y boletos, y protege celdas interpretables como fórmulas", async () => {
  const rows = [["Nombre", "Boletos"], ["Peña, \"Luz\"", 4], ["@ana", 1], ["=2+2", 1], [" +123", 1], ["María  José", 2]];
  const csv = csvText(rows);
  assert.match(csv, /^\ufeff/);
  assert.match(csv, /"'@ana"/);
  assert.match(csv, /"'=2\+2"/);
  assert.match(csv, /"' \+123"/);
  const values = await importFile(new File([csv], "lista.csv"));
  assert.deepEqual(values.at(-1), { label: "María  José", weight: 2 });
  assert.deepEqual(values.slice(0, 3), [{ label: 'Peña, "Luz"', weight: 4 }, { label: "@ana", weight: 1 }, { label: "=2+2", weight: 1 }]);
  await assert.rejects(importFile(new File(["abc"], "lista.xls")), /xlsx/);
  await assert.rejects(importFile(new File([new Uint8Array(5_000_001)], "lista.csv")), /5 MB/);
});

test("rangos con ceros, valores extremos, paso positivo y límites de tamaño", () => {
  assert.deepEqual(numberRange("001", "007", "2"), participants(["001", "003", "005", "007"]));
  assert.equal(numberRange("0", "9999").length, 10000);
  assert.equal(numberRange("999999999999999", "999999999999999")[0].label, "999999999999999");
  for (const args of [["1","10001"], ["10","2"], ["1","20","0"], ["-1","10"], ["1.5","4"], ["1","1e3"], ["0","9007199254740992"]]) {
    assert.throws(() => numberRange(args[0], args[1], args[2]));
  }
  const full = listed(numberRange("1", "10000"));
  assert.throws(() => replaceEntries(full, sample, true), /10,000/);
  assert.equal(full.wheel.entries.length, 10000);
});

test("reemplazar una muestra funciona tras mezclar, girar o retirar un ganador", async () => {
  const data = starterData("oficina");
  data.wheel.entries = shuffled(data.wheel.entries);
  const after = await draw(data);
  assert(isExample(after.wheel));
  const real = replaceEntries(after, sample, false);
  assert(!isExample(real.wheel));
  assert.equal(real.wheel.awarded, 0);
  assert.equal(real.wheel.prizes.length, 3);
  assert.deepEqual(historyFor(real, "round"), []);
  assert.equal(historyFor(real, "wheel").length, 1);
  assert(!isExample(starterData("numeros").wheel));
});

test("sin repetir retira todas las filas del mismo nombre, conserva sus boletos y reconstruye cada acta", async () => {
  const rows = [...sample, { label: "r. PÉREZ", weight: 1 }];
  let data = listed(rows);
  data.wheel.removeWinner = true;
  data.wheel.prizes = ["Audífonos", "Libro", "Cafetera"];
  for (let i = 0; i < 3; i++) data = await draw(data, BigInt(i));
  assert.deepEqual(data.history.map(r => r.prize), ["Cafetera", "Libro", "Audífonos"]);
  assert.deepEqual(data.history.map(r => r.place), [3, 2, 1]);
  assert.equal(new Set(data.history.map(r => r.winnerLabel.toLowerCase())).size, 3);
  for (const r of data.history) {
    const active = atDraw(data.wheel, r);
    assert.equal(await listHash(active), r.hash);
    assert.equal(total(active), r.tickets);
    assert.equal(active[pick(parseSeedCode(r.seed)!, active.map(x => x.weight)).index].id, r.winnerId);
  }
  const manual = withoutWinner(listed(rows).wheel, "R. Pérez", 77);
  assert.equal(manual.entries.filter(e => e.removedAt === 77).length, 2);
  assert.equal(uniqueEntries(manual.entries).length, rows.length - 1);
  const reset = restart(data.wheel, data.nextId);
  assert(!reset.entries.some(e => e.removed || e.removedAt));
  assert.equal(reset.awarded, 0);
  assert.equal(total(reset.entries), total(rows));
  for (const r of data.history) {
    assert.equal(await listHash(atDraw(reset, r, data.history)), r.hash);
  }
});

test("ruletas y rondas independientes, actas en orden de entrega y sin mezclar otros sorteos en la descarga", async () => {
  let data = await draw(listed(participants(["Primera"])));
  const saved = data.wheel;
  data = await draw(replaceEntries(createWheel(data), participants(["Otra"]), false));
  data.wheel = restart(data.wheel, data.nextId);
  data = await draw(replaceEntries(data, participants(["Nueva"]), false));
  assert.deepEqual(historyFor(data, "round").map(r => r.winnerLabel), ["Nueva"]);
  assert.deepEqual(historyFor(data, "wheel").map(r => r.winnerLabel), ["Nueva", "Otra"]);
  assert.equal(historyFor(data, "all").length, 3);
  const csv = historyCSV(historyFor(data, "wheel"));
  assert(!csv.includes("Primera"));
  assert(csv.indexOf('"Otra"') < csv.indexOf('"Nueva"'));
  assert.equal(switchWheel(data, saved).wheel.id, saved.id);
  assert.notEqual(createWheel(data, undefined, saved).wheel.entries[0].id, saved.entries[0].id);
  for (let i = 0; i < 501; i++) data = finishDraw(data, layout(data.wheel.entries, 8), 0, 1n, "", "#000000");
  assert.equal(data.history.length, 500);
  assert.equal(data.draws, 504);
});

test("la versión anterior migra sin perder el historial, la lista ni los ajustes", async () => {
  const base = await draw(listed());
  const old = JSON.stringify({ ...base, wheel: { entries: base.wheel.entries, name: "Mi salón", removeWinner: true }, sound: false, saved: undefined });
  const migrated = readData(old);
  assert.equal(migrated.wheel.name, "Mi salón");
  assert.equal(migrated.sound, false);
  assert.deepEqual(migrated.wheel.entries,base.wheel.entries);
  assert.equal(historyFor(migrated, "round")[0].hash,base.history[0].hash);
  const guide = readData(old, "numeros");
  assert.equal(guide.saved[0].name,"Mi salón");
  assert.equal(guide.wheel.entries.length,100);
  const another = readData(JSON.stringify(guide), "oficina");
  const repeat = readData(JSON.stringify(another), "numeros");
  assert.equal(repeat.wheel.id,guide.wheel.id);
  assert.equal(repeat.saved.length,2);
});

test("el enlace solo lleva participantes activos y premios pendientes, incluso con Unicode", async () => {
  const d = listed();
  d.wheel.logo = "data:image/png;base64,abc";
  d.wheel.name = "Rifa 🌻";
  d.wheel.prizes = ["Entregado", "Otro premio"];
  d.wheel.removeWinner = true;
  const { wheel, history } = await draw(d);
  const link = shareLink(wheel,"https://gomflo.dev")!;
  const url = new URL(link);
  assert.equal(url.search, "");
  assert.equal(url.pathname, "/tinmarin/");
  const got = readLink(url.hash.slice(7),6);
  assert.deepEqual(got, unpack(pack(wheel),6));
  assert.equal(got.name,d.wheel.name);
  assert.deepEqual(got.prizes,["Otro premio"]);
  assert(!got.entries.some(e => e.label === history[0].winnerLabel));
  assert(!("logo" in got || "history" in got));
  assert.equal(shareLink(listed(numberRange("1","10000")).wheel,"https://gomflo.dev"),null);
  assert.throws(() => readLink("X".repeat(8001),6));
  for (const values of [[2,"Rifa",0,true,[],["X"]],[1,"",0,true,[],["X"]],[1,"Rifa",6,true,[],["X"]],
    [1,"Rifa",0,true,[],[["X",0]]],[1,"Rifa",0,true,[],["X\nY"]],[1,"Rifa",0,true,[],[["X",2,"extra"]]]]) {
    assert.throws(() => unpack(JSON.stringify(values),6));
  }
});

test("al formar equipos se equilibran los tamaños y cada fila activa participa una vez", () => {
  const rows = listed(numberRange("1","46")).wheel.entries;
  rows[4].removed = true;
  rows[2].weight = 999;
  const result = teams(rows,7);
  assert.equal(result.flat().length,45);
  assert.equal(new Set(result.flat()).size,45);
  assert(!result.flat().includes("5"));
  assert.deepEqual(result.map(g => g.length),[7,7,7,6,6,6,6]);
  for (const n of [1,2.5,46,101,NaN]) assert.throws(() => teams(rows,n));
});

test("el intercambio reproduce SecretExchange.kt y reparte una vez a cada persona sin autoasignaciones", () => {
  assert.deepEqual(exchange(0n, 8), [3,7,0,5,6,2,1,4]);
  for (const size of [2,3,8,21,100,10000]) {
    const order = exchange(-1n, size);
    assert(order.every((j,i) => j !== i && j >= 0 && j < size));
    assert.equal(new Set(order).size, size);
  }
  assert.throws(() => exchange(0n,1));
});

test("un premio sin entregar conserva el acta y el siguiente giro se hace entre los demás", async () => {
  const data = starterData("oficina");
  data.wheel.removeWinner = false;
  const first = await draw(data);
  const returned = absentWinner(first, first.history[0]);
  assert.equal(returned.history[0].absent, true);
  assert.equal(returned.wheel.awarded, 0);
  assert.equal(absentWinner(returned, first.history[0]), returned);
  const second = await draw(returned);
  assert.equal(second.history[0].prize, first.history[0].prize);
  assert.equal(second.history[0].place, first.history[0].place);
  assert.notEqual(second.history[0].winnerLabel, first.history[0].winnerLabel);
  assert.equal(absentWinner(second, first.history[0]), second);
  assert.equal(await listHash(atDraw(second.wheel, first.history[0])), first.history[0].hash);
  assert.match(historyCSV(second.history), /Ausente/);
});

test("el sorteo rápido admite 100 ganadores, valida premios pendientes y deja actas reproducibles", async () => {
  const colors = ["#111111", "#eeeeee", "#55ff44"];
  const start = listed([...numberRange("001","101"), {label:"001",weight:999}]);
  assert.equal(availableWinners(start.wheel), 100);
  await assert.rejects(drawSeveral(start, 101, colors));
  await assert.rejects(drawSeveral(start, 5, colors, AbortSignal.abort()));
  const next = await drawSeveral(start,100,colors);
  assert.equal(start.history.length,0);
  assert(next.wheel.removeWinner);
  assert.equal(new Set(next.history.map(r => r.winnerLabel)).size,100);
  assert.equal(availableWinners(next.wheel),1);
  for (const r of next.history) {
    const active = atDraw(next.wheel,r);
    assert.equal(await listHash(active),r.hash);
    assert.equal(active[pick(parseSeedCode(r.seed)!,active.map(e => e.weight)).index].label, r.winnerLabel);
  }
  const example = starterData("oficina");
  assert.equal(availableWinners(example.wheel),3);
  const awarded = await drawSeveral(example,2,colors);
  assert.deepEqual(awarded.history.map(r => r.prize),["Audífonos","Tarjeta de regalo"]);
  assert.equal(availableWinners(awarded.wheel),1);
  await assert.rejects(drawSeveral(awarded,2,colors));
});

test("los colores personalizados viajan con la ruleta y se validan antes de mostrarse", () => {
  const wheel = { ...starterData().wheel, customColors: ["#123456","#aa1540","#FFBBA0"] };
  assert.deepEqual(unpack(pack(wheel),6).customColors,wheel.customColors);
  for (const bad of [[], ["#000000"], ["red","yellow"], Array(9).fill("#000000"), [42,"#555555"]]) {
    assert.throws(() => unpack(JSON.stringify([1,"Una rifa",bad,false,[],["A","B"]]), 6));
  }
});
