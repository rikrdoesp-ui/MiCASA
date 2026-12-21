# Arma visor/casa-3d.html: un solo archivo con el JS y el CSS adentro y una CSP con sus hashes. Uso: npm run visor
import base64, hashlib, subprocess, sys
from pathlib import Path

aqui = Path(__file__).parent
salida = aqui.parent / "index.html"  # la página que sirve GitHub Pages
esbuild = aqui / "node_modules" / ".bin" / ("esbuild.cmd" if sys.platform == "win32" else "esbuild")
assert esbuild.exists(), "Falta node_modules: correr npm install en modelo/"
js = subprocess.run([str(esbuild), str(aqui / "visor.js"), "--bundle", "--minify", "--format=iife", "--log-level=warning"],
                    capture_output=True, text=True, encoding="utf-8", check=True).stdout
assert len(js) > 100_000 and "eval(" not in js and "new Function" not in js, "Bundle vacío o con eval (la CSP lo bloquearía)"
js = js.replace("</script", "<\\/script")  # que el código no cierre la etiqueta
css = (aqui / "visor.css").read_text(encoding="utf-8")
h = lambda t: "'sha256-" + base64.b64encode(hashlib.sha256(t.encode("utf-8")).digest()).decode() + "'"
# Sin red: nada se carga de afuera ni se envía a ningún sitio
csp = f"default-src 'none'; script-src {h(js)}; style-src {h(css)}; img-src 'none'; base-uri 'none'; form-action 'none'"
html = (aqui / "visor.html").read_text(encoding="utf-8")
for marca in ("__CSP__", "__ESTILO__", "__SCRIPT__"):
    assert html.count(marca) == 1, marca
html = html.replace("__CSP__", csp).replace("__ESTILO__", css).replace("__SCRIPT__", js)
salida.parent.mkdir(exist_ok=True)
salida.write_text(html, encoding="utf-8")
print(f"{salida} ({len(html) // 1024} KB)")
