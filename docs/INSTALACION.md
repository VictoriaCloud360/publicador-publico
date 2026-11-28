# Instalación en una PC nueva

Para alguien que no tiene **nada** instalado y nunca usó una terminal.

## Antes de empezar

Necesitás dos cosas:

1. **Una cuenta de GitHub** con acceso a este repositorio.
2. **Node.js.** Si no lo tenés, el instalador te avisa y te abre la página para bajarlo. Es el único requisito previo.

## Paso 1 — Bajar el proyecto

1. Abrí **GitHub** en el navegador y entrá al repositorio.
2. Botón verde **Code** → **Download ZIP**.
3. Guardá el ZIP y descomprimilo donde quieras (por ejemplo `C:\publicador`).

> Si preferís usar git: `git clone <url-del-repo>` en la carpeta que elijas.

## Paso 2 — Doble clic

En la carpeta descomprimida hay un archivo llamado **`INSTALAR.bat`**.

Hacé **doble clic**. Se abre una ventana negra y empieza solo.

> Si Windows muestra un cartel azul de "Windows protegió tu PC", click en **Más información** → **Ejecutar de todas formas**. Es porque el archivo no tiene firma digital, no porque tenga algo malo.

## Qué hace mientras esperás

1. Comprueba que Node esté instalado.
2. Instala el puente de conexión con Metricool.
3. Te ofrece bajar FFmpeg (solo si vas a editar video, son unos 200 MB).
4. Te hace **tres preguntas**.
5. Abre el navegador para que autorices tu cuenta de Metricool.
6. Verifica que todo funcione.

## Las tres preguntas

**1. ¿Cómo se llama tu marca?**
El nombre que ves arriba a la izquierda en Metricool.

**2. ¿Cuál es tu blogId?**
Abrí Metricool en el navegador y mirá la dirección. Dice algo así:

```
https://app.metricool.com/...?blogId=1234567&userId=0000000
                                    ^^^^^^^
```

Ese número es el blogId. Se escribe solo con números.

**3. ¿Cuál es tu WhatsApp?**
Con código de país y solo números. Ejemplo Argentina: `5491100000000`.

## Lo que te va a pedir GitHub

Cuando el instalador abra el navegador para conectar Metricool, vas a tener que entrar con tu cuenta y apretar **Autorizar**. Eso lo hace una sola vez.

## Cuando termina

Te muestra un resumen con el nombre de tu configuración y los comandos disponibles. Si todo salió bien, la última línea dice **LISTO**.

Tu configuración queda en:

```
publicador-metricool\config\<tu-marca>.json
```

También se crea tu propia identidad visual en:

```
publicador-metricool\marca\<tu-marca>.json
```

Ahí podés editar tus colores. Todo lo que el sistema genere los va a usar.

## Si algo falla

| Qué ves | Qué hacer |
|---|---|
| "No está instalado Node.js" | Se abrió la página de Node. Bajá el botón **LTS**, instalá con Siguiente-Siguiente-Finalizar, y volvé a hacer doble clic |
| "No se pudo instalar el puente" | Revisá la conexión a internet y volvé a intentar |
| "No se pudo bajar FFmpeg" | Podés seguir igual. Solo no vas a poder generar video |
| Se cierra la ventana antes de leer | Volvé a abrirlo. La ventana queda abierta al final a propósito |
| No aparece el navegador para autorizar Metricool | Corré de nuevo `INSTALAR.bat`: detecta lo ya hecho y solo repite la conexión |

## Después de instalar

Todo el uso diario está en [DONDE-ESTA-TODO.md](../DONDE-ESTA-TODO.md) y en el [README del paquete](../publicador-metricool/README.md).
