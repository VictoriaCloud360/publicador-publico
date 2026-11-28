/**
 * Conecta una cuenta de Metricool (OAuth). Se corre UNA sola vez por cuenta.
 *
 *   node scripts/conectar.mjs --config config/mi-marca.json
 *   node scripts/conectar.mjs --config config/mi-marca.json --run --bridge "C:\ruta\.mcp-bridge"
 *
 * Sin --run imprime los pasos exactos. Con --run intenta ejecutar el puente,
 * que abre tu navegador para que autorices con tu cuenta de Metricool.
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { spawn } from "node:child_process";
import { loadConfig, findTokensFile, arg, exigir } from "../lib/core.mjs";

const cfg = loadConfig(exigir(arg("config"), "falta --config"));
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", "..");
const bridge = arg("bridge", path.join(RAIZ, ".mcp-bridge"));
const ejecutar = Boolean(arg("run", false));

const proxy = path.join(bridge, "node_modules", "mcp-remote", "dist", "proxy.js");

console.log(`\n== Conexión con Metricool: ${cfg.proyecto} ==\n`);

const yaConectado = findTokensFile(cfg.auth.configDir);
if (yaConectado) {
  console.log(`Ya hay credenciales en:\n   ${yaConectado}`);
  console.log(`\nSi querés reautorizar (otra cuenta), borrá esa carpeta y volvé a correr este script.\n`);
  process.exit(0);
}

fs.mkdirSync(cfg.auth.configDir, { recursive: true });

const pasos = [];
if (!fs.existsSync(proxy)) {
  pasos.push(
    `1) Instalar el puente OAuth (una sola vez), con Node y pnpm ya instalados:`,
    `   pnpm add mcp-remote --dir "${bridge}" --node-linker=hoisted`,
    ``,
  );
}
pasos.push(
  `2) Ejecutar el puente (abre el navegador para autorizar):`,
  `   set MCP_REMOTE_CONFIG_DIR=${cfg.auth.configDir}`,
  `   node "${proxy}" https://ai.metricool.com/mcp`,
  ``,
  `3) En el navegador: entrá con tu cuenta de Metricool y apretá "Autorizar".`,
  `   Tenés que terminar en una página de 127.0.0.1 (la del callback).`,
  ``,
  `4) Volver a correr el diagnóstico:`,
  `   node scripts/doctor.mjs --config ${cfg.__path}`,
);

if (!ejecutar) {
  console.log("Pasos:\n");
  for (const l of pasos) console.log(l);
  console.log(`\nCuando termines, la conexión queda guardada y no se repite.\n`);
  process.exit(0);
}

if (!fs.existsSync(proxy)) {
  console.error("ERROR: falta el puente mcp-remote. Instalalo primero (paso 1).");
  process.exit(1);
}

console.log("Abriendo el flujo de autorización...\n");
const hijo = spawn(process.execPath, [proxy, "https://ai.metricool.com/mcp"], {
  env: { ...process.env, MCP_REMOTE_CONFIG_DIR: cfg.auth.configDir },
  stdio: "inherit",
});

hijo.on("exit", (code) => {
  const ok = findTokensFile(cfg.auth.configDir);
  if (ok) {
    console.log(`\nOK  credenciales guardadas en ${ok}`);
    console.log(`    Verificá con: node scripts/doctor.mjs --config ${cfg.__path}\n`);
  } else {
    console.log(`\nNo se guardaron credenciales (código ${code}). Probá de nuevo o seguí los pasos a mano.\n`);
    process.exit(1);
  }
});
