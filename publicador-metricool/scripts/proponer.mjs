/**
 * Arma un BORRADOR. Nunca publica nada.
 *
 *   node scripts/proponer.mjs --config config/mi-marca.json \
 *     --copy "D:\copies\seguridad.txt" \
 *     --imagen "D:\graficas\SEG_1.png" \
 *     --fecha 2026-11-28T12:00:00 --subir \
 *     --salida borradores/seg-28.json
 *
 * Opcionales:
 *   --imagen     repetible (más de una = carrusel)
 *   --tipo       post | story | reel   (por defecto post)
 *   --redes      "facebook,instagram,gmb"
 *   --subir      aloja la imagen en un hosting temporal (Metricool exige URL pública)
 *   --texto      pasar el copy en línea en lugar de --copy
 */

import fs from "node:fs";
import { loadConfig, arg, exigir, relacionCumple } from "../lib/core.mjs";
import { armarPayload, guardarBorrador } from "../lib/armar.mjs";
import { subirArchivo } from "./subir-imagen.mjs";

const cfg = loadConfig(exigir(arg("config"), "falta --config"));

let texto = arg("texto");
if (!texto || texto === true) {
  const archivo = exigir(arg("copy"), "falta --copy <archivo.txt> o --texto \"...\"");
  if (!fs.existsSync(archivo)) {
    console.error(`ERROR: no existe el archivo de copy: ${archivo}`);
    process.exit(2);
  }
  texto = fs.readFileSync(archivo, "utf8");
}
texto = texto.replace(/\r\n/g, "\n").trim();

const imagenes = [];
for (let i = 0; i < process.argv.length; i++) {
  if (process.argv[i] === "--imagen" && process.argv[i + 1] && !process.argv[i + 1].startsWith("--")) {
    imagenes.push(process.argv[i + 1]);
  }
}
if (!imagenes.length) {
  console.error("ERROR: falta --imagen <ruta o URL>");
  process.exit(2);
}

const tipo = String(arg("tipo", "post")).toLowerCase();
const redes = String(arg("redes", cfg.redes.join(",")))
  .split(",")
  .map((r) => r.trim())
  .filter(Boolean);

const media = [];

// Las historias de Instagram exigen 9:16 exacto (0.5625).
if (tipo === "story") {
  for (const img of imagenes) {
    if (/^https?:\/\//i.test(img)) continue;
    const chk = relacionCumple(img, 9 / 16, 0.01);
    if (chk.ok === false) {
      console.error(
        `ERROR: una historia necesita formato 9:16. "${img.split(/[\\/]/).pop()}" es ${chk.motivo}.` +
          `\n       Generá la pieza con: python scripts/generar-historia.py --marca marca/ejemplo.json --params <archivo.json>`,
      );
      process.exit(2);
    }
  }
}

for (const img of imagenes) {
  if (/^https?:\/\//i.test(img)) {
    media.push(img);
  } else if (!fs.existsSync(img)) {
    console.error(`ERROR: no existe la imagen: ${img}`);
    process.exit(2);
  } else if (arg("subir", false)) {
    process.stdout.write(`   subiendo ${img.split(/[\\/]/).pop()}... `);
    const url = await subirArchivo(img);
    console.log(url);
    media.push(url);
  } else {
    console.error(
      `ERROR: "${img.split(/[\\/]/).pop()}" es un archivo local y Metricool sólo acepta URLs públicas.\n` +
        `       Agregá --subir, o pasá una URL https.`,
    );
    process.exit(2);
  }
}

let armado;
try {
  armado = armarPayload(cfg, { texto, media, fecha: exigir(arg("fecha"), "falta --fecha"), redes, tipo, alt: arg("alt", "") });
} catch (e) {
  if (e.validacion) {
    console.log(`\n== Validación del copy ==`);
    for (const x of e.validacion.errores) console.log(`   ERROR  ${x}`);
    for (const a of e.validacion.avisos) console.log(`   AVISO  ${a}`);
    console.log(`\nNo se generó el borrador.\n`);
    process.exit(1);
  }
  console.error(`ERROR: ${e.message}`);
  process.exit(2);
}

const v = armado.validacion;
console.log(`\n== Validación del copy ==`);
console.log(`   ${v.chars} caracteres · ${v.hashtags} hashtags`);
for (const a of v.avisos) console.log(`   AVISO  ${a}`);

const salida = arg("salida") || `borradores/borrador-${Date.now()}.json`;
const ruta = guardarBorrador(cfg, salida, { tipo, imagenes, payload: armado.payload });

console.log(`\n== Borrador armado (NO publicado) ==`);
console.log(`   proyecto : ${cfg.proyecto}`);
console.log(`   fecha    : ${armado.payload.date} (${cfg.marca.zona})`);
console.log(`   tipo     : ${tipo}${imagenes.length > 1 ? ` (carrusel de ${imagenes.length})` : ""}`);
console.log(`   redes    : ${redes.join(", ")}`);
console.log(`   archivo  : ${ruta}`);
console.log(`\n--- copy ---\n${texto}\n`);
console.log(`Para programarlo:  node scripts/programar.mjs --config ${cfg.__path} --borrador ${salida} --confirm\n`);
