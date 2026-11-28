"""
Genera una historia vertical 1080x1920 con los colores del kit de marca.

    python scripts/generar-historia.py --marca marca/ejemplo.json \
        --carrera "TURISMO" --subtitulo "Tecnicatura Superior" \
        --oferta1 "50% OFF en matrícula" --oferta2 "+15% OFF en las 3 primeras cuotas" \
        --vigencia "Válido hasta el 30/11" --whatsapp "wa.me/5491100000000" \
        --salida ../reel-6-carreras/historias/turismo.png

Instagram exige 9:16 exacto (0.5625). Esta pieza cumple.
"""

import argparse
import json
import os

from PIL import Image, ImageDraw, ImageFont

BOLD = r"C:\Windows\Fonts\arialbd.ttf"
REG = r"C:\Windows\Fonts\arial.ttf"
W, H = 1080, 1920
CENTRO = W / 2


def rgb(hexa):
    h = hexa.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def ajustar(texto, fuente, tam, ancho_max):
    t = tam
    while t > 20:
        f = ImageFont.truetype(fuente, t)
        if f.getlength(texto) <= ancho_max:
            return f
        t -= 2
    return ImageFont.truetype(fuente, 20)


def centrar(d, y, texto, fuente, color, ancho_max):
    f = ajustar(texto, fuente, fuente if isinstance(fuente, int) else 40, ancho_max) if False else None
    return y


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--marca", default=None)
    ap.add_argument("--carrera", default=None)
    ap.add_argument("--subtitulo", default="Tecnicatura Superior")
    ap.add_argument("--oferta1", default="")
    ap.add_argument("--oferta2", default="")
    ap.add_argument("--vigencia", default="")
    ap.add_argument("--whatsapp", default="")
    ap.add_argument("--salida", default=None)
    ap.add_argument("--params", default=None, help="JSON con los textos (evita problemas de acentos en la consola)")
    args = ap.parse_args()

    if args.params:
        import json as _json
        p = _json.load(open(args.params, encoding="utf-8-sig"))
        for k, v in p.items():
            setattr(args, k, v)

    if not args.marca or not args.carrera or not args.salida:
        ap.error("faltan --marca, --carrera o --salida (o pasalos en --params)")

    kit = json.load(open(args.marca, encoding="utf-8-sig"))
    c = kit["colores"]
    FONDO = rgb(c["yale_blue"]["hex"])
    CLARO = rgb(c["lavender"]["hex"])
    SEC = rgb(c["air_force_blue"]["hex"])
    BLANCO = rgb(c["blanco"]["hex"])

    ancho_util = 900  # margen de 90 a cada lado

    img = Image.new("RGB", (W, H), FONDO).convert("RGBA")
    capa = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(capa)

    def linea(y, texto, fuente_path, tam, color):
        f = ajustar(texto, fuente_path, tam, ancho_util)
        ancho = d.textlength(texto, font=f)
        d.text((CENTRO - ancho / 2, y), texto, font=f, fill=color)
        return y + f.size

    # Todo el texto vive entre y=300 y y=1600: zona segura de historias.
    y = 360
    y = linea(y, "INSCRIPCIONES 2027", REG, 58, CLARO)
    y += 40

    y = linea(y, args.subtitulo.upper(), REG, 54, SEC)
    y += 20
    y = linea(y, args.carrera.upper(), BOLD, 150, BLANCO)
    y += 50

    d.line([(CENTRO - 170, y + 10), (CENTRO + 170, y + 10)], fill=SEC, width=5)
    y += 70

    if args.oferta1:
        y = linea(y, args.oferta1, BOLD, 62, CLARO)
        y += 18
    if args.oferta2:
        y = linea(y, args.oferta2, REG, 50, BLANCO)
        y += 18
    if args.vigencia:
        y = linea(y, args.vigencia, REG, 46, SEC)
        y += 60

    if args.whatsapp:
        linea(min(y + 40, 1330), args.whatsapp, BOLD, 54, CLARO)

    # Pie institucional, siempre dentro de la zona segura.
    pie = kit.get("institucion", {}).get("pie") or kit.get("institucion", {}).get("nombre", "Mi Marca")
    f_pie = ajustar(pie, REG, 44, ancho_util)
    ancho_pie = d.textlength(pie, font=f_pie)
    d.text((CENTRO - ancho_pie / 2, 1500), pie, font=f_pie, fill=SEC)

    salida = img.copy()
    salida.alpha_composite(capa)
    os.makedirs(os.path.dirname(args.salida) or ".", exist_ok=True)
    salida.convert("RGB").save(args.salida, "PNG")
    print(f"ok {args.salida} {W}x{H} ratio={W/H:.4f}")


if __name__ == "__main__":
    main()
