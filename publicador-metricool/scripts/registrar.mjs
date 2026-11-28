/**
 * Sincroniza el registro local con Metricool: estados y enlaces por red.
 * Sirve para saber qué salió, qué falló y dónde quedó publicado cada cosa.
 *
 *   node scripts/registrar.mjs --config config/mi-marca.json --desde 2026-11-19 --hasta 2026-12-31
 */

import { loadConfig, createClient, leerRegistro, guardarRegistro, rangoUtc, arg, exigir } from "../lib/core.mjs";

const cfg = loadConfig(exigir(arg("config"), "falta --config"));
const hoy = new Date().toISOString().slice(0, 10);
const desde = exigir(arg("desde", hoy), "fecha --desde inválida");
const hasta = exigir(arg("hasta", hoy), "fecha --hasta inválida");

const { fromDate, toDate } = rangoUtc(desde, hasta, cfg.marca.offsetHoras ?? -3);

const client = createClient(cfg);
await client.init();
const { datos } = await client.call("getScheduledPosts", {
  brandId: String(cfg.marca.id),
  fromDate,
  toDate,
  timezone: cfg.marca.zona,
});

const remotos = datos?.data || [];
const filas = leerRegistro(cfg.registro);
const porId = new Map(filas.map((f) => [String(f.post_id), f]));

let nuevos = 0;
let actualizados = 0;

for (const p of remotos) {
  const provs = p.providers || [];
  const link = (net) => provs.find((x) => x.network === net)?.publicUrl || "";
  const estado = provs.map((x) => `${x.network}:${x.status}`).join(" | ");
  const id = String(p.id);

  if (porId.has(id)) {
    const f = porId.get(id);
    const antes = f.estado;
    f.estado = estado;
    f.facebook = link("facebook") || f.facebook;
    f.instagram = link("instagram") || f.instagram;
    f.gmb = link("gmb") || f.gmb;
    if (antes !== estado) actualizados++;
  } else {
    filas.push({
      creado: new Date().toISOString(),
      fecha_publicacion: p.publicationDate?.dateTime || "",
      estado,
      proyecto: cfg.proyecto,
      marca_id: cfg.marca.id,
      post_id: id,
      uuid: p.uuid || "",
      grafica: "detectada en Metricool",
      redes: provs.map((x) => x.network).join("+"),
      chars: (p.text || "").length,
      hashtags: ((p.text || "").match(/#\w+/g) || []).length,
      facebook: link("facebook"),
      instagram: link("instagram"),
      gmb: link("gmb"),
      copy: p.text || "",
    });
    nuevos++;
  }
}

guardarRegistro(cfg.registro, filas);

console.log(`\nRegistro sincronizado: ${cfg.registro}`);
console.log(`   publicaciones en Metricool (${desde} a ${hasta}): ${remotos.length}`);
console.log(`   nuevas filas: ${nuevos} · filas actualizadas: ${actualizados} · total en registro: ${filas.length}\n`);
