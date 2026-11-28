/**
 * Aloja una imagen/video en un hosting temporal y devuelve la URL pública.
 * Metricool sólo acepta URLs públicas: con esto alcanza para programar.
 * La copia queda en el servidor de Metricool al crear la publicación, así que
 * la URL temporal deja de importar después de eso.
 *
 *   node scripts/subir-imagen.mjs --archivo "D:\graficas\SEG_1.png"
 */

import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import process from "node:process";

function multipart(fields, fileField, fileName, fileBuf, mime, boundary) {
  const parts = [];
  for (const [k, v] of Object.entries(fields)) {
    parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  }
  parts.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${fileField}"; filename="${fileName}"\r\nContent-Type: ${mime}\r\n\r\n`,
    ),
  );
  parts.push(fileBuf);
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));
  return Buffer.concat(parts);
}

function post(host, pathname, body, contentType) {
  return new Promise((resolve) => {
    const req = https.request(
      {
        hostname: host,
        port: 443,
        path: pathname,
        method: "POST",
        headers: {
          "Content-Type": contentType,
          "Content-Length": body.length,
          "User-Agent": "publicador-metricool/1.0 (Mozilla/5.0)",
        },
        timeout: 240000,
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString("utf8").trim() }));
      },
    );
    req.on("timeout", () => req.destroy(new Error("TIMEOUT")));
    req.on("error", (e) => resolve({ status: 0, text: `${e.code} ${e.message}` }));
    req.write(body);
    req.end();
  });
}

const MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
};

export async function subirArchivo(archivo) {
  const buf = fs.readFileSync(archivo);
  const nombre = path.basename(archivo);
  const mime = MIME[path.extname(archivo).toLowerCase()] || "application/octet-stream";
  const boundary = "----pub" + Date.now().toString(16);

  // 1) catbox.moe
  {
    const body = multipart({ reqtype: "fileupload" }, "fileToUpload", nombre, buf, mime, boundary);
    const r = await post("catbox.moe", "/user/api.php", body, `multipart/form-data; boundary=${boundary}`);
    if (r.status === 200 && /^https?:\/\//.test(r.text)) return r.text.trim();
  }

  // 2) tmpfiles.org
  {
    const b2 = "----pub" + (Date.now() + 1).toString(16);
    const body = multipart({}, "file", nombre, buf, mime, b2);
    const r = await post("tmpfiles.org", "/api/v1/upload", body, `multipart/form-data; boundary=${b2}`);
    try {
      const j = JSON.parse(r.text);
      if (j?.data?.url) return j.data.url.replace("tmpfiles.org/", "tmpfiles.org/dl/");
    } catch {
      /* sigue */
    }
  }

  throw new Error("No se pudo alojar el archivo: probá con una URL pública propia (Drive, S3, tu web).");
}

// --- uso por consola
if (process.argv[1] && process.argv[1].endsWith("subir-imagen.mjs")) {
  const i = process.argv.indexOf("--archivo");
  const archivo = i > -1 ? process.argv[i + 1] : null;
  if (!archivo || !fs.existsSync(archivo)) {
    console.error("uso: node scripts/subir-imagen.mjs --archivo <ruta>");
    process.exit(2);
  }
  try {
    console.log(await subirArchivo(archivo));
  } catch (e) {
    console.error("ERROR:", e.message);
    process.exit(1);
  }
}
