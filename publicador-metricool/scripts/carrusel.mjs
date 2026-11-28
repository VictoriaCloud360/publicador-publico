/**
 * Carrusel: toma UNA imagen por carrera/familia de una carpeta y arma el borrador.
 *
 *   node scripts/carrusel.mjs --config config/mi-marca.json \
 *     --carpeta "D:\FB-PROYECT\ADS_2027" \
 *     --copy mi-copy.txt --fecha 2026-12-01T12:00:00 --subir
 *
 * Las familias se detectan por el prefijo del nombre: ADM_1.png y ADM_2.png
 * son la misma familia "ADM". Se elige la variante más baja (1 antes que 2)
 * salvo que uses --variante 2.
 */

import fs from "node:fs";
import path from "node:path";
import { loadConfig, arg, exigir } from "../lib/core.mjs";
import { armarPayload, guardarBorrador } from "../lib/armar.mjs";
import { subirArchivo } from "./subir-imagen.mjs";

const cfg = loadConfig(exigir(arg("config"), "falta --config"));
const carpeta = exigir(arg("carpeta"), "falta --carpeta con las imágenes");
const variante = Number(arg("variante", 1));
const maximo = Number(arg("maximo", 10));

if (!fs.existsSync(carpeta)) {
  console.error(`ERROR: no existe la carpeta ${carpeta}`);
  process.exit(2);
}

const archivos = fs
  .readdirSync(carpeta)
  .filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
  .filter((f) => !/thumbs\.db/i.test(f));

const familias = new Map();
for (const archivo of archivos) {
  const m = archivo.match(/^_*([A-Za-z]+)_?(\d+)?/);
  if (!m) continue;
  const familia = m[1].toUpperCase();
  const num = m[2] ? Number(m[2]) : 0;
  if (!familias.has(familia)) familias.set(familia, []);
  familias.get(familia).push({ archivo, num });
}

const elegidas = [];
for (const [familia, lista] of [...familias.entries()].sort()) {
  lista.sort((a, b) => a.num - b.num);
  const candidata = lista.find((x) => x.num === variante) || lista[0];
  if (candidata) elegidas.push({ familia, ...candidata });
}

const seleccion = elegidas.slice(0, maximo);

console.log(`\nCarrusel: ${seleccion.length} de ${elegidas.length} familias (máx ${maximo})`);
for (const s of seleccion) console.log(`   ${s.familia.padEnd(6)} -> ${s.archivo}`);

if (seleccion.length < 2) {
  console.error("\nERROR: hacen falta al menos 2 imágenes de familias distintas para un carrusel.");
  process.exit(2);
}

let texto = arg("texto");
if (!texto || texto === true) {
  const archivo = exigir(arg("copy"), "falta --copy <archivo.txt>");
  texto = fs.readFileSync(archivo, "utf8");
}
texto = texto.replace(/\r\n/g, "\n").trim();

const media = [];
for (const s of seleccion) {
  const ruta = path.join(carpeta, s.archivo);
  if (arg("subir", false)) {
    process.stdout.write(`   subiendo ${s.archivo}... `);
    const url = await subirArchivo(ruta);
    console.log(url);
    media.push(url);
  } else {
    console.error(`ERROR: sin --subir no puedo pasar archivos locales (Metricool exige URLs públicas).`);
    process.exit(2);
  }
}

const redes = String(arg("redes", cfg.redes.join(",")))
  .split(",")
  .map((r) => r.trim())
  .filter(Boolean);

let armado;
try {
  armado = armarPayload(cfg, {
    texto,
    media,
    fecha: exigir(arg("fecha"), "falta --fecha"),
    redes,
    tipo: "post",
    alt: arg("alt", ""),
  });
} catch (e) {
  if (e.validacion) {
    for (const x of e.validacion.errores) console.log(`   ERROR  ${x}`);
    process.exit(1);
  }
  console.error(`ERROR: ${e.message}`);
  process.exit(2);
}

const salida = arg("salida") || `borradores/carrusel-${Date.now()}.json`;
const rutaSalida = guardarBorrador(cfg, salida, {
  tipo: `carrusel (${seleccion.length})`,
  imagenes: seleccion.map((s) => s.archivo),
  payload: armado.payload,
});

console.log(`\n== Borrador de carrusel armado (NO publicado) ==`);
console.log(`   fecha  : ${armado.payload.date}`);
console.log(`   redes  : ${redes.join(", ")}`);
console.log(`   piezas : ${seleccion.map((s) => s.archivo).join(", ")}`);
console.log(`   archivo: ${rutaSalida}\n`);
console.log(`Para programarlo:  node scripts/programar.mjs --config ${cfg.__path} --borrador ${salida} --confirm\n`);
