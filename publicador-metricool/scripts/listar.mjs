/**
 * Lista publicaciones del planificador.
 *
 *   node scripts/listar.mjs --config config/mi-marca.json --desde 2026-11-20 --hasta 2026-11-30
 *   node scripts/listar.mjs --config ... --json > salida.json
 */

import { loadConfig, createClient, rangoUtc, arg, exigir } from "../lib/core.mjs";

const cfg = loadConfig(exigir(arg("config"), "falta --config"));
const hoy = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
const hace7 = new Date(hoy.getTime() - 7 * 86400000);

const desde = exigir(arg("desde", iso(hace7)), "fecha --desde inválida");
const hasta = exigir(arg("hasta", iso(hoy)), "fecha --hasta inválida");
const soloJson = Boolean(arg("json", false));

const { fromDate, toDate } = rangoUtc(desde, hasta, cfg.marca.offsetHoras ?? -3);

const client = createClient(cfg);
await client.init();
const { datos } = await client.call("getScheduledPosts", {
  brandId: String(cfg.marca.id),
  fromDate,
  toDate,
  timezone: cfg.marca.zona,
});

const posts = (datos?.data || []).sort((a, b) =>
  String(a.publicationDate?.dateTime).localeCompare(String(b.publicationDate?.dateTime)),
);

if (soloJson) {
  console.log(JSON.stringify(posts, null, 2));
  process.exit(0);
}

console.log(`\n${cfg.proyecto} — ${desde} a ${hasta} (${posts.length} publicaciones)\n`);
for (const p of posts) {
  const redes = (p.providers || []).map((x) => `${x.network}:${x.status}`).join(" ");
  const gancho = (p.text || "").split("\n")[0].slice(0, 70);
  console.log(`${p.publicationDate?.dateTime}  [${strings(p)}]  id=${p.id}`);
  console.log(`   ${gancho}`);
  console.log(`   ${redes}\n`);
}

function strings(p) {
  const tipos = new Set();
  if (p.instagramData?.type) tipos.add(`ig:${p.instagramData.type}`);
  if (p.facebookData?.type) tipos.add(`fb:${p.facebookData.type}`);
  if ((p.media || []).length > 1) tipos.add(`carrusel:${p.media.length}`);
  return [...tipos].join(" ") || "post";
}
