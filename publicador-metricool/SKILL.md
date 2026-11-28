---
name: publicador-metricool
description: Prepara, valida, programa y registra publicaciones en Metricool (Facebook, Instagram, Google Business Profile, LinkedIn, Pinterest, X) para cualquier marca configurada. Usar cuando haya que armar un post con copy e imagen, revisarlo antes de publicar, programarlo, consultar el calendario, verificar lo publicado o detectar mejoras de calendario.
---

# Publicador Metricool

Sistema portable para publicar en Metricool. Cada marca es un archivo de configuración; los scripts son los mismos para todas.

## Regla de oro

**Nunca programar sin aprobación explícita del usuario.** El flujo es: armar borrador → mostrar → esperar "dale" → recién entonces `programar --confirm`.

## Estilo de copy obligatorio

Antes de redactar, leer `marca/estilo-copy.md`. Fija el orden exacto del texto, que cada capacidad vaya en una línea con su checkmark, y qué emoji corresponde a cada bloque (fecha, inscripción, WhatsApp). Ese formato está aprobado y no se improvisa: aplica a todas las carreras y modalidades.

## Antes de empezar

1. Verificar la conexión:
   ```bash
   node scripts/doctor.mjs --config config/<marca>.json
   ```
   Si falla por credenciales, correr `node scripts/conectar.mjs --config config/<marca>.json` y seguir los pasos (el usuario autoriza en el navegador; sólo él puede hacerlo).

2. Leer la configuración de la marca: redes, WhatsApp canónico, sitio, fuente de copys y de imágenes. **No mezclar marcas**: cada una tiene su número, su cuenta y su zona horaria.

## Flujo

1. **Leer la fuente.** El copy sale de un archivo de la carpeta `fuentes.copies`; la imagen, de `fuentes.imagenes`. Si la fuente no respalda una fecha, un precio o un beneficio, no inventarlo.

2. **Redactar o adaptar el copy** respetando `copy.reglas` de la config. Mínimos que no se negocian:
   - bloque de WhatsApp con el enlace canónico de la config (sin `+`),
   - sitio,
   - entre `hashtagsMin` y `hashtagsMax` hashtags,
   - sin promesas de empleo ni de ingresos.

3. **Armar el borrador:**
   ```bash
   node scripts/proponer.mjs --config config/<marca>.json \
     --copy <archivo.txt> --imagen <ruta o URL> --fecha <AAAA-MM-DDTHH:mm:ss> \
     --subir --salida borradores/<nombre>.json
   ```
   `proponer` valida el copy y corta si algo no cumple. Nunca envía nada a Metricool.

4. **Mostrar el borrador al usuario**: copy completo, fecha y hora local, redes, gráfica y caracteres. Esperar aprobación.

5. **Programar sólo con aprobación:**
   ```bash
   node scripts/programar.mjs --config config/<marca>.json --borrador <json> --confirm
   ```

6. **Verificar por lectura posterior:** `node scripts/listar.mjs ...` y confirmar una sola publicación, hora correcta, redes y estados sin error.

7. **Actualizar el registro:** `node scripts/registrar.mjs ...`.

## Formatos

| Formato | Cómo |
|---|---|
| Post simple | `--imagen una` (por defecto) |
| Carrusel | `--imagen` repetido (2 a 10) |
| Historia | `--tipo story --redes "instagram"` (o facebook; nunca las dos, porque no hay dónde poner el texto) |
| Reel | `--tipo reel --imagen video.mp4` |

**Antes de armar una historia, buscar la pieza correcta.** Si la marca ya tiene piezas verticales 9:16 en la carpeta de fuentes, declararlas en `historias` de la config y usarlas. Buscar por dimensión, no por extensión: puede haber `.jpg` mezclados con `.png`.

Las historias exigen 9:16 exacto (relación 0.5625). `proponer` rechaza cualquier otra relación antes de enviar nada.

Google Business Profile sólo acepta texto (máx. 1500 caracteres) o foto: no admite historia ni carrusel.

## Horarios

`node scripts/analizar.mjs --config config/<marca>.json` devuelve los mejores horarios de los próximos 7 días según las métricas reales de la cuenta. Usarlos en lugar de suponer.

## Qué no hace este sistema

- No crea anuncios pagos ni toca presupuestos (eso es Meta Ads Manager o la API de Marketing de Meta).
- No explica rechazos de Meta.
- No genera video; un reel necesita el archivo ya hecho.
- No inventa datos que la pieza no respalda.
