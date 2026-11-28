/**
 * Diagnóstico: ¿la configuración y la conexión con Metricool funcionan?
 *
 *   node scripts/doctor.mjs --config config/mi-marca.json
 */

import { loadConfig, createClient, findTokensFile, arg, exigir } from "../lib/core.mjs";
import fs from "node:fs";

const cfgPath = exigir(arg("config"), "falta --config <archivo.json>  (ej: --config config/mi-marca.json)");

console.log(`\n== Diagnóstico de "${cfgPath}" ==\n`);

let cfg;
try {
  cfg = loadConfig(cfgPath);
  console.log(`OK  configuración cargada`);
  console.log(`    proyecto        : ${cfg.proyecto}`);
  console.log(`    marca (blogId)  : ${cfg.marca.id}`);
  console.log(`    zona horaria    : ${cfg.marca.zona}`);
  console.log(`    redes           : ${cfg.redes.join(", ")}`);
if (cfg.identidad) {
  if (cfg.identidadDatos) {
    const k = cfg.identidadDatos;
    console.log(`    identidad       : ${k.institucion?.nombre || cfg.identidad} (${cfg.__identidadPath})`);
    console.log(`    colores del kit : ${Object.values(k.colores || {}).map((c) => c.hex).join(" ")}`);
    console.log(`    antiguedad      : ${cfg.antiguedad || "(sin definir en la config)"}`);
  } else {
    console.log(`OJO  identidad "${cfg.identidad}": ${cfg.__identidadError}`);
  }
}
  console.log(`    WhatsApp        : ${cfg.contacto.whatsapp_url}`);
  console.log(`    sitio           : ${cfg.contacto.sitio}`);
} catch (e) {
  console.log(`FALLA  ${e.message}`);
  process.exit(1);
}

// Fuentes
for (const [nombre, dir] of Object.entries(cfg.fuentes || {})) {
  if (!dir) continue;
  const existe = fs.existsSync(dir);
  console.log(`${existe ? "OK  " : "OJO "} carpeta de ${nombre}: ${dir}${existe ? "" : "  (no existe)"}`);
}

// Credenciales
const tokensFile = findTokensFile(cfg.auth.configDir);
if (!tokensFile) {
  console.log(`\nFALLA  Sin credenciales en ${cfg.auth.configDir}`);
  console.log(`       Ejecutá primero:  node scripts/conectar.mjs --config ${cfgPath}`);
  process.exit(1);
}
console.log(`OK   credenciales en ${tokensFile}`);

// Conexión
let client;
try {
  client = createClient(cfg);
  const info = await client.init();
  console.log(`OK   conexión MCP: ${info.name || "?"} v${info.version || "?"}`);
} catch (e) {
  console.log(`\nFALLA  conexión: ${e.message}`);
  process.exit(1);
}

// Herramientas
try {
  const tools = await client.tools();
  console.log(`OK   herramientas disponibles: ${tools.length}`);
  const necesarias = ["getScheduledPosts", "createScheduledPost", "getBrandSettings"];
  const faltan = necesarias.filter((n) => !tools.some((t) => t.name === n));
  if (faltan.length) console.log(`OJO  faltan herramientas esperadas: ${faltan.join(", ")}`);
} catch (e) {
  console.log(`FALLA  listado de herramientas: ${e.message}`);
}

// Marca real en Metricool
try {
  const { datos } = await client.call("getBrandSettings", {});
  const marcas = datos?.data || [];
  const marca = marcas.find((m) => String(m.id) === String(cfg.marca.id));
  if (!marca) {
    console.log(`\nFALLA  la cuenta autorizada no da acceso a la marca ${cfg.marca.id}`);
    console.log(`       marcas visibles: ${marcas.map((m) => `${m.id} (${m.label})`).join(", ") || "ninguna"}`);
    process.exit(1);
  }
  console.log(`\nMarca en Metricool: ${marca.label} (${marca.id})`);
  if (marca.timezone && marca.timezone !== cfg.marca.zona) {
    console.log(`OJO  zona horaria distinta: Metricool dice "${marca.timezone}", la config dice "${cfg.marca.zona}"`);
  } else {
    console.log(`OK   zona horaria coincide`);
  }
  const redes = Object.keys(marca.networksData || {}).filter((k) => !k.endsWith("Ads") && k !== "webData" && k !== "brandSummary");
  console.log(`     redes conectadas en Metricool: ${redes.join(", ")}`);
  const pedidas = cfg.redes.map((r) => (r === "gmb" ? "gbpData" : `${r}Data`));
  const sinConectar = pedidas.filter((p) => !(p in (marca.networksData || {})));
  if (sinConectar.length) console.log(`OJO  pedís publicar en redes no conectadas: ${sinConectar.join(", ")}`);
} catch (e) {
  console.log(`FALLA  consulta de marca: ${e.message}`);
}

// Registro
try {
  const dir = cfg.registro.substring(0, cfg.registro.lastIndexOf("\\"));
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(cfg.registro, "");
  console.log(`OK   registro escribible: ${cfg.registro}`);
} catch (e) {
  console.log(`OJO  registro no escribible: ${e.message}`);
}

console.log("\nListo.\n");
