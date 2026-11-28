"""
Identifica qué gráfica propia corresponde a cada publicación de Metricool.

Metricool no guarda el nombre original del archivo: lo renombra y a veces lo
recomprime. Por eso se comparan las imágenes por parecido visual (dHash), que
resiste la recompresión.

Opcional: requiere Pillow.

  1) Volcá el planificador:
     node scripts/listar.mjs --config config/mi-marca.json --desde 2026-11-01 --hasta 2027-01-01 --json > planificador.json

  2) Completá los nombres:
     python scripts/identificar-graficas.py --planner planificador.json \
         --registro registro/publicaciones.csv \
         --imagenes "D:\\ruta\\a\\mis\\graficas"
"""

import argparse
import csv
import io
import json
import os
import urllib.request

from PIL import Image


def dhash(img, size=8):
    img = img.convert("L").resize((size + 1, size), Image.Resampling.LANCZOS)
    px = list(img.getdata())
    bits, idx = 0, 0
    for row in range(size):
        for col in range(size):
            if px[row * (size + 1) + col] > px[row * (size + 1) + col + 1]:
                bits |= 1 << idx
            idx += 1
    return bits


def hamming(a, b):
    return bin(a ^ b).count("1")


def biblioteca(carpeta):
    lib = []
    for raiz, _, archivos in os.walk(carpeta):
        for a in archivos:
            if not a.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
                continue
            ruta = os.path.join(raiz, a)
            try:
                with Image.open(ruta) as im:
                    lib.append({"nombre": a, "hash": dhash(im)})
            except Exception:
                pass
    return lib


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--planner", required=True)
    p.add_argument("--registro", required=True)
    p.add_argument("--imagenes", required=True)
    p.add_argument("--umbral", type=int, default=8, help="distancia máxima aceptada (default 8)")
    args = p.parse_args()

    lib = biblioteca(args.imagenes)
    print(f"gráficas locales: {len(lib)}")

    posts = json.load(open(args.planner, encoding="utf-8-sig"))
    if isinstance(posts, dict):
        posts = posts.get("data", posts)

    hallados = {}
    for post in posts:
        media = (post.get("media") or [None])[0]
        if not media:
            continue
        try:
            req = urllib.request.Request(media, headers={"User-Agent": "Mozilla/5.0"})
            blob = urllib.request.urlopen(req, timeout=60).read()
            with Image.open(io.BytesIO(blob)) as im:
                h = dhash(im)
            mejor = min(lib, key=lambda x: hamming(h, x["hash"]), default=None)
            if mejor:
                d = hamming(h, mejor["hash"])
                hallados[str(post.get("id"))] = mejor["nombre"] if d <= args.umbral else f"? (más parecido: {mejor['nombre']}, dist {d})"
        except Exception as e:
            hallados[str(post.get("id"))] = f"error: {e}"

    filas = list(csv.DictReader(open(args.registro, encoding="utf-8-sig")))
    cambios = 0
    for f in filas:
        nuevo = hallados.get(str(f.get("post_id", "")))
        if nuevo and nuevo != f.get("grafica"):
            f["grafica"] = nuevo
            cambios += 1

    campos = list(filas[0].keys()) if filas else []
    with open(args.registro, "w", encoding="utf-8-sig", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=campos)
        w.writeheader()
        w.writerows(filas)

    print(f"filas actualizadas: {cambios}")
    for f in filas:
        print(f"  {f.get('fecha_publicacion')} -> {f.get('grafica')}")


if __name__ == "__main__":
    main()
