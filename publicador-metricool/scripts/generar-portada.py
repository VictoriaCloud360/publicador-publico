"""Portada 1080x1080 para el carrusel de carreras, con la paleta del kit."""

import json
import sys

from PIL import Image, ImageDraw, ImageFont

BOLD = r"C:\Windows\Fonts\arialbd.ttf"
REG = r"C:\Windows\Fonts\arial.ttf"
W = H = 1080
CENTRO = W / 2


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def ajustar(texto, fuente, tam, ancho_max):
    t = tam
    while t > 20:
        f = ImageFont.truetype(fuente, t)
        if f.getlength(texto) <= ancho_max:
            return f
        t -= 2
    return ImageFont.truetype(fuente, 20)


def main():
    marca = sys.argv[1]
    salida = sys.argv[2]
    kit = json.load(open(marca, encoding="utf-8-sig"))
    c = kit["colores"]
    FONDO = rgb(c["yale_blue"]["hex"])
    CLARO = rgb(c["lavender"]["hex"])
    SEC = rgb(c["air_force_blue"]["hex"])
    BLANCO = rgb(c["blanco"]["hex"])

    img = Image.new("RGB", (W, H), FONDO).convert("RGBA")
    capa = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(capa)
    ancho_util = 860

    def linea(y, texto, fuente, tam, color):
        f = ajustar(texto, fuente, tam, ancho_util)
        w = d.textlength(texto, font=f)
        d.text((CENTRO - w / 2, y), texto, font=f, fill=color)
        return y + f.size

    y = 300
    y = linea(y, "INSCRIPCIONES 2027", REG, 46, SEC)
    y += 55
    y = linea(y, "6 carreras", BOLD, 150, BLANCO)
    y += 40
    y = linea(y, "Deslizá para verlas", BOLD, 68, CLARO)

    # flecha dibujada, sin depender de fuentes con simbolos
    fy = y + 70
    d.line([(CENTRO - 90, fy), (CENTRO + 70, fy)], fill=CLARO, width=10)
    d.line([(CENTRO + 30, fy - 32), (CENTRO + 70, fy)], fill=CLARO, width=10)
    d.line([(CENTRO + 30, fy + 32), (CENTRO + 70, fy)], fill=CLARO, width=10)

    pie = kit.get("institucion", {}).get("pie") or kit.get("institucion", {}).get("nombre", "Mi Marca")
    f = ajustar(pie, REG, 40, ancho_util)
    w = d.textlength(pie, font=f)
    d.text((CENTRO - w / 2, 940), pie, font=f, fill=SEC)

    out = img.copy()
    out.alpha_composite(capa)
    out.convert("RGB").save(salida, "PNG")
    print(f"ok {salida} {W}x{H}")


if __name__ == "__main__":
    main()
