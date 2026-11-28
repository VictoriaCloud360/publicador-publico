import fs from "node:fs";
import path from "node:path";

// Marcadores de mojibake escritos con escapes: no dependen de la codificacion del archivo.
const MARCADORES = [
  "\u00c3\u00a1",
  "\u00c3\u00a9",
  "\u00c3\u00ad",
  "\u00c3\u00b3",
  "\u00c3\u00ba",
  "\u00c3\u00b1",
  "\u00c2\u00bf",
  "\u00c2\u00a1",
  "\u00f0\u0178",
  "\u00c3\u0192",
];

const EXT = new Set([".mjs", ".js", ".json", ".py", ".md", ".txt", ".yml", ".yaml"]);
const aplicar = process.argv.includes("--aplicar");

function roto(t) {
  return MARCADORES.some((m) => t.includes(m));
}

function recorrer(dir, acc = []) {
  let entradas;
  try {
    entradas = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entradas) {
    if (e.name === "node_modules" || e.name === ".git" || e.name === "auth" || e.name === ".mcp-bridge" || e.name === "_tmp") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) recorrer(p, acc);
    else if (EXT.has(path.extname(e.name).toLowerCase())) acc.push(p);
  }
  return acc;
}

let arreglados = 0;
let fallidos = 0;

for (const f of recorrer(process.argv[2] || ".")) {
  let texto;
  try {
    texto = fs.readFileSync(f, "utf8");
  } catch {
    continue;
  }
  if (!roto(texto)) continue;

  let actual = texto;
  for (let i = 0; i < 3 && roto(actual); i++) {
    actual = Buffer.from(actual, "latin1").toString("utf8");
  }

  if (roto(actual)) {
    console.log("SIGUE ROTO  " + f);
    fallidos++;
    continue;
  }
  console.log("REPARADO    " + f);
  arreglados++;
  if (aplicar) fs.writeFileSync(f, actual, "utf8");
}

console.log(`\nreparados: ${arreglados} · sin arreglo: ${fallidos}`);
if (!aplicar) console.log("(diagnostico: agrega --aplicar)");
