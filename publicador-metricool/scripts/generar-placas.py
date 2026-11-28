"""
Genera las placas del reel leyendo los colores del kit de marca.

   node -> no; se ejecuta con python:
   python scripts/generar-placas.py --marca marca/ejemplo.json --salida <carpeta>

Los colores NO se escriben acá: salen de marca/ejemplo.json.
Así, cuando el kit cambie, cambia un solo archivo.
"""

import argparse
import json
import os

from PIL import Image, ImageDraw, ImageFont

BOLD = r"C:\Windows\Fonts\arialbd.ttf"
REG = r"C:\Windows\Fonts\arial.ttf"
W, H = 1080, 1920


def hex_a_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def ajustar(texto, fuente_path, tamano, ancho_max):
    t = tamano
    while t > 20:
        f = ImageFont.truetype(fuente_path, t)
        if f.getlength(texto) <= ancho_max:
            return f
        t -= 2
    return ImageFont.truetype(fuente_path, 20)


def centrar(draw, y, texto, fuente, color, centro_x, sombra=True):
    ancho = draw.textlength(texto, font=fuente)
    x = centro_x - ancho / 2
    if sombra:
        d = max(2, fuente.size // 30)
        draw.text((x + d, y + d), texto, font=fuente, fill=(0, 0, 0))
    draw.text((x, y), texto, font=fuente, fill=color)
    return y + fuente.size


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--marca", required=True, help="ruta a marca/ejemplo.json")
    ap.add_argument("--salida", required=True, help="carpeta donde escribir las placas")
    args = ap.parse_args()

    kit = json.load(open(args.marca, encoding="utf-8-sig"))
    c = kit["colores"]
    FONDO = hex_a_rgb(c["yale_blue"]["hex"])
    ACENTO = hex_a_rgb(c["lavender"]["hex"])
    SECUNDARIO = hex_a_rgb(c["air_force_blue"]["hex"])
    TEXTO = hex_a_rgb(c["blanco"]["hex"])

    reglas = kit["reglas_de_pieza"]["zona_segura_vertical"]
    SAFE_TOP, SAFE_BOTTOM = reglas["y_min"], reglas["y_max"]
    X_MIN, X_MAX = reglas["x_min"], reglas["x_max"]
    CENTRO = (X_MIN + X_MAX) / 2
    ANCHO = X_MAX - X_MIN

    os.makedirs(args.salida, exist_ok=True)
    print(f"kit: {kit['institucion']['nombre']} · fondo {c['yale_blue']['hex']} · acento {c['lavender']['hex']}")

    def placa(n, lineas):
        img = Image.new("RGB", (W, H), FONDO).convert("RGBA")
        capa = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(capa)
        alto = sum(t * 1.25 for _, _, t in lineas)
        y = (SAFE_TOP + SAFE_BOTTOM) / 2 - alto / 2
        for i, (texto, path, tam) in enumerate(lineas):
            f = ajustar(texto, path, tam, ANCHO)
            color = ACENTO if i == len(lineas) - 1 else TEXTO
            y = centrar(d, y, texto, f, color, CENTRO)
            y += f.size * 0.25
        out = img.copy()
        out.alpha_composite(capa)
        ruta = os.path.join(args.salida, f"placa{n}.png")
        out.convert("RGB").save(ruta, "PNG")
        print("  ", ruta)

    placa(1, [("Algunos ven", BOLD, 84), ("paisajes.", BOLD, 132)])
    placa(2, [("Otros ven", BOLD, 84), ("cultura.", BOLD, 132)])
    placa(3, [("Otros ven", BOLD, 84), ("experiencias.", BOLD, 118)])
    placa(4, [("Vos podés ver", BOLD, 80), ("OPORTUNIDADES", BOLD, 104)])

    # cierre
    img = Image.new("RGB", (W, H), FONDO).convert("RGBA")
    capa = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(capa)
    y = 400
    for texto, tam, color in [("TECNICATURA", 86, TEXTO), ("SUPERIOR EN", 86, TEXTO), ("TURISMO", 132, ACENTO)]:
        f = ajustar(texto, BOLD, tam, ANCHO)
        y = centrar(d, y, texto, f, color, CENTRO)
        y += 26
    d.line([(CENTRO - 150, y + 22), (CENTRO + 150, y + 22)], fill=SECUNDARIO, width=4)
    y += 60
    for texto in ["Tu futuro puede", "empezar hoy"]:
        f = ajustar(texto, REG, 62, ANCHO)
        y = centrar(d, y, texto, f, TEXTO, CENTRO)
        y += 12
    y += 60
    nombre = kit.get("institucion", {}).get("nombre", "Mi Marca")
    f = ajustar(nombre, BOLD, 78, 400)
    y = centrar(d, y, nombre, f, ACENTO, CENTRO)
    f = ajustar("Educación a Distancia", REG, 46, ANCHO)
    centrar(d, y + 6, "Educación a Distancia", f, TEXTO, CENTRO)
    out = img.copy()
    out.alpha_composite(capa)
    out.convert("RGB").save(os.path.join(args.salida, "placa5.png"), "PNG")
    print("  ", os.path.join(args.salida, "placa5.png"))


if __name__ == "__main__":
    main()
