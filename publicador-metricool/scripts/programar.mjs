/**
 * Programa un borrador ya revisado. Exige --confirm: sin eso no toca nada.
 *
 *   node scripts/programar.mjs --config config/mi-marca.json \
 *     --borrador borradores/seg-28.json --confirm
 *
 * Registra el resultado en el CSV de la config.
 */

import fs from "node:fs";
import path from "node:path";
import { loadConfig, createClient, altaEnRegistro, arg, exigir } from "../lib/core.mjs";

const cfg = loadConfig(exigir(arg("config"), "falta --config"));
const ruta = exigir(arg("borrador"), "falta --borrador <archivo.json>");

if (!fs.existsSync(ruta)) {
  console.error(`ERROR: no existe el borrador ${ruta}`);
  process.exit(2);
}

const borrador = JSON.parse(fs.readFileSync(ruta, "utf8"));
const payload = borrador.payload;
if (!payload?.info) {
  console.error("ERROR: el borrador no tiene la forma esperada (falta payload.info).");
  process.exit(2);
}

const info = JSON.parse(payload.info);
console.log(`\n== Publicación a programar ==`);
console.log(`   proyecto : ${cfg.proyecto}`);
console.log(`   fecha    : ${payload.date}`);
console.log(`   redes    : ${info.providers.map((p) => p.network).join(", ")}`);
console.log(`   media    : ${info.media.join(", ")}`);
console.log(`   copy     : ${info.text.length} caracteres`);

if (!arg("confirm", false)) {
  console.log(`\nNo se programó nada. Volvé a ejecutar con --confirm cuando lo apruebes.\n`);
  process.exit(0);
}

const client = createClient(cfg);
await client.init();

let resultado;
try {
  resultado = await client.call("createScheduledPost", payload);
} catch (e) {
  console.error(`\nERROR al programar: ${e.message}\n`);
  process.exit(1);
}

const post = resultado.datos?.data || resultado.datos || {};
const provs = post.providers || [];
const link = (net) => provs.find((p) => p.network === net)?.publicUrl || "";

const fila = {
  creado: new Date().toISOString(),
  fecha_publicacion: post.publicationDate?.dateTime || payload.date,
  estado: provs.map((p) => `${p.network}:${p.status}`).join(" | ") || "programada",
  proyecto: cfg.proyecto,
  marca_id: cfg.marca.id,
  post_id: post.id || "",
  uuid: post.uuid || "",
  grafica: (borrador.imagen || []).join(" + "),
  redes: info.providers.map((p) => p.network).join("+"),
  chars: info.text.length,
  hashtags: (info.text.match(/#\w+/g) || []).length,
  facebook: link("facebook"),
  instagram: link("instagram"),
  gmb: link("gmb"),
  copy: info.text,
};

if (cfg.registro) {
  altaEnRegistro(cfg.registro, fila);
  console.log(`\nRegistrado en ${cfg.registro}`);
}

console.log(`\nOK  publicación programada`);
console.log(`    id   : ${post.id}`);
console.log(`    fecha: ${fila.fecha_publicacion}`);
console.log(`    estado: ${fila.estado}`);
if (post.plannerUrl) console.log(`    planificador: ${post.plannerUrl}`);
console.log(`\nVerificá con:  node scripts/listar.mjs --config ${cfg.__path} --desde <hoy> --hasta <fecha>\n`);
