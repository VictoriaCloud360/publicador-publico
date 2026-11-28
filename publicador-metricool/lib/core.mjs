/**
 * Núcleo del publicador Metricool.
 * Sin dependencias externas: solo Node >= 20.
 *
 * Responsabilidades:
 *  - cargar y validar la configuración de un proyecto
 *  - ubicar el token OAuth de Metricool y renovarlo si venció
 *  - hablar MCP (Streamable HTTP) contra https://ai.metricool.com/mcp
 *  - exponer utilidades comunes (fechas, registro, validación de copy)
 */

import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import process from "node:process";

export const MCP_URL = "https://ai.metricool.com/mcp";
export const MCP_HOST = "ai.metricool.com";

/* ------------------------------------------------------------------ config */

export function loadConfig(configPath) {
  const abs = path.resolve(configPath);
  if (!fs.existsSync(abs)) throw new Error(`No existe la configuración: ${abs}`);
  const cfg = JSON.parse(fs.readFileSync(abs, "utf8").replace(/^\uFEFF/, ""));
  const faltan = [];
  for (const campo of ["proyecto", "marca", "redes", "contacto", "auth"]) {
    if (!cfg[campo]) faltan.push(campo);
  }
  if (!cfg.marca?.id) faltan.push("marca.id");
  if (!cfg.marca?.zona) faltan.push("marca.zona");
  if (!Array.isArray(cfg.redes) || cfg.redes.length === 0) faltan.push("redes[]");
  if (!cfg.auth?.configDir) faltan.push("auth.configDir");
  if (faltan.length) throw new Error(`Configuración incompleta (${abs}): falta ${faltan.join(", ")}`);
  cfg.__path = abs;
  cfg.__dir = path.dirname(abs);
  if (cfg.registro && !path.isAbsolute(cfg.registro)) cfg.registro = path.resolve(cfg.__dir, "..", cfg.registro);

  // Identidad institucional (kit de marca). Es la misma para todos los proyectos.
  if (cfg.identidad) {
    const rutaIdentidad = path.resolve(cfg.__dir, "..", "marca", `${cfg.identidad}.json`);
    if (fs.existsSync(rutaIdentidad)) {
      cfg.identidadDatos = JSON.parse(fs.readFileSync(rutaIdentidad, "utf8").replace(/^\uFEFF/, ""));
      cfg.__identidadPath = rutaIdentidad;
    } else {
      cfg.__identidadError = `No existe el archivo de identidad: ${rutaIdentidad}`;
    }
  }
  return cfg;
}

/* ------------------------------------------------------------------- token */

/** Busca el tokens.json que deja mcp-remote dentro del directorio de auth. */
export function findTokensFile(configDir) {
  if (!fs.existsSync(configDir)) return null;
  const stack = [configDir];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (/^.+_tokens\.json$/.test(entry.name)) return full;
    }
  }
  return null;
}

export function loadTokens(configDir) {
  const file = findTokensFile(configDir);
  if (!file) {
    throw new Error(
      `No hay credenciales de Metricool en ${configDir}.\n` +
        `Ejecutá primero:  node scripts/conectar.mjs --config <config>`,
    );
  }
  return { file, tokens: JSON.parse(fs.readFileSync(file, "utf8")) };
}

function saveTokens(file, tokens) {
  fs.writeFileSync(file, JSON.stringify(tokens, null, 2), "utf8");
}

/* -------------------------------------------------------------------- http */

function rawRequest(url, { method = "POST", headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const payload = body == null ? null : Buffer.from(typeof body === "string" ? body : JSON.stringify(body), "utf8");
    const h = { ...headers };
    if (payload) h["Content-Length"] = payload.length;
    const req = https.request(
      { hostname: u.hostname, port: 443, path: u.pathname + u.search, method, headers: h, timeout: 60000 },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({
            status: res.statusCode,
            headers: res.headers,
            text: Buffer.concat(chunks).toString("utf8"),
          }),
        );
      },
    );
    req.on("timeout", () => req.destroy(new Error("TIMEOUT")));
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function parseRpc(text, contentType = "") {
  if (contentType.includes("text/event-stream") || /^\s*(event|data):/m.test(text)) {
    for (const line of text.split(/\r?\n/)) {
      if (!line.startsWith("data:")) continue;
      try {
        const o = JSON.parse(line.slice(5).trim());
        if (o && (o.result || o.error || o.id !== undefined)) return o;
      } catch {
        /* ignorar */
      }
    }
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function discoverTokenEndpoint() {
  try {
    const r = await rawRequest("https://ai.metricool.com/.well-known/oauth-authorization-server", { method: "GET" });
    const d = JSON.parse(r.text);
    if (d.token_endpoint) return d.token_endpoint;
  } catch {
    /* default */
  }
  return "https://ai.metricool.com/oauth/token";
}

async function refresh(configDir, tokensFile, tokens) {
  if (!tokens.refresh_token) return null;
  const endpoint = await discoverTokenEndpoint();
  const clientFile = tokensFile.replace(/_tokens\.json$/, "_client_info.json");
  let clientId = "";
  try {
    clientId = JSON.parse(fs.readFileSync(clientFile, "utf8")).client_id || "";
  } catch {
    /* opcional */
  }
  const form = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: tokens.refresh_token,
    ...(clientId ? { client_id: clientId } : {}),
  });
  const r = await rawRequest(endpoint, {
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: form.toString(),
  });
  if (r.status !== 200) return null;
  const nuevo = { ...tokens, ...JSON.parse(r.text) };
  nuevo.expires_at = Date.now() + (nuevo.expires_in || 3600) * 1000;
  saveTokens(tokensFile, nuevo);
  return nuevo;
}

/* ------------------------------------------------------------------ cliente */

export function createClient(cfg) {
  const { file, tokens: iniciales } = loadTokens(cfg.auth.configDir);
  let tokens = iniciales;
  let accessToken = tokens.access_token;
  let sessionId = null;
  let nextId = 1;

  async function rpc(method, params = {}, conId = true) {
    const id = conId ? nextId++ : null;
    const body = conId ? { jsonrpc: "2.0", id, method, params } : { jsonrpc: "2.0", method, params };
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (sessionId) headers["mcp-session-id"] = sessionId;

    let res = await rawRequest(MCP_URL, { headers, body });

    if (res.status === 401) {
      const renovado = await refresh(cfg.auth.configDir, file, tokens);
      if (!renovado) throw new Error("Token vencido y sin refresh_token: volvé a conectar con scripts/conectar.mjs");
      tokens = renovado;
      accessToken = tokens.access_token;
      const h2 = { ...headers, Authorization: `Bearer ${accessToken}` };
      res = await rawRequest(MCP_URL, { headers: h2, body });
    }

    if (res.headers["mcp-session-id"]) sessionId = res.headers["mcp-session-id"];

    if (!conId) return null;

    const parsed = parseRpc(res.text, res.headers["content-type"] || "");
    if (!parsed) throw new Error(`Respuesta MCP ilegible (HTTP ${res.status}): ${res.text.slice(0, 200)}`);
    if (parsed.error) throw new Error(`MCP ${method}: ${JSON.stringify(parsed.error).slice(0, 300)}`);
    return parsed.result;
  }

  return {
    async init() {
      const r = await rpc("initialize", {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "publicador-metricool", version: "1.0.0" },
      });
      await rpc("notifications/initialized", {}, false);
      return r.serverInfo || {};
    },
    tools: () => rpc("tools/list", {}).then((r) => r.tools || []),
    async call(name, args = {}) {
      const r = await rpc("tools/call", { name, arguments: args });
      if (r.isError) {
        const txt = (r.content || []).map((c) => c.text || "").join("\n");
        throw new Error(`Herramienta ${name} falló: ${txt || "error sin detalle"}`);
      }
      const textos = (r.content || []).filter((c) => c.type === "text").map((c) => c.text);
      const crudo = textos.join("\n");
      let datos = null;
      try {
        datos = JSON.parse(crudo);
      } catch {
        /* devolver texto */
      }
      return { datos, texto: crudo, bloques: r.content || [] };
    },
  };
}

/* ------------------------------------------------------------------ fechas */

export function fechaLocal(iso) {
  // Acepta "2026-11-28T12:00:00" o "2026-11-28 12:00"
  const m = String(iso).trim().match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) throw new Error(`Fecha inválida: ${iso}. Usá formato 2026-11-28T12:00:00`);
  const [, y, mo, d, h, mi, s = "00"] = m;
  return `${y}-${mo}-${d}T${h}:${mi}:${s}`;
}

export function rangoUtc(desde, hasta, offsetHoras = -3) {
  const a = new Date(`${desde}T00:00:00Z`);
  const b = new Date(`${hasta}T23:59:59Z`);
  const ajustar = (d) => new Date(d.getTime() - offsetHoras * 3600 * 1000).toISOString().replace(".000Z", "Z");
  return { fromDate: ajustar(a), toDate: ajustar(b) };
}

/* ------------------------------------------------------- validación de copy */

export function validarCopy(texto, cfg) {
  const reglas = cfg.copy || {};
  const errores = [];
  const avisos = [];
  const t = String(texto || "");

  if (!t.trim()) errores.push("El copy está vacío.");
  if (reglas.minChars && t.length < reglas.minChars) avisos.push(`Corto: ${t.length} caracteres (mínimo sugerido ${reglas.minChars}).`);
  if (reglas.maxChars && t.length > reglas.maxChars) errores.push(`Largo: ${t.length} caracteres (máximo ${reglas.maxChars}).`);
  if (reglas.maxGmb && t.length > reglas.maxGmb) errores.push(`Excede el máximo de Google Business Profile (${reglas.maxGmb}).`);

  const wa = cfg.contacto?.whatsapp_url;
  if (wa && !t.includes(wa)) errores.push(`Falta el enlace de WhatsApp canónico: ${wa}`);
  if (/wa\.me\/\+/.test(t)) errores.push("El enlace de WhatsApp no debe llevar '+' (formato canónico sin signo).");
  const sitio = cfg.contacto?.sitio;
  if (sitio && !t.includes(sitio)) errores.push(`Falta el sitio: ${sitio}`);

  const tags = (t.match(/#\w+/g) || []).length;
  if (reglas.hashtagsMin && tags < reglas.hashtagsMin) errores.push(`Pocos hashtags: ${tags} (mínimo ${reglas.hashtagsMin}).`);
  if (reglas.hashtagsMax && tags > reglas.hashtagsMax) errores.push(`Demasiados hashtags: ${tags} (máximo ${reglas.hashtagsMax}).`);

  if (reglas.exigirPregunta !== false) {
    const primera = t.trim().split("\n")[0].trim();
    if (!/^[¿]/.test(primera) && !/[.?]$/.test(primera)) avisos.push("La primera línea no abre con pregunta retórica.");
  }
  if (reglas.exigirVoseo) {
    if (/\b(estudia|inscríbete|inscribete|conviértete|aprende)\b/i.test(t)) {
      avisos.push("Aparecen formas de tuteo/imperativo rioplatense neutro; revisá el voseo.");
    }
  }
  if (/(empleo garantizado|trabajo asegurado|ganar[áa]s? \d|sueldo asegurado)/i.test(t)) {
    errores.push("Promete empleo o ingresos: no está permitido.");
  }

  // Frases obligatorias declaradas en la config. Si falta una, el copy no pasa.
  for (const frase of reglas.requeridos || []) {
    if (!t.includes(frase)) errores.push(`Falta un bloque obligatorio: "${frase}"`);
  }
  // El bloque de contacto, si está declarado, tiene que venir en su formato.
  if (reglas.exigirBloqueContacto && cfg.contacto?.whatsapp_url) {
    if (!/\u{1F4F2}/u.test(t)) errores.push("Falta el bloque de WhatsApp (el renglon que empieza con el icono del telefono).");
    if (!/\u{1F4F7}/u.test(t)) errores.push("Falta el bloque de inscripcion (el renglon que empieza con el icono de camara).");
  }

  return { ok: errores.length === 0, errores, avisos, chars: t.length, hashtags: tags };
}

/* ---------------------------------------------------------------- registro */

const CSV_HEAD = [
  "creado",
  "fecha_publicacion",
  "estado",
  "proyecto",
  "marca_id",
  "post_id",
  "uuid",
  "grafica",
  "redes",
  "chars",
  "hashtags",
  "facebook",
  "instagram",
  "gmb",
  "copy",
];

function csvEscape(v) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function leerRegistro(ruta) {
  if (!ruta || !fs.existsSync(ruta)) return [];
  const texto = fs.readFileSync(ruta, "utf8").replace(/^\uFEFF/, "").trim();
  if (!texto) return [];
  const lineas = texto.split(/\r?\n/);
  const cab = lineas[0].split(",").map((c) => c.replace(/^"|"$/g, ""));
  return lineas.slice(1).map((l) => {
    const celdas = [];
    let actual = "";
    let dentro = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (ch === '"') {
        if (dentro && l[i + 1] === '"') {
          actual += '"';
          i++;
        } else dentro = !dentro;
      } else if (ch === "," && !dentro) {
        celdas.push(actual);
        actual = "";
      } else actual += ch;
    }
    celdas.push(actual);
    const obj = {};
    cab.forEach((k, i) => (obj[k] = celdas[i] ?? ""));
    return obj;
  });
}

export function guardarRegistro(ruta, filas) {
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  const out = [CSV_HEAD.join(",")];
  for (const f of filas) out.push(CSV_HEAD.map((k) => csvEscape(f[k])).join(","));
  fs.writeFileSync(ruta, "\uFEFF" + out.join("\r\n"), "utf8");
}

export function altaEnRegistro(ruta, fila) {
  const filas = leerRegistro(ruta);
  filas.push(fila);
  guardarRegistro(ruta, filas);
  return filas.length;
}

/* --------------------------------------------------------------------- misc */

export function arg(nombre, porDefecto = null) {
  const i = process.argv.indexOf(`--${nombre}`);
  if (i === -1) return porDefecto;
  const v = process.argv[i + 1];
  return v && !v.startsWith("--") ? v : true;
}

export function exigir(valor, mensaje) {
  if (!valor || valor === true) {
    console.error(`ERROR: ${mensaje}`);
    process.exit(2);
  }
  return valor;
}

export function redesDe(cfg) {
  return cfg.redes;
}

/* --------------------------------------------------- dimensiones de imagen */

/** Lee ancho y alto de un PNG o JPEG sin librerias externas. Devuelve null si no puede. */
export function dimensionesImagen(ruta) {
  try {
    const buf = fs.readFileSync(ruta);
    // PNG: firma + IHDR
    if (buf.length > 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return { ancho: buf.readUInt32BE(16), alto: buf.readUInt32BE(20) };
    }
    // JPEG: buscar marcador SOF
    if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      let i = 2;
      while (i < buf.length - 9) {
        if (buf[i] !== 0xff) { i++; continue; }
        const marcador = buf[i + 1];
        const largo = buf.readUInt16BE(i + 2);
        if (marcador >= 0xc0 && marcador <= 0xcf && marcador !== 0xc4 && marcador !== 0xc8 && marcador !== 0xcc) {
          return { alto: buf.readUInt16BE(i + 5), ancho: buf.readUInt16BE(i + 7) };
        }
        i += 2 + largo;
      }
    }
    return null;
  } catch {
    return null;
  }
}

/** Verifica que una imagen cumpla una relacion de aspecto (ancho/alto) con tolerancia. */
export function relacionCumple(ruta, objetivo, tolerancia = 0.01) {
  const dim = dimensionesImagen(ruta);
  if (!dim) return { ok: null, motivo: "no se pudieron leer las dimensiones" };
  const ratio = dim.ancho / dim.alto;
  return {
    ok: Math.abs(ratio - objetivo) <= tolerancia,
    ratio,
    ancho: dim.ancho,
    alto: dim.alto,
    motivo: `${dim.ancho}x${dim.alto} (relacion ${ratio.toFixed(3)}, se necesita ${objetivo.toFixed(3)})`,
  };
}
