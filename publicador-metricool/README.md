# Publicador Metricool

Sistema para preparar, revisar, programar y registrar publicaciones en Metricool.
Funciona con **cualquier cuenta de Metricool, incluido el plan Free**.

No está atado a ninguna marca: cada proyecto es un archivo de configuración.

---

## 1. Lo que necesitás

- **Node.js 20 o superior** (probado con Node 24).
- Una cuenta de **Metricool** con las redes conectadas (Facebook, Instagram, Google, etc.).
- Un navegador para autorizar una única vez.

No hace falta token de API ni plan pago. La conexión usa el **MCP de Metricool**, que es gratis en cualquier plan.

---

## 2. Primeros pasos (una sola vez)

### a) Copiar la carpeta

Llevá `publicador-metricool` a donde quieras trabajar.

### b) Crear tu configuración

Copiá `config/config.example.json` a `config/mi-marca.json` y completá:

| Campo | Qué poner |
|---|---|
| `proyecto` | Nombre interno, el que quieras |
| `marca.id` | Tu **blogId** de Metricool (el número que aparece en la URL como `blogId=...`) |
| `marca.zona` | Tu zona horaria, ej. `America/Argentina/Buenos_Aires` |
| `redes` | En qué redes publicás: `facebook`, `instagram`, `gmb`, `linkedin`, `pinterest`, `twitter` |
| `contacto.whatsapp_url` | Enlace canónico `https://wa.me/<país><área><número>` sin `+` |
| `contacto.sitio` | Tu sitio |
| `fuentes.copies` | Carpeta con tus textos de ejemplo |
| `fuentes.imagenes` | Carpeta con tus gráficas |
| `auth.configDir` | Carpeta donde se guardarán las credenciales |
| `registro` | Ruta del CSV donde llevar el registro |

### c) Conectar con tu cuenta

```bash
node scripts/conectar.mjs --config config/mi-marca.json
```

Te va a mostrar los pasos. Resumido:

1. Instalar el puente una sola vez:
   `pnpm add mcp-remote --dir "C:\ruta\.mcp-bridge" --node-linker=hoisted`
2. Ejecutarlo: abre el navegador, entrás con tu cuenta de Metricool y apretás **Autorizar**.
3. Las credenciales quedan guardadas. No se repite.

### d) Comprobar que todo anda

```bash
node scripts/doctor.mjs --config config/mi-marca.json
```

Te dice si la configuración está bien, si el token sirve, qué marca ve, qué redes tenés conectadas y si el registro se puede escribir.

---

## 3. El día a día

### Ver qué hay programado

```bash
node scripts/listar.mjs --config config/mi-marca.json --desde 2026-11-20 --hasta 2026-11-30
```

### Armar un borrador (no publica nada)

```bash
node scripts/proponer.mjs --config config/mi-marca.json \
  --copy "D:\copies\mi-texto.txt" \
  --imagen "D:\graficas\mi-imagen.png" \
  --fecha 2026-11-28T12:00:00 \
  --subir \
  --salida borradores/28-noviembre.json
```

Revisa el copy contra tus reglas y te muestra los errores **antes** de seguir.
`--subir` aloja la imagen en un servidor temporal porque Metricool sólo acepta URLs públicas; después Metricool copia la imagen a su propio servidor.

Opciones útiles:

- `--imagen` repetido = **carrusel**
- `--tipo story` = **historia** (sólo Facebook o Instagram)
- `--tipo reel` = **reel** (necesita un video `.mp4`)
- `--redes "facebook,instagram"` = publicar sólo en algunas

### Programarlo (recién acá se publica)

```bash
node scripts/programar.mjs --config config/mi-marca.json --borrador borradores/28-noviembre.json --confirm
```

Sin `--confirm` no toca nada: sólo muestra qué haría.

### Actualizar el registro

```bash
node scripts/registrar.mjs --config config/mi-marca.json --desde 2026-11-01 --hasta 2026-12-31
```

Baja estados y enlaces reales de cada red a tu CSV.

### Identificar qué gráfica se usó (opcional)

Metricool renombra los archivos. Este script compara las imágenes publicadas con tus archivos y completa la columna `grafica`. Requiere Pillow.

```bash
node scripts/listar.mjs --config config/mi-marca.json --desde 2026-11-01 --hasta 2027-01-01 --json > planificador.json
python scripts/identificar-graficas.py --planner planificador.json --registro registro/publicaciones.csv --imagenes "D:\graficas"
```

### Diagnóstico y sugerencias

```bash
node scripts/analizar.mjs --config config/mi-marca.json
```

Te dice qué días conviene publicar según tus propias métricas, si hay huecos, si repetís gráficas y si el calendario quedó vacío.

---

## 4. Separar proyectos (marcas distintas)

Un archivo de configuración por marca. Distintos WhatsApp, distintas redes, distintos registros. Todos comparten los mismos scripts.

```
config/
  mi-marca.json
  otra-marca.json
  otra-marca.json
```

Cada uno con su `registro` y su `auth.configDir`.

---

## 5. Qué NO hace

- **No crea anuncios pagos.** Metricool programa publicaciones orgánicas. Para publicidad paga se usa Meta Ads Manager o la API de Marketing de Meta.
- **No ve por qué Meta rechazó un anuncio.** Eso está en Ads Manager.
- **No genera video.** Para reels hace falta un archivo de video ya hecho (y `ffmpeg` si querés armarlo desde imágenes).
- **No inventa datos.** Si la pieza no dice una fecha, un precio o un beneficio, el sistema no lo agrega: tenés que darlo vos en el texto.

---

## 6. Límites por red que conviene saber

| Red | Acepta |
|---|---|
| Facebook | post, historia, reel, carrusel |
| Instagram | post, historia, reel, carrusel (hasta 10 imágenes) |
| Google Business Profile | sólo texto (hasta 1500 caracteres) o foto, **sin historia ni carrusel** |
| LinkedIn | post o encuesta |
| Pinterest | pin con imagen y tablero |
| X / Twitter | post |

Si una red no soporta el formato, el script corta antes de enviar nada.


---

## Todos los comandos, de un vistazo

| Comando | Para qué |
|---|---|
| `doctor.mjs` | Verificar configuración, credenciales y conexión |
| `conectar.mjs` | Conectar una cuenta de Metricool (una vez por PC) |
| `listar.mjs` | Ver el calendario de un rango de fechas |
| `proponer.mjs` | Armar un borrador con copy e imágenes. **No publica** |
| `carrusel.mjs` | Armar un carrusel tomando una pieza por carrera |
| `programar.mjs` | Publicar el borrador. Exige `--confirm` |
| `registrar.mjs` | Bajar estados y enlaces reales al registro |
| `analizar.mjs` | Sugerencias de calendario y mejores horarios |
| `subir-imagen.mjs` | Alojar una imagen para que Metricool la tome |
| `preparar-entorno.mjs` | Instalar el puente y bajar FFmpeg |
| `generar-historia.py` | Pieza vertical 1080×1920 con la paleta de la marca |
| `generar-portada.py` | Portada 1080×1080 para carruseles |
| `generar-placas.py` | Placas del reel con la paleta de la marca |
| `identificar-graficas.py` | Averiguar qué pieza se usó en cada publicación |
| `reparar-codificacion.mjs` | Detectar y reparar acentos rotos |

### Reglas que el sistema hace cumplir solo

- Copy: bloques obligatorios, hashtags entre 6 y 9, sin promesas de empleo, longitud máxima para Google.
- Historias: relación 9:16 obligatoria. Se rechaza cualquier otra antes de enviar.
- Carrusel: entre 2 y 10 imágenes, con un texto alternativo por imagen.
- Publicación: nunca se envía nada sin `--confirm`.

Las reglas que la experiencia dejó están en [docs/APRENDIZAJES.md](../docs/APRENDIZAJES.md).
