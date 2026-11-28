/**
 * Analiza el calendario y propone mejoras concretas.
 *
 *   node scripts/analizar.mjs --config config/mi-marca.json
 *   node scripts/analizar.mjs --config ... --desde 2026-11-01 --hasta 2026-12-31
 */

import { loadConfig, createClient, rangoUtc, leerRegistro, arg, exigir } from "../lib/core.mjs";

const cfg = loadConfig(exigir(arg("config"), "falta --config"));
const hoy = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
const desde = arg("desde", iso(new Date(hoy.getTime() - 30 * 86400000)));
const hasta = arg("hasta", iso(new Date(hoy.getTime() + 30 * 86400000)));

const client = createClient(cfg);
await client.init();

const { fromDate, toDate } = rangoUtc(desde, hasta, cfg.marca.offsetHoras ?? -3);
const { datos } = await client.call("getScheduledPosts", {
  brandId: String(cfg.marca.id),
  fromDate,
  toDate,
  timezone: cfg.marca.zona,
});
const posts = datos?.data || [];

const sugerencias = [];
const ahora = new Date();

// Estados
const fallidos = posts.filter((p) => (p.providers || []).some((x) => /ERROR|FAIL/i.test(x.status || "")));
if (fallidos.length) {
  sugerencias.push(`Hay ${fallidos.length} publicación(es) con error de Meta/Google. Revisá esas piezas en el planificador.`);
}

// Huecos
const dias = new Map();
for (const p of posts) {
  const d = (p.publicationDate?.dateTime || "").slice(0, 10);
  if (d) dias.set(d, (dias.get(d) || 0) + 1);
}
const publicados = posts.filter((p) => (p.providers || []).every((x) => /PUBLISHED/i.test(x.status || "")));
if (publicados.length >= 3) {
  const fechas = publicados.map((p) => new Date(p.publicationDate.dateTime)).sort((a, b) => a - b);
  const difs = [];
  for (let i = 1; i < fechas.length; i++) difs.push((fechas[i] - fechas[i - 1]) / 86400000);
  const media = difs.reduce((a, b) => a + b, 0) / (difs.length || 1);
  if (media > 3) sugerencias.push(`Publicás cada ${media.toFixed(1)} días en promedio. Para mantener alcance conviene no pasar de 2-3 días.`);
  const maxGap = Math.max(...difs);
  if (maxGap >= 4) sugerencias.push(`Hubo un hueco de ${maxGap.toFixed(0)} días sin publicar.`);
}

// Futuro vacío
const futuros = posts.filter((p) => new Date(p.publicationDate?.dateTime) > ahora);
if (futuros.length === 0) {
  sugerencias.push("No hay nada programado a futuro: el calendario queda vacío.");
} else if (futuros.length === 1) {
  sugerencias.push("Sólo hay una publicación programada: conviene dejar la semana armada.");
}

// Repetición de gráficas
const reg = cfg.registro ? leerRegistro(cfg.registro) : [];
const conteo = new Map();
for (const f of reg) {
  const g = (f.grafica || "").trim();
  if (!g || g.includes("detectada")) continue;
  conteo.set(g, (conteo.get(g) || 0) + 1);
}
const repetidas = [...conteo.entries()].filter(([, n]) => n > 1);
if (repetidas.length) {
  sugerencias.push(`Gráficas repetidas: ${repetidas.map(([g, n]) => `${g} (${n})`).join(", ")}.`);
}

// Redes faltantes
const usadas = new Set();
for (const p of posts) for (const x of p.providers || []) usadas.add(x.network);
const sinUsar = cfg.redes.filter((r) => !usadas.has(r));
if (sinUsar.length) sugerencias.push(`Redes configuradas sin publicar en el período: ${sinUsar.join(", ")}.`);

// Mejor horario de la próxima semana
const nombres = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
try {
  const red = cfg.redes.find((r) => ["instagram", "facebook"].includes(r)) || "instagram";
  const { datos: bt } = await client.call("getBestTimeToPostByNetwork", {
    brandId: String(cfg.marca.id),
    socialNetwork: red,
    fromDate,
    toDate,
    timezone: cfg.marca.zona,
  });
  const filas = bt?.data || [];
  if (filas.length) {
    console.log(`\nMejor horario para ${red} en los próximos 7 días:`);
    for (let i = 0; i < 7; i++) {
      const f = new Date(ahora.getTime() + i * 86400000);
      const dow = f.getDay() === 0 ? 7 : f.getDay(); // Metricool: 1=lunes … 7=domingo
      const fila = filas.find((x) => Number(x.dayOfWeek) === dow);
      if (!fila) continue;
      const top = [...(fila.bestTimesByHour || [])].sort((a, b) => b.value - a.value).slice(0, 3);
      console.log(
        `  ${nombres[f.getDay()].padEnd(10)} ${f.toISOString().slice(0, 10)}  ->  ${top.map((t) => `${String(t.hourOfDay).padStart(2, "0")}:00`).join("  ")}`,
      );
    }
  }
} catch (e) {
  console.log(`\n(no se pudo calcular el mejor horario: ${e.message})`);
}

console.log(`\n== Resumen ${desde} → ${hasta} ==`);
console.log(`   publicaciones: ${posts.length} (publicadas: ${publicados.length}, futuras: ${futuros.length})`);
if (sugerencias.length) {
  console.log(`\n== Sugerencias ==`);
  for (const s of sugerencias) console.log(`   - ${s}`);
} else {
  console.log(`\n   Sin observaciones: el calendario está sano.`);
}
console.log("");
