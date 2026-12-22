"""Lee los calendarios de Airbnb y crea sitio/index.html.
CALENDARIOS: una línea por departamento, con el formato  Nombre | link.ics"""
import datetime, json, os, re, shutil, sys, urllib.request

def fecha(v):
    return f"{v[:4]}-{v[4:6]}-{v[6:8]}"

def interpretar(texto):
    reservas = []
    for ev in re.sub(r"\r?\n[ \t]", "", texto).split("BEGIN:VEVENT")[1:]:
        c = {}
        for linea in ev.splitlines():
            if ":" in linea:
                k, v = linea.split(":", 1)
                c[k.split(";")[0]] = v
        bloqueo = re.search("not available|bloquead|no disponible", c.get("SUMMARY", ""), re.I)
        # Solo fechas: la página es pública
        reservas.append({"entrada": fecha(c["DTSTART"]), "salida": fecha(c["DTEND"]),
                         "tipo": "bloqueo" if bloqueo else "reserva"})
    return sorted(reservas, key=lambda r: r["entrada"])

def main():
    lineas = [l for l in os.environ.get("CALENDARIOS", "").splitlines() if l.strip()]
    if not lineas:
        sys.exit("Falta el secreto CALENDARIOS")
    deptos, leidos = [], 0
    for i, linea in enumerate(lineas, 1):
        nombre, _, url = linea.rpartition("|")
        d = {"id": str(i), "nombre": nombre.strip() or f"Departamento {i}", "error": "", "reservas": []}
        try:
            pedido = urllib.request.Request(url.strip(), headers={"User-Agent": "calendario/1.0"})
            texto = urllib.request.urlopen(pedido, timeout=30).read().decode()
            if "BEGIN:VCALENDAR" not in texto:
                raise ValueError("no es un calendario")
            d["reservas"] = interpretar(texto)
            leidos += 1
        except Exception as e:
            d["error"] = "No se pudo leer el calendario"
            print(f"Departamento {i}: {type(e).__name__}")  # sin el link, es privado
        deptos.append(d)
    if not leidos:
        sys.exit("No se pudo leer ningún calendario; se conserva la página anterior")
    datos = {"leido": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "deptos": deptos}
    os.makedirs("sitio", exist_ok=True)
    with open("plantilla.html", encoding="utf-8") as f:
        html = f.read().replace("__DATOS__", json.dumps(datos, ensure_ascii=False).replace("<", "\\u003c"))
    with open("sitio/index.html", "w", encoding="utf-8") as f:
        f.write(html)
    for archivo in ("externas.js", "externas.json"):
        shutil.copy(archivo, "sitio")
    print(f"{leidos} de {len(deptos)} calendarios leídos")

main()
