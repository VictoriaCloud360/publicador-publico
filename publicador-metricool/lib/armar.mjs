/**
 * Construcción del payload de publicación. Compartido por proponer y carrusel.
 */

import fs from "node:fs";
import path from "node:path";
import { validarCopy, fechaLocal } from "./core.mjs";

export function bloqueDeRed(cfg, net, tipo) {
  switch (net) {
    case "facebook":
      return ["facebookData", { type: tipo === "story" ? "STORY" : tipo === "reel" ? "REEL" : "POST" }];
    case "instagram":
      return [
        "instagramData",
        {
          autoPublish: true,
          type: tipo === "story" ? "STORY" : tipo === "reel" ? "REEL" : "POST",
          showReelOnFeed: true,
          isAiGenerated: false,
          isPaidPartnership: false,
        },
      ];
    case "gmb":
      return ["gmbData", { type: "publication" }];
    case "linkedin":
      return ["linkedinData", { type: "post" }];
    case "twitter":
      return ["twitterData", { type: "POST" }];
    case "pinterest":
      if (!cfg.pinterest?.boardId) throw new Error("Configurá pinterest.boardId para publicar en Pinterest.");
      return ["pinterestData", { boardId: String(cfg.pinterest.boardId) }];
    default:
      throw new Error(`Red no soportada: ${net}`);
  }
}

export function validarFormato(cfg, { tipo, redes, media }) {
  if (!["post", "story", "reel"].includes(tipo)) throw new Error(`Tipo inválido: ${tipo}`);
  if (tipo === "story") {
    const invalidas = redes.filter((r) => !["facebook", "instagram"].includes(r));
    if (invalidas.length) throw new Error(`Las historias sólo van a facebook e instagram; sacá: ${invalidas.join(", ")}`);
    if (redes.length === 2) throw new Error("Una historia en las dos redes no tiene dónde llevar el texto: elegí una.");
  }
  if (tipo === "reel" && !/\.(mp4|mov|m4v)(\?|$)/i.test(media[0] || "")) {
    throw new Error("Un reel necesita un video (.mp4/.mov) como primer media.");
  }
  if (media.length > 1 && tipo !== "post") throw new Error("El carrusel sólo aplica a tipo post.");
  if (media.length > 10) throw new Error("Un carrusel admite hasta 10 imágenes.");
}

export function armarPayload(cfg, { texto, media, fecha, redes, tipo = "post", alt = "" }) {
  validarFormato(cfg, { tipo, redes, media });
  const validacion = validarCopy(texto, cfg);
  if (!validacion.ok) {
    const e = new Error("El copy no cumple las reglas");
    e.validacion = validacion;
    throw e;
  }

  const f = fechaLocal(fecha);
  const offset = cfg.marca.offsetHoras ?? -3;
  const off = `${offset < 0 ? "-" : "+"}${String(Math.abs(offset)).padStart(2, "0")}:00`;

  const info = {
    autoPublish: true,
    draft: false,
    firstCommentText: "",
    hasNotReadNotes: false,
    media,
    mediaAltText: media.map(() => alt || ""),
    providers: redes.map((network) => ({ network })),
    publicationDate: { dateTime: f, timezone: cfg.marca.zona },
    shortener: false,
    text: texto,
  };
  for (const net of redes) {
    const [clave, valor] = bloqueDeRed(cfg, net, tipo);
    info[clave] = valor;
  }

  return { validacion, payload: { date: f + off, blogId: String(cfg.marca.id), info: JSON.stringify(info) } };
}

export function guardarBorrador(cfg, salida, { tipo, imagenes, payload }) {
  fs.mkdirSync(path.dirname(path.resolve(salida)), { recursive: true });
  const contenido = {
    proyecto: cfg.proyecto,
    tipo,
    imagen: imagenes.map((i) => path.basename(i)),
    payload,
  };
  fs.writeFileSync(path.resolve(salida), JSON.stringify(contenido, null, 2), "utf8");
  return path.resolve(salida);
}
