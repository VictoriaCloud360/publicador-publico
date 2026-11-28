# Lo que aprendimos usando Metricool de verdad

Estas son las reglas que el sistema no adivinaba y que nos costaron un intento fallido cada una. Están acá para que no se repitan.

## 1. Las historias de Instagram exigen 9:16 exacto

**Error real:** *"La relación de aspecto de la imagen no es válida, debe estar entre 9:16 y 9:16. Estas imágenes no cumplen: #1 (0.8)"*

- Un flyer 4:5 (relación 0.8) **no sirve** para historia.
- Se necesita relación **0.5625**.
- Un ejemplo real: piezas de 750×1334 (relación 0.5622) **sí pasan**. La tolerancia acepta diferencias mínimas.
- El sistema ahora rechaza cualquier historia que no sea 9:16 antes de enviarla (`proponer.mjs`).

Generar una pieza correcta:

```
python scripts/generar-historia.py --marca marca/ejemplo.json --params datos.json
```

## 2. El texto alternativo debe ser uno por imagen

**Error real:** *"scheduleNewPost.mediaAltText: ALT text array must be the same size as the media array"*

Con una sola imagen nunca se ve. Con carrusel, mata la publicación. El código ya lo resuelve generando un ALT por cada imagen.

## 3. Publicar tarda, y el estado pasa por PUBLISHING

La historia programada a las 17:01 figuró como **PUBLISHING** hasta las 17:08. Siete minutos.

Consecuencias:

- No alarmarse antes de los 10 minutos.
- No programar con 5 minutos de margen. Mejor 15 o 20.

## 4. No existe herramienta de borrado

El conector MCP de Metricool tiene nueve herramientas: leer calendario, crear, actualizar, enviar a revisión, ajustes de marca, analíticas y mejor horario. **No hay delete.**

Si hay que borrar una publicación, se hace desde Metricool o desde la red social. El sistema puede cancelar el envío automático (pasándola a borrador), pero no eliminarla.

## 5. El cupo cuenta publicaciones, no redes

Plan Free de Metricool: **20 publicaciones por mes**.

Una publicación a Facebook + Instagram + Google suma **1**, no 3.

El contador de Metricool y el calendario pueden diferir en una unidad (el contador se actualiza al cerrar el día). Conviene mirar el aviso de Metricool.

## 6. Las imágenes necesitan URL pública, y las URLs caducan

Metricool descarga la imagen al crear la publicación y la copia a su servidor. Después la URL temporal deja de importar.

Pero **hay que verificar la URL antes de usarla**:

- El alojamiento puede devolver una dirección que no existe (pasó dos veces con catbox).
- Un servicio puede responder con redirección a una página HTML en vez de la imagen. Metricool lo rechaza.

Verificación mínima: que responda **200** y el tipo sea `image/*`.

## 7. Google Business Profile es el más limitado

- Solo acepta **texto** (hasta 1500 caracteres) o **foto**.
- **No** admite historia ni carrusel.
- Si el post va a Instagram como carrusel, Google necesita una publicación aparte.

## 8. Carrusel de Instagram

- Entre 2 y 10 imágenes.
- En un carrusel, **la primera imagen define si deslizan o no**. Conviene una portada con el aviso explícito ("Deslizá para verlas").
- El copy aparece colapsado: solo se ven unos 125 caracteres antes del "ver más".

## 9. Los horarios se consultan, no se suponen

`getBestTimeToPostByNetwork` devuelve el mejor horario **por red y por día de la semana**. Los puntajes de Facebook e Instagram están en escalas distintas: hay que normalizarlos para elegir un horario conjunto.

## 10. Las historias no tienen enlace permanente

- El enlace que devuelve Metricool (`instagram.com/stories/...`) **caduca a las 24 horas**.
- Necesita sesión iniciada: sin login, Instagram redirige al inicio.
- Las publicaciones del muro sí tienen enlace para siempre.

## 11. Cuidado con la codificación al editar archivos

En Windows, guardar un archivo con acentos o emojis con la herramienta equivocada lo corrompe (`DiagnÃ³stico` en vez de `Diagnóstico`).

El proyecto incluye un detector y reparador:

```
node scripts/reparar-codificacion.mjs . --aplicar
```

Y las comparaciones de emojis en el código se hacen por código Unicode, no por carácter literal.
