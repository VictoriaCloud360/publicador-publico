/**
 * Prepara una máquina nueva para usar el publicador.
 *
 *   node scripts/preparar-entorno.mjs
 *   node scripts/preparar-entorno.mjs --ffmpeg     (además baja FFmpeg portable)
 *
 * Qué hace: comprueba Node, instala el puente OAuth de Metricool (mcp-remote)
 * y, si se lo pedís, descarga FFmpeg sin instalarlo en el sistema.
 * No pide ni guarda credenciales: eso se hace después con conectar.mjs.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import https from "node:https";
import { spawnSync } from "node:child_process";
import process from "node:process";

const conFfmpeg = process.argv.includes("--ffmpeg");
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", "..");
const BRIDGE = path.join(RAIZ, ".mcp-bridge");
const FF_DIR = path.join(RAIZ, ".video-skill");

function paso(n, texto) {
  console.log(`\n[${n}] ${texto}`);
}

function ok(texto) {
  console.log(`    OK  ${texto}`);
}

function aviso(texto) {
  console.log(`    !!! ${texto}`);
}

/* ------------------------------------------------------------ 1. Node */
paso(1, "Versión de Node");
const mayor = Number(process.versions.node.split(".")[0]);
if (mayor < 20) {
  aviso(`Node ${process.versions.node} es viejo. Hace falta 20 o superior.`);
  process.exit(1);
}
ok(`Node ${process.versions.node}`);

/* ------------------------------------------- 2. Puente OAuth (mcp-remote) */
paso(2, "Puente OAuth de Metricool (mcp-remote)");
const proxy = path.join(BRIDGE, "node_modules", "mcp-remote", "dist", "proxy.js");

if (fs.existsSync(proxy)) {
  ok(`ya instalado en ${BRIDGE}`);
} else {
  fs.mkdirSync(BRIDGE, { recursive: true });
  const pkg = path.join(BRIDGE, "package.json");
  if (!fs.existsSync(pkg)) {
    fs.writeFileSync(pkg, JSON.stringify({ name: "metricool-bridge", private: true, version: "1.0.0" }, null, 2));
  }
  const pnpm = process.env.npm_execpath && process.env.npm_execpath.endsWith(".mjs") ? process.env.npm_execpath : null;
  console.log("    instalando con pnpm...");
  const args = [
    ...(pnpm ? [pnpm] : []),
    "add",
    "mcp-remote",
    "--dir",
    BRIDGE,
    "--node-linker=hoisted",
  ];
  const r = pnpm
    ? spawnSync(process.execPath, args, { stdio: "inherit" })
    : spawnSync("pnpm", ["add", "mcp-remote", "--dir", BRIDGE, "--node-linker=hoisted"], { stdio: "inherit" });

  if (fs.existsSync(proxy)) ok("instalado");
  else {
    aviso("no se pudo instalar automáticamente.");
    console.log(`    Instalalo a mano:\n      pnpm add mcp-remote --dir "${BRIDGE}" --node-linker=hoisted`);
  }
}

/* ------------------------------------------------------ 3. FFmpeg portable */
if (conFfmpeg) {
  paso(3, "FFmpeg portable (para video)");
  fs.mkdirSync(FF_DIR, { recursive: true });
  const existente = path.join(FF_DIR, "ffmpeg");
  if (fs.existsSync(existente)) {
    ok("ya está descargado");
  } else {
    const url = "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip";
    const zip = path.join(FF_DIR, "ffmpeg.zip");
    console.log(`    bajando ${new URL(url).host} ... (unos 200 MB)`);
    try {
      await descargar(url, zip);
      ok("descargado");
      console.log("    descomprimí el zip en .video-skill\\ffmpeg y agregá su carpeta bin al PATH");
    } catch (e) {
      aviso(`falló la descarga: ${e.message}`);
      console.log(`    Bajalo a mano desde ${url}`);
    }
  }
} else {
  paso(3, "FFmpeg: omitido (usá --ffmpeg si vas a producir video)");
}

/* ------------------------------------------------------------- 4. Cierre */
paso(4, "Siguiente paso");
console.log(`    1. Creá tu configuración:  config/mi-marca.json  (copiá config.example.json)`);
console.log(`    2. Conectá la cuenta:      node scripts/conectar.mjs --config config/mi-marca.json`);
console.log(`    3. Verificá:               node scripts/doctor.mjs --config config/mi-marca.json`);
console.log(`\nLa autorización de Metricool es por cuenta: en cada máquina se hace una vez.\n`);

/* ------------------------------------------------------------------ util */
function descargar(url, destino, saltos = 0) {
  return new Promise((resolve, reject) => {
    if (saltos > 6) return reject(new Error("demasiadas redirecciones"));
    https
      .get(url, { headers: { "User-Agent": "publicador-metricool/1.0" }, timeout: 180000 }, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          res.resume();
          return descargar(new URL(res.headers.location, url).toString(), destino, saltos + 1).then(resolve, reject);
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        const f = fs.createWriteStream(destino);
        res.pipe(f);
        f.on("finish", () => f.close(() => resolve()));
        f.on("error", reject);
      })
      .on("timeout", function () {
        this.destroy(new Error("timeout"));
      })
      .on("error", reject);
  });
}
